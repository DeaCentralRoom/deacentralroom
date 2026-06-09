import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { paymentsQuery } from "@/lib/queries";
import { fmtDateShort, fmtMoney } from "@/lib/date-utils";

export const Route = createFileRoute("/_authenticated/payments")({
  loader: ({ context }) => context.queryClient.ensureQueryData(paymentsQuery),
  component: PaymentsPage,
});

function PaymentsPage() {
  const { data: payments } = useSuspenseQuery(paymentsQuery);
  const total = payments.reduce((s, p) => s + Number(p.amount), 0);
  const monthStart = new Date().toISOString().slice(0, 7) + "-01";
  const monthTotal = payments.filter((p) => p.paid_at >= monthStart).reduce((s, p) => s + Number(p.amount), 0);

  return (
    <div className="space-y-4">
      <div className="grid gap-4 md:grid-cols-3">
        <Stat label="Totale incassato" value={fmtMoney(total)} />
        <Stat label="Incassi del mese" value={fmtMoney(monthTotal)} />
        <Stat label="Numero transazioni" value={String(payments.length)} />
      </div>
      <div className="overflow-hidden rounded-xl border border-border bg-card shadow-[var(--shadow-card)]">
        <table className="w-full text-sm">
          <thead className="bg-muted/50 text-xs uppercase tracking-wide text-muted-foreground">
            <tr>
              <th className="px-4 py-3 text-left">Data</th>
              <th className="px-4 py-3 text-left">Prenotazione</th>
              <th className="px-4 py-3 text-left">Ospite</th>
              <th className="px-4 py-3 text-left">Metodo</th>
              <th className="px-4 py-3 text-right">Importo</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {payments.map((p: any) => (
              <tr key={p.id} className="hover:bg-muted/30">
                <td className="px-4 py-3">{fmtDateShort(p.paid_at)}</td>
                <td className="px-4 py-3">
                  {p.reservation ? (
                    <Link to="/reservations/$id" params={{ id: p.reservation_id }} className="font-mono text-xs text-primary hover:underline">
                      {p.reservation.code}
                    </Link>
                  ) : "—"}
                </td>
                <td className="px-4 py-3 text-muted-foreground">
                  {p.reservation?.primary_guest ? `${p.reservation.primary_guest.last_name} ${p.reservation.primary_guest.first_name}` : "—"}
                </td>
                <td className="px-4 py-3 capitalize text-muted-foreground">{p.method}</td>
                <td className="px-4 py-3 text-right font-semibold">{fmtMoney(p.amount)}</td>
              </tr>
            ))}
            {payments.length === 0 && <tr><td colSpan={5} className="px-4 py-10 text-center text-muted-foreground">Nessun pagamento</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-border bg-card p-5 shadow-[var(--shadow-card)]">
      <div className="text-xs uppercase tracking-wide text-muted-foreground">{label}</div>
      <div className="mt-2 text-2xl font-bold">{value}</div>
    </div>
  );
}