import { createFileRoute } from "@tanstack/react-router";
import { useSuspenseQuery, useQueryClient } from "@tanstack/react-query";
import { reservationsQuery, taxConfigQuery } from "@/lib/queries";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useState } from "react";
import { fmtMoney, fmtDateShort, nightsBetween } from "@/lib/date-utils";
import { toast } from "sonner";

export const Route = createFileRoute("/_authenticated/istat")({
  loader: ({ context }) => {
    void context.queryClient.ensureQueryData(reservationsQuery);
    void context.queryClient.ensureQueryData(taxConfigQuery);
  },
  component: IstatPage,
});

function IstatPage() {
  const { data: reservations } = useSuspenseQuery(reservationsQuery);
  const { data: cfg } = useSuspenseQuery(taxConfigQuery);
  const qc = useQueryClient();

  const now = new Date();
  const [month, setMonth] = useState(now.toISOString().slice(0, 7));
  const start = month + "-01";
  const endDate = new Date(month + "-01");
  endDate.setMonth(endDate.getMonth() + 1);
  const end = endDate.toISOString().slice(0, 10);

  const inMonth = reservations.filter((r: any) =>
    r.status !== "cancelled" && r.check_in < end && r.check_out > start,
  );

  // Aggregate by country
  const byCountry: Record<string, { arrivals: number; nights: number }> = {};
  let totalArrivals = 0, totalNights = 0, totalTax = 0;
  for (const r of inMonth) {
    const persons = (r.adults ?? 0) + (r.children ?? 0);
    const nights = nightsBetween(r.check_in, r.check_out);
    const c = r.primary_guest?.citizenship ?? "IT";
    byCountry[c] = byCountry[c] || { arrivals: 0, nights: 0 };
    byCountry[c].arrivals += persons;
    byCountry[c].nights += persons * nights;
    totalArrivals += persons;
    totalNights += persons * nights;
    totalTax += Number(r.tourist_tax ?? 0);
  }

  const saveTaxCfg = async (f: typeof form) => {
    const { error } = await supabase.from("tourist_tax_config").insert({
      amount_per_person: Number(f.amount), max_nights: Number(f.max_nights), exempt_under_age: Number(f.exempt_under_age),
    });
    if (error) return toast.error(error.message);
    await qc.invalidateQueries({ queryKey: ["tax_config"] });
    toast.success("Configurazione tassa aggiornata");
  };

  const [form, setForm] = useState({
    amount: cfg?.amount_per_person ?? 2,
    max_nights: cfg?.max_nights ?? 3,
    exempt_under_age: cfg?.exempt_under_age ?? 14,
  });

  const downloadCsv = () => {
    const lines = ["Cittadinanza,Arrivi,Presenze"];
    for (const [c, v] of Object.entries(byCountry)) lines.push(`${c},${v.arrivals},${v.nights}`);
    lines.push(`TOTALE,${totalArrivals},${totalNights}`);
    const blob = new Blob([lines.join("\n")], { type: "text/csv" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `istat_${month}.csv`;
    a.click();
  };

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-border bg-card p-5 shadow-[var(--shadow-card)]">
        <h2 className="mb-3 text-base font-semibold">Report ISTAT — movimento turistico</h2>
        <div className="flex flex-wrap items-end gap-3">
          <div className="space-y-1.5"><Label>Mese</Label><Input type="month" value={month} onChange={(e) => setMonth(e.target.value)} /></div>
          <Button variant="outline" onClick={downloadCsv}>Esporta CSV</Button>
        </div>

        <div className="mt-4 grid gap-3 md:grid-cols-3">
          <Stat label="Arrivi totali" value={String(totalArrivals)} />
          <Stat label="Presenze (notti × persone)" value={String(totalNights)} />
          <Stat label="Tassa di soggiorno" value={fmtMoney(totalTax)} />
        </div>

        <table className="mt-4 w-full text-sm">
          <thead className="bg-muted/50 text-xs uppercase tracking-wide text-muted-foreground">
            <tr><th className="px-4 py-2 text-left">Cittadinanza</th><th className="px-4 py-2 text-right">Arrivi</th><th className="px-4 py-2 text-right">Presenze</th></tr>
          </thead>
          <tbody className="divide-y divide-border">
            {Object.entries(byCountry).map(([c, v]) => (
              <tr key={c}><td className="px-4 py-2">{c}</td><td className="px-4 py-2 text-right">{v.arrivals}</td><td className="px-4 py-2 text-right">{v.nights}</td></tr>
            ))}
            {Object.keys(byCountry).length === 0 && <tr><td colSpan={3} className="px-4 py-6 text-center text-muted-foreground">Nessun dato per il mese</td></tr>}
          </tbody>
        </table>

        <div className="mt-4">
          <h3 className="mb-2 text-sm font-semibold">Dettaglio prenotazioni</h3>
          <div className="divide-y divide-border text-sm">
            {inMonth.map((r: any) => (
              <div key={r.id} className="flex justify-between py-2">
                <span>{r.primary_guest ? `${r.primary_guest.last_name} ${r.primary_guest.first_name}` : r.code}</span>
                <span className="text-muted-foreground">{fmtDateShort(r.check_in)} → {fmtDateShort(r.check_out)} · {fmtMoney(r.tourist_tax)}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="rounded-xl border border-border bg-card p-5 shadow-[var(--shadow-card)]">
        <h2 className="mb-3 text-base font-semibold">Configurazione tassa di soggiorno</h2>
        <div className="grid gap-3 md:grid-cols-3">
          <div><Label>€ per persona / notte</Label><Input type="number" step="0.01" value={form.amount} onChange={(e) => setForm({ ...form, amount: Number(e.target.value) })} /></div>
          <div><Label>Notti massime applicate</Label><Input type="number" value={form.max_nights} onChange={(e) => setForm({ ...form, max_nights: Number(e.target.value) })} /></div>
          <div><Label>Esenzione sotto età</Label><Input type="number" value={form.exempt_under_age} onChange={(e) => setForm({ ...form, exempt_under_age: Number(e.target.value) })} /></div>
        </div>
        <Button className="mt-3" onClick={() => saveTaxCfg(form)}>Aggiorna</Button>
      </div>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-border bg-muted/30 p-4">
      <div className="text-xs uppercase tracking-wide text-muted-foreground">{label}</div>
      <div className="mt-1 text-xl font-bold">{value}</div>
    </div>
  );
}