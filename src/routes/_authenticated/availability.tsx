import { createFileRoute } from "@tanstack/react-router";
import { useSuspenseQuery, useQueryClient } from "@tanstack/react-query";
import { ratePlansQuery, roomsQuery, appSettingsQuery } from "@/lib/queries";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useState } from "react";
import { toast } from "sonner";
import { fmtDateShort, fmtMoney, toISODate, addDays } from "@/lib/date-utils";
import { Trash2, Plus, Info, Pencil, Save } from "lucide-react";

export const Route = createFileRoute("/_authenticated/availability")({
  loader: ({ context }) => {
    void context.queryClient.ensureQueryData(ratePlansQuery);
    void context.queryClient.ensureQueryData(roomsQuery);
    void context.queryClient.ensureQueryData(appSettingsQuery);
  },
  component: AvailabilityPage,
});

function AvailabilityPage() {
  const { data: plans } = useSuspenseQuery(ratePlansQuery);
  const { data: rooms } = useSuspenseQuery(roomsQuery);
  const { data: settings } = useSuspenseQuery(appSettingsQuery);
  const qc = useQueryClient();
  const room = rooms[0];
  const defaultPrice = Number(settings.default_price_per_night ?? 80);

  const today = new Date();
  const [form, setForm] = useState({
    name: "",
    start_date: toISODate(today),
    end_date: toISODate(addDays(today, 7)),
    price: defaultPrice,
    min_stay: 1,
  });

  const [editingId, setEditingId] = useState<string | null>(null);

  const add = async () => {
    if (!form.name) return toast.error("Nome periodo richiesto");
    if (form.end_date <= form.start_date) return toast.error("Le date sono incoerenti");
    const { error } = editingId
      ? await supabase.from("rate_plans").update({ ...form }).eq("id", editingId)
      : await supabase.from("rate_plans").insert({ room_id: room?.id, ...form });
    if (error) return toast.error(error.message);
    await qc.invalidateQueries({ queryKey: ["rate_plans"] });
    toast.success(editingId ? "Periodo aggiornato" : "Periodo creato");
    setEditingId(null);
    setForm((f) => ({ ...f, name: "" }));
  };

  const edit = (p: any) => {
    setEditingId(p.id);
    setForm({ name: p.name, start_date: p.start_date, end_date: p.end_date, price: Number(p.price), min_stay: p.min_stay ?? 1 });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const cancelEdit = () => {
    setEditingId(null);
    setForm((f) => ({ ...f, name: "" }));
  };

  const remove = async (id: string) => {
    if (!confirm("Eliminare questo periodo?")) return;
    await supabase.from("rate_plans").delete().eq("id", id);
    await qc.invalidateQueries({ queryKey: ["rate_plans"] });
  };

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-border bg-card p-5 shadow-[var(--shadow-card)]">
        <h2 className="mb-1 text-base font-semibold">Disponibilità &amp; Tariffe</h2>
        <p className="mb-4 text-sm text-muted-foreground">
          Crea periodi con prezzi specifici (es. alta stagione, ponti, festività).
          Quando crei una prenotazione o un preventivo il prezzo si calcola automaticamente.
          Le date occupate da prenotazioni o sincronizzate da Booking/Airbnb risultano già indisponibili sul calendario in Dashboard.
        </p>
        <div className="rounded-md border border-primary/20 bg-primary/5 p-3 text-xs text-muted-foreground flex items-start gap-2">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
          <span>La disponibilità si sincronizza con Booking/Airbnb via iCal (sezione Sync iCal). I prezzi su OTA si gestiscono ancora dai rispettivi portali finché non colleghi un Channel Manager.</span>
        </div>

        <div className="mt-4 grid gap-3 md:grid-cols-5">
          <div className="md:col-span-2"><Label className="text-xs">Nome periodo</Label><Input placeholder="es. Alta stagione" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
          <div><Label className="text-xs">Dal</Label><Input type="date" value={form.start_date} onChange={(e) => setForm({ ...form, start_date: e.target.value })} /></div>
          <div><Label className="text-xs">Al</Label><Input type="date" value={form.end_date} onChange={(e) => setForm({ ...form, end_date: e.target.value })} /></div>
          <div><Label className="text-xs">€/notte</Label><Input type="number" step="0.01" value={form.price} onChange={(e) => setForm({ ...form, price: Number(e.target.value) })} /></div>
        </div>
        <div className="mt-3 flex justify-end gap-2">
          {editingId && <Button variant="outline" onClick={cancelEdit}>Annulla</Button>}
          <Button onClick={add}>{editingId ? <><Save className="mr-1 h-4 w-4" /> Salva modifiche</> : <><Plus className="mr-1 h-4 w-4" /> Aggiungi periodo</>}</Button>
        </div>
      </div>

      <div className="rounded-xl border border-border bg-card p-5 shadow-[var(--shadow-card)]">
        <h3 className="mb-3 text-sm font-semibold">Periodi configurati</h3>
        {plans.length === 0 ? (
          <p className="text-sm text-muted-foreground">Nessun periodo. Si usa il prezzo base di {fmtMoney(defaultPrice)}/notte (modificabile in Impostazioni).</p>
        ) : (
          <div className="divide-y divide-border">
            {plans.map((p) => (
              <div key={p.id} className="flex items-center justify-between py-3 text-sm">
                <div>
                  <div className="font-medium">{p.name}</div>
                  <div className="text-xs text-muted-foreground">{fmtDateShort(p.start_date)} → {fmtDateShort(p.end_date)} · min {p.min_stay} notti</div>
                </div>
                <div className="flex items-center gap-3">
                  <span className="font-semibold">{fmtMoney(p.price)}</span>
                  <Button size="icon" variant="ghost" aria-label="Modifica periodo" onClick={() => edit(p)}><Pencil className="h-4 w-4" /></Button>
                  <Button size="icon" variant="ghost" aria-label="Elimina periodo" onClick={() => remove(p.id)}><Trash2 className="h-4 w-4 text-destructive" /></Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}