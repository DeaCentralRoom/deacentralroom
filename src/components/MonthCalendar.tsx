import { useMemo, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { ChevronLeft, ChevronRight, FileText, CalendarCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { toISODate, nightsBetween, fmtDateShort } from "@/lib/date-utils";

type Stay = { check_in: string; check_out: string };

export function MonthCalendar({ stays, roomId }: { stays: Stay[]; roomId?: string }) {
  const navigate = useNavigate();
  const today = new Date();
  const [cursor, setCursor] = useState(new Date(today.getFullYear(), today.getMonth(), 1));
  const [checkIn, setCheckIn] = useState<string | null>(null);
  const [checkOut, setCheckOut] = useState<string | null>(null);
  const [open, setOpen] = useState(false);

  const todayISO = toISODate(today);

  const monthLabel = cursor.toLocaleDateString("it-IT", { month: "long", year: "numeric" });
  const year = cursor.getFullYear();
  const month = cursor.getMonth();
  const firstDay = new Date(year, month, 1);
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  // Monday-first offset
  const offset = (firstDay.getDay() + 6) % 7;

  // Index by date string
  const dayInfo = useMemo(() => {
    const map = new Map<string, { isCheckIn: boolean; isCheckOut: boolean; isMiddle: boolean }>();
    for (const s of stays) {
      const ci = s.check_in;
      const co = s.check_out;
      if (!ci || !co) continue;
      // mark check_in
      const e = map.get(ci) ?? { isCheckIn: false, isCheckOut: false, isMiddle: false };
      e.isCheckIn = true;
      map.set(ci, e);
      // mark check_out
      const e2 = map.get(co) ?? { isCheckIn: false, isCheckOut: false, isMiddle: false };
      e2.isCheckOut = true;
      map.set(co, e2);
      // middle nights
      const d = new Date(ci + "T00:00:00");
      d.setDate(d.getDate() + 1);
      while (toISODate(d) < co) {
        const k = toISODate(d);
        const m = map.get(k) ?? { isCheckIn: false, isCheckOut: false, isMiddle: false };
        m.isMiddle = true;
        map.set(k, m);
        d.setDate(d.getDate() + 1);
      }
    }
    return map;
  }, [stays]);

  const cells: ({ iso: string; day: number } | null)[] = [];
  for (let i = 0; i < offset; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) {
    const iso = toISODate(new Date(year, month, d));
    cells.push({ iso, day: d });
  }
  while (cells.length % 7 !== 0) cells.push(null);

  const canSelectAsStart = (iso: string) => {
    const info = dayInfo.get(iso);
    if (!info) return true;
    if (info.isMiddle) return false;
    if (info.isCheckIn) return false; // already an arrival → only usable as check-out
    return true; // check-out day → available as new check-in
  };
  const canSelectAsEnd = (iso: string, startISO: string) => {
    if (iso <= startISO) return false;
    const info = dayInfo.get(iso);
    if (!info) return true;
    if (info.isMiddle) return false;
    if (info.isCheckOut) return false; // already a departure → only usable as check-in
    // also ensure no occupied day lies strictly between start and iso
    const d = new Date(startISO + "T00:00:00");
    d.setDate(d.getDate() + 1);
    while (toISODate(d) < iso) {
      const k = toISODate(d);
      const m = dayInfo.get(k);
      if (m && (m.isMiddle || m.isCheckIn || m.isCheckOut)) return false;
      d.setDate(d.getDate() + 1);
    }
    return true;
  };

  const onPick = (iso: string) => {
    if (!checkIn || (checkIn && checkOut)) {
      if (!canSelectAsStart(iso)) return;
      setCheckIn(iso);
      setCheckOut(null);
      return;
    }
    if (iso === checkIn) {
      setCheckIn(null);
      return;
    }
    if (iso < checkIn) {
      if (!canSelectAsStart(iso)) return;
      setCheckIn(iso);
      return;
    }
    if (!canSelectAsEnd(iso, checkIn)) return;
    setCheckOut(iso);
  };

  const reset = () => {
    setCheckIn(null);
    setCheckOut(null);
  };

  const goToReservation = () => {
    if (!checkIn || !checkOut) return;
    navigate({ to: "/reservations/new", search: { check_in: checkIn, check_out: checkOut, room: roomId } as any });
  };
  const goToQuote = () => {
    if (!checkIn || !checkOut) return;
    navigate({ to: "/quotes/new", search: { check_in: checkIn, check_out: checkOut, room: roomId } as any });
  };

  const nights = checkIn && checkOut ? nightsBetween(checkIn, checkOut) : 0;

  const weekdays = ["Lun", "Mar", "Mer", "Gio", "Ven", "Sab", "Dom"];

  return (
    <div className="rounded-xl border border-border bg-card p-5 shadow-[var(--shadow-card)]">
      <div className="mb-4 flex items-center justify-between">
        <div>
          <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">Calendario</h2>
          <p className="text-lg font-bold capitalize">{monthLabel}</p>
        </div>
        <div className="flex items-center gap-1">
          <Button size="icon" variant="outline" onClick={() => setCursor(new Date(year, month - 1, 1))}>
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <Button size="sm" variant="outline" onClick={() => { const n = new Date(); setCursor(new Date(n.getFullYear(), n.getMonth(), 1)); }}>Oggi</Button>
          <Button size="icon" variant="outline" onClick={() => setCursor(new Date(year, month + 1, 1))}>
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
        {weekdays.map((w) => <div key={w} className="py-1">{w}</div>)}
      </div>
      <div className="mt-1 grid grid-cols-7 gap-1">
        {cells.map((c, i) => {
          if (!c) return <div key={i} className="aspect-square" />;
          const info = dayInfo.get(c.iso);
          const isToday = c.iso === todayISO;
          const isStart = c.iso === checkIn;
          const isEnd = c.iso === checkOut;
          const inRange = checkIn && checkOut && c.iso > checkIn && c.iso < checkOut;
          const isOccupied = info?.isMiddle;
          const isCi = info?.isCheckIn;
          const isCo = info?.isCheckOut;

          // Selectability
          let selectable = true;
          if (!checkIn || (checkIn && checkOut)) selectable = canSelectAsStart(c.iso);
          else selectable = c.iso === checkIn || c.iso < checkIn ? canSelectAsStart(c.iso) : canSelectAsEnd(c.iso, checkIn);

          return (
            <button
              key={c.iso}
              type="button"
              disabled={!selectable}
              onClick={() => onPick(c.iso)}
              className={`relative aspect-square rounded-md border text-sm transition
                ${isToday ? "border-primary" : "border-transparent"}
                ${selectable ? "hover:bg-muted" : "cursor-not-allowed opacity-60"}
                ${isStart || isEnd ? "bg-primary text-primary-foreground hover:bg-primary" : ""}
                ${inRange ? "bg-primary/15" : ""}
              `}
            >
              <span className={`absolute left-1/2 top-1.5 -translate-x-1/2 font-semibold ${isToday && !(isStart || isEnd) ? "text-primary" : ""}`}>
                {c.day}
              </span>
              {/* Occupancy stripe */}
              {(isOccupied || isCi || isCo) && !(isStart || isEnd) && (
                <span
                  className="absolute bottom-1.5 h-1.5 rounded-full bg-[#2563eb] shadow-[0_0_6px_rgba(37,99,235,0.7)]"
                  style={{
                    left: isCi ? "50%" : "8%",
                    right: isCo ? "50%" : "8%",
                  }}
                />
              )}
            </button>
          );
        })}
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <div className="text-xs text-muted-foreground">
          {checkIn && !checkOut && <>Check-in: <b>{fmtDateShort(checkIn)}</b> — seleziona il check-out</>}
          {checkIn && checkOut && <>{fmtDateShort(checkIn)} → {fmtDateShort(checkOut)} · {nights} notti</>}
          {!checkIn && <>Tocca un giorno per il check-in</>}
        </div>
        <div className="flex gap-2">
          {(checkIn || checkOut) && <Button size="sm" variant="ghost" onClick={reset}>Annulla</Button>}
          <Button size="sm" disabled={!checkIn || !checkOut} onClick={() => setOpen(true)}>Avanti</Button>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap gap-4 text-[11px] text-muted-foreground">
        <span className="flex items-center gap-1.5"><span className="inline-block h-1.5 w-6 rounded-full bg-[#2563eb]" /> Occupato</span>
        <span className="flex items-center gap-1.5"><span className="inline-block h-3 w-3 rounded border border-primary" /> Oggi</span>
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Cosa vuoi creare?</DialogTitle>
            <DialogDescription>
              {checkIn && checkOut ? <>{fmtDateShort(checkIn)} → {fmtDateShort(checkOut)} · {nights} notti</> : null}
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-3 sm:grid-cols-2">
            <button onClick={goToQuote} className="flex flex-col items-start gap-2 rounded-lg border border-border p-4 text-left hover:border-primary hover:bg-muted/40">
              <FileText className="h-5 w-5 text-primary" />
              <div className="font-semibold">Preventivo</div>
              <div className="text-xs text-muted-foreground">Crea un'offerta da inviare al cliente</div>
            </button>
            <button onClick={goToReservation} className="flex flex-col items-start gap-2 rounded-lg border border-border p-4 text-left hover:border-primary hover:bg-muted/40">
              <CalendarCheck className="h-5 w-5 text-primary" />
              <div className="font-semibold">Prenotazione</div>
              <div className="text-xs text-muted-foreground">Blocca queste date come prenotata</div>
            </button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}