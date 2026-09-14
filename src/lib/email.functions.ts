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
 * Invio email tramite Brevo (gateway Lovable).
 * Mittente: dea-central-room@libero.it — deve essere verificato in Brevo
 * (Senders & IP > Senders > Add a sender, poi confermare la mail ricevuta su Libero).
 */
const FROM_NAME = "DEA Central Room";
const FROM_EMAIL = "dea-central-room@libero.it";
const REPLY_TO = "dea-central-room@libero.it";

export const sendEmailFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => emailSchema.parse(input))
  .handler(async ({ data }) => {
    const connectionKey = process.env.BREVO_API_KEY;
    const lovableKey = process.env.LOVABLE_API_KEY;
    if (!connectionKey || !lovableKey) throw new Error("Email non configurata");

    const res = await fetch("https://connector-gateway.lovable.dev/brevo/smtp/email", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${lovableKey}`,
        "X-Connection-Api-Key": connectionKey,
      },
      body: JSON.stringify({
        sender: { name: FROM_NAME, email: FROM_EMAIL },
        to: [{ email: data.to }],
        replyTo: { name: FROM_NAME, email: REPLY_TO },
        subject: data.subject,
        textContent: data.text,
        htmlContent: data.html ?? data.text.replace(/\n/g, "<br/>"),
      }),
    });

    if (!res.ok) {
      const body = await res.text();
      console.error(`Brevo send failed [${res.status}]: ${body}`);
      if (/sender|not valid|unrecognised|unrecognized/i.test(body)) {
        throw new Error(
          `L'indirizzo ${FROM_EMAIL} non risulta ancora verificato come mittente in Brevo. Aggiungilo in Brevo (Senders) e conferma la mail che ricevi su Libero, poi riprova.`,
        );
      }
      throw new Error(`Invio fallito (${res.status}): ${body.slice(0, 300)}`);
    }
    return await res.json();
  });
