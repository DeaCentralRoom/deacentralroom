import { useState, useEffect } from "react";
import { useNavigate } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { roomsQuery, taxConfigQuery } from "@/lib/queries";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import { nightsBetween, fmtMoney } from "@/lib/date-utils";
import { NumberStepper } from "@/components/NumberStepper";
import { computeStayPrice } from "@/lib/pricing";

export function ReservationForm({ initial, onSaved }: { initial?: any; onSaved?: (id: string) => void }) {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { data: rooms = [] } = useQuery(roomsQuery);
  const { data: taxCfg } = useQuery(taxConfigQuery);

  const [form, setForm] = useState({
    room_id: initial?.room_id ?? "",
    primary_guest_id: initial?.primary_guest_id ?? "",
    check_in: initial?.check_in ?? "",
    check_out: initial?.check_out ?? "",
    adults: initial?.adults ?? 1,
    children: initial?.children ?? 0,
    status: initial?.status ?? "confirmed",
    channel: initial?.channel ?? "direct",
    channel_reference: initial?.channel_reference ?? "",
    total_amount: initial?.total_amount ?? 0,
    commission: initial?.commission ?? 0,
    tourist_tax: initial?.tourist_tax ?? 0,
    language: initial?.language ?? "it",
    notes: initial?.notes ?? "",
    internal_notes: initial?.internal_notes ?? "",
  });

  // Ospite inline (sempre, l'anagrafica viene cancellata dopo il check-out)
  const [newGuest, setNewGuest] = useState({
    first_name: initial?.guest_first_name ?? initial?.primary_guest?.first_name ?? "",
    last_name: initial?.guest_last_name ?? initial?.primary_guest?.last_name ?? "",
    email: initial?.guest_email ?? initial?.primary_guest?.email ?? "",
    phone: initial?.guest_phone ?? initial?.primary_guest?.phone ?? "",
  });
  const editingExisting = !!initial?.id;

  useEffect(() => {
    if (rooms.length && !form.room_id) setForm((f) => ({ ...f, room_id: rooms[0].id }));
  }, [rooms]);

  // Calcolo prezzo automatico quando cambiano le date (se l'utente non l'ha già impostato manualmente)
  // Se total_amount è già impostato (es. da preventivo), parti in manuale per non sovrascrivere.
  const [autoPrice, setAutoPrice] = useState(!(initial?.total_amount));
  useEffect(() => {
    if (!autoPrice) return;
    if (!form.check_in || !form.check_out) return;
    if (nightsBetween(form.check_in, form.check_out) <= 0) return;
    const guests = Number(form.adults || 0) + Number(form.children || 0);
    computeStayPrice(form.check_in, form.check_out, guests).then(({ total }) => {
      setForm((f) => ({ ...f, total_amount: Number(total.toFixed(2)) }));
    }).catch(() => {});
  }, [form.check_in, form.check_out, form.adults, form.children, autoPrice]);

  // Auto tourist tax
  useEffect(() => {
    if (!taxCfg || !form.check_in || !form.check_out || !form.adults) return;
    const n = Math.min(nightsBetween(form.check_in, form.check_out), Number(taxCfg.max_nights));
    const tax = Math.max(0, n) * Number(form.adults) * Number(taxCfg.amount_per_person);
    setForm((f) => ({ ...f, tourist_tax: tax }));
  }, [form.check_in, form.check_out, form.adults, taxCfg]);

  const [loading, setLoading] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      let guestId = form.primary_guest_id;
      // Quando si modifica una prenotazione esistente: aggiorna i dati dell'ospite collegato.
      // Altrimenti crea un nuovo ospite inline (gli ospiti vengono ripuliti dopo il check-out).
      if (editingExisting && guestId) {
        const { error: guestError } = await supabase.from("guests").update(newGuest).eq("id", guestId);
        if (guestError) throw guestError;
      } else if (newGuest.first_name && newGuest.last_name) {
        const { data, error } = await supabase.from("guests").insert(newGuest).select().single();
        if (error) throw error;
        guestId = data.id;
      } else {
        toast.error("Inserisci nome e cognome dell'ospite");
        setLoading(false);
        return;
      }
      const payload = { ...form, primary_guest_id: guestId || null };
      if (initial?.id) {
        const { error } = await supabase.from("reservations").update(payload).eq("id", initial.id);
        if (error) throw error;
        toast.success("Prenotazione aggiornata");
        await qc.invalidateQueries({ queryKey: ["reservations"] });
        onSaved?.(initial.id);
      } else {
        const { data, error } = await supabase.from("reservations").insert(payload).select().single();
        if (error) throw error;
        // Create housekeeping task on checkout
        await supabase.from("housekeeping_tasks").insert({
          room_id: data.room_id,
          reservation_id: data.id,
          task_date: data.check_out,
          task_type: "checkout_cleaning",
        });
        toast.success("Prenotazione creata");
        await qc.invalidateQueries({ queryKey: ["reservations"] });
        navigate({ to: "/reservations/$id", params: { id: data.id } });
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Errore");
    } finally {
      setLoading(false);
    }
  };

  const set = (k: keyof typeof form, v: any) => setForm((f) => ({ ...f, [k]: v }));

  return (
    <form onSubmit={submit} className="space-y-6">
      <div className="rounded-xl border border-border bg-card p-5 shadow-[var(--shadow-card)]">
        <h3 className="mb-4 text-sm font-semibold">Dati prenotazione</h3>
        <div className="grid gap-4 md:grid-cols-2">
          <Field label="Canale">
            <select value={form.channel} onChange={(e) => set("channel", e.target.value)} className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm">
              <option value="direct">Diretto</option>
              <option value="booking">Booking.com</option>
              <option value="airbnb">Airbnb</option>
              <option value="expedia">Expedia</option>
              <option value="other">Altro</option>
            </select>
          </Field>
          <Field label="Check-in"><Input type="date" required value={form.check_in} onChange={(e) => set("check_in", e.target.value)} /></Field>
          <Field label="Check-out"><Input type="date" required value={form.check_out} onChange={(e) => set("check_out", e.target.value)} /></Field>
          <Field label="Adulti"><NumberStepper value={form.adults} onChange={(v) => set("adults", v)} min={1} max={10} /></Field>
          <Field label="Bambini"><NumberStepper value={form.children} onChange={(v) => set("children", v)} min={0} max={10} /></Field>
          <Field label="Lingua cliente">
            <select value={form.language} onChange={(e) => set("language", e.target.value)} className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm">
              <option value="it">Italiano</option>
              <option value="en">Inglese</option>
            </select>
          </Field>
          <Field label="Riferimento canale (es. ID Booking)"><Input value={form.channel_reference} onChange={(e) => set("channel_reference", e.target.value)} /></Field>
          <Field label="Stato">
            <select value={form.status} onChange={(e) => set("status", e.target.value)} className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm">
              <option value="pending">In attesa</option>
              <option value="confirmed">Confermata</option>
              <option value="checked_in">Check-in effettuato</option>
              <option value="checked_out">Check-out effettuato</option>
              <option value="cancelled">Annullata</option>
              <option value="no_show">No-show</option>
            </select>
          </Field>
        </div>
        {form.check_in && form.check_out && (
          <p className="mt-3 text-xs text-muted-foreground">
            Soggiorno di <strong>{nightsBetween(form.check_in, form.check_out)}</strong> notti
          </p>
        )}
      </div>

      <div className="rounded-xl border border-border bg-card p-5 shadow-[var(--shadow-card)]">
        <h3 className="mb-3 text-sm font-semibold">Ospite principale</h3>
        <div className="grid gap-3 md:grid-cols-2">
          <Field label="Nome *"><Input value={newGuest.first_name} onChange={(e) => setNewGuest({ ...newGuest, first_name: e.target.value })} required /></Field>
          <Field label="Cognome *"><Input value={newGuest.last_name} onChange={(e) => setNewGuest({ ...newGuest, last_name: e.target.value })} required /></Field>
          <Field label="Email"><Input type="email" value={newGuest.email} onChange={(e) => setNewGuest({ ...newGuest, email: e.target.value })} /></Field>
          <Field label="Telefono"><Input value={newGuest.phone} onChange={(e) => setNewGuest({ ...newGuest, phone: e.target.value })} /></Field>
          <p className="md:col-span-2 text-xs text-muted-foreground">I dati completi (documento, nascita) verranno raccolti al check-in. Gli ospiti vengono rimossi automaticamente dopo il check-out.</p>
        </div>
      </div>

      <div className="rounded-xl border border-border bg-card p-5 shadow-[var(--shadow-card)]">
        <h3 className="mb-4 text-sm font-semibold">Importi</h3>
        <div className="grid gap-4 md:grid-cols-3">
          <Field label="Totale soggiorno (€)">
            <div className="flex items-center gap-2">
              <Input type="number" step="0.01" value={form.total_amount} onChange={(e) => { setAutoPrice(false); set("total_amount", Number(e.target.value)); }} />
              {!autoPrice && <button type="button" className="text-[11px] text-primary underline" onClick={() => setAutoPrice(true)}>Auto</button>}
            </div>
          </Field>
          <Field label="Commissione canale (€)"><Input type="number" step="0.01" value={form.commission} onChange={(e) => set("commission", Number(e.target.value))} /></Field>
          <Field label="Tassa di soggiorno (solo gestore, €)"><Input type="number" step="0.01" value={form.tourist_tax} onChange={(e) => set("tourist_tax", Number(e.target.value))} /></Field>
        </div>
        <p className="mt-2 text-xs text-muted-foreground">Netto stimato: <strong>{fmtMoney(Number(form.total_amount) - Number(form.commission))}</strong> · Tassa di soggiorno separata, €2 a persona/notte (minori di 16 anni esenti).</p>
      </div>

      <div className="rounded-xl border border-border bg-card p-5 shadow-[var(--shadow-card)]">
        <h3 className="mb-4 text-sm font-semibold">Note</h3>
        <div className="grid gap-4 md:grid-cols-2">
          <Field label="Note ospite (visibili)"><Textarea value={form.notes} onChange={(e) => set("notes", e.target.value)} rows={3} /></Field>
          <Field label="Note interne"><Textarea value={form.internal_notes} onChange={(e) => set("internal_notes", e.target.value)} rows={3} /></Field>
        </div>
      </div>

      <div className="flex justify-end gap-2">
        <Button type="button" variant="outline" onClick={() => history.back()}>Annulla</Button>
        <Button type="submit" disabled={loading}>{loading ? "Salvataggio…" : initial?.id ? "Salva modifiche" : "Crea prenotazione"}</Button>
      </div>
    </form>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <Label className="text-xs font-medium">{label}</Label>
      {children}
    </div>
  );
}