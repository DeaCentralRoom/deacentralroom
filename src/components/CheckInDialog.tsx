import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NumberStepper } from "@/components/NumberStepper";
import { toast } from "sonner";
import { maskDMY, parseDMY, formatDMY } from "@/lib/alloggiati/padding";
import { AlloggiatiCodePicker, ITALY_STATO_CODE } from "@/components/AlloggiatiCodePicker";

type GuestRow = {
  last_name: string;
  first_name: string;
  gender: "M" | "F";
  birth_country: string;
  birth_place: string;
  /** Display GG/MM/AAAA. Convertita in ISO al salvataggio. */
  birth_date: string;
  /** Sigla provincia (2 lett.) per nati in Italia, "EE" per esteri. Auto da comune. */
  birth_province: string;
  document_issue_country: string;
  document_issue_place: string;
  document_number: string;
  document_type: string;
  citizenship: string;
  bed_occupant: boolean;
};

function emptyGuest(): GuestRow {
  return {
    last_name: "", first_name: "", gender: "M",
    birth_country: ITALY_STATO_CODE, birth_place: "", birth_date: "",
    birth_province: "",
    document_issue_country: ITALY_STATO_CODE, document_issue_place: "",
    document_number: "", document_type: "IDENT",
    citizenship: ITALY_STATO_CODE, bed_occupant: true,
  };
}

export function CheckInDialog({ reservationId, open, onOpenChange, onDone }: {
  reservationId: string;
  open: boolean;
  onOpenChange: (v: boolean) => void;
  onDone?: () => void;
}) {
  const [guests, setGuests] = useState<GuestRow[]>([emptyGuest()]);
  const [count, setCount] = useState(1);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    // Precarica numero occupanti dalla prenotazione
    supabase.from("reservations").select("adults,children,primary_guest:guests!reservations_primary_guest_id_fkey(*)")
      .eq("id", reservationId).maybeSingle().then(({ data }) => {
        const n = (data?.adults ?? 1) + (data?.children ?? 0);
        setCount(n);
        const initial = Array.from({ length: n }, () => emptyGuest());
        if (data?.primary_guest) {
          const g: any = data.primary_guest;
          initial[0] = {
            ...initial[0],
            last_name: g.last_name ?? "",
            first_name: g.first_name ?? "",
            gender: (g.gender as any) ?? "M",
            birth_country: g.birth_country ?? ITALY_STATO_CODE,
            birth_place: g.birth_place ?? "",
            birth_date: g.birth_date ? formatDMY(g.birth_date) : "",
            birth_province: g.birth_province ?? "",
            document_issue_country: g.document_issue_country ?? ITALY_STATO_CODE,
            document_issue_place: g.document_issue_place ?? "",
            document_number: g.document_number ?? "",
            document_type: g.document_type ?? "IDENT",
            citizenship: g.citizenship ?? ITALY_STATO_CODE,
          };
        }
        setGuests(initial);
      });
  }, [open, reservationId]);

  const setCnt = (n: number) => {
    setCount(n);
    setGuests((arr) => {
      const next = [...arr];
      while (next.length < n) next.push(emptyGuest());
      return next.slice(0, n);
    });
  };

  const setField = (i: number, k: keyof GuestRow, v: any) => {
    setGuests((arr) => arr.map((g, idx) => idx === i ? { ...g, [k]: v } : g));
  };

  const submit = async () => {
    // Validazione minima
    for (let i = 0; i < guests.length; i++) {
      const g = guests[i];
      if (!g.first_name || !g.last_name || !g.birth_date || !g.document_number) {
        return toast.error(`Compila tutti i campi obbligatori per l'ospite ${i + 1}`);
      }
      if (!parseDMY(g.birth_date)) {
        return toast.error(`Data di nascita non valida per l'ospite ${i + 1} (formato GG/MM/AAAA)`);
      }
    }
    setSaving(true);
    try {
      // Insert tutti gli ospiti e poi collega a reservation_guests
      const { data: inserted, error } = await supabase.from("guests").insert(
        guests.map(g => ({
          first_name: g.first_name, last_name: g.last_name, gender: g.gender,
          birth_country: g.birth_country, birth_place: g.birth_place, birth_date: parseDMY(g.birth_date)!,
          birth_province: g.birth_province || (g.birth_country === ITALY_STATO_CODE ? "" : "EE"),
          document_issue_country: g.document_issue_country, document_issue_place: g.document_issue_place,
          document_number: g.document_number, document_type: g.document_type, citizenship: g.citizenship,
        }))
      ).select();
      if (error) throw error;
      const rows = (inserted ?? []).map((gst, idx) => ({
        reservation_id: reservationId,
        guest_id: gst.id,
        guest_type: idx === 0 ? (guests.length > 1 ? "capo_famiglia" : "ospite_singolo") : "familiare",
        bed_occupant: guests[idx].bed_occupant,
      }));
      const { error: rgError } = await supabase.from("reservation_guests").insert(rows);
      if (rgError) throw rgError;
      // Imposta primary_guest se non c'è
      const { data: res } = await supabase.from("reservations").select("primary_guest_id").eq("id", reservationId).single();
      if (!res?.primary_guest_id && inserted?.[0]) {
        const { error: upError } = await supabase.from("reservations").update({ primary_guest_id: inserted[0].id, status: "checked_in" }).eq("id", reservationId);
        if (upError) throw upError;
      } else {
        const { error: upError } = await supabase.from("reservations").update({ status: "checked_in" }).eq("id", reservationId);
        if (upError) throw upError;
      }
      toast.success("Check-in completato");
      onDone?.();
      onOpenChange(false);
    } catch (e: any) {
      toast.error(e?.message ?? "Errore");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] max-w-3xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Effettua check-in</DialogTitle>
          <DialogDescription>Inserisci i dati di tutti gli alloggiati. Saranno usati per la comunicazione ad Alloggiati Web.</DialogDescription>
        </DialogHeader>

        <div className="mb-4 flex items-center justify-between rounded-md border border-border p-3">
          <Label>Numero alloggiati</Label>
          <NumberStepper value={count} onChange={setCnt} min={1} max={10} />
        </div>

        <div className="space-y-4">
          {guests.map((g, i) => (
            <div key={i} className="rounded-lg border border-border p-4">
              <div className="mb-2 text-sm font-semibold">Ospite {i + 1}{i === 0 ? " (capo)" : ""}</div>
              <div className="grid gap-2 md:grid-cols-2">
                <F label="Cognome *"><Input value={g.last_name} onChange={e => setField(i, "last_name", e.target.value)} /></F>
                <F label="Nome *"><Input value={g.first_name} onChange={e => setField(i, "first_name", e.target.value)} /></F>
                <F label="Sesso *">
                  <select value={g.gender} onChange={e => setField(i, "gender", e.target.value)} className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm">
                    <option value="M">Maschio</option>
                    <option value="F">Femmina</option>
                  </select>
                </F>
                <F label="Data di nascita * (GG/MM/AAAA)">
                  <Input
                    inputMode="numeric"
                    placeholder="GG/MM/AAAA"
                    value={g.birth_date}
                    onChange={e => setField(i, "birth_date", maskDMY(e.target.value))}
                    maxLength={10}
                  />
                </F>
                <F label="Stato di nascita *">
                  <AlloggiatiCodePicker
                    kind="stati"
                    value={g.birth_country}
                    onChange={(code) => {
                      setField(i, "birth_country", code);
                      if (code !== ITALY_STATO_CODE) {
                        setField(i, "birth_place", "");
                        setField(i, "birth_province", "EE");
                      } else {
                        setField(i, "birth_province", "");
                      }
                    }}
                  />
                </F>
                {g.birth_country === ITALY_STATO_CODE ? (
                  <F label="Comune di nascita *">
                    <AlloggiatiCodePicker
                      kind="comuni"
                      value={g.birth_place}
                      onChange={(code) => setField(i, "birth_place", code)}
                      onPick={(row) => { if (row.provincia) setField(i, "birth_province", row.provincia); }}
                    />
                  </F>
                ) : (
                  <F label="Comune (non richiesto)">
                    <Input value="" disabled placeholder="Solo per nati in Italia" />
                  </F>
                )}
                <F label="Cittadinanza *">
                  <AlloggiatiCodePicker
                    kind="stati"
                    value={g.citizenship}
                    onChange={(code) => setField(i, "citizenship", code)}
                  />
                </F>
                <F label="Tipo documento">
                  <select value={g.document_type} onChange={e => setField(i, "document_type", e.target.value)} className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm">
                    <option value="IDENT">Carta di identità</option>
                    <option value="IDELE">Carta di identità elettronica</option>
                    <option value="PASOR">Passaporto ordinario</option>
                    <option value="PATEN">Patente di guida</option>
                  </select>
                </F>
                <F label="Numero documento *"><Input value={g.document_number} onChange={e => setField(i, "document_number", e.target.value.toUpperCase())} /></F>
                <F label="Stato di rilascio documento *">
                  <AlloggiatiCodePicker
                    kind="stati"
                    value={g.document_issue_country}
                    onChange={(code) => {
                      setField(i, "document_issue_country", code);
                      if (code !== ITALY_STATO_CODE) setField(i, "document_issue_place", "");
                    }}
                  />
                </F>
                {g.document_issue_country === ITALY_STATO_CODE ? (
                  <F label="Comune di rilascio *">
                    <AlloggiatiCodePicker
                      kind="comuni"
                      value={g.document_issue_place}
                      onChange={(code) => setField(i, "document_issue_place", code)}
                    />
                  </F>
                ) : (
                  <F label="Comune di rilascio">
                    <Input value="" disabled placeholder="Solo per documenti italiani" />
                  </F>
                )}
                <F label="Occupante posto letto">
                  <label className="inline-flex items-center gap-2 text-sm">
                    <input type="checkbox" checked={g.bed_occupant} onChange={e => setField(i, "bed_occupant", e.target.checked)} />
                    {g.bed_occupant ? "Sì" : "No"}
                  </label>
                </F>
              </div>
            </div>
          ))}
        </div>

        <DialogFooter className="mt-4 gap-2">
          <Button variant="outline" onClick={() => onOpenChange(false)}>Annulla</Button>
          <Button onClick={submit} disabled={saving}>{saving ? "Salvataggio…" : "Conferma check-in"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function F({ label, children }: { label: string; children: React.ReactNode }) {
  return <div className="space-y-1"><Label className="text-xs">{label}</Label>{children}</div>;
}