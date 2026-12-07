import { supabase } from "@/integrations/supabase/client";
import { addDays, toISODate, nightsBetween } from "@/lib/date-utils";

export type GuestPricing = Record<string, number>;

export type NightlyPlan = {
  start_date: string;
  end_date: string;
  price: number | string;
  guest_pricing?: GuestPricing | null;
};

export type PricingSettings = {
  defaultPrice: number;
  baseOccupancy: number;
  extraPersonPrice: number;
  guestPricingEnabled: boolean;
  guestPricing: GuestPricing;
};

function tierFor(table: GuestPricing | null | undefined, guests: number): number | null {
  if (!table) return null;
  const v = Number(table[String(guests)]);
  return Number.isFinite(v) && v > 0 ? v : null;
}

/**
 * Prezzo di una singola notte.
 * Priorità: 1) tabella ospiti del periodo, 2) tabella ospiti globale (Impostazioni, se attiva),
 * 3) prezzo periodo/base + eventuale supplemento per persona extra.
 */
export function nightlyPrice(iso: string, guests: number, plans: NightlyPlan[], s: PricingSettings): number {
  const guestCount = Math.max(1, Math.round(Number(guests || 0)));
  const match = plans.find((p) => iso >= p.start_date && iso < p.end_date);

  const periodTier = tierFor(match?.guest_pricing ?? null, guestCount);
  if (periodTier !== null) return periodTier;

  if (s.guestPricingEnabled) {
    const globalTier = tierFor(s.guestPricing, guestCount);
    if (globalTier !== null) return globalTier;
  }

  const base = Number(match?.price ?? s.defaultPrice);
  return base + Math.max(0, guestCount - s.baseOccupancy) * s.extraPersonPrice;
}

export function computeStayPriceFrom(
  checkIn: string,
  checkOut: string,
  guests: number,
  plans: NightlyPlan[],
  s: PricingSettings,
): { ratePerNight: number; total: number } {
  const n = Math.max(1, nightsBetween(checkIn, checkOut));
  let total = 0;
  let cur = new Date(checkIn + "T00:00:00");
  for (let i = 0; i < n; i++) {
    total += nightlyPrice(toISODate(cur), guests, plans, s);
    cur = addDays(cur, 1);
  }
  return { ratePerNight: total / n, total };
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
  for (const r of settingsRows ?? []) raw[r.key] = r.value;

  const s: PricingSettings = {
    defaultPrice: Number(raw["default_price_per_night"] ?? 80),
    baseOccupancy: Number(raw["base_occupancy"] ?? 2),
    extraPersonPrice: Number(raw["extra_person_price"] ?? 0),
    guestPricingEnabled: Boolean(raw["guest_count_pricing_enabled"] ?? false),
    guestPricing: (raw["guest_count_pricing"] ?? {}) as GuestPricing,
  };

  const { data: plans } = await supabase
    .from("rate_plans").select("start_date,end_date,price,guest_pricing")
    .lte("start_date", checkOut).gte("end_date", checkIn);

  const res = computeStayPriceFrom(checkIn, checkOut, guests, (plans ?? []) as NightlyPlan[], s);
  return { ...res, extraPerNight: 0 };
}
