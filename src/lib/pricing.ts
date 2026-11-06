import { supabase } from "@/integrations/supabase/client";
import { addDays, toISODate, nightsBetween } from "@/lib/date-utils";

/**
 * Calcola il prezzo automatico in base a:
 * - tariffa di periodo (rate_plans) o prezzo base (app_settings.default_price_per_night)
 * - numero di ospiti: se supera l'occupazione inclusa (base_occupancy, default 2)
 *   aggiunge extra_person_price (default 0) per ogni persona in più, per notte.
 *
 * Se è attiva la tariffa per numero di ospiti, la si usa come sovrascrittura
 * del prezzo notturno per quel totale di ospiti (es. 4 ospiti = 85€, 3 ospiti = 75€).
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
    .in("key", [
      "default_price_per_night",
      "base_occupancy",
      "extra_person_price",
      "guest_count_pricing_enabled",
      "guest_count_pricing",
    ]);

  const s: Record<string, any> = {};
  for (const r of settingsRows ?? []) s[r.key] = r.value;

  const defaultPrice = Number(s.default_price_per_night ?? 80);
  const baseOcc = Number(s.base_occupancy ?? 2);
  const extraPerPerson = Number(s.extra_person_price ?? 0);
  const guestPricingEnabled = Boolean(s.guest_count_pricing_enabled ?? false);
  const guestPricing = (s.guest_count_pricing ?? {}) as Record<string, number>;
  const guestCount = Math.max(1, Math.round(Number(guests || 0)));

  const { data: plans } = await supabase
    .from("rate_plans").select("start_date,end_date,price")
    .lte("start_date", checkOut).gte("end_date", checkIn);

  let total = 0;
  let cur = new Date(checkIn + "T00:00:00");

  for (let i = 0; i < n; i++) {
    const iso = toISODate(cur);
    const match = (plans ?? []).find(p => iso >= p.start_date && iso < p.end_date);
    let nightly = Number(match?.price ?? defaultPrice);

    if (guestPricingEnabled) {
      const tierPrice = Number(guestPricing[String(guestCount)] ?? guestPricing[guestCount] ?? NaN);
      if (Number.isFinite(tierPrice) && tierPrice >= 0) {
        nightly = tierPrice;
      } else {
        const extraGuests = Math.max(0, guestCount - baseOcc);
        nightly += extraGuests * extraPerPerson;
      }
    } else {
      const extraGuests = Math.max(0, guestCount - baseOcc);
      nightly += extraGuests * extraPerPerson;
    }

    total += nightly;
    cur = addDays(cur, 1);
  }

  return {
    ratePerNight: total / n,
    total,
    extraPerNight: guestPricingEnabled
      ? 0
      : Math.max(0, guestCount - baseOcc) * extraPerPerson,
  };
}
