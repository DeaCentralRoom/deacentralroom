import { useState, useEffect } from "react";
import { useNavigate } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { roomsQuery, guestsQuery, taxConfigQuery } from "@/lib/queries";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import { nightsBetween, fmtMoney } from "@/lib/date-utils";

export function ReservationForm({ initial, onSaved }: { initial?: any; onSaved?: (id: string) => void }) {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { data: rooms = [] } = useQuery(roomsQuery);
  const { data: guests = [] } = useQuery(guestsQuery);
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
    notes: initial?.notes ?? "",
    internal_notes: initial?.internal_notes ?? "",
  });

  // New guest inline
  const [newGuest, setNewGuest] = useState({ first_name: "", last_name: "", email: "", phone: "" });
  const [showNewGuest, setShowNewGuest] = useState(false);

  useEffect(() => {
    if (rooms.length && !form.room_id) setForm((f) => ({ ...f, room_id: rooms[0].id }));
  }, [rooms]);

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
      if (showNewGuest && newGuest.first_name && newGuest.last_name) {
        const { data, error } = await supabase.from("guests").insert(newGuest).select().single();
        if (error) throw error;
        guestId = data.id;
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
          <Field label="Alloggio">
            <select required value={form.room_id} onChange={(e) => set("room_id", e.target.value)} className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm">
              {rooms.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
            </select>
          </Field>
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
          <Field label="Adulti"><Input type="number" min={1} value={form.adults} onChange={(e) => set("adults", Number(e.target.value))} /></Field>
          <Field label="Bambini"><Input type="number" min={0} value={form.children} onChange={(e) => set("children", Number(e.target.value))} /></Field>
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
        <div className="mb-3 flex items-center justify-between">
          <h3 className="text-sm font-semibold">Ospite principale</h3>
          <button type="button" onClick={() => setShowNewGuest((v) => !v)} className="text-xs font-medium text-primary hover:underline">
            {showNewGuest ? "Scegli esistente" : "+ Nuovo ospite"}
          </button>
        </div>
        {showNewGuest ? (
          <div className="grid gap-3 md:grid-cols-2">
            <Field label="Nome"><Input value={newGuest.first_name} onChange={(e) => setNewGuest({ ...newGuest, first_name: e.target.value })} required /></Field>
            <Field label="Cognome"><Input value={newGuest.last_name} onChange={(e) => setNewGuest({ ...newGuest, last_name: e.target.value })} required /></Field>
            <Field label="Email"><Input type="email" value={newGuest.email} onChange={(e) => setNewGuest({ ...newGuest, email: e.target.value })} /></Field>
            <Field label="Telefono"><Input value={newGuest.phone} onChange={(e) => setNewGuest({ ...newGuest, phone: e.target.value })} /></Field>
            <p className="md:col-span-2 text-xs text-muted-foreground">Potrai completare i dati documento dopo per la comunicazione Alloggiati Web.</p>
          </div>
        ) : (
          <select value={form.primary_guest_id} onChange={(e) => set("primary_guest_id", e.target.value)} className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm">
            <option value="">— Seleziona —</option>
            {guests.map((g) => <option key={g.id} value={g.id}>{g.last_name} {g.first_name}</option>)}
          </select>
        )}
      </div>

      <div className="rounded-xl border border-border bg-card p-5 shadow-[var(--shadow-card)]">
        <h3 className="mb-4 text-sm font-semibold">Importi</h3>
        <div className="grid gap-4 md:grid-cols-3">
          <Field label="Totale soggiorno (€)"><Input type="number" step="0.01" value={form.total_amount} onChange={(e) => set("total_amount", Number(e.target.value))} /></Field>
          <Field label="Commissione canale (€)"><Input type="number" step="0.01" value={form.commission} onChange={(e) => set("commission", Number(e.target.value))} /></Field>
          <Field label="Tassa di soggiorno (€)"><Input type="number" step="0.01" value={form.tourist_tax} onChange={(e) => set("tourist_tax", Number(e.target.value))} /></Field>
        </div>
        <p className="mt-2 text-xs text-muted-foreground">Netto stimato: <strong>{fmtMoney(Number(form.total_amount) - Number(form.commission))}</strong></p>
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