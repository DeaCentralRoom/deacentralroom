import { Minus, Plus } from "lucide-react";

export function NumberStepper({
  value, onChange, min = 0, max = 99, label,
}: { value: number; onChange: (v: number) => void; min?: number; max?: number; label?: string }) {
  const dec = () => onChange(Math.max(min, Number(value) - 1));
  const inc = () => onChange(Math.min(max, Number(value) + 1));
  return (
    <div className="inline-flex items-center gap-2 rounded-md border border-input bg-background">
      <button type="button" onClick={dec} aria-label={`Diminuisci ${label ?? ""}`}
        className="flex h-9 w-9 items-center justify-center rounded-l-md hover:bg-muted disabled:opacity-40"
        disabled={Number(value) <= min}>
        <Minus className="h-4 w-4" />
      </button>
      <span className="min-w-[2ch] text-center text-sm font-semibold tabular-nums">{value}</span>
      <button type="button" onClick={inc} aria-label={`Aumenta ${label ?? ""}`}
        className="flex h-9 w-9 items-center justify-center rounded-r-md hover:bg-muted disabled:opacity-40"
        disabled={Number(value) >= max}>
        <Plus className="h-4 w-4" />
      </button>
    </div>
  );
}