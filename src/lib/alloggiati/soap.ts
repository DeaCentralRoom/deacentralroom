/**
 * SOAP client minimale per Alloggiati Web (Polizia di Stato).
 * Endpoint ufficiale: https://alloggiatiweb.poliziadistato.it/service/service.asmx
 * Namespace: AlloggiatiService
 *
 * Costruiamo l'XML a mano per evitare dipendenze native (compatibile con Cloudflare Workers).
 */

export const ALLOGGIATI_ENDPOINT = "https://alloggiatiweb.poliziadistato.it/service/service.asmx";
const NS = "AlloggiatiService";

function esc(value: string | number | boolean | null | undefined): string {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function envelope(bodyXml: string): string {
  return `<?xml version="1.0" encoding="utf-8"?>
<soap:Envelope xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xmlns:xsd="http://www.w3.org/2001/XMLSchema" xmlns:soap="http://schemas.xmlsoap.org/soap/envelope/">
  <soap:Body>${bodyXml}</soap:Body>
</soap:Envelope>`;
}

async function callSoap(action: string, bodyXml: string): Promise<string> {
  const res = await fetch(ALLOGGIATI_ENDPOINT, {
    method: "POST",
    headers: {
      "Content-Type": "text/xml; charset=utf-8",
      SOAPAction: `"${NS}/${action}"`,
    },
    body: envelope(bodyXml),
  });
  const text = await res.text();
  if (!res.ok) {
    throw new Error(`SOAP ${action} HTTP ${res.status}: ${extractFault(text) ?? text.slice(0, 200)}`);
  }
  return text;
}

function extractFault(xml: string): string | null {
  const m = /<faultstring[^>]*>([\s\S]*?)<\/faultstring>/i.exec(xml);
  return m ? decodeEntities(m[1]) : null;
}

function pick(xml: string, tag: string): string | null {
  const re = new RegExp(`<${tag}[^>]*>([\\s\\S]*?)</${tag}>`, "i");
  const m = re.exec(xml);
  return m ? decodeEntities(m[1].trim()) : null;
}

function pickAll(xml: string, tag: string): string[] {
  const re = new RegExp(`<${tag}[^>]*>([\\s\\S]*?)</${tag}>`, "gi");
  const out: string[] = [];
  let m: RegExpExecArray | null;
  while ((m = re.exec(xml))) out.push(decodeEntities(m[1].trim()));
  return out;
}

function decodeEntities(s: string): string {
  return s
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, "&");
}

/** Verifica le credenziali (Authentication_Test). */
export async function authenticationTest(creds: AlloggiatiCreds): Promise<{ ok: boolean; raw: string }> {
  const xml = await callSoap("Authentication_Test", `
    <Authentication_Test xmlns="${NS}">
      <Utente>${esc(creds.utente)}</Utente>
      <Password>${esc(creds.password)}</Password>
      <WsKey>${esc(creds.wsKey)}</WsKey>
    </Authentication_Test>`);
  const esito = pick(xml, "esito");
  return { ok: esito?.toLowerCase() === "true", raw: xml };
}

/** Genera un token di sessione (durata ~24h). */
export async function generateToken(creds: AlloggiatiCreds): Promise<{
  token: string; issued: string | null; expires: string | null; raw: string;
}> {
  const xml = await callSoap("GenerateToken", `
    <GenerateToken xmlns="${NS}">
      <Utente>${esc(creds.utente)}</Utente>
      <Password>${esc(creds.password)}</Password>
      <WsKey>${esc(creds.wsKey)}</WsKey>
    </GenerateToken>`);
  const token = pick(xml, "token") ?? pick(xml, "Token");
  if (!token) throw new Error(`Token non ricevuto: ${extractFault(xml) ?? xml.slice(0, 200)}`);
  return {
    token,
    issued: pick(xml, "issued") ?? pick(xml, "Issued"),
    expires: pick(xml, "expires") ?? pick(xml, "Expires"),
    raw: xml,
  };
}

/** Test invio schedine: valida senza inviare. */
export async function testSchedine(creds: AlloggiatiCreds, token: string, schedine: string[]): Promise<AlloggiatiSendResponse> {
  const items = schedine.map(s => `<string>${esc(s)}</string>`).join("");
  const xml = await callSoap("Test", `
    <Test xmlns="${NS}">
      <Utente>${esc(creds.utente)}</Utente>
      <token>${esc(token)}</token>
      <ElencoSchedine>${items}</ElencoSchedine>
    </Test>`);
  return parseSendResponse(xml);
}

/** Invio reale schedine. */
export async function sendSchedine(creds: AlloggiatiCreds, token: string, schedine: string[]): Promise<AlloggiatiSendResponse> {
  const items = schedine.map(s => `<string>${esc(s)}</string>`).join("");
  const xml = await callSoap("Send", `
    <Send xmlns="${NS}">
      <Utente>${esc(creds.utente)}</Utente>
      <token>${esc(token)}</token>
      <ElencoSchedine>${items}</ElencoSchedine>
    </Send>`);
  return parseSendResponse(xml);
}

function parseSendResponse(xml: string): AlloggiatiSendResponse {
  const esito = (pick(xml, "esito") ?? "").toLowerCase() === "true";
  return {
    ok: esito,
    erroreNumero: pick(xml, "ErroreNumero"),
    erroreDettaglio: pick(xml, "ErroreDettaglio") ?? extractFault(xml),
    schedineNonValide: pickAll(xml, "string"),
    raw: xml,
  };
}

/** Scarica una tabella tabellare (Comuni, Stati, ecc.) in formato CSV-like. */
export async function downloadTabella(creds: AlloggiatiCreds, token: string, method: TabellaMethod): Promise<string[]> {
  const xml = await callSoap(method, `
    <${method} xmlns="${NS}">
      <Utente>${esc(creds.utente)}</Utente>
      <token>${esc(token)}</token>
    </${method}>`);
  // La risposta contiene base64 o stringa con righe separate da \r\n
  const csv = pick(xml, "CSV") ?? pick(xml, "Tabella") ?? pick(xml, `${method}Result`);
  if (!csv) return [];
  // Se è base64
  let content = csv;
  if (/^[A-Za-z0-9+/=\r\n]+$/.test(csv) && csv.length > 200 && !csv.includes(",")) {
    try { content = atob(csv.replace(/\s+/g, "")); } catch { /* keep */ }
  }
  return content.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
}

export type AlloggiatiCreds = { utente: string; password: string; wsKey: string };
export type TabellaMethod = "TabellaComuni" | "TabellaStati" | "TabellaTipiDocumento" | "TabellaTipiAlloggiato";
export type AlloggiatiSendResponse = {
  ok: boolean;
  erroreNumero: string | null;
  erroreDettaglio: string | null;
  schedineNonValide: string[];
  raw: string;
};