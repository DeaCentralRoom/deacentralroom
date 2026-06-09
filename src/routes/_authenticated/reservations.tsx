import { createFileRoute, Link, Outlet, useRouterState } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { reservationsQuery } from "@/lib/queries";
import { fmtDateShort, fmtMoney, nightsBetween } from "@/lib/date-utils";
import { Plus, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useState } from "react";

export const Route = createFileRoute("/_authenticated/reservations")({
  loader: ({ context }) => context.queryClient.ensureQueryData(reservationsQuery),
  component: ReservationsLayout,
});

function ReservationsLayout() {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  if (pathname !== "/reservations") return <Outlet />;
  return <ReservationsList />;
}

function ReservationsList() {
  const { data } = useSuspenseQuery(reservationsQuery);
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("all");

  const filtered = data.filter((r) => {
    if (status !== "all" && r.status !== status) return false;
    if (!q) return true;
    const s = q.toLowerCase();
    const name = r.primary_guest ? `${r.primary_guest.first_name} ${r.primary_guest.last_name}` : "";
    return r.code.toLowerCase().includes(s) || name.toLowerCase().includes(s);
  });

  const statusBadge = (s: string) => {
    const map: Record<string, string> = {
      confirmed: "bg-primary/10 text-primary",
      checked_in: "bg-success/15 text-success",
      checked_out: "bg-muted text-muted-foreground",
      pending: "bg-warning/15 text-warning",
      cancelled: "bg-destructive/10 text-destructive",
      no_show: "bg-destructive/10 text-destructive",
    };
    return map[s] ?? "bg-muted text-muted-foreground";
  };

  const statusLabel: Record<string, string> = {
    confirmed: "Confermata", checked_in: "Check-in", checked_out: "Check-out",
    pending: "In attesa", cancelled: "Annullata", no_show: "No-show",
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-1 items-center gap-2">
          <div className="relative max-w-sm flex-1">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input className="pl-9" placeholder="Cerca per codice o ospite…" value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
          <select value={status} onChange={(e) => setStatus(e.target.value)} className="h-9 rounded-md border border-input bg-background px-3 text-sm">
            <option value="all">Tutti gli stati</option>
            <option value="pending">In attesa</option>
            <option value="confirmed">Confermate</option>
            <option value="checked_in">Check-in</option>
            <option value="checked_out">Check-out</option>
            <option value="cancelled">Annullate</option>
          </select>
        </div>
        <Link to="/reservations/new">
          <Button><Plus className="mr-1 h-4 w-4" /> Nuova</Button>
        </Link>
      </div>

      <div className="overflow-hidden rounded-xl border border-border bg-card shadow-[var(--shadow-card)]">
        <table className="w-full text-sm">
          <thead className="bg-muted/50 text-xs uppercase tracking-wide text-muted-foreground">
            <tr>
              <th className="px-4 py-3 text-left">Codice</th>
              <th className="px-4 py-3 text-left">Ospite</th>
              <th className="px-4 py-3 text-left">Date</th>
              <th className="px-4 py-3 text-left">Notti</th>
              <th className="px-4 py-3 text-left">Canale</th>
              <th className="px-4 py-3 text-left">Totale</th>
              <th className="px-4 py-3 text-left">Stato</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {filtered.map((r) => (
              <tr key={r.id} className="hover:bg-muted/30">
                <td className="px-4 py-3">
                  <Link to="/reservations/$id" params={{ id: r.id }} className="font-mono text-xs font-medium text-primary hover:underline">
                    {r.code}
                  </Link>
                </td>
                <td className="px-4 py-3">
                  {r.primary_guest ? `${r.primary_guest.last_name} ${r.primary_guest.first_name}` : <span className="text-muted-foreground">—</span>}
                </td>
                <td className="px-4 py-3 text-muted-foreground">
                  {fmtDateShort(r.check_in)} → {fmtDateShort(r.check_out)}
                </td>
                <td className="px-4 py-3">{nightsBetween(r.check_in, r.check_out)}</td>
                <td className="px-4 py-3 capitalize text-muted-foreground">{r.channel}</td>
                <td className="px-4 py-3 font-semibold">{fmtMoney(r.total_amount)}</td>
                <td className="px-4 py-3">
                  <span className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ${statusBadge(r.status)}`}>
                    {statusLabel[r.status] ?? r.status}
                  </span>
                </td>
              </tr>
            ))}
            {filtered.length === 0 && (
              <tr><td colSpan={7} className="px-4 py-10 text-center text-muted-foreground">Nessuna prenotazione</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}