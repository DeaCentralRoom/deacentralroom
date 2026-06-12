# Piano di lavoro

Procediamo a blocchi. Prima ti propongo l'architettura per **Alloggiati Web**, poi le correzioni richieste sul flusso preventivi / prenotazioni / ospiti. Tutto cucito sui colori e il logo del B&B (oro su sfondo scuro, già usati nella sidebar).

---

## 1) Correzioni rapide (le includo in questo turno)

### 1a. Ricalcolo prezzo al cambio adulti/bambini
Nel `ReservationForm` e nel form preventivo: oggi `computeStayPrice` viene chiamato solo quando cambia check-in / check-out. Aggiungo `adults` e `children` alle dipendenze del `useEffect` di ricalcolo, così il totale si aggiorna in tempo reale (a meno che l'utente non abbia attivato l'override manuale del prezzo).

### 1b. Adulti/bambini NON si resettano alla conversione preventivo → prenotazione
Nella dialog di conversione (`quotes.$id.tsx`) il numero ospiti viene già passato; verifico che `ReservationForm` lo riceva via `initial.adults` / `initial.children` e non lo sovrascriva con i default.

### 1c. Ospiti effimeri (vivono solo durante il pernottamento)
- Rimuovo la voce **"Ospiti"** dal menu laterale e la rotta `/guests`.
- Nei selettori "ospite principale" del form prenotazione/preventivo mostro **solo** gli ospiti legati a una prenotazione **attiva oggi** (check-out > oggi e status ≠ cancelled). Niente più storico nella tendina.
- Aggiungo job di pulizia: una server fn `cleanupExpiredGuests` che cancella `guests` non più referenziati da nessuna prenotazione attiva. Viene chiamata al caricamento della dashboard e su `reservations` con `status='checked_out'`.
- Nel dettaglio prenotazione (`reservations.$id.tsx`) aggiungo un pulsante **"Vedi ospiti"** che apre una dialog con la lista degli alloggiati registrati per quella prenotazione (da `reservation_guests`).

### 1d. Data di nascita digitata, non selezionata
Nel `CheckInDialog`: sostituisco `<Input type="date">` con un input testuale con maschera **GG/MM/AAAA** (`inputMode="numeric"`, validazione regex). Lo stesso per i campi data nel form Alloggiati.

---

## 2) Alloggiati Web — Architettura

Il portale espone un **Web Service SOAP** all'endpoint:

```
https://alloggiatiweb.poliziadistato.it/service/service.asmx
WSDL: https://alloggiatiweb.poliziadistato.it/service/service.asmx?wsdl
```

I metodi sono SOAP 1.1/1.2 con namespace `AlloggiatiService`. Non useremo SDK: costruiamo l'XML a mano e lo POSTiamo via `fetch` dentro server functions (compatibile con Cloudflare Workers).

### 2a. Credenziali necessarie (secrets server-only)
Mi servono **3 segreti** che il B&B ottiene dalla questura via SES (Servizio Editoriale Sicurezza):

| Secret name              | Cos'è                                      |
| ------------------------ | ------------------------------------------- |
| `ALLOGGIATI_USERNAME`    | Username utente alloggiati (numerico)       |
| `ALLOGGIATI_PASSWORD`    | Password utente alloggiati                  |
| `ALLOGGIATI_WSKEY`       | Web Service Key, 19 caratteri               |

Te li chiederò con il tool sicuro appena approvi il piano.

### 2b. File del modulo

```
src/lib/alloggiati/
├── padding.ts              # rightPad, leftPadDigits, formatDateDMY
├── codes.ts                # mapping comuni ISTAT / stati esteri (caricato da DB)
├── record.ts               # buildSchedinaRow(guest, reservation, type) -> string lunghezza 168
├── validate.ts             # validazione per tipo (16/17/18 vs 19/20)
├── soap.ts                 # buildEnvelope, parseResponse, callSoap (fetch + XML)
└── alloggiati.functions.ts # server fns: loginFn, sendSchedineFn, testRecordFn, downloadTabelleFn
```

### 2c. Tracciato record (lunghezza fissa 168 caratteri)

| Pos     | Len | Campo                | Note                                                  |
| ------- | --- | -------------------- | ----------------------------------------------------- |
| 1-2     | 2   | Tipo alloggiato      | 16/17/18/19/20                                        |
| 3-12    | 10  | Data arrivo          | `GG/MM/AAAA`                                          |
| 13-14   | 2   | Permanenza           | numero notti, 2 cifre con zero padding (max 30)       |
| 15-64   | 50  | Cognome              | right-pad spazi                                       |
| 65-114  | 50  | Nome                 | right-pad spazi                                       |
| 115     | 1   | Sesso                | `M` / `F`                                             |
| 116-125 | 10  | Data nascita         | `GG/MM/AAAA`                                          |
| 126-127 | 2   | Cod. comune nascita  | sigla provincia o `EE` per estero (right-pad)         |
| 128-136 | 9   | Cod. comune/stato    | codice ISTAT (italiani) o stato estero                |
| 137-145 | 9   | Cittadinanza         | codice stato                                          |
| 146-150 | 5   | Tipo documento       | `IDENT`, `PASOR`, `PATEN`, ecc. (right-pad)           |
| 151-170 | 20  | Numero documento     | right-pad spazi (vuoto per familiari/membri gruppo)  |
| 171-179 | 9   | Luogo rilascio doc.  | codice stato/comune (vuoto per familiari/membri)     |

Lo `rightPad(str, len)` taglia se più lungo, altrimenti riempie con `' '`. Per i tipi **19 (familiare)** e **20 (membro gruppo)** i campi documento sono spazi.

### 2d. Tabelle di look-up

Aggiungo 2 tabelle in DB, popolate scaricando i file ufficiali dal WS (`Tabella_Comuni`, `Tabella_Stati`, `Tabella_Documenti`, `TipoAlloggiato`):

```sql
CREATE TABLE public.alloggiati_comuni (
  codice text PRIMARY KEY,        -- es. F205 (Milano)
  nome text NOT NULL,
  provincia text NOT NULL         -- sigla 2 caratteri
);
CREATE TABLE public.alloggiati_stati (
  codice text PRIMARY KEY,        -- es. 100000100 (Italia)
  nome text NOT NULL
);
```

Una server fn `syncTabelleAlloggiatiFn` (manuale, dalla pagina "Alloggiati Web") chiama il WS, scarica le 4 tabelle e fa upsert. L'utente nel frontend cerca "Milano" / "Francia" con autocomplete, salviamo il **codice** nel record `guests`.

I campi su `guests` cambiano leggermente:
- `birth_place` → `birth_place_code` (FK morbida a `alloggiati_comuni.codice` o stato estero)
- `citizenship` → ora contiene il codice stato (già adesso 3 caratteri, lo allarghiamo)
- `document_issue_place` → `document_issue_code`

### 2e. SOAP — login

```
POST https://alloggiatiweb.poliziadistato.it/service/service.asmx
Content-Type: text/xml; charset=utf-8
SOAPAction: "AlloggiatiService/Authentication_Test" / "GenerateToken"
```

Body (semplificato):

```xml
<soap:Envelope xmlns:soap="http://schemas.xmlsoap.org/soap/envelope/">
  <soap:Body>
    <GenerateToken xmlns="AlloggiatiService">
      <Utente>...</Utente>
      <Password>...</Password>
      <WsKey>...</WsKey>
    </GenerateToken>
  </soap:Body>
</soap:Envelope>
```

Risposta: `<token>`, `<issued>`, `<expires>`, `<esito>true/false`. Il token dura ~24h, lo cachiamo in memoria del Worker per la durata della richiesta.

### 2f. SOAP — invio

Metodo **`Test`** (validazione senza salvare, lo useremo per la "finestra di prova") e **`Send`** (invio reale).

Body:
```xml
<Send xmlns="AlloggiatiService">
  <Utente>...</Utente>
  <token>...</token>
  <ElencoSchedine>
    <string>16 25/12/2026 02ROSSI...</string>
    <string>19 25/12/2026 02BIANCHI...</string>
  </ElencoSchedine>
</Send>
```

Risposta: `<esito>`, `<ErroreNumero>`, `<ErroreDettaglio>`, `<SchedineNonValide>` (per stringa indica righe e codici di errore). Mappiamo i codici errore (lista nel manuale) in messaggi italiani leggibili a schermo.

### 2g. Pagina "Alloggiati Web" rifatta

La rotta `/alloggiati` diventa:

1. **Stato connessione**: pulsante "Test login" → chiama `loginFn`, mostra OK / errore.
2. **Tabelle**: pulsante "Sincronizza tabelle ministeriali" (comuni, stati, documenti).
3. **Finestra di prova**: per una prenotazione selezionata mostra l'anteprima delle stringhe a 168 caratteri (con righello visivo dei caratteri) + pulsante "Test invio" (metodo `Test`) che evidenzia ogni errore campo per campo.
4. **Invio reale**: pulsante "Invia ad Alloggiati Web" (metodo `Send`). Registriamo l'esito in `alloggiati_exports` (esistente, aggiungo colonna `response_xml` e `success bool`).
5. **Storico**: tabella con data, n° schedine, esito, eventuali errori, possibilità di re-inviare.

### 2h. Invio automatico

Aggiungo trigger:
- Al **check-in** completato dalla dashboard, se tutti i dati documento sono validi, parte automaticamente l'invio (asincrono, con notifica toast in caso di errore). L'utente può sempre re-inviare manualmente dalla pagina Alloggiati.
- Il limite ministeriale è entro 24h dall'arrivo: aggiungo un badge rosso sulla dashboard per ogni arrivo non ancora trasmesso.

---

## 3) Branding email + ricevute

Sto già usando `logo-gold.png`. Aggiorno il template HTML in `email.functions.ts` e `receipt.ts`:

- Header con logo in oro, sfondo `oklch(0.15 0.02 60)` (notte) o avorio caldo.
- Titolo in serif (es. `"Cormorant Garamond"`) per "DEA Central Room".
- Corpo in sans-serif, accenti in oro `#C9A961`.
- Firma con dati struttura (telefono, email `dea-central-room@libero.it`, indirizzo) presi da `property`.
- PDF preventivo/ricevuta riprende lo stesso schema: barra oro in alto, logo, intestazione serif.

---

## 4) Cosa serve da te prima di partire

1. Conferma di procedere (rispondi "ok").
2. **Credenziali Alloggiati Web** — appena confermi, ti chiedo via tool sicuro: `ALLOGGIATI_USERNAME`, `ALLOGGIATI_PASSWORD`, `ALLOGGIATI_WSKEY`.
3. **Indirizzo struttura** per le email/ricevute (via, civico, CAP, città) — se vuoi che lo metta in chiaro nel template.
4. **Tassa di soggiorno** — riconfermo: la includo nel totale del preventivo o resta da incassare in loco?

---

## 5) Ordine di esecuzione una volta approvato

1. Migrazione DB (tabelle codici, modifiche `guests`, colonne `alloggiati_exports`).
2. Helper `padding.ts` + `record.ts` + test unitari mentali sulla lunghezza 168.
3. SOAP layer (login + test + send).
4. Sync tabelle ministeriali.
5. UI pagina Alloggiati + finestra di prova.
6. Correzioni (prezzo ricalcolo, conversione, ospiti effimeri, data digitata).
7. Branding email/ricevute.
8. Trigger automatico al check-in.

Confermi? Appena dici ok ti chiedo le 3 credenziali e parto.
