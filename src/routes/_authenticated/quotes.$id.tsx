import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { fmtDate, fmtMoney } from "@/lib/date-utils";
import { toast } from "sonner";
import { useState } from "react";
import { Printer, Send, CheckCircle2, XCircle, ArrowRight, MessageCircle, Copy } from "lucide-react";
import { propertyQuery } from "@/lib/queries";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { sendEmailFn } from "@/lib/email.functions";
import { brandedEmail, textToHtml } from "@/lib/email-branded";

const ACCEPT_QUOTE_URL = "https://api.whatsapp.com/send/?phone=393394210699&text=Accetto+questo+preventivo.&type=phone_number&app_absent=0";

export const Route = createFileRoute("/_authenticated/quotes/$id")({
  component: QuoteDetail,
});

function QuoteDetail() {
  const { id } = Route.useParams();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [acceptDialog, setAcceptDialog] = useState(false);

  const { data: q } = useQuery({
    queryKey: ["quote", id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("quotes").select("*, room:rooms(*)").eq("id", id).single();
      if (error) throw error;
      return data;
    },
  });
  const { data: prop } = useQuery(propertyQuery);

  if (!q) return <div className="p-6 text-sm text-muted-foreground">Caricamento…</div>;

  const setStatus = async (status: string) => {
    setBusy(true);
    const patch: any = { status };
    if (status === "sent") patch.sent_at = new Date().toISOString();
    await supabase.from("quotes").update(patch).eq("id", q.id);
    await qc.invalidateQueries({ queryKey: ["quote", id] });
    await qc.invalidateQueries({ queryKey: ["quotes"] });
    setBusy(false);
    toast.success("Stato aggiornato");
  };

  // Quando il preventivo viene rifiutato lo eliminiamo automaticamente
  const reject = async () => {
    if (!confirm("Il preventivo verrà ELIMINATO. Procedere?")) return;
    setBusy(true);
    await supabase.from("quotes").delete().eq("id", q.id);
    await qc.invalidateQueries({ queryKey: ["quotes"] });
    toast.success("Preventivo eliminato");
    navigate({ to: "/quotes" });
  };

  // Accettazione → apre dialog per proseguire alla prenotazione
  const accept = async () => {
    await setStatus("accepted");
    setAcceptDialog(true);
  };

  const continueToReservation = () => {
    setAcceptDialog(false);
    navigate({
      to: "/reservations/new",
      search: {
        check_in: q.check_in,
        check_out: q.check_out,
        room: q.room_id,
        adults: q.adults,
        children: q.children,
        total: q.total_amount,
        tax: q.tourist_tax,
        guest_name: q.guest_name,
        guest_email: q.guest_email ?? undefined,
        guest_phone: q.guest_phone ?? undefined,
        language: (q as any).language,
        quote_id: q.id,
      } as any,
    });
  };

  const convert = async () => {
    if (!q.room_id) return toast.error("Imposta un alloggio sul preventivo prima di convertirlo");
    if (!confirm("Convertire questo preventivo in prenotazione confermata?")) return;
    setBusy(true);
    const [first, ...rest] = q.guest_name.trim().split(" ");
    const last = rest.join(" ") || "—";
    const { data: guest, error: gErr } = await supabase.from("guests").insert({
      first_name: first, last_name: last,
      email: q.guest_email, phone: q.guest_phone,
    }).select().single();
    if (gErr) { setBusy(false); return toast.error(gErr.message); }

    const code = `R-${Date.now().toString(36).toUpperCase()}`;
    const { data: res, error: rErr } = await supabase.from("reservations").insert({
      code,
      room_id: q.room_id,
      primary_guest_id: guest.id,
      check_in: q.check_in,
      check_out: q.check_out,
      adults: q.adults,
      children: q.children,
      status: "confirmed",
      channel: "direct",
      total_amount: q.total_amount,
      tourist_tax: q.tourist_tax,
      notes: q.notes ?? undefined,
    }).select().single();
    if (rErr) { setBusy(false); return toast.error(rErr.message); }

    await supabase.from("quotes").update({ status: "converted", converted_reservation_id: res.id }).eq("id", q.id);
    await qc.invalidateQueries();
    toast.success("Convertito in prenotazione");
    navigate({ to: "/reservations/$id", params: { id: res.id } });
  };

  const printQuote = () => {
    const w = window.open("", "_blank");
    if (!w) return;
    w.document.write(`
      <html><head><title>${q.code}</title>
      <style>
        body{font-family:system-ui;padding:40px;max-width:780px;margin:auto;color:#111}
        h1{margin:0 0 4px;font-size:22px}.muted{color:#666;font-size:13px}
        table{width:100%;border-collapse:collapse;margin:20px 0}
        th,td{text-align:left;padding:10px 8px;border-bottom:1px solid #eee;font-size:14px}
        .right{text-align:right}.total{font-size:18px;font-weight:bold}
      </style></head><body>
        <h1>${(prop as any)?.name ?? "DEA Central Room"}</h1>
        <div class="muted">${(prop as any)?.address ?? "Via Antonio Luise 18"} — ${(prop as any)?.city ?? "Torre del Greco"} ${(prop as any)?.zip ?? "80059"}</div>
        <hr style="margin:20px 0"/>
        <div style="display:flex;justify-content:space-between">
          <div>
            <div class="muted">Preventivo</div>
            <div style="font-weight:bold;font-size:18px">${q.code}</div>
            <div class="muted">Emesso il ${fmtDate(q.created_at)}</div>
            ${q.valid_until ? `<div class="muted">Valido fino al ${fmtDate(q.valid_until)}</div>` : ""}
          </div>
          <div style="text-align:right">
            <div class="muted">Cliente</div>
            <div style="font-weight:bold">${q.guest_name}</div>
            ${q.guest_email ? `<div class="muted">${q.guest_email}</div>` : ""}
            ${q.guest_phone ? `<div class="muted">${q.guest_phone}</div>` : ""}
          </div>
        </div>
        <table>
          <thead><tr><th>Descrizione</th><th class="right">Importo</th></tr></thead>
          <tbody>
            <tr><td>${(q as any).room?.name ?? "Alloggio"}<br/><span class="muted">${fmtDate(q.check_in)} → ${fmtDate(q.check_out)} • ${q.nights} notti • ${q.adults} adulti${q.children ? ` + ${q.children} bambini` : ""}</span></td><td class="right">${fmtMoney(Number(q.rate_per_night) * q.nights)}</td></tr>
            ${Number(q.discount) > 0 ? `<tr><td>Sconto</td><td class="right">−${fmtMoney(q.discount)}</td></tr>` : ""}
            <tr class="total"><td>Totale</td><td class="right">${fmtMoney(q.total_amount)}</td></tr>
          </tbody>
        </table>
        ${q.notes ? `<div style="margin-top:20px"><div class="muted">Note</div><div>${q.notes}</div></div>` : ""}
        <div class="muted" style="margin-top:16px;font-size:12px">Tassa di soggiorno esclusa dal totale.</div>
        <div class="muted" style="margin-top:40px;font-size:12px">Documento non fiscale. Preventivo soggetto a disponibilità al momento della conferma.</div>
        <script>window.print()</script>
      </body></html>`);
    w.document.close();
  };

  const sendEmail = async () => {
    if (!q.guest_email) return toast.error("Email del cliente mancante");
    setBusy(true);
    const lang = (q as any).language ?? "it";
    const propName = (prop as any)?.name ?? "DEA Central Room";
    const subject = lang === "en"
      ? `Quote ${q.code} — ${propName}`
      : `Preventivo ${q.code} — ${propName}`;
    const body = lang === "en"
      ? `Dear ${q.guest_name},\n\nplease find your quote below:\n\n• Stay: ${fmtDate(q.check_in)} → ${fmtDate(q.check_out)} (${q.nights} nights)\n• Guests: ${q.adults} adults${q.children ? ` + ${q.children} children` : ""}\n• Total: ${fmtMoney(q.total_amount)}\n• Tourist tax: excluded from the quoted total\n${q.valid_until ? `\nValid until ${fmtDate(q.valid_until)}.` : ""}\n\nKind regards,\n${propName}`
      : `Gentile ${q.guest_name},\n\nle inviamo il preventivo richiesto:\n\n• Soggiorno: ${fmtDate(q.check_in)} → ${fmtDate(q.check_out)} (${q.nights} notti)\n• Ospiti: ${q.adults} adulti${q.children ? ` + ${q.children} bambini` : ""}\n• Totale: ${fmtMoney(q.total_amount)}\n• Tassa di soggiorno: esclusa dal totale del preventivo\n${q.valid_until ? `\nValido fino al ${fmtDate(q.valid_until)}.` : ""}\n\nCordiali saluti,\n${propName}`;
    const html = brandedEmail({
      title: lang === "en" ? `Your quote ${q.code}` : `Il suo preventivo ${q.code}`,
      preheader: lang === "en" ? `Total ${fmtMoney(q.total_amount)} · ${q.nights} nights` : `Totale ${fmtMoney(q.total_amount)} · ${q.nights} notti`,
      body: textToHtml(body),
      ctaLabel: lang === "en" ? "Accept quote" : "Accetta il preventivo",
      ctaUrl: ACCEPT_QUOTE_URL,
      origin: window.location.origin,
    });
    try {
      await sendEmailFn({ data: { to: q.guest_email, subject, text: body, html } });
      toast.success("Email inviata");
      if (q.status === "draft") await setStatus("sent");
    } catch (e: any) {
      toast.error(e?.message ?? "Invio email fallito");
    } finally {
      setBusy(false);
    }
  };

  const quoteSummary = () =>
    `Preventivo ${q.code} — ${(prop as any)?.name ?? "DEA Central Room"}\n\n` +
    `• Soggiorno: ${fmtDate(q.check_in)} → ${fmtDate(q.check_out)} (${q.nights} notti)\n` +
    `• Ospiti: ${q.adults} adulti${q.children ? ` + ${q.children} bambini` : ""}\n` +
    `• Totale: ${fmtMoney(q.total_amount)}\n` +
    `• Tassa di soggiorno esclusa` +
    (q.valid_until ? `\n• Valido fino al ${fmtDate(q.valid_until)}` : "");

  const sendWhatsApp = () => {
    const phone = (q.guest_phone ?? "").replace(/[^\d+]/g, "");
    const text = encodeURIComponent(quoteSummary());
    const url = phone ? `https://wa.me/${phone.replace(/^\+/, "")}?text=${text}` : `https://wa.me/?text=${text}`;
    window.open(url, "_blank");
    if (q.status === "draft") void setStatus("sent");
  };

  const copySummary = async () => {
    try { await navigator.clipboard.writeText(quoteSummary()); toast.success("Copiato"); }
    catch { toast.error("Impossibile copiare"); }
  };

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="text-xs text-muted-foreground">Preventivo</div>
          <h2 className="text-xl font-bold">{q.code}</h2>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="outline" onClick={printQuote}><Printer className="mr-1 h-3.5 w-3.5" /> Stampa</Button>
          <Button size="sm" variant="outline" onClick={sendEmail}><Send className="mr-1 h-3.5 w-3.5" /> Invia email</Button>
          <Button size="sm" variant="outline" onClick={sendWhatsApp}><MessageCircle className="mr-1 h-3.5 w-3.5" /> WhatsApp</Button>
          <Button size="sm" variant="outline" onClick={copySummary}><Copy className="mr-1 h-3.5 w-3.5" /> Copia</Button>
          {q.status !== "accepted" && q.status !== "converted" && (
            <Button size="sm" variant="outline" disabled={busy} onClick={accept}><CheckCircle2 className="mr-1 h-3.5 w-3.5" /> Accetta</Button>
          )}
          {q.status !== "rejected" && q.status !== "converted" && (
            <Button size="sm" variant="outline" disabled={busy} onClick={reject}><XCircle className="mr-1 h-3.5 w-3.5" /> Rifiuta &amp; elimina</Button>
          )}
          {q.status !== "converted" && (
            <Button size="sm" disabled={busy} onClick={convert}><ArrowRight className="mr-1 h-3.5 w-3.5" /> Converti in prenotazione</Button>
          )}
        </div>
      </div>

      <div className="rounded-xl border border-border bg-card p-5 shadow-[var(--shadow-card)] space-y-3 text-sm">
        <div className="grid gap-3 md:grid-cols-2">
          <div><div className="text-xs text-muted-foreground">Cliente</div><div className="font-medium">{q.guest_name}</div><div className="text-muted-foreground">{q.guest_email || "—"} {q.guest_phone ? `• ${q.guest_phone}` : ""}</div></div>
          <div><div className="text-xs text-muted-foreground">Alloggio</div><div className="font-medium">{(q as any).room?.name ?? "—"}</div><div className="text-muted-foreground">{q.adults} adulti{q.children ? ` + ${q.children} bambini` : ""}</div></div>
          <div><div className="text-xs text-muted-foreground">Soggiorno</div><div className="font-medium">{fmtDate(q.check_in)} → {fmtDate(q.check_out)}</div><div className="text-muted-foreground">{q.nights} notti</div></div>
          <div><div className="text-xs text-muted-foreground">Validità</div><div className="font-medium">{q.valid_until ? fmtDate(q.valid_until) : "—"}</div><div className="text-muted-foreground">Stato: {q.status}</div></div>
        </div>
        <div className="rounded-lg bg-muted/30 p-4">
          <div className="flex justify-between"><span>{q.nights} × {fmtMoney(q.rate_per_night)}</span><span>{fmtMoney(Number(q.rate_per_night) * q.nights)}</span></div>
          {Number(q.discount) > 0 && <div className="flex justify-between text-muted-foreground"><span>Sconto</span><span>−{fmtMoney(q.discount)}</span></div>}
          <div className="mt-2 flex justify-between border-t border-border pt-2 text-lg font-bold"><span>Totale</span><span>{fmtMoney(q.total_amount)}</span></div>
          <div className="mt-2 text-xs text-muted-foreground">Tassa di soggiorno esclusa dal totale.</div>
        </div>
        {q.notes && <div><div className="text-xs text-muted-foreground">Note</div><div className="whitespace-pre-wrap">{q.notes}</div></div>}
        {q.converted_reservation_id && (
          <div className="rounded-md border border-success/30 bg-success/5 p-3 text-sm">✓ Convertito in prenotazione.</div>
        )}
      </div>

      <Dialog open={acceptDialog} onOpenChange={setAcceptDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Preventivo accettato</DialogTitle>
            <DialogDescription>Vuoi continuare creando la prenotazione confermata con questi dati?</DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setAcceptDialog(false)}>Più tardi</Button>
            <Button onClick={continueToReservation}>Crea prenotazione</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}