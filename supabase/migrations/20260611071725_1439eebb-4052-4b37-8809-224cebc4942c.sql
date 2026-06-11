
-- App settings: codice accesso e prezzo base
INSERT INTO public.app_settings (key, value) VALUES
  ('access_code', '"310211"'::jsonb),
  ('default_price_per_night', '80'::jsonb),
  ('property_language', '"it"'::jsonb)
ON CONFLICT (key) DO NOTHING;

-- Lingua e nazionalità su preventivi
ALTER TABLE public.quotes
  ADD COLUMN IF NOT EXISTS language text NOT NULL DEFAULT 'it',
  ADD COLUMN IF NOT EXISTS guest_nationality text;

-- Lingua su prenotazioni
ALTER TABLE public.reservations
  ADD COLUMN IF NOT EXISTS language text NOT NULL DEFAULT 'it';

-- Campi per occupante posto letto su reservation_guests
ALTER TABLE public.reservation_guests
  ADD COLUMN IF NOT EXISTS bed_occupant boolean NOT NULL DEFAULT true;

-- Sesso ospite più strutturato (M/F) - già text, ok
-- Default document_type a carta d'identità: applichiamo solo a livello UI

-- Indice per veloce ricerca disponibilità
CREATE INDEX IF NOT EXISTS reservations_dates_idx ON public.reservations(check_in, check_out) WHERE status <> 'cancelled';
CREATE INDEX IF NOT EXISTS rate_plans_dates_idx ON public.rate_plans(start_date, end_date);

-- Logo URL nelle impostazioni proprietà (per stampe / email)
ALTER TABLE public.property
  ADD COLUMN IF NOT EXISTS logo_url text,
  ADD COLUMN IF NOT EXISTS logo_document_url text;
