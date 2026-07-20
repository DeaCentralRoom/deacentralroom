import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";
import {
  authenticationTest,
  generateToken,
  testSchedine,
  sendSchedine,
  downloadTabella,
  type AlloggiatiCreds,
} from "./soap";

function readCreds(): AlloggiatiCreds {
  const utente = process.env.ALLOGGIATI_USERNAME;
  const password = process.env.ALLOGGIATI_PASSWORD;
  const wsKey = process.env.ALLOGGIATI_WSKEY;
  if (!utente || !password || !wsKey) {
    throw new Error("Credenziali Alloggiati Web non configurate. Aggiungile dalle Impostazioni → Segreti.");
  }
  return { utente, password, wsKey };
}

/** Verifica che i 3 segreti siano impostati (non chiama l'API). */
export const alloggiatiStatusFn = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async () => ({
    configured: !!(process.env.ALLOGGIATI_USERNAME && process.env.ALLOGGIATI_PASSWORD && process.env.ALLOGGIATI_WSKEY),
  }));

/** Test login (Authentication_Test) — non genera token. */
export const alloggiatiTestLoginFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async () => {
    const creds = readCreds();
    const r = await authenticationTest(creds);
    return { ok: r.ok };
  });

/** Sincronizza le tabelle ministeriali (comuni, stati). */
export const alloggiatiSyncTabelleFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async () => {
    const creds = readCreds();
    const { token } = await generateToken(creds);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const comuni = await downloadTabella(creds, token, "TabellaComuni");
    const stati = await downloadTabella(creds, token, "TabellaStati");

    // Il formato ministeriale è: CODICE;NOME;PROVINCIA  (separatore ';')
    const parseRow = (line: string) => line.split(/[;|,]/).map(s => s.trim());

    const comuniRows = comuni
      .map(parseRow)
      .filter(r => r.length >= 2 && r[0])
      .map(r => ({ codice: r[0], nome: r[1], provincia: r[2] ?? "" }));
    const statiRows = stati
      .map(parseRow)
      .filter(r => r.length >= 2 && r[0])
      .map(r => ({ codice: r[0], nome: r[1] }));

    if (comuniRows.length) {
      // Chunked upsert per evitare payload troppo grandi
      for (let i = 0; i < comuniRows.length; i += 1000) {
        const batch = comuniRows.slice(i, i + 1000);
        const { error } = await supabaseAdmin.from("alloggiati_comuni").upsert(batch, { onConflict: "codice" });
        if (error) throw new Error(`Comuni: ${error.message}`);
      }
    }
    if (statiRows.length) {
      for (let i = 0; i < statiRows.length; i += 1000) {
        const batch = statiRows.slice(i, i + 1000);
        const { error } = await supabaseAdmin.from("alloggiati_stati").upsert(batch, { onConflict: "codice" });
        if (error) throw new Error(`Stati: ${error.message}`);
      }
    }
    return { comuni: comuniRows.length, stati: statiRows.length };
  });

const sendInput = z.object({
  reservationId: z.string().uuid(),
  schedine: z.array(z.string().length(168)).min(1).max(50),
  dryRun: z.boolean().default(false),
});

/** Test o invio reale al portale. */
export const alloggiatiSendFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => sendInput.parse(d))
  .handler(async ({ data, context }) => {
    const creds = readCreds();
    const { token } = await generateToken(creds);
    const result = data.dryRun
      ? await testSchedine(creds, token, data.schedine)
      : await sendSchedine(creds, token, data.schedine);

    if (!data.dryRun) {
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      await supabaseAdmin.from("alloggiati_exports").insert({
        export_date: new Date().toISOString().slice(0, 10),
        guest_count: data.schedine.length,
        file_content: data.schedine.join("\r\n"),
        reservation_id: data.reservationId,
        success: result.ok,
        error_detail: result.erroreDettaglio ?? null,
        response_xml: result.raw,
        sent_by: context.userId,
      });
      if (result.ok) {
        await supabaseAdmin.from("reservations")
          .update({ alloggiati_sent_at: new Date().toISOString() })
          .eq("id", data.reservationId);
      }
    }

    return {
      ok: result.ok,
      erroreNumero: result.erroreNumero,
      erroreDettaglio: result.erroreDettaglio,
      schedineNonValide: result.schedineNonValide,
      raw: result.raw,
      dryRun: data.dryRun,
      inviate: data.schedine.length,
    };
  });