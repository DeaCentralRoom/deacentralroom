import { createFileRoute } from "@tanstack/react-router";
import { useSuspenseQuery, useQueryClient } from "@tanstack/react-query";
import { guestsQuery } from "@/lib/queries";
import { supabase } from "@/integrations/supabase/client";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { useState } from "react";
import { Plus, Search, X, Upload, FileImage } from "lucide-react";
import { toast } from "sonner";
import { fmtDateShort } from "@/lib/date-utils";

export const Route = createFileRoute("/_authenticated/guests")({
  loader: ({ context }) => context.queryClient.ensureQueryData(guestsQuery),
  component: GuestsPage,
});

const empty = {
  first_name: "", last_name: "", gender: "", birth_date: "", birth_place: "", birth_province: "",
  birth_country: "IT", citizenship: "IT", document_type: "IDENT_CARD", document_number: "",
  document_issue_place: "", document_issue_country: "IT", residence_country: "IT",
  residence_city: "", residence_province: "", email: "", phone: "", notes: "",
  document_front_url: "", document_back_url: "",
};

function GuestsPage() {
  const { data: guests } = useSuspenseQuery(guestsQuery);
  const qc = useQueryClient();
  const [q, setQ] = useState("");
  const [editing, setEditing] = useState<any | null>(null);

  const filtered = guests.filter((g) =>
    !q || `${g.first_name} ${g.last_name} ${g.email ?? ""} ${g.document_number ?? ""}`.toLowerCase().includes(q.toLowerCase()),
  );

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    try {
      const { id, ...rest } = editing;
      const payload: any = Object.fromEntries(Object.entries(rest).map(([k, v]) => [k, v === "" ? null : v]));
      if (id) {
        const { error } = await supabase.from("guests").update(payload).eq("id", id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from("guests").insert(payload);
        if (error) throw error;
      }
      toast.success("Salvato");
      await qc.invalidateQueries({ queryKey: ["guests"] });
      setEditing(null);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Errore");
    }
  };

  const del = async (id: string) => {
    if (!confirm("Eliminare ospite?")) return;
    const { error } = await supabase.from("guests").delete().eq("id", id);
    if (error) return toast.error(error.message);
    await qc.invalidateQueries({ queryKey: ["guests"] });
    toast.success("Eliminato");
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="relative max-w-sm flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input className="pl-9" placeholder="Cerca ospite…" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <Button onClick={() => setEditing({ ...empty })}><Plus className="mr-1 h-4 w-4" /> Nuovo ospite</Button>
      </div>

      <div className="overflow-hidden rounded-xl border border-border bg-card shadow-[var(--shadow-card)]">
        <table className="w-full text-sm">
          <thead className="bg-muted/50 text-xs uppercase tracking-wide text-muted-foreground">
            <tr>
              <th className="px-4 py-3 text-left">Cognome e nome</th>
              <th className="px-4 py-3 text-left">Nascita</th>
              <th className="px-4 py-3 text-left">Documento</th>
              <th className="px-4 py-3 text-left">Contatti</th>
              <th className="px-4 py-3" />
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {filtered.map((g) => (
              <tr key={g.id} className="hover:bg-muted/30">
                <td className="px-4 py-3 font-medium">{g.last_name} {g.first_name}</td>
                <td className="px-4 py-3 text-muted-foreground">{g.birth_date ? fmtDateShort(g.birth_date) : "—"} {g.birth_place ? `· ${g.birth_place}` : ""}</td>
                <td className="px-4 py-3 text-muted-foreground">{g.document_number || "—"}</td>
                <td className="px-4 py-3 text-muted-foreground">{g.email || g.phone || "—"}</td>
                <td className="px-4 py-3 text-right">
                  <Button size="sm" variant="ghost" onClick={() => setEditing(g)}>Modifica</Button>
                  <Button size="sm" variant="ghost" onClick={() => del(g.id)}>Elimina</Button>
                </td>
              </tr>
            ))}
            {filtered.length === 0 && <tr><td colSpan={5} className="px-4 py-10 text-center text-muted-foreground">Nessun ospite</td></tr>}
          </tbody>
        </table>
      </div>

      {editing && (
        <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-foreground/40 p-4">
          <div className="my-8 w-full max-w-3xl rounded-xl border border-border bg-card p-6 shadow-[var(--shadow-elegant)]">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-semibold">{editing.id ? "Modifica ospite" : "Nuovo ospite"}</h2>
              <button onClick={() => setEditing(null)}><X className="h-4 w-4" /></button>
            </div>
            <form onSubmit={save} className="grid gap-3 md:grid-cols-2">
              <Fld label="Nome" required><Input value={editing.first_name} onChange={(e) => setEditing({ ...editing, first_name: e.target.value })} required /></Fld>
              <Fld label="Cognome" required><Input value={editing.last_name} onChange={(e) => setEditing({ ...editing, last_name: e.target.value })} required /></Fld>
              <Fld label="Sesso">
                <select value={editing.gender ?? ""} onChange={(e) => setEditing({ ...editing, gender: e.target.value })} className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm">
                  <option value="">—</option><option value="M">Maschio</option><option value="F">Femmina</option>
                </select>
              </Fld>
              <Fld label="Data di nascita"><Input type="date" value={editing.birth_date ?? ""} onChange={(e) => setEditing({ ...editing, birth_date: e.target.value })} /></Fld>
              <Fld label="Comune di nascita"><Input value={editing.birth_place ?? ""} onChange={(e) => setEditing({ ...editing, birth_place: e.target.value })} /></Fld>
              <Fld label="Provincia di nascita"><Input value={editing.birth_province ?? ""} onChange={(e) => setEditing({ ...editing, birth_province: e.target.value })} /></Fld>
              <Fld label="Stato di nascita (ISO 3 lettere)"><Input value={editing.birth_country ?? "IT"} onChange={(e) => setEditing({ ...editing, birth_country: e.target.value.toUpperCase() })} /></Fld>
              <Fld label="Cittadinanza"><Input value={editing.citizenship ?? "IT"} onChange={(e) => setEditing({ ...editing, citizenship: e.target.value.toUpperCase() })} /></Fld>
              <Fld label="Tipo documento">
                <select value={editing.document_type ?? ""} onChange={(e) => setEditing({ ...editing, document_type: e.target.value })} className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm">
                  <option value="">—</option>
                  <option value="IDENT_CARD">Carta d'identità</option>
                  <option value="PASSPORT">Passaporto</option>
                  <option value="DRIVING_LICENSE">Patente</option>
                </select>
              </Fld>
              <Fld label="Numero documento"><Input value={editing.document_number ?? ""} onChange={(e) => setEditing({ ...editing, document_number: e.target.value })} /></Fld>
              <Fld label="Rilasciato da (comune)"><Input value={editing.document_issue_place ?? ""} onChange={(e) => setEditing({ ...editing, document_issue_place: e.target.value })} /></Fld>
              <Fld label="Stato rilascio"><Input value={editing.document_issue_country ?? "IT"} onChange={(e) => setEditing({ ...editing, document_issue_country: e.target.value.toUpperCase() })} /></Fld>
              <Fld label="Email"><Input type="email" value={editing.email ?? ""} onChange={(e) => setEditing({ ...editing, email: e.target.value })} /></Fld>
              <Fld label="Telefono"><Input value={editing.phone ?? ""} onChange={(e) => setEditing({ ...editing, phone: e.target.value })} /></Fld>
              <div className="md:col-span-2 grid gap-3 md:grid-cols-2 rounded-lg border border-dashed border-border p-3">
                <DocUpload label="Documento fronte" url={editing.document_front_url} onChange={(u) => setEditing({ ...editing, document_front_url: u })} />
                <DocUpload label="Documento retro" url={editing.document_back_url} onChange={(u) => setEditing({ ...editing, document_back_url: u })} />
              </div>
              <div className="md:col-span-2 flex justify-end gap-2 pt-2">
                <Button type="button" variant="outline" onClick={() => setEditing(null)}>Annulla</Button>
                <Button type="submit">Salva</Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

function Fld({ label, children, required }: { label: string; children: React.ReactNode; required?: boolean }) {
  return (
    <div className="space-y-1.5">
      <Label className="text-xs">{label}{required && " *"}</Label>
      {children}
    </div>
  );
}

function DocUpload({ label, url, onChange }: { label: string; url: string | null; onChange: (u: string) => void }) {
  const [busy, setBusy] = useState(false);
  const [signed, setSigned] = useState<string | null>(null);

  const sign = async (path: string) => {
    const { data } = await supabase.storage.from("guest-documents").createSignedUrl(path, 300);
    setSigned(data?.signedUrl ?? null);
  };

  const upload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setBusy(true);
    try {
      const path = `${crypto.randomUUID()}-${file.name.replace(/[^\w.-]/g, "_")}`;
      const { error } = await supabase.storage.from("guest-documents").upload(path, file, { upsert: true });
      if (error) throw error;
      onChange(path);
      await sign(path);
      toast.success("Caricato");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Errore upload");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-1.5">
      <Label className="text-xs">{label}</Label>
      {url ? (
        <div className="flex items-center gap-2">
          <button type="button" onClick={() => sign(url)} className="flex flex-1 items-center gap-2 rounded-md border border-input bg-background px-3 py-1.5 text-xs text-muted-foreground hover:bg-muted">
            <FileImage className="h-3.5 w-3.5" /> Visualizza
          </button>
          {signed && <a href={signed} target="_blank" rel="noreferrer" className="text-xs text-primary underline">Apri</a>}
          <button type="button" onClick={() => onChange("")} className="text-xs text-destructive">Rimuovi</button>
        </div>
      ) : (
        <label className="flex cursor-pointer items-center justify-center gap-2 rounded-md border border-dashed border-input bg-background px-3 py-2 text-xs text-muted-foreground hover:bg-muted">
          <Upload className="h-3.5 w-3.5" />
          {busy ? "Caricamento…" : "Carica immagine"}
          <input type="file" accept="image/*,application/pdf" className="hidden" onChange={upload} disabled={busy} />
        </label>
      )}
    </div>
  );
}