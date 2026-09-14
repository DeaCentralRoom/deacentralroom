import { supabase } from "@/integrations/supabase/client";
import { addDays, toISODate, nightsBetween } from "@/lib/date-utils";

/**
 * Calcola il prezzo automatico in base a:
 * - tariffa di periodo (rate_plans) o prezzo base (app_settings.default_price_per_night)
 * - numero di ospiti: se supera l'occupazione inclusa (base_occupancy, default 2)
 *   aggiunge extra_person_price (default 0) per ogni persona in più, per notte.
 * Bambini e adulti vengono sommati: nella Holidays Home la tariffa per notte è "a persona" sopra la base.
 */
export async function computeStayPrice(
  checkIn: string,
  checkOut: string,
  guests: number = 2,
): Promise<{ ratePerNight: number; total: number; extraPerNight: number; }> {
  const n = Math.max(1, nightsBetween(checkIn, checkOut));

  const { data: settingsRows } = await supabase
    .from("app_settings")
    .select("key,value")
    .in("key", ["default_price_per_night", "base_occupancy", "extra_person_price"]);
  const s: Record<string, any> = {};
  for (const r of settingsRows ?? []) s[r.key] = r.value;
  const defaultPrice = Number(s.default_price_per_night ?? 80);
  const baseOcc = Number(s.base_occupancy ?? 2);
  const extraPerPerson = Number(s.extra_person_price ?? 0);

  const extraGuests = Math.max(0, Number(guests || 0) - baseOcc);
  const extraPerNight = extraGuests * extraPerPerson;

  const { data: plans } = await supabase
    .from("rate_plans").select("start_date,end_date,price")
    .lte("start_date", checkOut).gte("end_date", checkIn);

  let total = 0;
  let cur = new Date(checkIn + "T00:00:00");
  for (let i = 0; i < n; i++) {
    const iso = toISODate(cur);
    const match = (plans ?? []).find(p => iso >= p.start_date && iso < p.end_date);
    const nightly = Number(match?.price ?? defaultPrice) + extraPerNight;
    total += nightly;
    cur = addDays(cur, 1);
  }
  return { ratePerNight: total / n, total, extraPerNight };
}