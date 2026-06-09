// Minimal ICS parser sufficient for Booking.com / Airbnb / Vrbo exports.
// Supports VEVENT with DTSTART/DTEND (DATE or DATE-TIME), UID, SUMMARY, DESCRIPTION.

export interface IcsEvent {
  uid: string;
  summary?: string;
  description?: string;
  start: string; // YYYY-MM-DD
  end: string;   // YYYY-MM-DD (exclusive checkout)
  raw: string;
}

function unfold(text: string): string {
  // RFC5545: lines starting with space/tab are continuations
  return text.replace(/\r?\n[ \t]/g, "");
}

function toISODate(value: string): string | null {
  // DATE: 20260615
  const dateMatch = value.match(/^(\d{4})(\d{2})(\d{2})$/);
  if (dateMatch) return `${dateMatch[1]}-${dateMatch[2]}-${dateMatch[3]}`;
  // DATE-TIME: 20260615T140000Z or with TZ prefix already stripped
  const dtMatch = value.match(/^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})Z?$/);
  if (dtMatch) return `${dtMatch[1]}-${dtMatch[2]}-${dtMatch[3]}`;
  return null;
}

export function parseICS(text: string): IcsEvent[] {
  const unfolded = unfold(text);
  const events: IcsEvent[] = [];
  const blocks = unfolded.split(/BEGIN:VEVENT/i).slice(1);
  for (const blk of blocks) {
    const end = blk.search(/END:VEVENT/i);
    if (end === -1) continue;
    const body = blk.slice(0, end);
    const lines = body.split(/\r?\n/);
    const ev: Partial<IcsEvent> & { raw: string } = { raw: `BEGIN:VEVENT${blk.slice(0, end)}END:VEVENT` };
    for (const line of lines) {
      const sep = line.indexOf(":");
      if (sep === -1) continue;
      const keyPart = line.slice(0, sep);
      const value = line.slice(sep + 1).trim();
      const key = keyPart.split(";")[0].toUpperCase();
      if (key === "UID") ev.uid = value;
      else if (key === "SUMMARY") ev.summary = value.replace(/\\,/g, ",").replace(/\\n/g, " ");
      else if (key === "DESCRIPTION") ev.description = value.replace(/\\,/g, ",").replace(/\\n/g, " ");
      else if (key === "DTSTART") {
        const iso = toISODate(value);
        if (iso) ev.start = iso;
      } else if (key === "DTEND") {
        const iso = toISODate(value);
        if (iso) ev.end = iso;
      }
    }
    if (ev.uid && ev.start && ev.end) {
      events.push(ev as IcsEvent);
    }
  }
  return events;
}