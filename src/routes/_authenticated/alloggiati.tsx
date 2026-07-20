import { createFileRoute } from "@tanstack/react-router";
import { useSuspenseQuery, useQueryClient, useQuery } from "@tanstack/react-query";
import { reservationsQuery, alloggiatiExportsQuery } from "@/lib/queries";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { fmtDateShort, nightsBetween } from "@/lib/date-utils";
import { CheckCircle2, XCircle, RefreshCw, Send, FileSearch, AlertTriangle, ShieldCheck, Loader2, Copy, ChevronDown, ChevronUp } from "lucide-react";
import {
  alloggiatiStatusFn,
  alloggiatiTestLoginFn,
  alloggiatiSyncTabelleFn,
  alloggiatiSendFn,
} from "@/lib/alloggiati/alloggiati.functions";
import { buildSchedineForReservation } from "@/lib/alloggiati/record";
import { ITALY_STATO_CODE } from "@/components/AlloggiatiCodePicker";

export const Route = createFileRoute("/_authenticated/alloggiati")({
  loader: ({ context }) => {
    void context.queryClient.ensureQueryData(reservationsQuery);
    void context.queryClient.ensureQueryData(alloggiatiExportsQuery);
  },
  component: AlloggiatiPage,
});

function AlloggiatiPage() {
  const { data: reservations } = useSuspenseQuery(reservationsQuery);
  const { data: exports } = useSuspenseQuery(alloggiatiExportsQuery);
  const qc = useQueryClient();

  const checkStatus = useServerFn(alloggiatiStatusFn);
  const testLogin = useServerFn(alloggiatiTestLoginFn);
  const syncTabelle = useServerFn(alloggiatiSyncTabelleFn);
  const sendSchedine = useServerFn(alloggiatiSendFn);

  const status = useQuery({ queryKey: ["alloggiati-status"], queryFn: () => checkStatus() });
  const [busy, setBusy] = useState<string | null>(null);

  const [selectedId, setSelectedId] = useState<string>("");
  const eligible = useMemo(
    () => reservations.filter((r: any) => r.status !== "cancelled" && r.primary_guest && r.check_in),
    [reservations],
  );
  useEffect(() => {
    if (!selectedId && eligible[0]) setSelectedId(eligible[0].id);
  }, [eligible, selectedId]);

  const selected = eligible.find((r: any) => r.id === selectedId);

  const [preview, setPreview] = useState<{ rows: string[]; issues: any[] } | null>(null);
  const [lastResponse, setLastResponse] = useState<any>(null);
  const [showRaw, setShowRaw] = useState(false);

  const buildPreview = async () => {
    if (!selected) return;
    const { data: rgs } = await supabase
      .from("reservation_guests")
      .select("*, guest:guests(*)")
      .eq("reservation_id", selected.id);
    const list: any[] = [];
    if (selected.primary_guest) list.push({ guest: selected.primary_guest, primary: true });
    for (const rg of rgs ?? []) {
      if (rg.guest_id === selected.primary_guest_id) continue;
      if (rg.guest) list.push({ guest: rg.guest, primary: false });
    }
    if (list.length === 0) { toast.error("Nessun ospite registrato (effettua prima il check-in)"); return; }
    const built = buildSchedineForReservation({
      checkIn: selected.check_in,
      permanenza: nightsBetween(selected.check_in, selected.check_out),
      guests: list.map(({ guest, primary }) => ({
        isPrimary: primary,
        last_name: guest.last_name ?? "",
        first_name: guest.first_name ?? "",
        gender: (guest.gender as any) ?? "M",
        birth_date: guest.birth_date ?? "",
        birth_province: guest.birth_province || (guest.birth_country === ITALY_STATO_CODE ? "" : "EE"),
        birth_place_code: guest.birth_country === ITALY_STATO_CODE ? (guest.birth_place ?? "") : (guest.birth_country ?? ""),
        citizenship_code: guest.citizenship ?? "",
        document_type: guest.document_type,
        document_number: guest.document_number,
        document_issue_code: guest.document_issue_country === ITALY_STATO_CODE
          ? (guest.document_issue_place ?? "")
          : (guest.document_issue_country ?? ""),
      })),
    });
    setPreview(built);
  };

  const doTestLogin = async () => {
    setBusy("login");
    try {
      const r = await testLogin();
      r.ok ? toast.success("Credenziali Alloggiati Web valide") : toast.error("Login non riuscito");
      qc.invalidateQueries({ queryKey: ["alloggiati-status"] });
    } catch (e: any) { toast.error(e?.message ?? "Errore"); }
    finally { setBusy(null); }
  };

  const doSync = async () => {
    setBusy("sync");
    try {
      const r = await syncTabelle();
      toast.success(`Tabelle sincronizzate: ${r.comuni} comuni, ${r.stati} stati`);
    } catch (e: any) { toast.error(e?.message ?? "Sync fallita"); }
    finally { setBusy(null); }
  };

  const doSend = async (dryRun: boolean) => {
    if (!selected || !preview || preview.issues.length || preview.rows.length === 0) {
      return toast.error("Risolvi prima gli errori nell'anteprima");
    }
    setBusy(dryRun ? "test" : "send");
    setLastResponse(null);
    try {
      const r = await sendSchedine({ data: { reservationId: selected.id, schedine: preview.rows, dryRun } });
      setLastResponse(r);
      if (r.ok) {
        toast.success(dryRun ? "Test riuscito: schedine valide" : "Schedine inviate al portale");
        if (!dryRun) qc.invalidateQueries({ queryKey: ["alloggiati_exports"] });
      } else {
        toast.error(`Errore ${r.erroreNumero ?? ""}: ${r.erroreDettaglio ?? "controlla i dati"}`);
      }
    } catch (e: any) { toast.error(e?.message ?? "Invio fallito"); }
    finally { setBusy(null); }
  };

  const copyRaw = async () => {
    if (!lastResponse?.raw) return;
    await navigator.clipboard.writeText(lastResponse.raw);
    toast.success("XML copiato negli appunti");
  };

  const configured = status.data?.configured;

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-border bg-card p-5 shadow-[var(--shadow-card)]">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold">Alloggiati Web — Polizia di Stato</h2>
            <p className="text-xs text-muted-foreground">
              Trasmissione diretta delle schedine entro 24h dall'arrivo (servizio SOAP ufficiale).
            </p>
          </div>
          <div className="flex items-center gap-2">
            {status.isLoading ? (
              <span className="text-xs text-muted-foreground"><Loader2 className="inline h-3 w-3 animate-spin" /> verifica…</span>
            ) : configured ? (
              <span className="inline-flex items-center gap-1 rounded-md bg-success/10 px-2 py-1 text-xs text-success">
                <ShieldCheck className="h-3.5 w-3.5" /> Credenziali presenti
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 rounded-md bg-warning/10 px-2 py-1 text-xs text-warning">
                <AlertTriangle className="h-3.5 w-3.5" /> Credenziali mancanti
              </span>
            )}
          </div>
        </div>
        {!configured && (
          <div className="mt-3 rounded-md border border-warning/40 bg-warning/5 p-3 text-xs text-warning-foreground">
            Aggiungi i 3 segreti dalle Impostazioni → Segreti del progetto: <code>ALLOGGIATI_USERNAME</code>, <code>ALLOGGIATI_PASSWORD</code>, <code>ALLOGGIATI_WSKEY</code>. Le riceverai dalla Questura una volta abilitato l'accesso al portale.
          </div>
        )}
        <div className="mt-4 flex flex-wrap gap-2">
          <Button size="sm" variant="outline" disabled={!configured || busy === "login"} onClick={doTestLogin}>
            {busy === "login" ? <Loader2 className="mr-1 h-3.5 w-3.5 animate-spin" /> : <ShieldCheck className="mr-1 h-3.5 w-3.5" />}
            Test login
          </Button>
          <Button size="sm" variant="outline" disabled={!configured || busy === "sync"} onClick={doSync}>
            {busy === "sync" ? <Loader2 className="mr-1 h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="mr-1 h-3.5 w-3.5" />}
            Sincronizza tabelle ministeriali
          </Button>
        </div>
      </div>

      <div className="rounded-xl border border-border bg-card p-5 shadow-[var(--shadow-card)]">
        <h2 className="mb-3 text-base font-semibold">Finestra di prova</h2>
        <div className="flex flex-wrap items-end gap-3">
          <div className="flex-1 min-w-[260px]">
            <label className="mb-1 block text-xs text-muted-foreground">Prenotazione</label>
            <select
              value={selectedId}
              onChange={(e) => { setSelectedId(e.target.value); setPreview(null); }}
              className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
            >
              {eligible.length === 0 && <option value="">Nessuna prenotazione disponibile</option>}
              {eligible.map((r: any) => (
                <option key={r.id} value={r.id}>
                  {r.code} · {r.primary_guest?.last_name ?? "?"} · {fmtDateShort(r.check_in)} → {fmtDateShort(r.check_out)}
                </option>
              ))}
            </select>
          </div>
          <Button size="sm" variant="outline" onClick={buildPreview} disabled={!selected}>
            <FileSearch className="mr-1 h-3.5 w-3.5" /> Genera anteprima
          </Button>
        </div>

        {preview && (
          <div className="mt-4 space-y-3">
            <div className="font-mono text-[10px] text-muted-foreground">
              {/* Righello caratteri 1..168 */}
              <div className="overflow-x-auto whitespace-pre">
                {Array.from({ length: 17 }, (_, i) => `${String((i + 1) * 10).padStart(10, " ")}`).join("").slice(0, 168)}
              </div>
              <div className="overflow-x-auto whitespace-pre">{"1234567890".repeat(17).slice(0, 168)}</div>
            </div>
            <div className="space-y-1">
              {preview.rows.map((row, i) => (
                <div key={i} className="overflow-x-auto rounded bg-muted/30 px-2 py-1 font-mono text-[11px]">
                  <span className="mr-2 text-muted-foreground">{String(i + 1).padStart(2, "0")}</span>
                  <span className="whitespace-pre">{row}</span>
                  <span className="ml-2 text-muted-foreground">({row.length})</span>
                </div>
              ))}
            </div>
            {preview.issues.length > 0 ? (
              <div className="rounded-md border border-destructive/40 bg-destructive/5 p-3 text-xs">
                <div className="mb-1 font-semibold text-destructive">Errori da risolvere prima dell'invio:</div>
                <ul className="list-disc pl-4 space-y-0.5">
                  {preview.issues.map((iss, idx) => (
                    <li key={idx}>Ospite #{iss.index + 1}: {iss.issues.map((x: any) => x.message).join(", ")}</li>
                  ))}
                </ul>
              </div>
            ) : (
              <div className="rounded-md border border-success/40 bg-success/5 p-3 text-xs text-success-foreground">
                ✓ Tutte le {preview.rows.length} schedine sono formattate correttamente (168 caratteri).
              </div>
            )}
            <div className="flex flex-wrap gap-2">
              <Button size="sm" variant="outline" disabled={!configured || busy !== null || preview.issues.length > 0} onClick={() => doSend(true)}>
                {busy === "test" ? <Loader2 className="mr-1 h-3.5 w-3.5 animate-spin" /> : <FileSearch className="mr-1 h-3.5 w-3.5" />}
                Test invio SOAP (non trasmette)
              </Button>
              <Button size="sm" disabled={!configured || busy !== null || preview.issues.length > 0} onClick={() => doSend(false)}>
                {busy === "send" ? <Loader2 className="mr-1 h-3.5 w-3.5 animate-spin" /> : <Send className="mr-1 h-3.5 w-3.5" />}
                Invio reale al portale
              </Button>
            </div>

            {lastResponse && (
              <div className={`mt-4 rounded-lg border p-4 ${lastResponse.ok ? "border-success/40 bg-success/5" : "border-destructive/40 bg-destructive/5"}`}>
                <div className="mb-3 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    {lastResponse.ok ? <CheckCircle2 className="h-4 w-4 text-success" /> : <XCircle className="h-4 w-4 text-destructive" />}
                    <span className="text-sm font-semibold">
                      Risposta ministeriale — {lastResponse.dryRun ? "Test" : "Invio reale"} · {lastResponse.ok ? "OK" : "ERRORE"}
                    </span>
                  </div>
                  <span className="text-[11px] text-muted-foreground">{lastResponse.inviate} schedine trasmesse</span>
                </div>

                <dl className="grid grid-cols-1 gap-2 text-xs sm:grid-cols-2">
                  <div>
                    <dt className="text-muted-foreground">Codice errore</dt>
                    <dd className="font-mono">{lastResponse.erroreNumero ?? "—"}</dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">Dettaglio</dt>
                    <dd className="font-mono break-words">{lastResponse.erroreDettaglio ?? "Nessun dettaglio"}</dd>
                  </div>
                </dl>

                <div className="mt-3">
                  <div className="mb-1 text-xs font-semibold">Esito per riga</div>
                  <div className="space-y-1">
                    {preview.rows.map((row, i) => {
                      const invalid = (lastResponse.schedineNonValide ?? []).some((s: string) => s && s.trim() && row.startsWith(s.trim().slice(0, 40)));
                      const ok = lastResponse.ok || !invalid;
                      return (
                        <div key={i} className="flex items-center gap-2 rounded bg-background/50 px-2 py-1 text-[11px]">
                          {ok ? <CheckCircle2 className="h-3.5 w-3.5 text-success shrink-0" /> : <XCircle className="h-3.5 w-3.5 text-destructive shrink-0" />}
                          <span className="font-mono text-muted-foreground">#{String(i + 1).padStart(2, "0")}</span>
                          <span className="truncate font-mono">{row.slice(0, 60)}…</span>
                          <span className={`ml-auto rounded px-1.5 py-0.5 ${ok ? "bg-success/10 text-success" : "bg-destructive/10 text-destructive"}`}>
                            {ok ? "valida" : "scartata"}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="mt-3 flex items-center gap-2">
                  <Button size="sm" variant="outline" onClick={() => setShowRaw(v => !v)}>
                    {showRaw ? <ChevronUp className="mr-1 h-3.5 w-3.5" /> : <ChevronDown className="mr-1 h-3.5 w-3.5" />}
                    {showRaw ? "Nascondi" : "Mostra"} XML grezzo
                  </Button>
                  <Button size="sm" variant="outline" onClick={copyRaw}>
                    <Copy className="mr-1 h-3.5 w-3.5" /> Copia XML
                  </Button>
                </div>
                {showRaw && (
                  <pre className="mt-2 max-h-80 overflow-auto rounded bg-muted/40 p-2 font-mono text-[10px] leading-tight">
{lastResponse.raw ?? "(nessun XML)"}
                  </pre>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      <div className="rounded-xl border border-border bg-card p-5 shadow-[var(--shadow-card)]">
        <h2 className="mb-3 text-base font-semibold">Storico trasmissioni</h2>
        {exports.length === 0 ? (
          <p className="text-sm text-muted-foreground">Nessuna trasmissione registrata.</p>
        ) : (
          <div className="divide-y divide-border">
            {exports.map((e: any) => (
              <div key={e.id} className="flex items-start justify-between py-3 text-sm">
                <div className="flex items-start gap-2">
                  {e.success ? <CheckCircle2 className="mt-0.5 h-4 w-4 text-success" /> : <XCircle className="mt-0.5 h-4 w-4 text-destructive" />}
                  <div>
                    <div className="font-medium">{fmtDateShort(e.export_date)} · {e.guest_count} schedine</div>
                    <div className="text-xs text-muted-foreground">{new Date(e.created_at).toLocaleString("it-IT")}</div>
                    {e.error_detail && <div className="mt-1 text-xs text-destructive">{e.error_detail}</div>}
                  </div>
                </div>
                <span className={`rounded px-2 py-0.5 text-[11px] ${e.success ? "bg-success/10 text-success" : "bg-destructive/10 text-destructive"}`}>
                  {e.success ? "OK" : "Errore"}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}