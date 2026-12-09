import { createFileRoute, Link, Outlet, useRouterState } from "@tanstack/react-router";
import { useSuspenseQuery, useQueryClient } from "@tanstack/react-query";
import { quotesQuery } from "@/lib/queries";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { fmtDate, fmtMoney } from "@/lib/date-utils";
import { Plus, FileText, Trash2, Search } from "lucide-react";
import { toast } from "sonner";
import { useMemo, useState, useEffect } from "react";

export const Route = createFileRoute("/_authenticated/quotes")({
  loader: ({ context }) => context.queryClient.ensureQueryData(quotesQuery),
  component: QuotesPage,
});

const STATUS_LABEL: Record<string, { label: string; cls: string }> = {
  draft: { label: "Bozza", cls: "bg-muted text-muted-foreground" },
  sent: { label: "Inviato", cls: "bg-primary/10 text-primary" },
  accepted: { label: "Accettato", cls: "bg-success/10 text-success" },
  rejected: { label: "Rifiutato", cls: "bg-destructive/10 text-destructive" },
  expired: { label: "Scaduto", cls: "bg-warning/10 text-warning" },
  converted: { label: "Convertito", cls: "bg-success/15 text-success" },
};

function QuotesPage() {
  const pathname = useRouterState({ select: s => s.location.pathname });
  if (pathname !== "/quotes") return <Outlet />;

  const { data: quotes } = useSuspenseQuery(quotesQuery);
  const qc = useQueryClient();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");

  // Auto-mark expired quotes
  useEffect(() => {
    const today = new Date().toISOString().slice(0, 10);
    const toExpire = quotes.filter(
      q => q.valid_until && q.valid_until < today && ["draft", "sent"].includes(q.status),
    );
    if (toExpire.length) {
      void (async () => {
        await supabase.from("quotes").update({ status: "expired" }).in("id", toExpire.map(q => q.id));
        await qc.invalidateQueries({ queryKey: ["quotes"] });
      })();
    }
  }, [quotes, qc]);

  const filtered = useMemo(() => {
    const s = search.trim().toLowerCase();
    return quotes.filter(q => {
      if (statusFilter !== "all" && q.status !== statusFilter) return false;
      if (!s) return true;
      return (
        q.code.toLowerCase().includes(s) ||
        q.guest_name.toLowerCase().includes(s) ||
        (q.guest_email ?? "").toLowerCase().includes(s)
      );
    });
  }, [quotes, search, statusFilter]);

  const totals = useMemo(() => {
    const byStatus = quotes.reduce<Record<string, number>>((acc, q) => {
      acc[q.status] = (acc[q.status] ?? 0) + 1;
      return acc;
    }, {});
    const pipeline = quotes
      .filter(q => ["draft", "sent"].includes(q.status))
      .reduce((sum, q) => sum + Number(q.total_amount), 0);
    return { byStatus, pipeline };
  }, [quotes]);

  const remove = async (id: string) => {
    if (!confirm("Eliminare questo preventivo?")) return;
    const { error } = await supabase.from("quotes").delete().eq("id", id);
    if (error) return toast.error(error.message);
    await qc.invalidateQueries({ queryKey: ["quotes"] });
    toast.success("Eliminato");
  };

  return (
    <div className="space-y-4">
      <div className="grid gap-3 md:grid-cols-4">
        <div className="rounded-xl border border-border bg-card p-4 shadow-[var(--shadow-card)]">
          <div className="text-xs text-muted-foreground">Pipeline aperta</div>
          <div className="mt-1 text-xl font-bold">{fmtMoney(totals.pipeline)}</div>
        </div>
        <div className="rounded-xl border border-border bg-card p-4 shadow-[var(--shadow-card)]">
          <div className="text-xs text-muted-foreground">Inviati</div>
          <div className="mt-1 text-xl font-bold">{totals.byStatus.sent ?? 0}</div>
        </div>
        <div className="rounded-xl border border-border bg-card p-4 shadow-[var(--shadow-card)]">
          <div className="text-xs text-muted-foreground">Accettati</div>
          <div className="mt-1 text-xl font-bold text-success">{totals.byStatus.accepted ?? 0}</div>
        </div>
        <div className="rounded-xl border border-border bg-card p-4 shadow-[var(--shadow-card)]">
          <div className="text-xs text-muted-foreground">Convertiti</div>
          <div className="mt-1 text-xl font-bold text-primary">{totals.byStatus.converted ?? 0}</div>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input className="pl-9" placeholder="Cerca codice, ospite, email…" value={search} onChange={e => setSearch(e.target.value)} />
        </div>
        <select
          className="h-9 rounded-md border border-input bg-background px-3 text-sm"
          value={statusFilter}
          onChange={e => setStatusFilter(e.target.value)}
        >
          <option value="all">Tutti gli stati</option>
          <option value="draft">Bozza</option>
          <option value="sent">Inviato</option>
          <option value="accepted">Accettato</option>
          <option value="rejected">Rifiutato</option>
          <option value="expired">Scaduto</option>
          <option value="converted">Convertito</option>
        </select>
        <Link to="/quotes/new"><Button><Plus className="mr-1 h-4 w-4" /> Nuovo preventivo</Button></Link>
      </div>
      <div className="rounded-xl border border-border bg-card shadow-[var(--shadow-card)] overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="border-b border-border bg-muted/40 text-xs uppercase text-muted-foreground">
            <tr>
              <th className="px-4 py-3 text-left">Codice</th>
              <th className="px-4 py-3 text-left">Ospite</th>
              <th className="px-4 py-3 text-left">Date</th>
              <th className="px-4 py-3 text-right">Totale</th>
              <th className="px-4 py-3 text-center">Stato</th>
              <th className="px-4 py-3"></th>
            </tr>
          </thead>
          <tbody>
            {filtered.length === 0 && (
              <tr><td colSpan={6} className="p-8 text-center text-muted-foreground">
                {quotes.length === 0 ? "Nessun preventivo. Creane uno per iniziare." : "Nessun risultato per i filtri selezionati."}
              </td></tr>
            )}
            {filtered.map(q => {
              const s = STATUS_LABEL[q.status] ?? STATUS_LABEL.draft;
              return (
                <tr key={q.id} className="border-b border-border last:border-b-0 hover:bg-muted/30">
                  <td className="px-4 py-3 font-mono text-xs">{q.code}</td>
                  <td className="px-4 py-3">{q.guest_name}</td>
                  <td className="px-4 py-3 text-muted-foreground">{fmtDate(q.check_in, "dd/MM")} → {fmtDate(q.check_out, "dd/MM/yy")}</td>
                  <td className="px-4 py-3 text-right font-semibold">{fmtMoney(q.total_amount)}</td>
                  <td className="px-4 py-3 text-center">
                    <span className={`inline-flex rounded-full px-2 py-0.5 text-xs ${s.cls}`}>{s.label}</span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <Link to="/quotes/$id" params={{ id: q.id }}>
                      <Button size="sm" variant="ghost"><FileText className="h-3.5 w-3.5" /></Button>
                    </Link>
                    <Button size="sm" variant="ghost" onClick={() => remove(q.id)}><Trash2 className="h-3.5 w-3.5" /></Button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}