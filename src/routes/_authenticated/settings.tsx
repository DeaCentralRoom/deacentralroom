import { createFileRoute } from "@tanstack/react-router";
import { useSuspenseQuery, useQueryClient } from "@tanstack/react-query";
import { propertyQuery, appSettingsQuery } from "@/lib/queries";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useState, useEffect } from "react";
import { toast } from "sonner";

export const Route = createFileRoute("/_authenticated/settings")({
  loader: ({ context }) => {
    void context.queryClient.ensureQueryData(propertyQuery);
    void context.queryClient.ensureQueryData(appSettingsQuery);
  },
  component: SettingsPage,
});

function SettingsPage() {
  const { data: prop } = useSuspenseQuery(propertyQuery);
  const { data: settings } = useSuspenseQuery(appSettingsQuery);
  const qc = useQueryClient();
  const [form, setForm] = useState<any>(prop ?? {});
  const [accessCode, setAccessCode] = useState<string>(() => String(settings.access_code ?? "310211").replace(/^"|"$/g, ""));
  const [defaultPrice, setDefaultPrice] = useState<number>(() => Number(settings.default_price_per_night ?? 80));
  const [baseOccupancy, setBaseOccupancy] = useState<number>(() => Number(settings.base_occupancy ?? 2));
  const [extraPersonPrice, setExtraPersonPrice] = useState<number>(() => Number(settings.extra_person_price ?? 0));
  const [guestPricingEnabled, setGuestPricingEnabled] = useState<boolean>(() => Boolean(settings.guest_count_pricing_enabled ?? false));
  const [guestPricing, setGuestPricing] = useState<Record<number, number>>(() => {
    const raw = (settings.guest_count_pricing ?? {}) as Record<string, number>;
    return {
      1: Number(raw["1"] ?? 0),
      2: Number(raw["2"] ?? 0),
      3: Number(raw["3"] ?? 0),
      4: Number(raw["4"] ?? 0),
    };
  });

  useEffect(() => { if (prop) setForm(prop); }, [prop]);
  useEffect(() => {
    setAccessCode(String(settings.access_code ?? "310211").replace(/^"|"$/g, ""));
    setDefaultPrice(Number(settings.default_price_per_night ?? 80));
    setBaseOccupancy(Number(settings.base_occupancy ?? 2));
    setExtraPersonPrice(Number(settings.extra_person_price ?? 0));
    setGuestPricingEnabled(Boolean(settings.guest_count_pricing_enabled ?? false));
    const raw = (settings.guest_count_pricing ?? {}) as Record<string, number>;
    setGuestPricing({
      1: Number(raw["1"] ?? 0),
      2: Number(raw["2"] ?? 0),
      3: Number(raw["3"] ?? 0),
      4: Number(raw["4"] ?? 0),
    });
  }, [settings]);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    const { id, created_at, updated_at, ...rest } = form;
    if (id) {
      const { error } = await supabase.from("property").update(rest).eq("id", id);
      if (error) return toast.error(error.message);
    }
    // Salva access_code e default_price
    await supabase.from("app_settings").upsert([
      { key: "access_code", value: accessCode },
      { key: "default_price_per_night", value: defaultPrice },
      { key: "base_occupancy", value: baseOccupancy },
      { key: "extra_person_price", value: extraPersonPrice },
      { key: "guest_count_pricing_enabled", value: guestPricingEnabled },
      { key: "guest_count_pricing", value: guestPricing },
    ], { onConflict: "key" });
    await qc.invalidateQueries({ queryKey: ["property"] });
    await qc.invalidateQueries({ queryKey: ["app_settings"] });
    toast.success("Impostazioni salvate");
  };

  const set = (k: string, v: any) => setForm({ ...form, [k]: v });

  return (
    <form onSubmit={save} className="mx-auto max-w-3xl space-y-6">
      <div className="rounded-xl border border-border bg-card p-5 shadow-[var(--shadow-card)]">
        <h2 className="mb-4 text-base font-semibold">Accesso e tariffe</h2>
        <div className="grid gap-3 md:grid-cols-2">
          <Fld label="Codice di accesso al gestionale">
            <Input value={accessCode} onChange={(e) => setAccessCode(e.target.value)} />
          </Fld>
          <Fld label="Prezzo base €/notte (fallback)">
            <Input type="number" step="0.01" value={defaultPrice} onChange={(e) => setDefaultPrice(Number(e.target.value))} />
          </Fld>
          <Fld label="Ospiti inclusi nel prezzo base">
            <Input type="number" min={1} value={baseOccupancy} onChange={(e) => setBaseOccupancy(Number(e.target.value))} />
          </Fld>
          <Fld label="Sovrapprezzo €/notte per persona extra">
            <Input type="number" step="0.01" value={extraPersonPrice} onChange={(e) => setExtraPersonPrice(Number(e.target.value))} />
          </Fld>
        </div>
        <p className="mt-2 text-xs text-muted-foreground">Il prezzo base si usa quando una data non rientra in nessun periodo della sezione Disponibilità &amp; Tariffe. Il sovrapprezzo si applica per ospiti oltre l'occupazione inclusa.</p>
      </div>

      <div className="rounded-xl border border-border bg-card p-5 shadow-[var(--shadow-card)]">
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2 className="text-base font-semibold">Tariffe per numero di ospiti</h2>
          <label className="flex items-center gap-2 text-sm font-medium">
            <input
              type="checkbox"
              checked={guestPricingEnabled}
              onChange={(e) => setGuestPricingEnabled(e.target.checked)}
            />
            Abilita
          </label>
        </div>

        <p className="mb-3 text-xs text-muted-foreground">
          Quando è attiva, questa tariffa ha priorità sul prezzo base e sul sovrapprezzo: ad esempio 3 ospiti = 75€, 4 ospiti = 85€.
        </p>

        <div className="grid gap-3 md:grid-cols-4">
          {[1, 2, 3, 4].map((n) => (
            <Fld key={n} label={`${n} ospite${n > 1 ? "i" : ""}`}>
              <Input
                type="number"
                step="0.01"
                min={0}
                value={guestPricing[n] ?? 0}
                disabled={!guestPricingEnabled}
                onChange={(e) => setGuestPricing((prev) => ({ ...prev, [n]: Number(e.target.value) }))}
              />
            </Fld>
          ))}
        </div>
      </div>

      <div className="rounded-xl border border-border bg-card p-5 shadow-[var(--shadow-card)]">
        <h2 className="mb-4 text-base font-semibold">Dati struttura</h2>
        <div className="grid gap-3 md:grid-cols-2">
          <Fld label="Nome"><Input value={form.name ?? ""} onChange={(e) => set("name", e.target.value)} /></Fld>
          <Fld label="Telefono"><Input value={form.phone ?? ""} onChange={(e) => set("phone", e.target.value)} /></Fld>
          <Fld label="Indirizzo"><Input value={form.address ?? ""} onChange={(e) => set("address", e.target.value)} /></Fld>
          <Fld label="Email"><Input type="email" value={form.email ?? ""} onChange={(e) => set("email", e.target.value)} /></Fld>
          <Fld label="Comune"><Input value={form.city ?? ""} onChange={(e) => set("city", e.target.value)} /></Fld>
          <Fld label="Provincia"><Input value={form.province ?? ""} onChange={(e) => set("province", e.target.value)} /></Fld>
          <Fld label="CAP"><Input value={form.postal_code ?? ""} onChange={(e) => set("postal_code", e.target.value)} /></Fld>
          <Fld label="Paese"><Input value={form.country ?? "IT"} onChange={(e) => set("country", e.target.value)} /></Fld>
        </div>
      </div>

      <div className="rounded-xl border border-border bg-card p-5 shadow-[var(--shadow-card)]">
        <h2 className="mb-4 text-base font-semibold">Dati fiscali</h2>
        <div className="grid gap-3 md:grid-cols-2">
          <Fld label="Partita IVA"><Input value={form.vat_number ?? ""} onChange={(e) => set("vat_number", e.target.value)} /></Fld>
          <Fld label="Codice fiscale"><Input value={form.fiscal_code ?? ""} onChange={(e) => set("fiscal_code", e.target.value)} /></Fld>
          <Fld label="Codice CIR / Identificativo regionale"><Input value={form.cir_code ?? ""} onChange={(e) => set("cir_code", e.target.value)} /></Fld>
          <Fld label="Codice ISTAT"><Input value={form.istat_code ?? ""} onChange={(e) => set("istat_code", e.target.value)} /></Fld>
        </div>
      </div>

      <div className="rounded-xl border border-border bg-card p-5 shadow-[var(--shadow-card)]">
        <h2 className="mb-2 text-base font-semibold">Alloggiati Web — Polizia di Stato</h2>
        <p className="mb-3 text-xs text-muted-foreground">Credenziali del Portale Alloggiati Web. Necessarie per la comunicazione degli ospiti.</p>
        <div className="grid gap-3 md:grid-cols-2">
          <Fld label="Nome utente portale"><Input value={form.alloggiati_user ?? ""} onChange={(e) => set("alloggiati_user", e.target.value)} /></Fld>
          <Fld label="ID Struttura"><Input value={form.alloggiati_struttura_id ?? ""} onChange={(e) => set("alloggiati_struttura_id", e.target.value)} /></Fld>
        </div>
      </div>

      <div className="flex justify-end"><Button type="submit">Salva impostazioni</Button></div>
    </form>
  );
}

function Fld({ label, children }: { label: string; children: React.ReactNode }) {
  return <div className="space-y-1.5"><Label className="text-xs">{label}</Label>{children}</div>;
}
