import { useEffect, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Input } from "@/components/ui/input";
import { Loader2, ChevronDown } from "lucide-react";

/**
 * Typeahead per le tabelle ministeriali Alloggiati Web.
 * Cerca per nome dentro `alloggiati_comuni` o `alloggiati_stati` e restituisce
 * il codice ministeriale (9 caratteri) all'onChange.
 *
 * Se la tabella non è ancora stata sincronizzata, l'utente può digitare il codice
 * manualmente: nessuna scelta = valore libero.
 */
export function AlloggiatiCodePicker({
  kind,
  value,
  onChange,
  onPick,
  placeholder,
  disabled,
}: {
  kind: "comuni" | "stati";
  value: string;
  onChange: (code: string) => void;
  /** Chiamato quando l'utente seleziona una riga (con anche nome + provincia per i comuni). */
  onPick?: (row: { codice: string; nome: string; provincia?: string }) => void;
  placeholder?: string;
  disabled?: boolean;
}) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Array<{ codice: string; nome: string; provincia?: string }>>([]);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [label, setLabel] = useState<string>("");
  const wrapRef = useRef<HTMLDivElement>(null);

  // Risolvi il nome a partire dal codice corrente (per mostrarlo sopra l'input).
  useEffect(() => {
    let cancelled = false;
    if (!value) { setLabel(""); return; }
    (async () => {
      if (kind === "comuni") {
        const { data } = await supabase.from("alloggiati_comuni").select("codice,nome,provincia").eq("codice", value).maybeSingle();
        if (!cancelled && data) setLabel(data.provincia ? `${data.nome} (${data.provincia})` : data.nome);
      } else {
        const { data } = await supabase.from("alloggiati_stati").select("codice,nome").eq("codice", value).maybeSingle();
        if (!cancelled && data) setLabel(data.nome);
      }
    })();
    return () => { cancelled = true; };
  }, [value, kind]);

  // Ricerca debounced
  useEffect(() => {
    if (!open) return;
    const q = query.trim();
    if (q.length < 2) { setResults([]); return; }
    setLoading(true);
    const handle = setTimeout(async () => {
      if (kind === "comuni") {
        const { data } = await supabase.from("alloggiati_comuni").select("codice,nome,provincia").ilike("nome", `${q}%`).limit(20);
        setResults((data ?? []) as Array<{ codice: string; nome: string; provincia?: string }>);
      } else {
        const { data } = await supabase.from("alloggiati_stati").select("codice,nome").ilike("nome", `${q}%`).limit(20);
        setResults((data ?? []) as Array<{ codice: string; nome: string }>);
      }
      setLoading(false);
    }, 200);
    return () => clearTimeout(handle);
  }, [query, open, kind]);

  useEffect(() => {
    const close = (e: MouseEvent) => {
      if (!wrapRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);

  return (
    <div ref={wrapRef} className="relative">
      <div className="flex items-center gap-1">
        <Input
          disabled={disabled}
          value={open ? query : (label || value)}
          placeholder={placeholder ?? (kind === "comuni" ? "Cerca comune…" : "Cerca stato…")}
          onChange={(e) => { setQuery(e.target.value); setOpen(true); }}
          onFocus={() => { setOpen(true); setQuery(label || value); }}
        />
        <ChevronDown className="h-4 w-4 text-muted-foreground" />
      </div>
      {value && !open && (
        <p className="mt-0.5 text-[10px] text-muted-foreground">cod. {value}</p>
      )}
      {open && (
        <div className="absolute z-50 mt-1 max-h-64 w-full overflow-y-auto rounded-md border border-border bg-popover shadow-lg">
          {loading && (
            <div className="flex items-center gap-2 p-2 text-xs text-muted-foreground">
              <Loader2 className="h-3 w-3 animate-spin" /> Ricerca…
            </div>
          )}
          {!loading && results.length === 0 && query.trim().length >= 2 && (
            <div className="p-2 text-xs text-muted-foreground">
              Nessun risultato. Sincronizza le tabelle ministeriali dalla pagina Alloggiati Web.
            </div>
          )}
          {!loading && query.trim().length < 2 && (
            <div className="p-2 text-xs text-muted-foreground">Digita almeno 2 lettere…</div>
          )}
          {results.map((r) => (
            <button
              key={r.codice}
              type="button"
              className="block w-full px-2 py-1.5 text-left text-sm hover:bg-muted"
              onClick={() => {
                onChange(r.codice);
                onPick?.(r);
                setLabel(kind === "comuni" && r.provincia ? `${r.nome} (${r.provincia})` : r.nome);
                setOpen(false);
                setQuery("");
              }}
            >
              <span className="font-medium">{r.nome}</span>
              {kind === "comuni" && r.provincia && <span className="ml-2 text-xs text-muted-foreground">({r.provincia})</span>}
              <span className="ml-2 text-[10px] text-muted-foreground">{r.codice}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/** Codice ministeriale dello stato Italia (per discriminare nati in IT vs estero). */
export const ITALY_STATO_CODE = "100000100";