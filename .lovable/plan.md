# Invio email dal tuo indirizzo libero.it

Oggi le email del gestionale partono da un indirizzo tecnico di prova, con la risposta indirizzata alla tua casella. Vuoi che partano davvero da `dea-central-room@libero.it`.

Nota importante: un collegamento SMTP classico (come quello che imposteresti in Outlook) non è utilizzabile, perché il server che ospita l'app non può aprire quel tipo di connessione. La strada equivalente e affidabile è Brevo, che permette di verificare il singolo indirizzo `dea-central-room@libero.it` senza possedere il dominio libero.it. Il risultato per chi riceve è identico: mittente e risposte sulla tua casella.

## Cosa farò

1. **Collegamento a Brevo**
   Ti mostro in chat la scheda di collegamento: crei (o scegli) l'account Brevo e lo agganci al progetto.

2. **Verifica del tuo indirizzo**
   In Brevo aggiungi `dea-central-room@libero.it` come mittente: ricevi una mail di conferma su Libero, clicchi il link e l'indirizzo è abilitato. Ti guido passo passo.

3. **Passaggio dell'invio a Brevo**
   Cambio il motore di invio delle email del gestionale (conferme prenotazione, preventivi, ricevute) in modo che usi Brevo con mittente "DEA Central Room &lt;dea-central-room@libero.it&gt;" e risposta allo stesso indirizzo. Grafica, logo Holidays Home, testi italiano/inglese e pulsante "Accetta il preventivo" su WhatsApp restano identici.

4. **Messaggio d'errore chiaro**
   Se l'indirizzo non risulta ancora verificato, l'app mostrerà un avviso comprensibile invece di un errore tecnico.

5. **Prova reale**
   Invio un preventivo di prova al tuo indirizzo e verifico che arrivi con il mittente giusto e la grafica corretta.

## Dettagli tecnici

- `src/lib/email.functions.ts`: sostituisco la chiamata al gateway Resend (`/resend/emails`) con Brevo (`https://connector-gateway.lovable.dev/brevo/smtp/email`), header `Authorization: Bearer LOVABLE_API_KEY` + `X-Connection-Api-Key: BREVO_API_KEY`, payload `sender` / `to` / `subject` / `htmlContent` / `textContent` / `replyTo`.
- Mittente in costanti in cima al file, così è modificabile in un punto solo.
- Validazione Zod dell'input invariata; gestione `!response.ok` con status e corpo dell'errore riportati a schermo.
- Il connettore Resend resta collegato ma inutilizzato; posso scollegarlo se preferisci.

## Limiti

- Piano gratuito Brevo: 300 email al giorno, ampiamente sufficiente.
- Finché l'indirizzo non è verificato in Brevo, l'invio reale non parte.
