import { supabase } from "@/integrations/supabase/client";
import { addDays, toISODate, nightsBetween } from "@/lib/date-utils";

export type GuestPricing = Record<string, number>;

export type NightlyPlan = {
  start_date: string;
  end_date: string;
  price: number | string;
  /** Legacy per-period guest pricing, already supported by the main branch. */
  guest_pricing?: GuestPricing | null;
  /** New per-period guest-count pricing. NULL means use legacy/global behavior. */
  guest_count_pricing_enabled?: boolean | null;
  guest_count_pricing?: GuestPricing | null;
};

export type PricingSettings = {
  defaultPrice: number;
  baseOccupancy: number;
  extraPersonPrice: number;
  guestPricingEnabled: boolean;
  guestPricing: GuestPricing;
};

function tierFor(table: GuestPricing | null | undefined, guests: number, allowZero = false): number | null {
  if (!table) return null;
  const value = Number(table[String(guests)]);
  return Number.isFinite(value) && (allowZero ? value >= 0 : value > 0) ? value : null;
}

/**
 * Price one night, retaining the existing guest_pricing behavior while also supporting
 * the newer per-period override. Explicit per-period settings take precedence; otherwise
 * the legacy per-period table, global table, and base/extra-person price remain available.
 */
export function nightlyPrice(iso: string, guests: number, plans: NightlyPlan[], settings: PricingSettings): number {
  const guestCount = Math.max(1, Math.round(Number(guests || 0)));
  const match = plans.find((plan) => iso >= plan.start_date && iso <= plan.end_date);
  const base = Number(match?.price ?? settings.defaultPrice);
  const extra = Math.max(0, guestCount - settings.baseOccupancy) * settings.extraPersonPrice;

  if (typeof match?.guest_count_pricing_enabled === "boolean") {
    if (match.guest_count_pricing_enabled) {
      const periodTier = tierFor(match.guest_count_pricing, guestCount, true);
      if (periodTier !== null) return periodTier;
    }
    return base + extra;
  }

  const legacyPeriodTier = tierFor(match?.guest_pricing, guestCount);
  if (legacyPeriodTier !== null) return legacyPeriodTier;

  if (settings.guestPricingEnabled) {
    const globalTier = tierFor(settings.guestPricing, guestCount);
    if (globalTier !== null) return globalTier;
  }

  return base + extra;
}

export function computeStayPriceFrom(
  checkIn: string,
  checkOut: string,
  guests: number,
  plans: NightlyPlan[],
  settings: PricingSettings,
): { ratePerNight: number; total: number } {
  const nights = Math.max(1, nightsBetween(checkIn, checkOut));
  let total = 0;
  let current = new Date(checkIn + "T00:00:00");
  for (let index = 0; index < nights; index++) {
    total += nightlyPrice(toISODate(current), guests, plans, settings);
    current = addDays(current, 1);
  }
  return { ratePerNight: total / nights, total };
}

/** Calcola il prezzo automatico del soggiorno (usato da preventivi e prenotazioni). */
export async function computeStayPrice(
  checkIn: string,
  checkOut: string,
  guests: number = 2,
): Promise<{ ratePerNight: number; total: number; extraPerNight: number }> {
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

  const raw: Record<string, any> = {};
  for (const row of settingsRows ?? []) raw[row.key] = row.value;

  const settings: PricingSettings = {
    defaultPrice: Number(raw["default_price_per_night"] ?? 80),
    baseOccupancy: Number(raw["base_occupancy"] ?? 2),
    extraPersonPrice: Number(raw["extra_person_price"] ?? 0),
    guestPricingEnabled: Boolean(raw["guest_count_pricing_enabled"] ?? false),
    guestPricing: (raw["guest_count_pricing"] ?? {}) as GuestPricing,
  };

  const { data: plans } = await supabase
    .from("rate_plans")
    .select("*")
    .lte("start_date", checkOut)
    .gte("end_date", checkIn);

  const result = computeStayPriceFrom(checkIn, checkOut, guests, (plans ?? []) as NightlyPlan[], settings);
  const guestCount = Math.max(1, Math.round(Number(guests || 0)));
  return {
    ...result,
    extraPerNight: settings.guestPricingEnabled
      ? 0
      : Math.max(0, guestCount - settings.baseOccupancy) * settings.extraPersonPrice,
  };
}
