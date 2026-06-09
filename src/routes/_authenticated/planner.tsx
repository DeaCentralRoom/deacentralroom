import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { reservationsQuery, roomsQuery, icalBlocksQuery } from "@/lib/queries";
import { fmtDate, toISODate, addDays } from "@/lib/date-utils";
import { useState, useMemo } from "react";
import { ChevronLeft, ChevronRight, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/_authenticated/planner")({
  loader: ({ context }) => {
    void context.queryClient.ensureQueryData(reservationsQuery);
    void context.queryClient.ensureQueryData(roomsQuery);
    void context.queryClient.ensureQueryData(icalBlocksQuery);
  },
  component: Planner,
});

const DAYS = 30;

function Planner() {
  const { data: rooms } = useSuspenseQuery(roomsQuery);
  const { data: reservations } = useSuspenseQuery(reservationsQuery);
  const { data: blocks } = useSuspenseQuery(icalBlocksQuery);
  const [start, setStart] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() - 2);
    return d;
  });

  const dates = useMemo(() => Array.from({ length: DAYS }, (_, i) => addDays(start, i)), [start]);
  const todayISO = toISODate(new Date());

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Button size="sm" variant="outline" onClick={() => setStart(addDays(start, -7))}>
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <Button size="sm" variant="outline" onClick={() => setStart(new Date())}>Oggi</Button>
          <Button size="sm" variant="outline" onClick={() => setStart(addDays(start, 7))}>
            <ChevronRight className="h-4 w-4" />
          </Button>
          <span className="ml-2 text-sm text-muted-foreground">
            {fmtDate(dates[0])} — {fmtDate(dates[dates.length - 1])}
          </span>
        </div>
        <Link to="/reservations/new">
          <Button size="sm"><Plus className="mr-1 h-4 w-4" /> Nuova prenotazione</Button>
        </Link>
      </div>

      <div className="overflow-x-auto rounded-xl border border-border bg-card shadow-[var(--shadow-card)]">
        <div className="min-w-max">
          {/* Header */}
          <div className="flex border-b border-border bg-muted/40">
            <div className="w-40 shrink-0 border-r border-border p-3 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Alloggio
            </div>
            {dates.map((d) => {
              const iso = toISODate(d);
              const isToday = iso === todayISO;
              const dow = d.getDay();
              const isWeekend = dow === 0 || dow === 6;
              return (
                <div
                  key={iso}
                  className={`w-14 shrink-0 border-r border-border py-2 text-center text-[11px] ${
                    isToday ? "bg-primary/10 font-bold text-primary" : isWeekend ? "bg-muted/30" : ""
                  }`}
                >
                  <div className="text-muted-foreground">{fmtDate(d, "EEE")}</div>
                  <div className="text-sm font-semibold text-foreground">{d.getDate()}</div>
                </div>
              );
            })}
          </div>

          {/* Rows */}
          {rooms.map((room) => (
            <div key={room.id} className="flex border-b border-border last:border-b-0">
              <div className="w-40 shrink-0 border-r border-border p-3">
                <div className="text-sm font-medium">{room.name}</div>
                <div className="text-xs text-muted-foreground">max {room.max_occupancy}</div>
              </div>
              <div className="relative flex">
                {dates.map((d) => {
                  const iso = toISODate(d);
                  const isWeekend = d.getDay() === 0 || d.getDay() === 6;
                  return (
                    <Link
                      key={iso}
                      to="/reservations/new"
                      search={{ room: room.id, date: iso } as any}
                      className={`flex h-16 w-14 shrink-0 items-center justify-center border-r border-border text-xs text-muted-foreground hover:bg-muted/50 ${
                        isWeekend ? "bg-muted/20" : ""
                      } ${iso === todayISO ? "bg-primary/5" : ""}`}
                    >
                      +
                    </Link>
                  );
                })}
                {/* Reservation bars */}
                {reservations
                  .filter((r) => r.room_id === room.id && r.status !== "cancelled")
                  .map((r) => {
                    const startIdx = dates.findIndex((d) => toISODate(d) === r.check_in);
                    const endIdx = dates.findIndex((d) => toISODate(d) === r.check_out);
                    if (startIdx === -1 && endIdx === -1) {
                      const ci = new Date(r.check_in);
                      const co = new Date(r.check_out);
                      if (co < dates[0] || ci > dates[dates.length - 1]) return null;
                    }
                    const s = Math.max(0, startIdx === -1 ? 0 : startIdx);
                    const e = endIdx === -1 ? dates.length : endIdx;
                    const width = (e - s) * 56 - 4;
                    const left = s * 56 + 2;
                    const color =
                      r.status === "checked_in" ? "bg-success/85" :
                      r.status === "checked_out" ? "bg-muted-foreground/60" :
                      r.status === "pending" ? "bg-warning/85" :
                      "bg-primary/85";
                    return (
                      <Link
                        key={r.id}
                        to="/reservations/$id"
                        params={{ id: r.id }}
                        className={`absolute top-2 z-10 flex h-12 items-center overflow-hidden rounded-md px-2 text-xs font-medium text-white shadow-md ring-1 ring-black/10 hover:brightness-110 ${color}`}
                        style={{ left: `${left}px`, width: `${width}px` }}
                      >
                        <span className="truncate">
                          {r.primary_guest ? `${r.primary_guest.last_name} ${r.primary_guest.first_name}` : r.code}
                        </span>
                      </Link>
                    );
                  })}
                {/* External iCal blocks */}
                {blocks
                  .filter((b) => b.room_id === room.id)
                  .map((b) => {
                    const ci = new Date(b.check_in);
                    const co = new Date(b.check_out);
                    if (co < dates[0] || ci > dates[dates.length - 1]) return null;
                    const startIdx = dates.findIndex((d) => toISODate(d) === b.check_in);
                    const endIdx = dates.findIndex((d) => toISODate(d) === b.check_out);
                    const s = Math.max(0, startIdx === -1 ? 0 : startIdx);
                    const e = endIdx === -1 ? dates.length : endIdx;
                    const width = (e - s) * 56 - 4;
                    const left = s * 56 + 2;
                    const provider = (b as any).feed?.provider ?? "Esterno";
                    return (
                      <div
                        key={b.id}
                        title={`${provider}: ${b.summary ?? ""}`}
                        className="absolute top-2 z-[5] flex h-12 items-center overflow-hidden rounded-md bg-[repeating-linear-gradient(45deg,#94a3b8,#94a3b8_6px,#cbd5e1_6px,#cbd5e1_12px)] px-2 text-[10px] font-medium text-white shadow-md ring-1 ring-black/10"
                        style={{ left: `${left}px`, width: `${width}px` }}
                      >
                        <span className="truncate">🔒 {provider}</span>
                      </div>
                    );
                  })}
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="flex flex-wrap gap-3 text-xs">
        <Legend color="bg-primary/85" label="Confermata" />
        <Legend color="bg-success/85" label="Check-in" />
        <Legend color="bg-warning/85" label="In attesa" />
        <Legend color="bg-muted-foreground/60" label="Check-out" />
        <Legend color="bg-slate-400" label="Bloccato (Booking/Airbnb)" />
      </div>
    </div>
  );
}

function Legend({ color, label }: { color: string; label: string }) {
  return (
    <div className="flex items-center gap-1.5">
      <div className={`h-3 w-6 rounded ${color}`} />
      <span className="text-muted-foreground">{label}</span>
    </div>
  );
}