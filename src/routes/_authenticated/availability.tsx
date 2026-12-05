import { createFileRoute } from "@tanstack/react-router";
import { useSuspenseQuery, useQueryClient } from "@tanstack/react-query";
import { ratePlansQuery, roomsQuery, appSettingsQuery } from "@/lib/queries";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useEffect, useState } from "react";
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

const GUEST_COUNTS = [4, 3, 2, 1];

function AvailabilityPage() {
  const { data: plans } = useSuspenseQuery(ratePlansQuery);
  const { data: rooms } = useSuspenseQuery(roomsQuery);
  const { data: settings } = useSuspenseQuery(appSettingsQuery);
  const qc = useQueryClient();
  const room = rooms[0];
  const defaultPrice = Number(settings.default_price_per_night ?? 80);

  const [form, setForm] = useState({
    name: "",
    start_date: toISODate(new Date()),
    end_date: toISODate(addDays(new Date(), 7)),
    price: defaultPrice,
    min_stay: 1,
  });
  const [editingId, setEditingId] = useState<string | null>(null);
  const [guestPricingEnabled, setGuestPricingEnabled] = useState(Boolean(settings.guest_count_pricing_enabled ?? false));
  const [guestPricing, setGuestPricing] = useState<Record<number, number>>({ 1: 60.35, 2: 60.35, 3: 75, 4: 85 });
  const [guestDiscounts, setGuestDiscounts] = useState<Record<number, number>>({ 1: 2, 2: 2, 3: 10, 4: 0 });

  useEffect(() => {
    const prices = (settings.guest_count_pricing ?? {}) as Record<string, number>;
    const discounts = (settings.guest_count_discounts ?? {}) as Record<string, number>;
    setGuestPricing({
      1: Number(prices["1"] ?? 60.35),
      2: Number(prices["2"] ?? 60.35),
      3: Number(prices["3"] ?? 75),
      4: Number(prices["4"] ?? 85),
    });
    setGuestDiscounts({
      1: Number(discounts["1"] ?? 2),
      2: Number(discounts["2"] ?? 2),
      3: Number(discounts["3"] ?? 10),
      4: Number(discounts["4"] ?? 0),
    });
    setGuestPricingEnabled(Boolean(settings.guest_count_pricing_enabled ?? false));
  }, [settings]);

  const clampPercent = (value: number) => Math.max(0, Math.min(100, Number.isFinite(value) ? value : 0));

  const updateGuestPrice = (count: number, nextPrice: number) => {
    const price = Number(nextPrice) || 0;
    setGuestPricing((prev) => ({ ...prev, [count]: price }));
    if (form.price > 0) {
      setGuestDiscounts((prev) => ({ ...prev, [count]: clampPercent(((form.price - price) / form.price) * 100) }));
    }
  };

  const updateGuestDiscount = (count: number, nextPercent: number) => {
    const percent = clampPercent(Number(nextPercent) || 0);
    setGuestDiscounts((prev) => ({ ...prev, [count]: percent }));
    setGuestPricing((prev) => ({ ...prev, [count]: Number((form.price * (1 - percent / 100)).toFixed(2)) }));
  };

  const resetForm = () => {
    setEditingId(null);
    setForm({ name: "", start_date: toISODate(new Date()), end_date: toISODate(addDays(new Date(), 7)), price: defaultPrice, min_stay: 1 });
    const prices = (settings.guest_count_pricing ?? {}) as Record<string, number>;
    const discounts = (settings.guest_count_discounts ?? {}) as Record<string, number>;
    setGuestPricing({ 1: Number(prices["1"] ?? 60.35), 2: Number(prices["2"] ?? 60.35), 3: Number(prices["3"] ?? 75), 4: Number(prices["4"] ?? 85) });
    setGuestDiscounts({ 1: Number(discounts["1"] ?? 2), 2: Number(discounts["2"] ?? 2), 3: Number(discounts["3"] ?? 10), 4: Number(discounts["4"] ?? 0) });
    setGuestPricingEnabled(Boolean(settings.guest_count_pricing_enabled ?? false));
  };

  const add = async () => {
    if (!form.name.trim()) return toast.error("Nome periodo richiesto");
    if (form.end_date <= form.start_date) return toast.error("Le date sono incoerenti");
    const payload = {
      ...form,
      price: Number(form.price),
      min_stay: Number(form.min_stay),
      guest_count_pricing_enabled: guestPricingEnabled,
      guest_count_pricing: guestPricing,
      guest_count_discounts: guestDiscounts,
    };
    const table = supabase.from("rate_plans") as any;
    const result = editingId
      ? await table.update(payload).eq("id", editingId)
      : await table.insert({ room_id: room?.id, ...payload });
    if (result.error) return toast.error(result.error.message);
    await qc.invalidateQueries({ queryKey: ["rate_plans"] });
    toast.success(editingId ? "Periodo aggiornato" : "Periodo creato");
    resetForm();
  };

  const edit = (p: any) => {
    setEditingId(p.id);
    setForm({ name: p.name, start_date: p.start_date, end_date: p.end_date, price: Number(p.price), min_stay: p.min_stay ?? 1 });
    const prices = (p.guest_count_pricing ?? settings.guest_count_pricing ?? {}) as Record<string, number>;
    const discounts = (p.guest_count_discounts ?? settings.guest_count_discounts ?? {}) as Record<string, number>;
    setGuestPricing({ 1: Number(prices["1"] ?? 60.35), 2: Number(prices["2"] ?? 60.35), 3: Number(prices["3"] ?? 75), 4: Number(prices["4"] ?? 85) });
    setGuestDiscounts({ 1: Number(discounts["1"] ?? 2), 2: Number(discounts["2"] ?? 2), 3: Number(discounts["3"] ?? 10), 4: Number(discounts["4"] ?? 0) });
    setGuestPricingEnabled(Boolean(p.guest_count_pricing_enabled ?? settings.guest_count_pricing_enabled ?? false));
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const remove = async (id: string) => {
    if (!confirm("Eliminare questo periodo?")) return;
    const { error } = await supabase.from("rate_plans").delete().eq("id", id);
    if (error) return toast.error(error.message);
    await qc.invalidateQueries({ queryKey: ["rate_plans"] });
  };

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-border bg-card p-5 shadow-[var(--shadow-card)]">
        <h2 className="mb-1 text-base font-semibold">Disponibilità &amp; Tariffe</h2>
        <p className="mb-4 text-sm text-muted-foreground">
          Crea periodi con prezzi specifici (es. alta stagione, ponti, festività). Ogni periodo può avere una tabella prezzi indipendente per numero di ospiti; i prezzi vengono applicati automaticamente a prenotazioni e preventivi nelle date del periodo.
        </p>
        <div className="rounded-md border border-primary/20 bg-primary/5 p-3 text-xs text-muted-foreground flex items-start gap-2">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
          <span>La disponibilità si sincronizza con Booking/Airbnb via iCal (sezione Sync iCal). I prezzi su OTA si gestiscono ancora dai rispettivi portali finché non colleghi un Channel Manager.</span>
        </div>

        <div className="mt-4 grid gap-3 md:grid-cols-5">
          <div className="md:col-span-2"><Label className="text-xs">Nome periodo</Label><Input placeholder="es. Alta stagione" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
          <div><Label className="text-xs">Dal</Label><Input type="date" value={form.start_date} onChange={(e) => setForm({ ...form, start_date: e.target.value })} /></div>
          <div><Label className="text-xs">Al</Label><Input type="date" value={form.end_date} onChange={(e) => setForm({ ...form, end_date: e.target.value })} /></div>
          <div><Label className="text-xs">€/notte (base)</Label><Input type="number" min={0} step="0.01" value={form.price} onChange={(e) => setForm({ ...form, price: Number(e.target.value) })} /></div>
        </div>

        <div className="mt-5 space-y-4">
          <p className="text-sm text-muted-foreground">Imposta prezzi e sconti validi solo per questo periodo.</p>
          <button type="button" aria-pressed={guestPricingEnabled} onClick={() => setGuestPricingEnabled((enabled) => !enabled)} className={`flex items-center gap-3 text-left ${guestPricingEnabled ? "text-foreground" : "text-foreground/70"}`}>
            <span className={`relative inline-flex h-8 w-14 items-center rounded-full border transition-colors ${guestPricingEnabled ? "border-foreground/40 bg-foreground/80" : "border-border bg-muted"}`}>
              <span className={`absolute h-6 w-6 rounded-full bg-white shadow-sm transition-transform ${guestPricingEnabled ? "translate-x-7" : "translate-x-1"}`} />
            </span>
            <span className="text-2xl font-black tracking-tight">Abilitato</span>
          </button>
          <div className="overflow-hidden rounded-lg border border-border bg-background/30">
            <div className="grid grid-cols-[1.2fr_1fr_1.2fr] border-b border-border bg-muted/30 text-lg font-black text-foreground">
              <div className="px-4 py-4">Occupazione</div><div className="px-4 py-4">Sconto</div><div className="px-4 py-4">Gli ospiti pagano</div>
            </div>
            {GUEST_COUNTS.map((count) => (
              <div key={count} className="grid grid-cols-[1.2fr_1fr_1.2fr] items-center border-b border-border last:border-b-0 px-4 py-4 text-xl">
                <div className="font-medium text-foreground">{count} ospiti</div>
                <div className="flex items-center gap-2">
                  <input type="number" min={0} max={100} step={0.1} value={guestDiscounts[count] ?? 0} disabled={!guestPricingEnabled} onChange={(e) => updateGuestDiscount(count, Number(e.target.value))} className="h-12 w-24 rounded-md border border-border bg-background px-3 text-right text-lg font-medium text-foreground outline-none disabled:cursor-not-allowed disabled:opacity-50" />
                  <span className="text-lg font-medium">%</span>
                </div>
                <div className="flex justify-end"><div className="flex items-center gap-2 text-lg font-medium"><span>€</span><input type="number" min={0} step={0.01} value={guestPricing[count] ?? 0} disabled={!guestPricingEnabled} onChange={(e) => updateGuestPrice(count, Number(e.target.value))} className="h-12 w-28 rounded-md border border-border bg-background px-3 text-right text-lg font-medium text-foreground outline-none disabled:cursor-not-allowed disabled:opacity-50" /></div></div>
              </div>
            ))}
          </div>
        </div>

        <div className="mt-3 flex justify-end gap-2">
          {editingId && <Button variant="outline" onClick={resetForm}>Annulla</Button>}
          <Button onClick={add}>{editingId ? <><Save className="mr-1 h-4 w-4" /> Salva modifiche</> : <><Plus className="mr-1 h-4 w-4" /> Aggiungi periodo</>}</Button>
        </div>
      </div>

      <div className="rounded-xl border border-border bg-card p-5 shadow-[var(--shadow-card)]">
        <h3 className="mb-3 text-sm font-semibold">Periodi configurati</h3>
        {plans.length === 0 ? (
          <p className="text-sm text-muted-foreground">Nessun periodo. Si usa il prezzo base di {fmtMoney(defaultPrice)}/notte (modificabile in Impostazioni).</p>
        ) : (
          <div className="divide-y divide-border">
            {plans.map((p: any) => (
              <div key={p.id} className="flex items-center justify-between py-3 text-sm">
                <div><div className="font-medium">{p.name}</div><div className="text-xs text-muted-foreground">{fmtDateShort(p.start_date)} → {fmtDateShort(p.end_date)} · min {p.min_stay} notti{p.guest_count_pricing_enabled ? " · prezzi per ospiti attivi" : ""}</div></div>
                <div className="flex items-center gap-3"><span className="font-semibold">{fmtMoney(p.price)}</span><Button size="icon" variant="ghost" aria-label="Modifica periodo" onClick={() => edit(p)}><Pencil className="h-4 w-4" /></Button><Button size="icon" variant="ghost" aria-label="Elimina periodo" onClick={() => remove(p.id)}><Trash2 className="h-4 w-4 text-destructive" /></Button></div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
