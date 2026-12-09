import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { roomsQuery, taxConfigQuery, appSettingsQuery } from "@/lib/queries";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useMemo, useState, useEffect } from "react";
import { toast } from "sonner";
import { nightsBetween, fmtMoney, addDays, toISODate } from "@/lib/date-utils";
import { z } from "zod";
import { NumberStepper } from "@/components/NumberStepper";
import { computeStayPrice } from "@/lib/pricing";

const search = z.object({
  check_in: z.string().optional(),
  check_out: z.string().optional(),
  room: z.string().optional(),
});

export const Route = createFileRoute("/_authenticated/quotes/new")({
  validateSearch: search,
  loader: ({ context }) => {
    void context.queryClient.ensureQueryData(roomsQuery);
    void context.queryClient.ensureQueryData(taxConfigQuery);
    void context.queryClient.ensureQueryData(appSettingsQuery);
  },
  component: NewQuote,
});

function NewQuote() {
  const { data: rooms } = useSuspenseQuery(roomsQuery);
  const { data: tax } = useSuspenseQuery(taxConfigQuery);
  const { data: settings } = useSuspenseQuery(appSettingsQuery);
  const navigate = useNavigate();
  const sp = Route.useSearch();
  if (rooms.length === 0) {
    return (
      <div className="mx-auto max-w-md rounded-xl border border-border bg-card p-6 text-center shadow-[var(--shadow-card)]">
        <h2 className="mb-2 text-lg font-bold">Accesso scaduto</h2>
        <p className="text-sm text-muted-foreground">Esci e rientra con il codice di accesso.</p>
      </div>
    );
  }
  const today = new Date();
  const defaultPrice = Number(settings.default_price_per_night ?? rooms[0]?.base_price ?? 80);
  const [f, setF] = useState({
    room_id: rooms[0]?.id ?? "",
    guest_name: "",
    guest_email: "",
    guest_phone: "",
    guest_nationality: "IT",
    language: "it",
    check_in: sp.check_in ?? toISODate(today),
    check_out: sp.check_out ?? toISODate(addDays(today, 2)),
    adults: 2,
    children: 0,
    rate_per_night: defaultPrice,
    discount: 0,
    valid_days: 7,
    notes: "",
  });
  const [autoPrice, setAutoPrice] = useState(true);
  const [stayTotal, setStayTotal] = useState<number | null>(null);

  const nights = useMemo(() => Math.max(1, nightsBetween(f.check_in, f.check_out)), [f.check_in, f.check_out]);

  // Auto-prezzo: ricalcola al cambio di date/ospiti
  useEffect(() => {
    if (!autoPrice) return;
    const guests = Number(f.adults || 0) + Number(f.children || 0);
    computeStayPrice(f.check_in, f.check_out, guests).then(({ ratePerNight, total }) => {
      setStayTotal(Number(total.toFixed(2)));
      setF((s) => ({ ...s, rate_per_night: Number(ratePerNight.toFixed(2)) }));
    }).catch(() => {});
  }, [f.check_in, f.check_out, f.adults, f.children, autoPrice]);

  // Con prezzo automatico usa il totale esatto delle singole notti (evita centesimi da arrotondamento della media)
  const subtotal = autoPrice && stayTotal !== null ? stayTotal : Number((Number(f.rate_per_night) * nights).toFixed(2));
  const taxAmount = useMemo(() => {
    if (!tax) return 0;
    const maxN = tax.max_nights ?? 7;
    const billable = Math.min(nights, maxN);
    return Number((tax as any).amount_per_person ?? 0) * f.adults * billable;
  }, [tax, nights, f.adults]);
  // La tassa di soggiorno NON viene mostrata all'ospite né inclusa nel totale.
  // Resta memorizzata internamente per il resoconto gestore.
  const total = Math.max(0, subtotal - Number(f.discount));

  const save = async (status: "draft" | "sent") => {
    if (!f.guest_name) return toast.error("Nome ospite obbligatorio");
    const code = `Q-${Date.now().toString(36).toUpperCase()}`;
    const { data: user } = await supabase.auth.getUser();
    const validUntil = toISODate(addDays(new Date(), Number(f.valid_days)));
    const { data, error } = await supabase.from("quotes").insert({
      code,
      room_id: f.room_id,
      guest_name: f.guest_name,
      guest_email: f.guest_email || null,
      guest_phone: f.guest_phone || null,
      guest_nationality: f.guest_nationality || null,
      language: f.language,
      check_in: f.check_in,
      check_out: f.check_out,
      adults: Number(f.adults),
      children: Number(f.children),
      nights,
      rate_per_night: Number(f.rate_per_night),
      tourist_tax: taxAmount,
      discount: Number(f.discount),
      total_amount: total,
      status,
      valid_until: validUntil,
      notes: f.notes || null,
      sent_at: status === "sent" ? new Date().toISOString() : null,
      created_by: user.user?.id ?? null,
    }).select().single();
    if (error) return toast.error(error.message);
    toast.success(status === "sent" ? "Preventivo creato" : "Bozza salvata");
    navigate({ to: "/quotes/$id", params: { id: data.id } });
  };

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <h2 className="text-xl font-bold">Nuovo preventivo</h2>
      <div className="rounded-xl border border-border bg-card p-5 shadow-[var(--shadow-card)] space-y-4">
        <div className="grid gap-3 md:grid-cols-2">
          <div className="md:col-span-2"><Label>Nome ospite *</Label><Input value={f.guest_name} onChange={e => setF({...f, guest_name: e.target.value})} required /></div>
          <div><Label>Email</Label><Input type="email" value={f.guest_email} onChange={e => setF({...f, guest_email: e.target.value})} /></div>
          <div><Label>Telefono</Label><Input value={f.guest_phone} onChange={e => setF({...f, guest_phone: e.target.value})} /></div>
          <div>
            <Label>Nazionalità (sigla ISO)</Label>
            <Input placeholder="IT, DE, FR, US…" value={f.guest_nationality} onChange={e => setF({...f, guest_nationality: e.target.value.toUpperCase()})} maxLength={3} />
          </div>
          <div>
            <Label>Lingua comunicazioni</Label>
            <select className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2 text-sm" value={f.language} onChange={e => setF({...f, language: e.target.value})}>
              <option value="it">Italiano</option>
              <option value="en">Inglese</option>
            </select>
          </div>
        </div>
        <div><Label>Validità (giorni)</Label><Input type="number" min={1} value={f.valid_days} onChange={e => setF({...f, valid_days: Number(e.target.value)})} className="max-w-[160px]" /></div>
        <div className="grid gap-3 md:grid-cols-2">
          <div><Label>Check-in</Label><Input type="date" value={f.check_in} onChange={e => setF({...f, check_in: e.target.value})} /></div>
          <div><Label>Check-out</Label><Input type="date" value={f.check_out} onChange={e => setF({...f, check_out: e.target.value})} /></div>
          <div><Label className="mb-1.5 block">Adulti</Label><NumberStepper value={f.adults} onChange={(v) => setF({...f, adults: v})} min={1} max={10} /></div>
          <div><Label className="mb-1.5 block">Bambini</Label><NumberStepper value={f.children} onChange={(v) => setF({...f, children: v})} min={0} max={10} /></div>
        </div>
        <div className="grid gap-3 md:grid-cols-2">
          <div>
            <Label className="flex items-center justify-between">Tariffa €/notte {!autoPrice && <button type="button" className="text-[11px] text-primary underline" onClick={() => setAutoPrice(true)}>Auto</button>}</Label>
            <Input type="number" step="0.01" value={f.rate_per_night} onChange={e => { setAutoPrice(false); setF({...f, rate_per_night: Number(e.target.value)}); }} />
          </div>
          <div><Label>Sconto €</Label><Input type="number" step="0.01" value={f.discount} onChange={e => setF({...f, discount: Number(e.target.value)})} /></div>
        </div>
        <div><Label>Note</Label><Textarea rows={3} value={f.notes} onChange={e => setF({...f, notes: e.target.value})} /></div>

        <div className="rounded-lg bg-muted/30 p-4 text-sm">
          <div className="flex justify-between"><span>{nights} notti × {fmtMoney(f.rate_per_night)}</span><span>{fmtMoney(subtotal)}</span></div>
          {Number(f.discount) > 0 && <div className="flex justify-between text-muted-foreground"><span>Sconto</span><span>−{fmtMoney(f.discount)}</span></div>}
          <div className="mt-2 flex justify-between border-t border-border pt-2 text-base font-bold"><span>Totale</span><span>{fmtMoney(total)}</span></div>
          <div className="mt-2 text-[11px] text-muted-foreground italic">Tassa di soggiorno (solo gestore, esclusa dal preventivo): {fmtMoney(taxAmount)} — €2 a persona a notte, minori di 16 anni esenti.</div>
        </div>

        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={() => save("draft")}>Salva bozza</Button>
          <Button onClick={() => save("sent")}>Salva e marca come inviato</Button>
        </div>
      </div>
    </div>
  );
}