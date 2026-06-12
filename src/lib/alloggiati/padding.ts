/**
 * Helper di formattazione per il tracciato a lunghezza fissa
 * del portale Alloggiati Web (Polizia di Stato).
 *
 * Tutti i campi stringa vengono allineati a sinistra e riempiti con
 * spazi a destra. I numeri (es. permanenza) vengono allineati a destra
 * con zeri di riempimento.
 */

export function rightPad(value: string | null | undefined, length: number): string {
  const s = (value ?? "").toString();
  if (s.length >= length) return s.substring(0, length);
  return s + " ".repeat(length - s.length);
}

export function leftPadZeros(value: string | number | null | undefined, length: number): string {
  const s = (value ?? "").toString();
  if (s.length >= length) return s.substring(s.length - length);
  return "0".repeat(length - s.length) + s;
}

/** Converte una data ISO (YYYY-MM-DD) nel formato richiesto dal portale (GG/MM/AAAA). */
export function formatDMY(iso: string | null | undefined): string {
  if (!iso) return "";
  // accetta sia YYYY-MM-DD che DD/MM/YYYY già pronto
  if (/^\d{2}\/\d{2}\/\d{4}$/.test(iso)) return iso;
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  if (!m) return "";
  return `${m[3]}/${m[2]}/${m[1]}`;
}

/** Parser inverso: da GG/MM/AAAA digitato a YYYY-MM-DD per il DB. */
export function parseDMY(input: string): string | null {
  const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(input.trim());
  if (!m) return null;
  const [, d, mo, y] = m;
  const date = new Date(Number(y), Number(mo) - 1, Number(d));
  if (
    date.getFullYear() !== Number(y) ||
    date.getMonth() !== Number(mo) - 1 ||
    date.getDate() !== Number(d)
  ) return null;
  return `${y}-${mo}-${d}`;
}

/** Maschera live: aggiunge automaticamente gli slash mentre l'utente digita. */
export function maskDMY(raw: string): string {
  const digits = raw.replace(/\D/g, "").slice(0, 8);
  const parts: string[] = [];
  if (digits.length > 0) parts.push(digits.slice(0, 2));
  if (digits.length > 2) parts.push(digits.slice(2, 4));
  if (digits.length > 4) parts.push(digits.slice(4, 8));
  return parts.join("/");
}

/** Normalizza una stringa removendo accenti e caratteri non ASCII (richiesto dal portale). */
export function asciiUpper(input: string | null | undefined): string {
  return (input ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toUpperCase()
    .replace(/[^A-Z0-9 '\-]/g, " ");
}