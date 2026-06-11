import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";

const emailSchema = z.object({
  to: z.string().email(),
  subject: z.string().min(1).max(300),
  text: z.string().min(1).max(20000),
  html: z.string().optional(),
});

/**
 * Invia email tramite Resend Gateway.
 * From: "DEA Central Room <onboarding@resend.dev>" (mittente Resend di default)
 * Reply-To: dea-central-room@libero.it (per ricevere risposte sulla casella reale)
 *
 * Per usare mittente personalizzato come dea-central-room@libero.it serve verificare
 * un dominio in Resend (resend.com/domains). Il sistema è già pronto: cambiare le
 * costanti FROM / FROM_NAME una volta verificato il dominio.
 */
export const sendEmailFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => emailSchema.parse(input))
  .handler(async ({ data }) => {
    const apiKey = process.env.RESEND_API_KEY;
    const lovableKey = process.env.LOVABLE_API_KEY;
    if (!apiKey || !lovableKey) throw new Error("Email non configurata");

    const REPLY_TO = "dea-central-room@libero.it";
    const FROM = "DEA Central Room <onboarding@resend.dev>";

    const res = await fetch("https://connector-gateway.lovable.dev/resend/emails", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${lovableKey}`,
        "X-Connection-Api-Key": apiKey,
      },
      body: JSON.stringify({
        from: FROM,
        to: [data.to],
        reply_to: REPLY_TO,
        subject: data.subject,
        text: data.text,
        html: data.html ?? data.text.replace(/\n/g, "<br/>"),
      }),
    });
    if (!res.ok) {
      const body = await res.text();
      throw new Error(`Invio fallito (${res.status}): ${body.slice(0, 200)}`);
    }
    return await res.json();
  });