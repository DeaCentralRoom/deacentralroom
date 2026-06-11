import { supabase } from "@/integrations/supabase/client";
import { addDays, toISODate, nightsBetween } from "@/lib/date-utils";

/**
 * Calcola il prezzo automatico per un soggiorno consultando rate_plans (periodi)
 * con fallback al prezzo base dalle impostazioni. Restituisce {ratePerNight, total}.
 */
export async function computeStayPrice(checkIn: string, checkOut: string): Promise<{ ratePerNight: number; total: number; }> {
  const n = Math.max(1, nightsBetween(checkIn, checkOut));
  // default price
  const { data: setting } = await supabase
    .from("app_settings").select("value").eq("key", "default_price_per_night").maybeSingle();
  const defaultPrice = Number(setting?.value ?? 80);
  // periodi
  const { data: plans } = await supabase
    .from("rate_plans").select("start_date,end_date,price")
    .lte("start_date", checkOut).gte("end_date", checkIn);

  let total = 0;
  let cur = new Date(checkIn + "T00:00:00");
  for (let i = 0; i < n; i++) {
    const iso = toISODate(cur);
    const match = (plans ?? []).find(p => iso >= p.start_date && iso < p.end_date);
    total += Number(match?.price ?? defaultPrice);
    cur = addDays(cur, 1);
  }
  return { ratePerNight: total / n, total };
}