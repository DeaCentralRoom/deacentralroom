import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery, useQueryClient } from "@tanstack/react-query";
import { quotesQuery } from "@/lib/queries";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { fmtDate, fmtMoney } from "@/lib/date-utils";
import { Plus, FileText, Trash2 } from "lucide-react";
import { toast } from "sonner";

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
  const { data: quotes } = useSuspenseQuery(quotesQuery);
  const qc = useQueryClient();

  const remove = async (id: string) => {
    if (!confirm("Eliminare questo preventivo?")) return;
    await supabase.from("quotes").delete().eq("id", id);
    await qc.invalidateQueries({ queryKey: ["quotes"] });
    toast.success("Eliminato");
  };

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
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
            {quotes.length === 0 && (
              <tr><td colSpan={6} className="p-8 text-center text-muted-foreground">Nessun preventivo</td></tr>
            )}
            {quotes.map(q => {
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