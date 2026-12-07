import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

const ADMIN_EMAIL = "gestore@dea-central-room.internal";

const verifyInput = z.object({
  code: z.string().trim().min(1, "Inserisci il codice").max(64),
});

/** Verifica il codice univoco lato server e rilascia un token di accesso per l'account gestore. */
export const verifyAccessCodeFn = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => verifyInput.parse(d))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const { data: setting } = await supabaseAdmin
      .from("app_settings")
      .select("value")
      .eq("key", "access_code")
      .maybeSingle();

    const expectedCode = String(setting?.value ?? "310211")
      .replace(/^"|"$/g, "")
      .trim();

    if (data.code !== expectedCode) {
      throw new Error("Codice non valido");
    }

    let linkResult = await supabaseAdmin.auth.admin.generateLink({
      type: "magiclink",
      email: ADMIN_EMAIL,
    });

    if (linkResult.error) {
      const created = await supabaseAdmin.auth.admin.createUser({
        email: ADMIN_EMAIL,
        email_confirm: true,
        user_metadata: { full_name: "Gestore DEA Central Room" },
      });
      if (created.error && !created.error.message.toLowerCase().includes("already")) {
        throw new Error(`Impossibile preparare l'account gestore: ${created.error.message}`);
      }
      linkResult = await supabaseAdmin.auth.admin.generateLink({
        type: "magiclink",
        email: ADMIN_EMAIL,
      });
    }

    if (linkResult.error || !linkResult.data?.user || !linkResult.data.properties?.hashed_token) {
      throw new Error(linkResult.error?.message ?? "Errore generazione sessione");
    }

    const userId = linkResult.data.user.id;
    const { error: roleErr } = await supabaseAdmin
      .from("user_roles")
      .upsert({ user_id: userId, role: "admin" }, { onConflict: "user_id,role" });

    if (roleErr) {
      throw new Error(`Errore configurazione ruolo: ${roleErr.message}`);
    }

    return {
      tokenHash: linkResult.data.properties.hashed_token,
    };
  });