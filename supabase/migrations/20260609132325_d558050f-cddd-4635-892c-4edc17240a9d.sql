ALTER TABLE public.rooms ADD COLUMN IF NOT EXISTS ical_export_token text UNIQUE DEFAULT encode(gen_random_bytes(16), 'hex');
ALTER TABLE public.guests ADD COLUMN IF NOT EXISTS document_front_url text;
ALTER TABLE public.guests ADD COLUMN IF NOT EXISTS document_back_url text;
UPDATE public.rooms SET ical_export_token = encode(gen_random_bytes(16), 'hex') WHERE ical_export_token IS NULL;