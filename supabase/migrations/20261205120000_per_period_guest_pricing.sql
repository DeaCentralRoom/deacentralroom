ALTER TABLE public.rate_plans
  ADD COLUMN IF NOT EXISTS guest_count_pricing_enabled BOOLEAN,
  ADD COLUMN IF NOT EXISTS guest_count_pricing JSONB,
  ADD COLUMN IF NOT EXISTS guest_count_discounts JSONB;

COMMENT ON COLUMN public.rate_plans.guest_count_pricing_enabled IS
  'Per-period switch for pricing by guest count; NULL keeps legacy app-wide behavior.';
COMMENT ON COLUMN public.rate_plans.guest_count_pricing IS
  'Per-period nightly prices indexed by guest count (1-4).';
COMMENT ON COLUMN public.rate_plans.guest_count_discounts IS
  'Per-period discount percentages indexed by guest count (1-4).';
