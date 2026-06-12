
-- 1) Tabelle look-up Alloggiati Web
CREATE TABLE IF NOT EXISTS public.alloggiati_comuni (
  codice text PRIMARY KEY,
  nome text NOT NULL,
  provincia text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.alloggiati_comuni TO authenticated;
GRANT ALL ON public.alloggiati_comuni TO service_role;
ALTER TABLE public.alloggiati_comuni ENABLE ROW LEVEL SECURITY;
CREATE POLICY "auth_read_write_comuni" ON public.alloggiati_comuni
  FOR ALL TO authenticated USING (true) WITH CHECK (true);
CREATE INDEX IF NOT EXISTS idx_comuni_nome ON public.alloggiati_comuni USING gin (to_tsvector('simple', nome));

CREATE TABLE IF NOT EXISTS public.alloggiati_stati (
  codice text PRIMARY KEY,
  nome text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.alloggiati_stati TO authenticated;
GRANT ALL ON public.alloggiati_stati TO service_role;
ALTER TABLE public.alloggiati_stati ENABLE ROW LEVEL SECURITY;
CREATE POLICY "auth_read_write_stati" ON public.alloggiati_stati
  FOR ALL TO authenticated USING (true) WITH CHECK (true);
CREATE INDEX IF NOT EXISTS idx_stati_nome ON public.alloggiati_stati USING gin (to_tsvector('simple', nome));

-- 2) Colonne extra su alloggiati_exports
ALTER TABLE public.alloggiati_exports
  ADD COLUMN IF NOT EXISTS reservation_id uuid REFERENCES public.reservations(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS success boolean,
  ADD COLUMN IF NOT EXISTS error_detail text,
  ADD COLUMN IF NOT EXISTS response_xml text,
  ADD COLUMN IF NOT EXISTS sent_by uuid;

ALTER TABLE public.reservations
  ADD COLUMN IF NOT EXISTS alloggiati_sent_at timestamptz;

-- 3) Funzione di pulizia ospiti scaduti
CREATE OR REPLACE FUNCTION public.cleanup_expired_guests()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  removed integer;
BEGIN
  WITH active_guest_ids AS (
    SELECT DISTINCT g.id
    FROM public.guests g
    LEFT JOIN public.reservations r ON r.primary_guest_id = g.id
      AND r.status NOT IN ('cancelled','checked_out')
      AND r.check_out::date >= CURRENT_DATE
    LEFT JOIN public.reservation_guests rg ON rg.guest_id = g.id
    LEFT JOIN public.reservations r2 ON r2.id = rg.reservation_id
      AND r2.status NOT IN ('cancelled','checked_out')
      AND r2.check_out::date >= CURRENT_DATE
    WHERE r.id IS NOT NULL OR r2.id IS NOT NULL
  )
  DELETE FROM public.guests g
  WHERE g.id NOT IN (SELECT id FROM active_guest_ids);
  GET DIAGNOSTICS removed = ROW_COUNT;
  RETURN COALESCE(removed, 0);
END;
$$;

GRANT EXECUTE ON FUNCTION public.cleanup_expired_guests() TO authenticated;
