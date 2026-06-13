import { createFileRoute } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { reservationsQuery, roomsQuery } from "@/lib/queries";
import { fmtMoney, nightsBetween } from "@/lib/date-utils";
import { useState, useMemo } from "react";
import { BarChart3, TrendingUp, Percent, Euro, BedDouble, CalendarRange } from "lucide-react";

export const Route = createFileRoute("/_authenticated/statistics")({
  loader: ({ context }) => {
    void context.queryClient.ensureQueryData(reservationsQuery);
    void context.queryClient.ensureQueryData(roomsQuery);
  },
  component: Statistics,
});

function Statistics() {
  const { data: reservations } = useSuspenseQuery(reservationsQuery);
  const { data: rooms } = useSuspenseQuery(roomsQuery);

  const today = new Date();
  const defaultFrom = new Date(today.getFullYear(), today.getMonth() - 11, 1).toISOString().slice(0, 10);
  const defaultTo = new Date(today.getFullYear(), today.getMonth() + 1, 0).toISOString().slice(0, 10);
  const [from, setFrom] = useState(defaultFrom);
  const [to, setTo] = useState(defaultTo);

  const stats = useMemo(() => {
    const start = new Date(from);
    const end = new Date(to);
    const totalDays = Math.max(1, Math.round((end.getTime() - start.getTime()) / 86400000) + 1);
    const activeRooms = rooms.filter((r) => r.active).length || 1;
    const availableRoomNights = activeRooms * totalDays;

    let occupiedNights = 0;
    let revenue = 0;
    let bookings = 0;
    let touristTaxTotal = 0;
    const taxByMonth: Record<string, number> = {};
    const months: Record<string, { rev: number; nights: number; book: number }> = {};
    const sources: Record<string, number> = {};

    for (const r of reservations) {
      if (r.status === "cancelled") continue;
      const ci = new Date(r.check_in);
      const co = new Date(r.check_out);
      const overlapStart = ci > start ? ci : start;
      const overlapEnd = co < new Date(end.getTime() + 86400000) ? co : new Date(end.getTime() + 86400000);
      const overlap = Math.max(0, Math.round((overlapEnd.getTime() - overlapStart.getTime()) / 86400000));
      if (overlap === 0) continue;

      const totalNights = Math.max(1, nightsBetween(r.check_in, r.check_out));
      const portionRev = (Number(r.total_amount) - Number(r.tourist_tax)) * (overlap / totalNights);
      occupiedNights += overlap;
      revenue += portionRev;
      bookings += 1;

      const key = r.check_in.slice(0, 7);
      months[key] ??= { rev: 0, nights: 0, book: 0 };
      months[key].rev += portionRev;
      months[key].nights += overlap;
      months[key].book += 1;

      sources[r.channel] = (sources[r.channel] || 0) + portionRev;

      // Tassa di soggiorno effettiva nel periodo (proporzionale al soggiorno)
      const taxPortion = Number(r.tourist_tax || 0) * (overlap / totalNights);
      touristTaxTotal += taxPortion;
      taxByMonth[key] = (taxByMonth[key] || 0) + taxPortion;
    }

    const occupancy = (occupiedNights / availableRoomNights) * 100;
    const adr = occupiedNights > 0 ? revenue / occupiedNights : 0;
    const revpar = revenue / availableRoomNights;
    const avgStay = bookings > 0 ? occupiedNights / bookings : 0;

    const monthly = Object.entries(months).sort(([a], [b]) => a.localeCompare(b));
    const maxRev = Math.max(1, ...monthly.map(([, v]) => v.rev));

    return { occupancy, adr, revpar, avgStay, revenue, bookings, occupiedNights, totalDays, monthly, maxRev, sources, touristTaxTotal, taxByMonth };
  }, [reservations, rooms, from, to]);

  const cards = [
    { label: "Occupazione", value: `${stats.occupancy.toFixed(1)}%`, icon: Percent, tone: "bg-primary/10 text-primary" },
    { label: "ADR (tariffa media)", value: fmtMoney(stats.adr), icon: Euro, tone: "bg-success/10 text-success" },
    { label: "RevPAR", value: fmtMoney(stats.revpar), icon: TrendingUp, tone: "bg-accent text-accent-foreground" },
    { label: "Fatturato", value: fmtMoney(stats.revenue), icon: BarChart3, tone: "bg-warning/10 text-warning" },
    { label: "Prenotazioni", value: stats.bookings, icon: CalendarRange, tone: "bg-secondary text-secondary-foreground" },
    { label: "Notti vendute", value: stats.occupiedNights, icon: BedDouble, tone: "bg-muted text-foreground" },
  ];

  const monthLabel = (k: string) => {
    const [y, m] = k.split("-");
    return new Date(Number(y), Number(m) - 1, 1).toLocaleDateString("it-IT", { month: "short", year: "2-digit" });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end gap-3 rounded-xl border border-border bg-card p-4">
        <div>
          <label className="text-xs text-muted-foreground">Dal</label>
          <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="block rounded-md border border-input bg-background px-3 py-1.5 text-sm" />
        </div>
        <div>
          <label className="text-xs text-muted-foreground">Al</label>
          <input type="date" value={to} onChange={(e) => setTo(e.target.value)} className="block rounded-md border border-input bg-background px-3 py-1.5 text-sm" />
        </div>
        <div className="ml-auto text-xs text-muted-foreground">
          {stats.totalDays} giorni · {rooms.filter((r) => r.active).length} alloggi attivi
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-3">
        {cards.map((c) => (
          <div key={c.label} className="rounded-xl border border-border bg-card p-5 shadow-[var(--shadow-card)]">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{c.label}</span>
              <div className={`flex h-9 w-9 items-center justify-center rounded-lg ${c.tone}`}>
                <c.icon className="h-4 w-4" />
              </div>
            </div>
            <div className="mt-3 text-2xl font-bold">{c.value}</div>
          </div>
        ))}
      </div>

      <div className="rounded-xl border border-border bg-card p-5">
        <h2 className="mb-4 text-sm font-semibold">Andamento mensile</h2>
        {stats.monthly.length === 0 ? (
          <p className="text-sm text-muted-foreground">Nessun dato nel periodo selezionato.</p>
        ) : (
          <div className="space-y-2">
            {stats.monthly.map(([k, v]) => (
              <div key={k} className="flex items-center gap-3">
                <div className="w-16 text-xs text-muted-foreground">{monthLabel(k)}</div>
                <div className="relative h-7 flex-1 overflow-hidden rounded bg-muted">
                  <div className="h-full bg-[image:var(--gradient-primary)]" style={{ width: `${(v.rev / stats.maxRev) * 100}%` }} />
                </div>
                <div className="w-24 text-right text-sm font-medium tabular-nums">{fmtMoney(v.rev)}</div>
                <div className="w-20 text-right text-xs text-muted-foreground">{v.book} pren.</div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="rounded-xl border border-border bg-card p-5">
        <h2 className="mb-4 text-sm font-semibold">Fatturato per canale</h2>
        {Object.keys(stats.sources).length === 0 ? (
          <p className="text-sm text-muted-foreground">Nessun dato.</p>
        ) : (
          <div className="space-y-2">
            {Object.entries(stats.sources)
              .sort(([, a], [, b]) => b - a)
              .map(([ch, rev]) => {
                const pct = (rev / stats.revenue) * 100;
                return (
                  <div key={ch} className="flex items-center gap-3">
                    <div className="w-24 text-xs capitalize text-muted-foreground">{ch}</div>
                    <div className="relative h-6 flex-1 overflow-hidden rounded bg-muted">
                      <div className="h-full bg-primary/80" style={{ width: `${pct}%` }} />
                    </div>
                    <div className="w-24 text-right text-sm font-medium tabular-nums">{fmtMoney(rev)}</div>
                    <div className="w-12 text-right text-xs text-muted-foreground">{pct.toFixed(0)}%</div>
                  </div>
                );
              })}
          </div>
        )}
      </div>

      <div className="rounded-xl border border-border bg-card p-5">
        <div className="mb-2 flex items-center justify-between">
          <h2 className="text-sm font-semibold">Tassa di soggiorno (riservato gestore)</h2>
          <span className="text-lg font-bold tabular-nums">{fmtMoney(stats.touristTaxTotal)}</span>
        </div>
        <p className="mb-3 text-xs text-muted-foreground">€1 a persona/notte · bambini sotto i 16 anni esenti · max 7 notti. Importo non mostrato agli ospiti.</p>
        {Object.keys(stats.taxByMonth).length === 0 ? (
          <p className="text-sm text-muted-foreground">Nessun dato nel periodo.</p>
        ) : (
          <div className="space-y-1.5">
            {Object.entries(stats.taxByMonth).sort(([a],[b]) => a.localeCompare(b)).map(([k, v]) => (
              <div key={k} className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground">{monthLabel(k)}</span>
                <span className="tabular-nums font-medium">{fmtMoney(v)}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}