import { createFileRoute } from "@tanstack/react-router";
import { useSuspenseQuery, useQueryClient } from "@tanstack/react-query";
import { housekeepingQuery } from "@/lib/queries";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { fmtDateShort } from "@/lib/date-utils";

export const Route = createFileRoute("/_authenticated/housekeeping")({
  loader: ({ context }) => context.queryClient.ensureQueryData(housekeepingQuery),
  component: HousekeepingPage,
});

function HousekeepingPage() {
  const { data: tasks } = useSuspenseQuery(housekeepingQuery);
  const qc = useQueryClient();

  const setStatus = async (id: string, status: string) => {
    const { error } = await supabase.from("housekeeping_tasks").update({
      status, completed_at: status === "done" ? new Date().toISOString() : null,
    }).eq("id", id);
    if (error) return toast.error(error.message);
    await qc.invalidateQueries({ queryKey: ["housekeeping"] });
  };

  const types: Record<string, string> = { cleaning: "Pulizia", checkout_cleaning: "Pulizia post check-out", maintenance: "Manutenzione", inspection: "Ispezione" };
  const statuses: Record<string, string> = { pending: "Da fare", in_progress: "In corso", done: "Completata" };

  return (
    <div className="overflow-hidden rounded-xl border border-border bg-card shadow-[var(--shadow-card)]">
      <table className="w-full text-sm">
        <thead className="bg-muted/50 text-xs uppercase tracking-wide text-muted-foreground">
          <tr>
            <th className="px-4 py-3 text-left">Data</th>
            <th className="px-4 py-3 text-left">Alloggio</th>
            <th className="px-4 py-3 text-left">Tipo</th>
            <th className="px-4 py-3 text-left">Stato</th>
            <th className="px-4 py-3" />
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {tasks.map((t) => (
            <tr key={t.id} className="hover:bg-muted/30">
              <td className="px-4 py-3">{fmtDateShort(t.task_date)}</td>
              <td className="px-4 py-3">{t.room?.name ?? "—"}</td>
              <td className="px-4 py-3 text-muted-foreground">{types[t.task_type] ?? t.task_type}</td>
              <td className="px-4 py-3">
                <span className={`inline-flex rounded-full px-2 py-0.5 text-xs ${
                  t.status === "done" ? "bg-success/15 text-success" :
                  t.status === "in_progress" ? "bg-warning/15 text-warning" :
                  "bg-muted text-muted-foreground"
                }`}>{statuses[t.status]}</span>
              </td>
              <td className="px-4 py-3 text-right">
                {t.status !== "done" && <>
                  {t.status === "pending" && <Button size="sm" variant="outline" onClick={() => setStatus(t.id, "in_progress")}>Inizia</Button>}
                  <Button size="sm" className="ml-2" onClick={() => setStatus(t.id, "done")}>Completa</Button>
                </>}
              </td>
            </tr>
          ))}
          {tasks.length === 0 && <tr><td colSpan={5} className="px-4 py-10 text-center text-muted-foreground">Nessuna pulizia in coda</td></tr>}
        </tbody>
      </table>
    </div>
  );
}