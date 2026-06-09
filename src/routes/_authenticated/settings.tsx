import { createFileRoute } from "@tanstack/react-router";
import { useSuspenseQuery, useQueryClient } from "@tanstack/react-query";
import { propertyQuery } from "@/lib/queries";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useState, useEffect } from "react";
import { toast } from "sonner";

export const Route = createFileRoute("/_authenticated/settings")({
  loader: ({ context }) => context.queryClient.ensureQueryData(propertyQuery),
  component: SettingsPage,
});

function SettingsPage() {
  const { data: prop } = useSuspenseQuery(propertyQuery);
  const qc = useQueryClient();
  const [form, setForm] = useState<any>(prop ?? {});

  useEffect(() => { if (prop) setForm(prop); }, [prop]);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    const { id, created_at, updated_at, ...rest } = form;
    const { error } = await supabase.from("property").update(rest).eq("id", id);
    if (error) return toast.error(error.message);
    await qc.invalidateQueries({ queryKey: ["property"] });
    toast.success("Impostazioni salvate");
  };

  const set = (k: string, v: any) => setForm({ ...form, [k]: v });

  return (
    <form onSubmit={save} className="mx-auto max-w-3xl space-y-6">
      <div className="rounded-xl border border-border bg-card p-5 shadow-[var(--shadow-card)]">
        <h2 className="mb-4 text-base font-semibold">Dati struttura</h2>
        <div className="grid gap-3 md:grid-cols-2">
          <Fld label="Nome"><Input value={form.name ?? ""} onChange={(e) => set("name", e.target.value)} /></Fld>
          <Fld label="Telefono"><Input value={form.phone ?? ""} onChange={(e) => set("phone", e.target.value)} /></Fld>
          <Fld label="Indirizzo"><Input value={form.address ?? ""} onChange={(e) => set("address", e.target.value)} /></Fld>
          <Fld label="Email"><Input type="email" value={form.email ?? ""} onChange={(e) => set("email", e.target.value)} /></Fld>
          <Fld label="Comune"><Input value={form.city ?? ""} onChange={(e) => set("city", e.target.value)} /></Fld>
          <Fld label="Provincia"><Input value={form.province ?? ""} onChange={(e) => set("province", e.target.value)} /></Fld>
          <Fld label="CAP"><Input value={form.postal_code ?? ""} onChange={(e) => set("postal_code", e.target.value)} /></Fld>
          <Fld label="Paese"><Input value={form.country ?? "IT"} onChange={(e) => set("country", e.target.value)} /></Fld>
        </div>
      </div>

      <div className="rounded-xl border border-border bg-card p-5 shadow-[var(--shadow-card)]">
        <h2 className="mb-4 text-base font-semibold">Dati fiscali</h2>
        <div className="grid gap-3 md:grid-cols-2">
          <Fld label="Partita IVA"><Input value={form.vat_number ?? ""} onChange={(e) => set("vat_number", e.target.value)} /></Fld>
          <Fld label="Codice fiscale"><Input value={form.fiscal_code ?? ""} onChange={(e) => set("fiscal_code", e.target.value)} /></Fld>
          <Fld label="Codice CIR / Identificativo regionale"><Input value={form.cir_code ?? ""} onChange={(e) => set("cir_code", e.target.value)} /></Fld>
          <Fld label="Codice ISTAT"><Input value={form.istat_code ?? ""} onChange={(e) => set("istat_code", e.target.value)} /></Fld>
        </div>
      </div>

      <div className="rounded-xl border border-border bg-card p-5 shadow-[var(--shadow-card)]">
        <h2 className="mb-2 text-base font-semibold">Alloggiati Web — Polizia di Stato</h2>
        <p className="mb-3 text-xs text-muted-foreground">Credenziali del Portale Alloggiati Web. Necessarie per la comunicazione degli ospiti.</p>
        <div className="grid gap-3 md:grid-cols-2">
          <Fld label="Nome utente portale"><Input value={form.alloggiati_user ?? ""} onChange={(e) => set("alloggiati_user", e.target.value)} /></Fld>
          <Fld label="ID Struttura"><Input value={form.alloggiati_struttura_id ?? ""} onChange={(e) => set("alloggiati_struttura_id", e.target.value)} /></Fld>
        </div>
      </div>

      <div className="flex justify-end"><Button type="submit">Salva impostazioni</Button></div>
    </form>
  );
}

function Fld({ label, children }: { label: string; children: React.ReactNode }) {
  return <div className="space-y-1.5"><Label className="text-xs">{label}</Label>{children}</div>;
}