import logo from "@/assets/logo-holidays-home.jpeg.asset.json";

const GOLD = "#c9a86a";
const GOLD_SOFT = "#e3c98a";
const DARK = "#0e0d0b";
const CARD = "#181613";
const CREAM = "#f5efe2";
const MUTED = "#a89a7d";

/** Costruisce HTML email nei colori della Holidays Home (oro su sfondo scuro, titolo serif). */
export function brandedEmail(opts: {
  title: string;
  preheader?: string;
  body: string; // HTML body content
  ctaLabel?: string;
  ctaUrl?: string;
  footer?: string;
  origin?: string; // absolute origin for logo URL
}): string {
  const logoUrl = (opts.origin ?? "") + logo.url;
  const cta = opts.ctaLabel && opts.ctaUrl
    ? `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:28px 0"><tr><td style="border-radius:6px;background:${GOLD}"><a href="${opts.ctaUrl}" style="display:inline-block;padding:12px 26px;font-family:Georgia,serif;color:${DARK};text-decoration:none;font-weight:600;letter-spacing:.04em;font-size:14px">${opts.ctaLabel}</a></td></tr></table>`
    : "";
  return `<!doctype html><html lang="it"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${escapeHtml(opts.title)}</title></head>
<body style="margin:0;padding:0;background:${DARK};font-family:-apple-system,Segoe UI,Helvetica,Arial,sans-serif;color:${CREAM}">
${opts.preheader ? `<div style="display:none;max-height:0;overflow:hidden;color:transparent">${escapeHtml(opts.preheader)}</div>` : ""}
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${DARK};padding:32px 16px">
  <tr><td align="center">
    <table role="presentation" width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;background:${CARD};border:1px solid #2a261f;border-radius:10px;overflow:hidden">
      <tr><td style="padding:32px 36px;border-bottom:1px solid #2a261f;background:linear-gradient(180deg,#1d1a15 0%,${CARD} 100%);text-align:center">
        <img src="${logoUrl}" alt="DEA Central Room" width="64" height="64" style="display:inline-block;border-radius:50%;margin-bottom:10px"/>
        <div style="font-family:'Cormorant Garamond',Georgia,serif;font-size:28px;letter-spacing:.08em;color:${GOLD};font-weight:600">DEA CENTRAL ROOM</div>
        <div style="font-size:11px;letter-spacing:.3em;color:${MUTED};margin-top:4px;text-transform:uppercase">Torre del Greco</div>
      </td></tr>
      <tr><td style="padding:36px">
        <h1 style="margin:0 0 18px;font-family:'Cormorant Garamond',Georgia,serif;color:${GOLD_SOFT};font-weight:500;font-size:24px;letter-spacing:.02em">${escapeHtml(opts.title)}</h1>
        <div style="font-size:15px;line-height:1.65;color:${CREAM}">${opts.body}</div>
        ${cta}
      </td></tr>
      <tr><td style="padding:20px 36px;border-top:1px solid #2a261f;background:#13110e">
        <div style="font-size:11px;color:${MUTED};line-height:1.6">${opts.footer ?? "Via Antonio Luise 18 — 80059 Torre del Greco (NA)<br/>dea-central-room@libero.it"}</div>
      </td></tr>
    </table>
    <div style="font-size:10px;color:#5a5247;margin-top:14px">DEA Central Room — Holidays Home</div>
  </td></tr>
</table>
</body></html>`;
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/** Converte testo plain in HTML preservando paragrafi/righe. */
export function textToHtml(text: string): string {
  return escapeHtml(text)
    .split(/\n{2,}/)
    .map((p) => `<p style="margin:0 0 14px">${p.replace(/\n/g, "<br/>")}</p>`)
    .join("");
}