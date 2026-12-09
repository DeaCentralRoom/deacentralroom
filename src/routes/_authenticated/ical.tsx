import { createFileRoute } from "@tanstack/react-router";
import { useSuspenseQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { icalFeedsQuery, icalBlocksQuery, icalSyncLogQuery, roomsQuery } from "@/lib/queries";
import { supabase } from "@/integrations/supabase/client";
import { syncIcalFeed, syncAllFeeds } from "@/lib/ical-sync.functions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useState } from "react";
import { toast } from "sonner";
import { Plus, RefreshCw, Trash2, Link2, AlertTriangle, CheckCircle2, X, Copy } from "lucide-react";
import { fmtDate } from "@/lib/date-utils";

export const Route = createFileRoute("/_authenticated/ical")({
  loader: ({ context }) => {
    void context.queryClient.ensureQueryData(icalFeedsQuery);
    void context.queryClient.ensureQueryData(icalBlocksQuery);
    void context.queryClient.ensureQueryData(icalSyncLogQuery);
    void context.queryClient.ensureQueryData(roomsQuery);
  },
  component: IcalPage,
});

const PROVIDERS = ["Booking.com", "Airbnb", "Vrbo", "Expedia", "Altro"];

function IcalPage() {
  const { data: feeds } = useSuspenseQuery(icalFeedsQuery);
  const { data: blocks } = useSuspenseQuery(icalBlocksQuery);
  const { data: logs } = useSuspenseQuery(icalSyncLogQuery);
  const { data: rooms } = useSuspenseQuery(roomsQuery);
  const qc = useQueryClient();
  const sync = useServerFn(syncIcalFeed);
  const syncAll = useServerFn(syncAllFeeds);
  const [adding, setAdding] = useState(false);
  const [form, setForm] = useState({ provider: "Booking.com", url: "", room_id: rooms[0]?.id ?? "" });
  const [syncing, setSyncing] = useState<string | null>(null);

  const invalidateAll = () =>
    qc.invalidateQueries({ predicate: q => ["ical_feeds","ical_blocks","ical_sync_log","reservations"].includes(q.queryKey[0] as string) });

  const addFeed = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.url.startsWith("http")) return toast.error("Inserisci un URL valido");
    const { error } = await supabase.from("ical_feeds").insert(form);
    if (error) return toast.error(error.message);
    setAdding(false);
    setForm({ provider: "Booking.com", url: "", room_id: rooms[0]?.id ?? "" });
    await invalidateAll();
    toast.success("Feed iCal aggiunto. Avvia la sincronizzazione.");
  };

  const doSync = async (id: string) => {
    setSyncing(id);
    try {
      const r = await sync({ data: { feedId: id } });
      toast.success(`Sincronizzato: +${r.added} nuovi, ${r.updated} aggiornati, ${r.removed} rimossi${r.conflicts > 0 ? `, ⚠ ${r.conflicts} conflitti` : ""}`);
      await invalidateAll();
    } catch (e: any) {
      toast.error(e?.message ?? "Errore sincronizzazione");
    } finally {
      setSyncing(null);
    }
  };

  const doSyncAll = async () => {
    setSyncing("all");
    try {
      await syncAll({});
      toast.success("Tutti i feed sincronizzati");
      await invalidateAll();
    } catch (e: any) {
      toast.error(e?.message ?? "Errore");
    } finally {
      setSyncing(null);
    }
  };

  const removeFeed = async (id: string) => {
    if (!confirm("Eliminare questo feed e tutti i blocchi importati?")) return;
    const { error } = await supabase.from("ical_feeds").delete().eq("id", id);
    if (error) return toast.error(error.message);
    await invalidateAll();
    toast.success("Feed eliminato");
  };

  const copyExport = (room: any) => {
    if (!room.ical_export_token) return toast.error("Token mancante");
    const url = `${window.location.origin}/api/public/ical/${room.ical_export_token}`;
    navigator.clipboard.writeText(url);
    toast.success("Link copiato — incollalo su Booking/Airbnb come export iCal");
  };

  return (
    <div className="space-y-6">
      {/* Spiegazione iCal */}
      <div className="rounded-xl border border-border bg-card p-5 shadow-[var(--shadow-card)]">
        <h2 className="text-base font-semibold">Come funziona la sincronizzazione iCal</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          Il protocollo iCal funziona in <b>pull</b>: i portali (Booking, Airbnb) scaricano periodicamente
          il tuo calendario e tu scarichi i loro. <b>Non c'è un push istantaneo</b> (limite tecnico del protocollo).
          La frequenza tipica è ogni 2–4 ore.
        </p>
        <ol className="mt-3 list-decimal space-y-1 pl-5 text-sm">
          <li><b>Esporta</b> il tuo calendario verso i portali: copia il link di ogni alloggio (sotto) e incollalo su Booking/Airbnb come "Calendario iCal esterno".</li>
          <li><b>Importa</b> i loro calendari qui sotto: aggiungi gli URL .ics che ti forniscono i portali e sincronizza.</li>
          <li>Le prenotazioni esterne diventeranno <b>blocchi grigi</b> nel planner e bloccheranno la disponibilità.</li>
          <li>Eventuali <b>conflitti</b> (doppia prenotazione) vengono segnalati.</li>
        </ol>
      </div>

      {/* Export URLs */}
      <div className="rounded-xl border border-border bg-card p-5 shadow-[var(--shadow-card)]">
        <h3 className="mb-3 text-sm font-semibold uppercase tracking-wide text-muted-foreground">Esporta verso Booking/Airbnb</h3>
        <div className="space-y-2">
          {rooms.map(r => (
            <div key={r.id} className="flex items-center justify-between gap-2 rounded-md border border-border p-3">
              <div>
                <div className="text-sm font-medium">{r.name}</div>
                <div className="truncate text-xs text-muted-foreground">
                  {r.ical_export_token ? `/api/public/ical/${r.ical_export_token.slice(0,12)}…` : "Token non generato"}
                </div>
              </div>
              <Button size="sm" variant="outline" onClick={() => copyExport(r)}>
                <Copy className="mr-1 h-3 w-3" /> Copia link
              </Button>
            </div>
          ))}
        </div>
      </div>

      {/* Import feeds */}
      <div className="rounded-xl border border-border bg-card p-5 shadow-[var(--shadow-card)]">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">Importa da Booking/Airbnb</h3>
          <div className="flex gap-2">
            <Button size="sm" variant="outline" disabled={!feeds.length || syncing === "all"} onClick={doSyncAll}>
              <RefreshCw className={`mr-1 h-3 w-3 ${syncing === "all" ? "animate-spin" : ""}`} /> Sincronizza tutti
            </Button>
            <Button size="sm" onClick={() => setAdding(true)}><Plus className="mr-1 h-3 w-3" /> Nuovo feed</Button>
          </div>
        </div>
        {feeds.length === 0 ? (
          <div className="rounded-md border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
            Nessun feed importato. Aggiungi gli URL iCal di Booking/Airbnb.
          </div>
        ) : (
          <div className="space-y-2">
            {feeds.map(f => (
              <div key={f.id} className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-border p-3">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <Link2 className="h-3.5 w-3.5 text-muted-foreground" />
                    <span className="font-medium text-sm">{f.provider}</span>
                    <span className="text-xs text-muted-foreground">→ {(f as any).room?.name}</span>
                    {f.last_status === "ok" && <CheckCircle2 className="h-3.5 w-3.5 text-success" />}
                    {f.last_status === "warning" && <AlertTriangle className="h-3.5 w-3.5 text-warning" />}
                    {f.last_status === "error" && <AlertTriangle className="h-3.5 w-3.5 text-destructive" />}
                  </div>
                  <div className="truncate text-xs text-muted-foreground">{f.url}</div>
                  <div className="mt-1 text-xs text-muted-foreground">
                    {f.last_sync_at ? `Ultima sync: ${fmtDate(f.last_sync_at, "dd MMM HH:mm")} • ${f.events_count} eventi` : "Mai sincronizzato"}
                    {f.last_error && <span className="ml-2 text-destructive">• {f.last_error}</span>}
                  </div>
                </div>
                <div className="flex gap-1">
                  <Button size="sm" variant="outline" disabled={syncing === f.id} onClick={() => doSync(f.id)}>
                    <RefreshCw className={`h-3 w-3 ${syncing === f.id ? "animate-spin" : ""}`} />
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => removeFeed(f.id)}>
                    <Trash2 className="h-3 w-3" />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* External blocks */}
      {blocks.length > 0 && (
        <div className="rounded-xl border border-border bg-card p-5 shadow-[var(--shadow-card)]">
          <h3 className="mb-3 text-sm font-semibold uppercase tracking-wide text-muted-foreground">Prenotazioni esterne importate ({blocks.length})</h3>
          <div className="space-y-1.5">
            {blocks.slice(0, 20).map(b => (
              <div key={b.id} className="flex items-center justify-between rounded-md bg-muted/30 px-3 py-2 text-sm">
                <div>
                  <span className="font-medium">{(b as any).feed?.provider}</span>
                  <span className="ml-2 text-muted-foreground">{b.summary || "—"}</span>
                </div>
                <div className="text-xs text-muted-foreground">{fmtDate(b.check_in)} → {fmtDate(b.check_out)}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Sync log */}
      {logs.length > 0 && (
        <div className="rounded-xl border border-border bg-card p-5 shadow-[var(--shadow-card)]">
          <h3 className="mb-3 text-sm font-semibold uppercase tracking-wide text-muted-foreground">Storico sincronizzazioni</h3>
          <div className="space-y-1">
            {logs.slice(0, 15).map(l => (
              <div key={l.id} className="flex items-center justify-between rounded-md px-3 py-1.5 text-xs">
                <div className="flex items-center gap-2">
                  <span className={`inline-block h-2 w-2 rounded-full ${l.status === "ok" ? "bg-success" : l.status === "warning" ? "bg-warning" : "bg-destructive"}`} />
                  <span>{(l as any).feed?.provider ?? "—"}</span>
                  <span className="text-muted-foreground">{l.message}</span>
                </div>
                <div className="text-muted-foreground">
                  +{l.events_added}/~{l.events_updated}/-{l.events_removed}
                  {l.conflicts_detected ? <span className="ml-2 text-warning">⚠{l.conflicts_detected}</span> : null}
                  <span className="ml-3">{fmtDate(l.created_at, "dd/MM HH:mm")}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {adding && (
        <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-foreground/40 p-4">
          <div className="my-8 w-full max-w-md rounded-xl border border-border bg-card p-6 shadow-[var(--shadow-elegant)]">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-semibold">Nuovo feed iCal</h2>
              <button onClick={() => setAdding(false)}><X className="h-4 w-4" /></button>
            </div>
            <form onSubmit={addFeed} className="space-y-3">
              <div>
                <Label>Portale</Label>
                <select className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2 text-sm" value={form.provider} onChange={e => setForm({ ...form, provider: e.target.value })}>
                  {PROVIDERS.map(p => <option key={p} value={p}>{p}</option>)}
                </select>
              </div>
              <div className="hidden">
                <Label>Alloggio</Label>
                <select className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2 text-sm" value={form.room_id} onChange={e => setForm({ ...form, room_id: e.target.value })} required>
                  {rooms.map(r => <option key={r.id} value={r.id}>{r.name}</option>)}
                </select>
              </div>
              <div>
                <Label>URL iCal (.ics)</Label>
                <Input value={form.url} onChange={e => setForm({ ...form, url: e.target.value })} placeholder="https://admin.booking.com/...ics" required />
                <p className="mt-1 text-xs text-muted-foreground">Lo trovi nella sezione "Calendario → Sincronizza calendari" del tuo portale.</p>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <Button type="button" variant="outline" onClick={() => setAdding(false)}>Annulla</Button>
                <Button type="submit">Aggiungi</Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}