ALTER TABLE public.rate_plans
  ADD COLUMN IF NOT EXISTS guest_count_pricing_enabled BOOLEAN,
  ADD COLUMN IF NOT EXISTS guest_count_pricing JSONB,
  ADD COLUMN IF NOT EXISTS guest_count_discounts JSONB;