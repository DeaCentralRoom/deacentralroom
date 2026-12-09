import { describe, expect, it, vi } from "vitest";
vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));
import { computeStayPriceFrom, type PricingSettings } from "./pricing";

const settings: PricingSettings = {
  defaultPrice: 80,
  baseOccupancy: 2,
  extraPersonPrice: 0,
  guestPricingEnabled: true,
  guestPricing: { "3": 75 },
};

describe("tabella prezzi per periodo", () => {
  it("usa la tabella del periodo quando è attiva", () => {
    const plans = [{ start_date: "2027-01-01", end_date: "2027-02-01", price: 100, guest_count_pricing_enabled: true, guest_count_pricing: { "3": 90 } }];
    expect(computeStayPriceFrom("2027-01-10", "2027-01-12", 3, plans, settings).total).toBe(180);
  });
  it("usa il prezzo base del periodo quando la tabella del periodo è spenta", () => {
    const plans = [{ start_date: "2027-01-01", end_date: "2027-02-01", price: 100, guest_count_pricing_enabled: false, guest_count_pricing: { "3": 90 } }];
    expect(computeStayPriceFrom("2027-01-10", "2027-01-12", 3, plans, settings).total).toBe(200);
  });
  it("fuori dai periodi usa la tabella delle Impostazioni", () => {
    expect(computeStayPriceFrom("2027-03-10", "2027-03-11", 3, [], settings).total).toBe(75);
  });
});

describe("soggiorno a cavallo di due periodi", () => {
  const plans = [
    { start_date: "2026-12-01", end_date: "2026-12-31", price: 100 },
    { start_date: "2027-01-01", end_date: "2027-01-31", price: 60 },
  ];
  it("30-31 dicembre con tariffa di dicembre, 1 gennaio con tariffa di gennaio", () => {
    expect(computeStayPriceFrom("2026-12-30", "2027-01-02", 2, plans, settings).total).toBe(260);
  });
  it("l'ultimo giorno del periodo usa la tariffa del periodo", () => {
    expect(computeStayPriceFrom("2027-01-31", "2027-02-01", 2, plans, settings).total).toBe(60);
  });
});
