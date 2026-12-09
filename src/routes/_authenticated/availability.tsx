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
  const queryClient = useQueryClient();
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
  }, [settings]);

  const clampPercent = (value: number) => Math.max(0, Math.min(100, Number.isFinite(value) ? value : 0));

  const updateGuestPrice = (count: number, nextPrice: number) => {
    const price = Number(nextPrice) || 0;
    setGuestPricing((previous) => ({ ...previous, [count]: price }));
    if (form.price > 0) {
      setGuestDiscounts((previous) => ({
        ...previous,
        [count]: clampPercent(((form.price - price) / form.price) * 100),
      }));
    }
  };

  const updateGuestDiscount = (count: number, nextPercent: number) => {
    const percent = clampPercent(Number(nextPercent) || 0);
    setGuestDiscounts((previous) => ({ ...previous, [count]: percent }));
    setGuestPricing((previous) => ({
      ...previous,
      [count]: Number((form.price * (1 - percent / 100)).toFixed(2)),
    }));
  };

  const resetForm = () => {
    setEditingId(null);
    setForm({ name: "", start_date: toISODate(today), end_date: toISODate(addDays(today, 7)), price: defaultPrice, min_stay: 1 });
  };

  const savePeriod = async () => {
    if (!form.name.trim()) return toast.error("Nome periodo richiesto");
    if (form.end_date <= form.start_date) return toast.error("Le date sono incoerenti");
    if (!room?.id) return toast.error("Accesso scaduto: esci e rientra con il codice di accesso");

    const basePayload = {
      room_id: room.id,
      name: form.name.trim(),
      start_date: form.start_date,
      end_date: form.end_date,
      price: Number(form.price),
      min_stay: Number(form.min_stay),
    };
    const table = supabase.from("rate_plans") as any;
    let result: any;

    try {
      const periodPayload = {
        ...basePayload,
        guest_count_pricing_enabled: guestPricingEnabled,
        guest_count_pricing: guestPricing,
        guest_count_discounts: guestDiscounts,
      };
      result = editingId
        ? await table.update(periodPayload).eq("id", editingId)
        : await table.insert(periodPayload);

      if (result.error?.code === "PGRST204" || /column .*does not exist/i.test(result.error?.message ?? "")) {
        result = editingId
          ? await table.update(basePayload).eq("id", editingId)
          : await table.insert(basePayload);
      }
    } catch {
      result = editingId
        ? await table.update(basePayload).eq("id", editingId)
        : await table.insert(basePayload);
    }

    if (result.error) return toast.error(result.error.message);
    await queryClient.invalidateQueries({ queryKey: ["rate_plans"] });
    toast.success(editingId ? "Periodo aggiornato" : "Periodo creato");
    resetForm();
  };

  const edit = (plan: any) => {
    setEditingId(plan.id);
    setForm({
      name: plan.name,
      start_date: plan.start_date,
      end_date: plan.end_date,
      price: Number(plan.price),
      min_stay: plan.min_stay ?? 1,
    });
    const prices = (plan.guest_count_pricing ?? settings.guest_count_pricing ?? {}) as Record<string, number>;
    const discounts = (plan.guest_count_discounts ?? settings.guest_count_discounts ?? {}) as Record<string, number>;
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
    setGuestPricingEnabled(Boolean(plan.guest_count_pricing_enabled ?? settings.guest_count_pricing_enabled ?? false));
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const remove = async (id: string) => {
    if (!confirm("Eliminare questo periodo?")) return;
    const { error } = await supabase.from("rate_plans").delete().eq("id", id);
    if (error) return toast.error(error.message);
    await queryClient.invalidateQueries({ queryKey: ["rate_plans"] });
  };

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-border bg-card p-5 shadow-[var(--shadow-card)]">
        <h2 className="mb-1 text-base font-semibold">Disponibilità &amp; Tariffe</h2>
        <p className="mb-4 text-sm text-muted-foreground">
          Crea periodi con prezzi specifici (es. alta stagione, ponti, festività). Ogni periodo può avere una tabella prezzi indipendente per numero di ospiti.
          Quando crei una prenotazione o un preventivo il prezzo si calcola automaticamente. Le date occupate da prenotazioni o sincronizzate da Booking/Airbnb risultano già indisponibili sul calendario in Dashboard.
        </p>
        <div className="flex items-start gap-2 rounded-md border border-primary/20 bg-primary/5 p-3 text-xs text-muted-foreground">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
          <span>La disponibilità si sincronizza con Booking/Airbnb via iCal (sezione Sync iCal). I prezzi OTA si gestiscono dai rispettivi portali finché non colleghi un Channel Manager.</span>
        </div>

        <div className="mt-4 grid gap-3 md:grid-cols-5">
          <div className="md:col-span-2">
            <Label className="text-xs">Nome periodo</Label>
            <Input placeholder="es. Alta stagione" value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} />
          </div>
          <div>
            <Label className="text-xs">Dal</Label>
            <Input type="date" value={form.start_date} onChange={(event) => setForm({ ...form, start_date: event.target.value })} />
          </div>
          <div>
            <Label className="text-xs">Al</Label>
            <Input type="date" value={form.end_date} onChange={(event) => setForm({ ...form, end_date: event.target.value })} />
          </div>
          <div>
            <Label className="text-xs">€/notte (base)</Label>
            <Input type="number" min={0} step="0.01" value={form.price} onChange={(event) => setForm({ ...form, price: Number(event.target.value) })} />
          </div>
        </div>

        <div className="mt-5 space-y-4">
          <p className="text-sm text-muted-foreground">Imposta prezzi e sconti validi solo per questo periodo.</p>
          <button
            type="button"
            aria-pressed={guestPricingEnabled}
            onClick={() => setGuestPricingEnabled((enabled) => !enabled)}
            className={`flex items-center gap-3 text-left ${guestPricingEnabled ? "text-foreground" : "text-foreground/70"}`}
          >
            <span className={`relative inline-flex h-8 w-14 items-center rounded-full border transition-colors ${guestPricingEnabled ? "border-foreground/40 bg-foreground/80" : "border-border bg-muted"}`}>
              <span className={`absolute h-6 w-6 rounded-full bg-white shadow-sm transition-transform ${guestPricingEnabled ? "translate-x-7" : "translate-x-1"}`} />
            </span>
            <span className="text-2xl font-black tracking-tight">Abilitato</span>
          </button>
          <div className="overflow-hidden rounded-lg border border-border bg-background/30">
            <div className="grid grid-cols-[1.2fr_1fr_1.2fr] border-b border-border bg-muted/30 text-lg font-black text-foreground">
              <div className="px-4 py-4">Occupazione</div>
              <div className="px-4 py-4">Sconto</div>
              <div className="px-4 py-4">Gli ospiti pagano</div>
            </div>
            {GUEST_COUNTS.map((count) => (
              <div key={count} className="grid grid-cols-[1.2fr_1fr_1.2fr] items-center border-b border-border px-4 py-4 text-xl last:border-b-0">
                <div className="font-medium text-foreground">{count} ospiti</div>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    min={0}
                    max={100}
                    step={0.1}
                    value={guestDiscounts[count] ?? 0}
                    disabled={!guestPricingEnabled}
                    onChange={(event) => updateGuestDiscount(count, Number(event.target.value))}
                    className="h-12 w-24 rounded-md border border-border bg-background px-3 text-right text-lg font-medium text-foreground outline-none disabled:cursor-not-allowed disabled:opacity-50"
                  />
                  <span className="text-lg font-medium">%</span>
                </div>
                <div className="flex justify-end">
                  <div className="flex items-center gap-2 text-lg font-medium">
                    <span>€</span>
                    <input
                      type="number"
                      min={0}
                      step={0.01}
                      value={guestPricing[count] ?? 0}
                      disabled={!guestPricingEnabled}
                      onChange={(event) => updateGuestPrice(count, Number(event.target.value))}
                      className="h-12 w-28 rounded-md border border-border bg-background px-3 text-right text-lg font-medium text-foreground outline-none disabled:cursor-not-allowed disabled:opacity-50"
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="mt-3 flex justify-end gap-2">
          {editingId && <Button variant="outline" onClick={resetForm}>Annulla</Button>}
          <Button onClick={savePeriod}>
            {editingId ? <><Save className="mr-1 h-4 w-4" /> Salva modifiche</> : <><Plus className="mr-1 h-4 w-4" /> Aggiungi periodo</>}
          </Button>
        </div>
      </div>

      <div className="rounded-xl border border-border bg-card p-5 shadow-[var(--shadow-card)]">
        <h3 className="mb-3 text-sm font-semibold">Periodi configurati</h3>
        {plans.length === 0 ? (
          <p className="text-sm text-muted-foreground">Nessun periodo. Si usa il prezzo base di {fmtMoney(defaultPrice)}/notte (modificabile in Impostazioni).</p>
        ) : (
          <div className="divide-y divide-border">
            {plans.map((plan: any) => (
              <div key={plan.id} className="flex items-center justify-between py-3 text-sm">
                <div>
                  <div className="font-medium">{plan.name}</div>
                  <div className="text-xs text-muted-foreground">
                    {fmtDateShort(plan.start_date)} → {fmtDateShort(plan.end_date)} · min {plan.min_stay} notti
                    {plan.guest_count_pricing_enabled ? " · prezzi per ospiti attivi" : ""}
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <span className="font-semibold">{fmtMoney(plan.price)}</span>
                  <Button size="icon" variant="ghost" aria-label="Modifica periodo" onClick={() => edit(plan)}><Pencil className="h-4 w-4" /></Button>
                  <Button size="icon" variant="ghost" aria-label="Elimina periodo" onClick={() => remove(plan.id)}><Trash2 className="h-4 w-4 text-destructive" /></Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
