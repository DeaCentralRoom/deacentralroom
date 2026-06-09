import { createFileRoute } from "@tanstack/react-router";
import { useSuspenseQuery, useQueryClient } from "@tanstack/react-query";
import { reservationsQuery, alloggiatiExportsQuery } from "@/lib/queries";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useState } from "react";
import { toast } from "sonner";
import { fmtDateShort, nightsBetween } from "@/lib/date-utils";
import { Download, FileText, AlertCircle } from "lucide-react";

export const Route = createFileRoute("/_authenticated/alloggiati")({
  loader: ({ context }) => {
    void context.queryClient.ensureQueryData(reservationsQuery);
    void context.queryClient.ensureQueryData(alloggiatiExportsQuery);
  },
  component: AlloggiatiPage,
});

// Pad string to fixed length (right-pad with spaces)
const pad = (s: string | null | undefined, len: number) => (s ?? "").toString().substring(0, len).padEnd(len, " ");
// Format date as ddmmyyyy
const dmy = (d: string | null | undefined) => {
  if (!d) return "        ";
  const [y, m, dd] = d.split("-");
  return `${dd}${m}${y}`;
};
const typeMap: Record<string, string> = {
  ospite_singolo: "16", capo_famiglia: "17", capo_gruppo: "18", familiare: "19", membro_gruppo: "20",
};
const docMap: Record<string, string> = { IDENT_CARD: "IDENT", PASSPORT: "PASOR", DRIVING_LICENSE: "PATEN" };

function buildAlloggiatiRow(g: any, rg: any, checkIn: string, checkOut: string): string {
  // Tracciato semplificato Polizia di Stato (lunghezza riga ~168 caratteri)
  const tipo = typeMap[rg.guest_type] ?? "16";
  const arrivo = dmy(checkIn);
  const nights = String(nightsBetween(checkIn, checkOut)).padStart(2, "0");
  return [
    tipo,                                  // 2
    arrivo,                                // 8
    nights,                                // 2
    pad(g.last_name, 50),                  // 50
    pad(g.first_name, 30),                 // 30
    g.gender === "F" ? "2" : "1",          // 1
    dmy(g.birth_date),                     // 8
    pad(g.birth_place, 9),                 // 9 codice comune (placeholder)
    pad(g.birth_country, 9),               // 9 codice stato
    pad(g.citizenship, 9),                 // 9
    pad(docMap[g.document_type] ?? "", 5), // 5
    pad(g.document_number, 20),            // 20
    pad(g.document_issue_place, 9),        // 9
  ].join("");
}

function AlloggiatiPage() {
  const { data: reservations } = useSuspenseQuery(reservationsQuery);
  const { data: exports } = useSuspenseQuery(alloggiatiExportsQuery);
  const qc = useQueryClient();
  const today = new Date().toISOString().slice(0, 10);
  const [exportDate, setExportDate] = useState(today);

  // Reservations arrived on selected date
  const arrivals = reservations.filter(
    (r: any) => r.check_in === exportDate && r.status !== "cancelled" && r.primary_guest,
  );

  const missingData = arrivals.filter((r: any) => {
    const g = r.primary_guest;
    return !g?.birth_date || !g?.document_number || !g?.document_type;
  });

  const generate = async () => {
    if (arrivals.length === 0) return toast.error("Nessun arrivo per la data selezionata");
    if (missingData.length) return toast.error(`${missingData.length} ospiti senza dati documento completi`);

    const rows: string[] = [];
    for (const r of arrivals) {
      // Capo famiglia/singolo per il primary
      const guestType = r.adults + r.children > 1 ? "capo_famiglia" : "ospite_singolo";
      rows.push(buildAlloggiatiRow(r.primary_guest, { guest_type: guestType }, r.check_in, r.check_out));
      // Eventuali familiari aggiuntivi via reservation_guests
      const { data: rgs } = await supabase
        .from("reservation_guests")
        .select("*, guest:guests(*)")
        .eq("reservation_id", r.id);
      for (const rg of rgs ?? []) {
        if (rg.guest_id === r.primary_guest_id) continue;
        rows.push(buildAlloggiatiRow(rg.guest, rg, r.check_in, r.check_out));
      }
    }
    const content = rows.join("\r\n") + "\r\n";

    // Download
    const blob = new Blob([content], { type: "text/plain;charset=ascii" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `alloggiati_${exportDate.replaceAll("-", "")}.txt`;
    a.click();
    URL.revokeObjectURL(url);

    // Save record
    await supabase.from("alloggiati_exports").insert({
      export_date: exportDate, guest_count: rows.length, file_content: content,
    });
    await qc.invalidateQueries({ queryKey: ["alloggiati_exports"] });
    toast.success(`File generato: ${rows.length} schedine`);
  };

  const downloadOld = (content: string, date: string) => {
    const blob = new Blob([content], { type: "text/plain;charset=ascii" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `alloggiati_${date.replaceAll("-", "")}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-border bg-card p-5 shadow-[var(--shadow-card)]">
        <h2 className="mb-1 text-base font-semibold">Comunicazione Alloggiati Web</h2>
        <p className="mb-4 text-sm text-muted-foreground">
          Genera il file .txt da caricare sul Portale Alloggiati della Polizia di Stato. Va trasmesso entro 24 ore dall'arrivo.
        </p>
        <div className="flex flex-wrap items-end gap-3">
          <div className="space-y-1.5">
            <Label>Data arrivi</Label>
            <Input type="date" value={exportDate} onChange={(e) => setExportDate(e.target.value)} />
          </div>
          <Button onClick={generate}><Download className="mr-1 h-4 w-4" /> Genera file</Button>
          <div className="text-sm text-muted-foreground">{arrivals.length} arrivi · {missingData.length} con dati incompleti</div>
        </div>

        {arrivals.length > 0 && (
          <div className="mt-4 space-y-1 border-t border-border pt-4">
            {arrivals.map((r: any) => {
              const g = r.primary_guest;
              const missing = !g?.birth_date || !g?.document_number;
              return (
                <div key={r.id} className="flex items-center justify-between rounded px-2 py-1.5 text-sm hover:bg-muted/40">
                  <span>{g.last_name} {g.first_name} · {r.code}</span>
                  {missing ? (
                    <span className="inline-flex items-center gap-1 text-xs text-warning"><AlertCircle className="h-3 w-3" /> Dati incompleti</span>
                  ) : (
                    <span className="text-xs text-success">✓ Pronto</span>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      <div className="rounded-xl border border-border bg-card p-5 shadow-[var(--shadow-card)]">
        <h2 className="mb-3 text-base font-semibold">Storico invii</h2>
        {exports.length === 0 ? (
          <p className="text-sm text-muted-foreground">Nessun invio ancora generato.</p>
        ) : (
          <div className="divide-y divide-border">
            {exports.map((e: any) => (
              <div key={e.id} className="flex items-center justify-between py-3 text-sm">
                <div className="flex items-center gap-3">
                  <FileText className="h-4 w-4 text-muted-foreground" />
                  <div>
                    <div className="font-medium">{fmtDateShort(e.export_date)}</div>
                    <div className="text-xs text-muted-foreground">{e.guest_count} schedine · creato {fmtDateShort(e.created_at)}</div>
                  </div>
                </div>
                <Button size="sm" variant="outline" onClick={() => downloadOld(e.file_content, e.export_date)}>
                  <Download className="mr-1 h-4 w-4" /> Scarica
                </Button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}