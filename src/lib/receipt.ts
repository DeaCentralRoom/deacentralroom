import { fmtMoney, fmtDateShort, nightsBetween } from "@/lib/date-utils";
import logo from "@/assets/logo-holidays-home.jpeg.asset.json";

export function openReceipt(r: any, payments: any[], property: any) {
  const totalPaid = payments.reduce((s, p) => s + Number(p.amount), 0);
  // Tassa di soggiorno NON inclusa nella ricevuta cliente (gestita separatamente).
  const total = Number(r.total_amount);
  const balance = total - totalPaid;
  const guest = r.primary_guest ? `${r.primary_guest.first_name} ${r.primary_guest.last_name}` : "—";
  const logoUrl = window.location.origin + logo.url;
  const html = `<!doctype html><html lang="it"><head><meta charset="utf-8"><title>Ricevuta ${r.code}</title>
<style>
body{font-family:-apple-system,system-ui,sans-serif;color:#1e1b15;max-width:720px;margin:40px auto;padding:32px;line-height:1.55;background:#fffdf7}
h1{margin:0 0 4px;font-size:28px;font-family:"Cormorant Garamond",Georgia,serif;color:#8a6d2c;font-weight:500;letter-spacing:.02em}
h2{font-size:12px;text-transform:uppercase;letter-spacing:.15em;color:#8a6d2c;margin:24px 0 8px;border-bottom:1px solid #d9c79a;padding-bottom:4px;font-weight:600}
table{width:100%;border-collapse:collapse;font-size:14px}
td{padding:6px 0}
td.l{color:#7a6b4a}
td.r{text-align:right;font-weight:500}
.tot{font-size:18px;font-weight:700;border-top:2px solid #8a6d2c;padding-top:8px;color:#1e1b15}
.hd{display:flex;justify-content:space-between;align-items:flex-start;border-bottom:2px solid #c9a86a;padding-bottom:16px;gap:16px}
.brand{font-family:"Cormorant Garamond",Georgia,serif;font-weight:600;font-size:22px;color:#8a6d2c;letter-spacing:.08em}
.foot{margin-top:48px;font-size:11px;color:#9b8c6a;text-align:center;border-top:1px solid #e9dcb6;padding-top:16px}
.logo{width:56px;height:56px;border-radius:50%;object-fit:contain;border:1px solid #d9c79a}
@media print{body{margin:0;padding:24px}}
</style></head><body>
<div class="hd">
  <div style="display:flex;gap:14px;align-items:center">
    <img class="logo" src="${logoUrl}" alt=""/>
    <div>
      <div class="brand">${property?.name || "DEA CENTRAL ROOM"}</div>
      <div style="font-size:11px;letter-spacing:.2em;color:#a8956a;text-transform:uppercase">Torre del Greco</div>
      <div style="font-size:12px;color:#7a6b4a;margin-top:4px">
      ${property?.address || "Via Antonio Luise 18"}<br>
      ${property?.postal_code || "80059"} ${property?.city || "Torre del Greco"} (${property?.province || "NA"})<br>
      ${property?.vat_number ? `P.IVA ${property.vat_number}` : ""}
      ${property?.fiscal_code ? ` · C.F. ${property.fiscal_code}` : ""}
      </div>
    </div>
  </div>
  <div style="text-align:right">
    <h1>Ricevuta</h1>
    <div style="font-size:13px;color:#7a6b4a">N° ${r.code}</div>
    <div style="font-size:13px;color:#7a6b4a">${new Date().toLocaleDateString("it-IT")}</div>
  </div>
</div>
<h2>Ospite</h2>
<div style="font-size:15px;font-weight:500">${guest}</div>
<h2>Soggiorno</h2>
<table>
<tr><td class="l">Alloggio</td><td class="r">${r.room?.name || "—"}</td></tr>
<tr><td class="l">Check-in</td><td class="r">${fmtDateShort(r.check_in)}</td></tr>
<tr><td class="l">Check-out</td><td class="r">${fmtDateShort(r.check_out)}</td></tr>
<tr><td class="l">Notti</td><td class="r">${nightsBetween(r.check_in, r.check_out)}</td></tr>
<tr><td class="l">Ospiti</td><td class="r">${r.adults} adulti${r.children ? ` + ${r.children} bambini` : ""}</td></tr>
</table>
<h2>Importi</h2>
<table>
<tr><td class="l">Soggiorno</td><td class="r">${fmtMoney(r.total_amount)}</td></tr>
<tr><td class="l tot">Totale</td><td class="r tot">${fmtMoney(total)}</td></tr>
<tr><td class="l">Incassato</td><td class="r">${fmtMoney(totalPaid)}</td></tr>
<tr><td class="l" style="font-weight:600">Saldo</td><td class="r" style="font-weight:600;color:${balance > 0 ? "#d97706" : "#059669"}">${fmtMoney(balance)}</td></tr>
</table>
${payments.length ? `<h2>Pagamenti</h2><table>${payments.map((p) => `<tr><td class="l">${fmtDateShort(p.paid_at)} · ${p.method}</td><td class="r">${fmtMoney(p.amount)}</td></tr>`).join("")}</table>` : ""}
<div class="foot">Documento non valido ai fini fiscali — Generato il ${new Date().toLocaleString("it-IT")}</div>
<script>window.onload=()=>window.print()</script>
</body></html>`;
  const w = window.open("", "_blank");
  if (!w) return;
  w.document.write(html);
  w.document.close();
}