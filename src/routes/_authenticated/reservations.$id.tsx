import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { ReservationForm } from "@/components/ReservationForm";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import { useState } from "react";
import { fmtMoney, fmtDateShort, nightsBetween } from "@/lib/date-utils";
import { ArrowLeft, Trash2, Printer, Mail } from "lucide-react";
import { openReceipt } from "@/lib/receipt";
import { useSuspenseQuery } from "@tanstack/react-query";
import { propertyQuery } from "@/lib/queries";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Users, FileText } from "lucide-react";
import { useServerFn } from "@tanstack/react-start";
import { alloggiatiSendFn } from "@/lib/alloggiati/alloggiati.functions";
import { buildSchedineForReservation } from "@/lib/alloggiati/record";
import { ITALY_STATO_CODE } from "@/components/AlloggiatiCodePicker";
import { sendEmailFn } from "@/lib/email.functions";
import { brandedEmail, textToHtml } from "@/lib/email-branded";

export const Route = createFileRoute("/_authenticated/reservations/$id")({
  component: ReservationDetail,
});

function ReservationDetail() {
  const { id } = Route.useParams();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [editing, setEditing] = useState(false);
  const { data: property } = useSuspenseQuery(propertyQuery);
  const [guestsOpen, setGuestsOpen] = useState(false);
  const [alloggiatiBusy, setAlloggiatiBusy] = useState(false);
  const [emailBusy, setEmailBusy] = useState(false);
  const sendAlloggiati = useServerFn(alloggiatiSendFn);

  const { data: r, isLoading } = useQuery({
    queryKey: ["reservation", id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("reservations")
        .select("*, room:rooms(*), primary_guest:guests!reservations_primary_guest_id_fkey(*)")
        .eq("id", id)
        .single();
      if (error) throw error;
      return data;
    },
  });

  const { data: payments = [] } = useQuery({
    queryKey: ["payments", id],
    queryFn: async () => {
      const { data, error } = await supabase.from("payments").select("*").eq("reservation_id", id).order("paid_at", { ascending: false });
      if (error) throw error;
      return data ?? [];
    },
  });

  const { data: stayGuests = [] } = useQuery({
    queryKey: ["reservation_guests", id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("reservation_guests")
        .select("*, guest:guests(*)")
        .eq("reservation_id", id);
      if (error) throw error;
      return data ?? [];
    },
  });

  const [pay, setPay] = useState({ amount: "", method: "cash" });

  if (isLoading || !r) return <div className="text-muted-foreground">Caricamento…</div>;

  if (editing) {
    return (
      <div className="mx-auto max-w-4xl space-y-4">
        <button onClick={() => setEditing(false)} className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="h-4 w-4" /> Annulla</button>
        <h2 className="text-xl font-semibold">Modifica {r.code}</h2>
        <ReservationForm initial={r} onSaved={() => setEditing(false)} />
      </div>
    );
  }

  const totalPaid = payments.reduce((s, p) => s + Number(p.amount), 0);
  const balance = Number(r.total_amount) + Number(r.tourist_tax) - totalPaid;

  const addPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    const amount = Number(pay.amount);
    if (!amount) return;
    const { error } = await supabase.from("payments").insert({ reservation_id: id, amount, method: pay.method });
    if (error) return toast.error(error.message);
    const { error: paidError } = await supabase.from("reservations").update({ paid_amount: totalPaid + amount }).eq("id", id);
    if (paidError) toast.error(paidError.message);
    setPay({ amount: "", method: "cash" });
    await qc.invalidateQueries({ queryKey: ["payments", id] });
    await qc.invalidateQueries({ queryKey: ["payments"] });
    toast.success("Pagamento registrato");
  };

  const setStatus = async (status: string) => {
    const { error } = await supabase.from("reservations").update({ status }).eq("id", id);
    if (error) return toast.error(error.message);
    await qc.invalidateQueries({ queryKey: ["reservation", id] });
    await qc.invalidateQueries({ queryKey: ["reservations"] });
    toast.success("Stato aggiornato");
  };

  const deleteReservation = async () => {
    if (!confirm("Eliminare definitivamente la prenotazione?")) return;
    const { error } = await supabase.from("reservations").delete().eq("id", id);
    if (error) return toast.error(error.message);
    await qc.invalidateQueries({ queryKey: ["reservations"] });
    toast.success("Eliminata");
    navigate({ to: "/reservations" });
  };

  const trasmettiAlloggiati = async () => {
    if (alloggiatiBusy) return;
    if (stayGuests.length === 0) return toast.error("Nessun ospite registrato: esegui prima il check-in");
    const list: any[] = [];
    if (r.primary_guest) list.push({ guest: r.primary_guest, primary: true });
    for (const rg of stayGuests) {
      if (rg.guest_id === r.primary_guest_id) continue;
      if (rg.guest) list.push({ guest: rg.guest, primary: false });
    }
    const built = buildSchedineForReservation({
      checkIn: r.check_in,
      permanenza: nightsBetween(r.check_in, r.check_out),
      guests: list.map(({ guest, primary }) => ({
        isPrimary: primary,
        last_name: guest.last_name ?? "",
        first_name: guest.first_name ?? "",
        gender: (guest.gender as any) ?? "M",
        birth_date: guest.birth_date ?? "",
        birth_province: guest.birth_province || (guest.birth_country === ITALY_STATO_CODE ? "" : "EE"),
        birth_place_code: guest.birth_country === ITALY_STATO_CODE ? (guest.birth_place ?? "") : (guest.birth_country ?? ""),
        citizenship_code: guest.citizenship ?? "",
        document_type: guest.document_type,
        document_number: guest.document_number,
        document_issue_code: guest.document_issue_country === ITALY_STATO_CODE
          ? (guest.document_issue_place ?? "")
          : (guest.document_issue_country ?? ""),
      })),
    });
    if (built.issues.length) {
      return toast.error(`Dati incompleti per ${built.issues.length} ospite/i. Apri la pagina Alloggiati Web per vedere gli errori.`);
    }
    setAlloggiatiBusy(true);
    try {
      const res = await sendAlloggiati({ data: { reservationId: r.id, schedine: built.rows, dryRun: false } });
      if (res.ok) {
        toast.success("Schedine trasmesse al portale Alloggiati Web");
        qc.invalidateQueries({ queryKey: ["reservation", id] });
      } else {
        toast.error(`Errore portale: ${res.erroreDettaglio ?? "verifica i dati"}`);
      }
    } catch (e: any) {
      toast.error(e?.message ?? "Trasmissione fallita");
    } finally {
      setAlloggiatiBusy(false);
    }
  };

  // Email di conferma inviata dal gestionale (Brevo), stesso mittente dei preventivi
  const sendConfirmationEmail = async () => {
    const g = r.primary_guest!;
    setEmailBusy(true);
    const body =
      `Gentile ${g.first_name},\n\nle confermiamo la sua prenotazione presso DEA Central Room — Holidays Home.\n\n` +
      `Codice: ${r.code}\nCheck-in: ${fmtDateShort(r.check_in)} (dalle 14:00)\nCheck-out: ${fmtDateShort(r.check_out)} (entro le 10:00)\n` +
      `Notti: ${nightsBetween(r.check_in, r.check_out)}\nOspiti: ${r.adults} adulti${r.children ? ` + ${r.children} bambini` : ""}\n` +
      `Totale: ${fmtMoney(Number(r.total_amount))}\n\n` +
      `Indirizzo: Via Antonio Luise 18, 80059 Torre del Greco (NA)\n\nA presto!\nDEA Central Room`;
    const html = brandedEmail({
      title: `Conferma prenotazione ${r.code}`,
      preheader: `Check-in ${fmtDateShort(r.check_in)} · ${nightsBetween(r.check_in, r.check_out)} notti`,
      body: textToHtml(body),
      origin: window.location.origin,
    });
    try {
      await sendEmailFn({ data: { to: g.email, subject: `Conferma prenotazione ${r.code} — DEA Central Room`, text: body, html } });
      toast.success("Email di conferma inviata");
    } catch (e: any) {
      toast.error(e?.message ?? "Invio email fallito");
    } finally {
      setEmailBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-4xl space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link to="/reservations" className="text-sm text-muted-foreground hover:text-foreground">← Prenotazioni</Link>
          <h2 className="text-xl font-semibold">{r.code}</h2>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => setEditing(true)}>Modifica</Button>
          <Button variant="outline" onClick={() => setGuestsOpen(true)} title="Vedi ospiti del soggiorno">
            <Users className="h-4 w-4" />
          </Button>
          <Button variant="outline" onClick={() => openReceipt(r, payments, property)}><Printer className="h-4 w-4" /></Button>
          <Button variant="outline" onClick={trasmettiAlloggiati} disabled={alloggiatiBusy} title="Trasmetti ad Alloggiati Web">
            <FileText className="h-4 w-4" />
          </Button>
          {r.primary_guest?.email && r.primary_guest && (
            <Button
              variant="outline"
              title="Invia email di conferma"
              disabled={emailBusy}
              onClick={sendConfirmationEmail}
            ><Mail className="h-4 w-4" /></Button>
          )}
          <Button variant="outline" onClick={deleteReservation}><Trash2 className="h-4 w-4" /></Button>
        </div>
      </div>

      <Dialog open={guestsOpen} onOpenChange={setGuestsOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Ospiti del soggiorno</DialogTitle>
          </DialogHeader>
          {stayGuests.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">
              Nessun ospite registrato. Effettua il check-in dalla dashboard per aggiungerli.
            </p>
          ) : (
            <div className="divide-y divide-border">
              {stayGuests.map((rg: any) => (
                <div key={rg.id} className="grid grid-cols-2 gap-2 py-3 text-sm md:grid-cols-3">
                  <div className="md:col-span-1">
                    <div className="font-medium">{rg.guest?.last_name} {rg.guest?.first_name}</div>
                    <div className="text-xs text-muted-foreground">{rg.guest_type}</div>
                  </div>
                  <div className="text-xs text-muted-foreground">
                    Nato il {rg.guest?.birth_date ? fmtDateShort(rg.guest.birth_date) : "—"}<br/>
                    {rg.guest?.birth_place || "—"} ({rg.guest?.birth_country || "—"})
                  </div>
                  <div className="text-xs text-muted-foreground">
                    {rg.guest?.document_type}: {rg.guest?.document_number || "—"}<br/>
                    Cittadinanza: {rg.guest?.citizenship || "—"}
                  </div>
                </div>
              ))}
            </div>
          )}
          <p className="mt-2 text-xs text-muted-foreground">Gli ospiti vengono rimossi automaticamente dopo il check-out.</p>
        </DialogContent>
      </Dialog>

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="rounded-xl border border-border bg-card p-5 shadow-[var(--shadow-card)] lg:col-span-2">
          <div className="grid gap-4 sm:grid-cols-2">
            <Info label="Ospite" value={r.primary_guest ? `${r.primary_guest.first_name} ${r.primary_guest.last_name}` : "—"} />
            <Info label="Alloggio" value={r.room?.name ?? "—"} />
            <Info label="Check-in" value={fmtDateShort(r.check_in)} />
            <Info label="Check-out" value={fmtDateShort(r.check_out)} />
            <Info label="Notti" value={String(nightsBetween(r.check_in, r.check_out))} />
            <Info label="Persone" value={`${r.adults} adulti${r.children ? ` · ${r.children} bambini` : ""}`} />
            <Info label="Canale" value={r.channel} />
            <Info label="Riferimento" value={r.channel_reference || "—"} />
          </div>
          {(r.notes || r.internal_notes) && (
            <div className="mt-4 space-y-2 border-t border-border pt-4">
              {r.notes && <Info label="Note ospite" value={r.notes} />}
              {r.internal_notes && <Info label="Note interne" value={r.internal_notes} />}
            </div>
          )}
          <div className="mt-4 flex flex-wrap gap-2 border-t border-border pt-4">
            <Button size="sm" variant="outline" onClick={() => setStatus("confirmed")}>Conferma</Button>
            <Button size="sm" variant="outline" onClick={() => setStatus("checked_in")}>Check-in</Button>
            <Button size="sm" variant="outline" onClick={() => setStatus("checked_out")}>Check-out</Button>
            <Button size="sm" variant="outline" onClick={() => setStatus("cancelled")}>Annulla</Button>
          </div>
        </div>

        <div className="space-y-4">
          <div className="rounded-xl border border-border bg-card p-5 shadow-[var(--shadow-card)]">
            <h3 className="mb-3 text-sm font-semibold">Riepilogo economico</h3>
            <Row label="Soggiorno" value={fmtMoney(r.total_amount)} />
            <Row label="Tassa soggiorno" value={fmtMoney(r.tourist_tax)} />
            <Row label="Commissione" value={`- ${fmtMoney(r.commission)}`} />
            <div className="my-2 h-px bg-border" />
            <Row label="Incassato" value={fmtMoney(totalPaid)} />
            <Row label="Saldo" value={fmtMoney(balance)} bold tone={balance > 0 ? "text-warning" : "text-success"} />
          </div>

          <div className="rounded-xl border border-border bg-card p-5 shadow-[var(--shadow-card)]">
            <h3 className="mb-3 text-sm font-semibold">Aggiungi pagamento</h3>
            <form onSubmit={addPayment} className="space-y-2">
              <Input type="number" step="0.01" placeholder="Importo €" value={pay.amount} onChange={(e) => setPay({ ...pay, amount: e.target.value })} required />
              <select value={pay.method} onChange={(e) => setPay({ ...pay, method: e.target.value })} className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm">
                <option value="cash">Contanti</option>
                <option value="card">Carta</option>
                <option value="transfer">Bonifico</option>
                <option value="pos">POS</option>
                <option value="online">Online</option>
              </select>
              <Button type="submit" size="sm" className="w-full">Registra</Button>
            </form>
            {payments.length > 0 && (
              <ul className="mt-3 space-y-1 text-xs">
                {payments.map((p) => (
                  <li key={p.id} className="flex justify-between text-muted-foreground">
                    <span>{fmtDateShort(p.paid_at)} · {p.method}</span>
                    <span className="font-semibold text-foreground">{fmtMoney(p.amount)}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function Info({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <div className="text-xs uppercase tracking-wide text-muted-foreground">{label}</div>
      <div className="text-sm font-medium">{value}</div>
    </div>
  );
}
function Row({ label, value, bold, tone }: { label: string; value: string; bold?: boolean; tone?: string }) {
  return (
    <div className="flex justify-between py-1 text-sm">
      <span className="text-muted-foreground">{label}</span>
      <span className={`${bold ? "font-bold" : ""} ${tone ?? ""}`}>{value}</span>
    </div>
  );
}