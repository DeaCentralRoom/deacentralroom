# Email: riduzione spam e logo mittente

## Contesto
Le email partono dai server di Brevo ma con mittente `@libero.it`. I provider (Gmail, Outlook, Libero) vedono che Libero non ha autorizzato Brevo e mandano in spam. Il logo impostato su Libero si vede solo tra utenti Libero. Entrambi i problemi si risolvono definitivamente solo con un dominio proprio, che l'utente acquisterà in seguito.

## Fase 1 — Ora (senza dominio, piccoli miglioramenti)
1. **Mittente coerente e riconoscibile**
   - Verificare che ogni email inviata dal gestionale usi sempre lo stesso nome mittente "DEA Central Room" e lo stesso indirizzo (già impostato in `src/lib/email.functions.ts`).
   - Inviare sempre sia la versione testo sia quella HTML (già fatto: `textContent` + `htmlContent`): le email solo-HTML finiscono più spesso in spam.
2. **Suggerimenti operativi per l'utente** (nessuna modifica al codice)
   - Chiedere ai clienti abituali di aggiungere `dea-central-room@libero.it` ai contatti e di segnare "Non è spam" se trovano l'email lì: questo "allena" Gmail/Outlook.
   - Controllare in Brevo (Campaigns > Statistics) che non ci siano rifiuti o segnalazioni.

## Fase 2 — Quando avrai il dominio (soluzione definitiva)
1. Collegare il dominio al progetto e configurare in Brevo l'autenticazione del dominio (record SPF/DKIM/DMARC guidati da Brevo).
2. Cambiare il mittente nel gestionale da `dea-central-room@libero.it` a un indirizzo del nuovo dominio (es. `info@tuodominio.it`), mantenendo `libero.it` come indirizzo di risposta (reply-to) così le risposte dei clienti arrivano comunque su Libero.
3. Attivare il logo mittente visibile ai clienti (standard BIMI o avatar del provider) usando il logo Holidays Home già presente nel progetto.

## Verifica
- Inviare un'email di prova a un indirizzo Gmail/Outlook e controllare che arrivi (anche se in spam finché non c'è il dominio).
- Dopo la Fase 2: ripetere la prova e verificare consegna in inbox + logo visibile.

## Dettagli tecnici
- Unica modifica codice prevista ora: nessuna obbligatoria; il mittente è già coerente e i messaggi includono testo + HTML.
- In Fase 2 si aggiorneranno `FROM_EMAIL`/`REPLY_TO` in `src/lib/email.functions.ts` e i record DNS del dominio (guidati dalla procedura di connessione dominio).
