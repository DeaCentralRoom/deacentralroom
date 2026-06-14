import { createFileRoute } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { reservationsQuery, paymentsQuery, icalBlocksQuery, roomsQuery } from "@/lib/queries";
import { fmtMoney, fmtDateShort, nightsBetween } from "@/lib/date-utils";
import { CalendarCheck, CalendarX, BedDouble, Euro, TrendingUp, Users, LogIn } from "lucide-react";
import { Link } from "@tanstack/react-router";
import { MonthCalendar } from "@/components/MonthCalendar";
import { CheckInDialog } from "@/components/CheckInDialog";
import { Button } from "@/components/ui/button";
import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/_authenticated/dashboard")({
  loader: ({ context }) => {
    void context.queryClient.ensureQueryData(reservationsQuery);
    void context.queryClient.ensureQueryData(paymentsQuery);
    void context.queryClient.ensureQueryData(icalBlocksQuery);
    void context.queryClient.ensureQueryData(roomsQuery);
  },
  component: Dashboard,
});

function Dashboard() {
  const { data: reservations } = useSuspenseQuery(reservationsQuery);
  const { data: payments } = useSuspenseQuery(paymentsQuery);
  const { data: blocks } = useSuspenseQuery(icalBlocksQuery);
  const { data: rooms } = useSuspenseQuery(roomsQuery);
  const qc = useQueryClient();
  const [checkInTarget, setCheckInTarget] = useState<string | null>(null);

  // Pulizia automatica ospiti scaduti (RPC): rimuove chi non è in prenotazioni attive/future
  useEffect(() => {
    (async () => {
      try {
        const { data } = await supabase.rpc("cleanup_expired_guests");
        if (typeof data === "number" && data > 0) console.info(`[guests] Rimossi ${data} ospiti scaduti`);
      } catch {}
    })();
  }, []);

  // Data locale (Europe/Rome): evita disallineamenti con UTC che farebbero
  // sparire i check-in dalla dashboard nelle prime ore del mattino.
  const _now = new Date();
  const today = `${_now.getFullYear()}-${String(_now.getMonth() + 1).padStart(2, "0")}-${String(_now.getDate()).padStart(2, "0")}`;
  const monthStart = today.slice(0, 7) + "-01";

  const checkInsToday = reservations.filter((r) => r.check_in === today);
  const checkOutsToday = reservations.filter((r) => r.check_out === today);
  const occupiedToday = reservations.filter(
    (r) => r.check_in <= today && r.check_out > today && (r.status === "confirmed" || r.status === "checked_in"),
  );
  const upcoming = reservations
    .filter((r) => r.check_in > today && r.status !== "cancelled")
    .slice(0, 6);
  const monthRevenue = payments
    .filter((p) => p.paid_at >= monthStart)
    .reduce((s, p) => s + Number(p.amount), 0);

  const stats = [
    { label: "Check-in oggi", value: checkInsToday.length, icon: CalendarCheck, tone: "bg-success/10 text-success" },
    { label: "Check-out oggi", value: checkOutsToday.length, icon: CalendarX, tone: "bg-warning/10 text-warning" },
    { label: "Camere occupate", value: occupiedToday.length, icon: BedDouble, tone: "bg-primary/10 text-primary" },
    { label: "Incassi del mese", value: fmtMoney(monthRevenue), icon: Euro, tone: "bg-accent text-accent-foreground" },
  ];

  const stays = [
    ...reservations.filter((r) => r.status !== "cancelled").map((r) => ({ check_in: r.check_in, check_out: r.check_out })),
    ...blocks.map((b: any) => ({ check_in: b.check_in, check_out: b.check_out })),
  ];
  const singleRoomId = rooms.length === 1 ? rooms[0].id : undefined;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {stats.map((s) => (
          <div key={s.label} className="rounded-xl border border-border bg-card p-5 shadow-[var(--shadow-card)]">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{s.label}</span>
              <div className={`flex h-9 w-9 items-center justify-center rounded-lg ${s.tone}`}>
                <s.icon className="h-4 w-4" />
              </div>
            </div>
            <div className="mt-3 text-2xl font-bold">{s.value}</div>
          </div>
        ))}
      </div>

      <MonthCalendar stays={stays} roomId={singleRoomId} />

      <div className="grid gap-6 lg:grid-cols-2">
        <Section title="Check-in di oggi" icon={CalendarCheck} empty="Nessun arrivo oggi">
          {checkInsToday.map((r) => (
            <div key={r.id} className="flex items-center justify-between gap-2 py-3">
              <ResRow r={r} />
              {r.status !== "checked_in" && r.status !== "checked_out" && (
                <Button size="sm" onClick={() => setCheckInTarget(r.id)} className="shrink-0">
                  <LogIn className="mr-1 h-3.5 w-3.5" /> Effettua check-in
                </Button>
              )}
            </div>
          ))}
        </Section>
        <Section title="Check-out di oggi" icon={CalendarX} empty="Nessuna partenza oggi">
          {checkOutsToday.map((r) => (
            <ResRow key={r.id} r={r} />
          ))}
        </Section>
        <Section title="In casa adesso" icon={Users} empty="Nessun ospite in casa">
          {occupiedToday.map((r) => (
            <ResRow key={r.id} r={r} />
          ))}
        </Section>
        <Section title="Prossimi arrivi" icon={TrendingUp} empty="Nessuna prenotazione in arrivo">
          {upcoming.map((r) => (
            <ResRow key={r.id} r={r} />
          ))}
        </Section>
      </div>

      {checkInTarget && (
        <CheckInDialog
          reservationId={checkInTarget}
          open={!!checkInTarget}
          onOpenChange={(v) => !v && setCheckInTarget(null)}
          onDone={() => qc.invalidateQueries({ queryKey: ["reservations"] })}
        />
      )}
    </div>
  );
}

function Section({ title, icon: Icon, empty, children }: { title: string; icon: typeof CalendarCheck; empty: string; children: React.ReactNode }) {
  const arr = Array.isArray(children) ? children : [children];
  const hasItems = arr.filter(Boolean).length > 0;
  return (
    <div className="rounded-xl border border-border bg-card p-5 shadow-[var(--shadow-card)]">
      <div className="mb-3 flex items-center gap-2">
        <Icon className="h-4 w-4 text-muted-foreground" />
        <h2 className="text-sm font-semibold">{title}</h2>
      </div>
      {hasItems ? <div className="divide-y divide-border">{children}</div> : <p className="py-6 text-center text-sm text-muted-foreground">{empty}</p>}
    </div>
  );
}

function ResRow({ r }: { r: any }) {
  const guest = r.primary_guest ? `${r.primary_guest.first_name} ${r.primary_guest.last_name}` : "Senza nome";
  return (
    <Link to="/reservations/$id" params={{ id: r.id }} className="flex items-center justify-between py-3 hover:bg-muted/40">
      <div>
        <div className="text-sm font-medium">{guest}</div>
        <div className="text-xs text-muted-foreground">
          {fmtDateShort(r.check_in)} → {fmtDateShort(r.check_out)} · {nightsBetween(r.check_in, r.check_out)} notti
        </div>
      </div>
      <div className="text-right">
        <div className="text-sm font-semibold">{fmtMoney(r.total_amount)}</div>
        <div className="text-xs text-muted-foreground">{r.channel}</div>
      </div>
    </Link>
  );
}