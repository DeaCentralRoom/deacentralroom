import { createFileRoute } from "@tanstack/react-router";
import { useSuspenseQuery, useQueryClient } from "@tanstack/react-query";
import { roomsQuery } from "@/lib/queries";
import { supabase } from "@/integrations/supabase/client";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { useState } from "react";
import { toast } from "sonner";
import { fmtMoney } from "@/lib/date-utils";
import { Plus, X, Link2, Copy } from "lucide-react";

export const Route = createFileRoute("/_authenticated/rooms")({
  loader: ({ context }) => context.queryClient.ensureQueryData(roomsQuery),
  component: RoomsPage,
});

function RoomsPage() {
  const { data: rooms } = useSuspenseQuery(roomsQuery);
  const qc = useQueryClient();
  const [editing, setEditing] = useState<any | null>(null);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    const { id, ...rest } = editing;
    const payload = { ...rest, max_occupancy: Number(rest.max_occupancy), base_price: Number(rest.base_price) };
    const op = id ? supabase.from("rooms").update(payload).eq("id", id) : supabase.from("rooms").insert(payload);
    const { error } = await op;
    if (error) return toast.error(error.message);
    await qc.invalidateQueries({ queryKey: ["rooms"] });
    setEditing(null);
    toast.success("Salvato");
  };

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <Button onClick={() => setEditing({ name: "", description: "", max_occupancy: 2, base_price: 80, active: true, color: "#3b82f6" })}>
          <Plus className="mr-1 h-4 w-4" /> Nuovo alloggio
        </Button>
      </div>
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {rooms.map((r) => (
          <div key={r.id} className="rounded-xl border border-border bg-card p-5 shadow-[var(--shadow-card)]">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold">{r.name}</h3>
              <span className={`inline-flex rounded-full px-2 py-0.5 text-xs ${r.active ? "bg-success/10 text-success" : "bg-muted text-muted-foreground"}`}>
                {r.active ? "Attivo" : "Disattivo"}
              </span>
            </div>
            <p className="mt-1 text-sm text-muted-foreground">{r.description || "—"}</p>
            <div className="mt-3 flex items-end justify-between">
              <div className="text-xs text-muted-foreground">Max {r.max_occupancy} pers.</div>
              <div className="text-lg font-bold">{fmtMoney(r.base_price)}<span className="text-xs font-normal text-muted-foreground">/notte</span></div>
            </div>
            <Button variant="outline" size="sm" className="mt-3 w-full" onClick={() => setEditing(r)}>Modifica</Button>
            {r.ical_export_token && (
              <button
                type="button"
                onClick={() => {
                  const url = `${window.location.origin}/api/public/ical/${r.ical_export_token}`;
                  navigator.clipboard.writeText(url);
                  toast.success("Link iCal copiato");
                }}
                className="mt-2 flex w-full items-center justify-center gap-1.5 rounded-md border border-dashed border-border px-3 py-1.5 text-xs text-muted-foreground hover:bg-muted"
              >
                <Link2 className="h-3 w-3" /> Copia link iCal (Booking/Airbnb)
                <Copy className="h-3 w-3" />
              </button>
            )}
          </div>
        ))}
      </div>

      {editing && (
        <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-foreground/40 p-4">
          <div className="my-8 w-full max-w-md rounded-xl border border-border bg-card p-6 shadow-[var(--shadow-elegant)]">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-semibold">{editing.id ? "Modifica alloggio" : "Nuovo alloggio"}</h2>
              <button onClick={() => setEditing(null)}><X className="h-4 w-4" /></button>
            </div>
            <form onSubmit={save} className="space-y-3">
              <div><Label>Nome</Label><Input value={editing.name} onChange={(e) => setEditing({ ...editing, name: e.target.value })} required /></div>
              <div><Label>Descrizione</Label><Textarea value={editing.description ?? ""} onChange={(e) => setEditing({ ...editing, description: e.target.value })} /></div>
              <div className="grid grid-cols-2 gap-3">
                <div><Label>Occupazione max</Label><Input type="number" min={1} value={editing.max_occupancy} onChange={(e) => setEditing({ ...editing, max_occupancy: e.target.value })} /></div>
                <div><Label>Prezzo base €</Label><Input type="number" step="0.01" value={editing.base_price} onChange={(e) => setEditing({ ...editing, base_price: e.target.value })} /></div>
              </div>
              <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={editing.active} onChange={(e) => setEditing({ ...editing, active: e.target.checked })} /> Attivo</label>
              <div className="flex justify-end gap-2 pt-2">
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