# Aggiornamento identità, preventivi e tassa di soggiorno

## Obiettivo
Adeguare tutto il gestionale alla corretta identità **DEA Central Room — Holidays Home**, usare il nuovo logo allegato e rendere più chiara l’accettazione dei preventivi via email.

## Modifiche previste

1. **Nuovo logo e identità**
   - Sostituire il logo attuale con l’immagine allegata in accesso, menu, documenti, ricevute ed email.
   - Aggiornare il favicon usando lo stesso marchio.
   - Eliminare le diciture visibili “B&B” e “Bed & Breakfast”, sostituendole con “Holidays Home”.
   - Aggiornare anche titolo e descrizioni del sito che oggi presentano ancora la struttura come B&B.

2. **Accettazione del preventivo via email**
   - Inserire nell’email del preventivo un pulsante evidente **“Accetta il preventivo”**.
   - Il pulsante aprirà WhatsApp al numero `+39 339 421 0699` con il messaggio già compilato “Accetto questo preventivo.” usando il link fornito.
   - Fornire anche una versione inglese del testo e del pulsante quando la lingua del cliente è impostata su inglese, mantenendo invariato il collegamento richiesto.
   - Rendere esplicito nel riepilogo email che il totale del preventivo è escluso dalla tassa di soggiorno, senza sommare la tassa al totale cliente.

3. **Tassa di soggiorno a €2**
   - Aggiornare la configurazione attiva da **€1 a €2 per persona per notte**.
   - Conservare la regola già richiesta per i minori fino al compimento dei 16 anni e il conteggio separato destinato al gestore.
   - Correggere le diciture interne ancora ferme a €1 e verificare che preventivi, email e stampe non includano la tassa nel prezzo totale.
   - Mantenere il valore calcolato separatamente per statistiche e resoconti gestionali.

4. **Verifica finale**
   - Controllare creazione e invio di un preventivo in italiano e inglese.
   - Verificare apertura del pulsante WhatsApp, nuovo logo, dicitura Holidays Home e totale sempre al netto della tassa.
   - Controllare la visualizzazione su telefono e desktop.

## Dettagli tecnici
- Il nuovo logo sarà salvato come risorsa ottimizzata e riutilizzato da tutte le schermate e dai documenti.
- L’aggiornamento della tassa sarà registrato nel database con una modifica tracciabile, così nuove prenotazioni e nuovi preventivi useranno €2.
- Il collegamento WhatsApp verrà inserito nel modello email HTML come pulsante compatibile con i principali programmi di posta.
