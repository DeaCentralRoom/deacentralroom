import { fmtMoney, fmtDateShort, nightsBetween } from "@/lib/date-utils";

export function openReceipt(r: any, payments: any[], property: any) {
  const totalPaid = payments.reduce((s, p) => s + Number(p.amount), 0);
  const total = Number(r.total_amount) + Number(r.tourist_tax);
  const balance = total - totalPaid;
  const guest = r.primary_guest ? `${r.primary_guest.first_name} ${r.primary_guest.last_name}` : "—";
  const html = `<!doctype html><html lang="it"><head><meta charset="utf-8"><title>Ricevuta ${r.code}</title>
<style>
body{font-family:-apple-system,system-ui,sans-serif;color:#1e293b;max-width:720px;margin:40px auto;padding:32px;line-height:1.5}
h1{margin:0 0 4px;font-size:24px}
h2{font-size:14px;text-transform:uppercase;letter-spacing:.05em;color:#64748b;margin:24px 0 8px;border-bottom:1px solid #e2e8f0;padding-bottom:4px}
table{width:100%;border-collapse:collapse;font-size:14px}
td{padding:6px 0}
td.l{color:#64748b}
td.r{text-align:right;font-weight:500}
.tot{font-size:18px;font-weight:700;border-top:2px solid #1e293b;padding-top:8px}
.hd{display:flex;justify-content:space-between;align-items:flex-start;border-bottom:2px solid #1e293b;padding-bottom:16px}
.brand{font-weight:700;font-size:18px;color:#3b82f6}
.foot{margin-top:48px;font-size:11px;color:#94a3b8;text-align:center}
@media print{body{margin:0;padding:24px}}
</style></head><body>
<div class="hd">
  <div>
    <div class="brand">${property?.name || "DEA Central Room"}</div>
    <div style="font-size:12px;color:#64748b;margin-top:4px">
      ${property?.address || "Via Antonio Luise 18"}<br>
      ${property?.postal_code || "80059"} ${property?.city || "Torre del Greco"} (${property?.province || "NA"})<br>
      ${property?.vat_number ? `P.IVA ${property.vat_number}` : ""}
      ${property?.fiscal_code ? ` · C.F. ${property.fiscal_code}` : ""}
    </div>
  </div>
  <div style="text-align:right">
    <h1>Ricevuta</h1>
    <div style="font-size:13px;color:#64748b">N° ${r.code}</div>
    <div style="font-size:13px;color:#64748b">${new Date().toLocaleDateString("it-IT")}</div>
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
<tr><td class="l">Tassa di soggiorno</td><td class="r">${fmtMoney(r.tourist_tax)}</td></tr>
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