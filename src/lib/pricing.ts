import { supabase } from "@/integrations/supabase/client";
import { addDays, toISODate, nightsBetween } from "@/lib/date-utils";

/**
 * Calculate nightly pricing by rate period, guest-count tier, and global fallback settings.
 * A rate plan's guest-count table takes precedence over the app-wide table for dates in
 * that plan. Plans without a per-period setting retain the legacy global behavior.
 */
export async function computeStayPrice(
  checkIn: string,
  checkOut: string,
  guests: number = 2,
): Promise<{ ratePerNight: number; total: number; extraPerNight: number }> {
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

  const settings: Record<string, any> = {};
  for (const row of settingsRows ?? []) settings[row.key] = row.value;
  const defaultPrice = Number(settings.default_price_per_night ?? 80);
  const baseOccupancy = Number(settings.base_occupancy ?? 2);
  const extraPersonPrice = Number(settings.extra_person_price ?? 0);
  const guestCount = Math.max(1, Math.round(Number(guests || 0)));
  const globalPricingEnabled = Boolean(settings.guest_count_pricing_enabled ?? false);
  const globalGuestPricing = (settings.guest_count_pricing ?? {}) as Record<string, number>;

  const { data: plans } = await supabase
    .from("rate_plans")
    .select("*")
    .lte("start_date", checkOut)
    .gte("end_date", checkIn);

  let total = 0;
  let cur = new Date(checkIn + "T00:00:00");
  for (let i = 0; i < n; i++) {
    const iso = toISODate(cur);
    const match = (plans ?? []).find((plan) => iso >= plan.start_date && iso < plan.end_date) as any;
    let nightly = Number(match?.price ?? defaultPrice);
    const periodOverrides = typeof match?.guest_count_pricing_enabled === "boolean";
    const pricingEnabled = periodOverrides ? match.guest_count_pricing_enabled : globalPricingEnabled;
    const guestPricing = periodOverrides
      ? (match.guest_count_pricing ?? {}) as Record<string, number>
      : globalGuestPricing;

    if (pricingEnabled) {
      const tierPrice = Number(guestPricing[String(guestCount)] ?? guestPricing[guestCount] ?? NaN);
      if (Number.isFinite(tierPrice) && tierPrice >= 0) nightly = tierPrice;
      else nightly += Math.max(0, guestCount - baseOccupancy) * extraPersonPrice;
    } else {
      nightly += Math.max(0, guestCount - baseOccupancy) * extraPersonPrice;
    }
    total += nightly;
    cur = addDays(cur, 1);
  }

  return {
    ratePerNight: total / n,
    total,
    extraPerNight: globalPricingEnabled ? 0 : Math.max(0, guestCount - baseOccupancy) * extraPersonPrice,
  };
}
