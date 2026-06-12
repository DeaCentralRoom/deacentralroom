import { rightPad, leftPadZeros, formatDMY, asciiUpper } from "./padding";

/**
 * Tipi alloggiato secondo specifica ministeriale.
 * 16 = Singolo, 17 = Capofamiglia, 18 = Capogruppo, 19 = Familiare, 20 = Membro gruppo.
 */
export type TipoAlloggiato = "16" | "17" | "18" | "19" | "20";

/** True quando il tracciato richiede i campi documento. */
export const needsDocument = (tipo: TipoAlloggiato) =>
  tipo === "16" || tipo === "17" || tipo === "18";

export type SchedinaInput = {
  tipo: TipoAlloggiato;
  /** Data arrivo in formato ISO YYYY-MM-DD */
  dataArrivo: string;
  /** Numero di notti (max 30 per tracciato) */
  permanenza: number;
  cognome: string;
  nome: string;
  /** "M" o "F" */
  sesso: "M" | "F";
  /** Data nascita in formato ISO YYYY-MM-DD */
  dataNascita: string;
  /** Sigla provincia (2 lett.) per nati in Italia, "EE" se estero */
  siglaProvinciaNascita: string;
  /** Codice comune (italiani) o codice stato estero */
  codiceLuogoNascita: string;
  /** Codice stato cittadinanza */
  codiceCittadinanza: string;
  /** Tipo documento (es. IDENT, PASOR, PATEN) */
  tipoDocumento?: string;
  numeroDocumento?: string;
  /** Codice stato/comune di rilascio */
  luogoRilascioDocumento?: string;
};

export type ValidationIssue = { field: keyof SchedinaInput | "length"; message: string };

/** Costruisce la singola riga a lunghezza fissa (168 caratteri) per il portale. */
export function buildSchedinaRow(input: SchedinaInput): { row: string; issues: ValidationIssue[] } {
  const issues: ValidationIssue[] = [];

  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.dataArrivo)) issues.push({ field: "dataArrivo", message: "Data arrivo non valida" });
  if (!input.cognome) issues.push({ field: "cognome", message: "Cognome obbligatorio" });
  if (!input.nome) issues.push({ field: "nome", message: "Nome obbligatorio" });
  if (input.sesso !== "M" && input.sesso !== "F") issues.push({ field: "sesso", message: "Sesso deve essere M o F" });
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.dataNascita)) issues.push({ field: "dataNascita", message: "Data nascita non valida" });
  if (!input.codiceCittadinanza) issues.push({ field: "codiceCittadinanza", message: "Cittadinanza obbligatoria" });
  if (!input.codiceLuogoNascita) issues.push({ field: "codiceLuogoNascita", message: "Luogo di nascita obbligatorio" });
  if (input.permanenza < 1 || input.permanenza > 30) issues.push({ field: "permanenza", message: "Permanenza tra 1 e 30 notti" });

  if (needsDocument(input.tipo)) {
    if (!input.tipoDocumento) issues.push({ field: "tipoDocumento", message: "Tipo documento obbligatorio" });
    if (!input.numeroDocumento) issues.push({ field: "numeroDocumento", message: "Numero documento obbligatorio" });
    if (!input.luogoRilascioDocumento) issues.push({ field: "luogoRilascioDocumento", message: "Luogo di rilascio obbligatorio" });
  }

  const documentoTipo = needsDocument(input.tipo) ? rightPad(input.tipoDocumento, 5) : " ".repeat(5);
  const documentoNumero = needsDocument(input.tipo) ? rightPad(asciiUpper(input.numeroDocumento), 20) : " ".repeat(20);
  const documentoLuogo = needsDocument(input.tipo) ? rightPad(input.luogoRilascioDocumento, 9) : " ".repeat(9);

  const row =
    rightPad(input.tipo, 2) +                                      // 2
    rightPad(formatDMY(input.dataArrivo), 10) +                    // 10
    leftPadZeros(Math.max(1, Math.min(30, input.permanenza)), 2) + // 2
    rightPad(asciiUpper(input.cognome), 50) +                      // 50
    rightPad(asciiUpper(input.nome), 50) +                         // 50
    rightPad(input.sesso, 1) +                                     // 1
    rightPad(formatDMY(input.dataNascita), 10) +                   // 10
    rightPad(input.siglaProvinciaNascita || "EE", 2) +             // 2
    rightPad(input.codiceLuogoNascita, 9) +                        // 9
    rightPad(input.codiceCittadinanza, 9) +                        // 9
    documentoTipo +                                                // 5
    documentoNumero +                                              // 20
    documentoLuogo;                                                // 9
  // Totale = 168

  if (row.length !== 168) issues.push({ field: "length", message: `Lunghezza ${row.length}, attesa 168` });

  return { row, issues };
}

/** Costruisce le righe per tutti gli ospiti di una prenotazione. */
export function buildSchedineForReservation(args: {
  checkIn: string;
  permanenza: number;
  guests: Array<{
    isPrimary: boolean;
    isGroup?: boolean;
    last_name: string;
    first_name: string;
    gender: "M" | "F";
    birth_date: string;
    birth_province: string;
    birth_place_code: string;
    citizenship_code: string;
    document_type?: string;
    document_number?: string;
    document_issue_code?: string;
  }>;
}): { rows: string[]; issues: Array<{ index: number; issues: ValidationIssue[] }> } {
  const total = args.guests.length;
  const rows: string[] = [];
  const issues: Array<{ index: number; issues: ValidationIssue[] }> = [];

  args.guests.forEach((g, i) => {
    let tipo: TipoAlloggiato;
    if (total === 1) tipo = "16";
    else if (g.isPrimary) tipo = args.guests.some(x => x.isGroup) ? "18" : "17";
    else tipo = args.guests.some(x => x.isGroup) ? "20" : "19";

    const built = buildSchedinaRow({
      tipo,
      dataArrivo: args.checkIn,
      permanenza: args.permanenza,
      cognome: g.last_name,
      nome: g.first_name,
      sesso: g.gender,
      dataNascita: g.birth_date,
      siglaProvinciaNascita: g.birth_province,
      codiceLuogoNascita: g.birth_place_code,
      codiceCittadinanza: g.citizenship_code,
      tipoDocumento: g.document_type,
      numeroDocumento: g.document_number,
      luogoRilascioDocumento: g.document_issue_code,
    });
    rows.push(built.row);
    if (built.issues.length) issues.push({ index: i, issues: built.issues });
  });

  return { rows, issues };
}