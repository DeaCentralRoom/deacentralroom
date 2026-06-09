
-- iCal external feeds (Booking, Airbnb, etc.) per room
CREATE TABLE public.ical_feeds (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  room_id UUID NOT NULL REFERENCES public.rooms(id) ON DELETE CASCADE,
  provider TEXT NOT NULL,
  url TEXT NOT NULL,
  active BOOLEAN NOT NULL DEFAULT true,
  last_sync_at TIMESTAMPTZ,
  last_status TEXT,
  last_error TEXT,
  events_count INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.ical_feeds TO authenticated;
GRANT ALL ON public.ical_feeds TO service_role;
ALTER TABLE public.ical_feeds ENABLE ROW LEVEL SECURITY;
CREATE POLICY "auth manage ical_feeds" ON public.ical_feeds FOR ALL TO authenticated USING (true) WITH CHECK (true);
CREATE TRIGGER trg_ical_feeds_updated BEFORE UPDATE ON public.ical_feeds FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- External blocks imported from iCal
CREATE TABLE public.ical_blocks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  feed_id UUID NOT NULL REFERENCES public.ical_feeds(id) ON DELETE CASCADE,
  room_id UUID NOT NULL REFERENCES public.rooms(id) ON DELETE CASCADE,
  external_uid TEXT NOT NULL,
  summary TEXT,
  description TEXT,
  check_in DATE NOT NULL,
  check_out DATE NOT NULL,
  raw TEXT,
  last_seen_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(feed_id, external_uid)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.ical_blocks TO authenticated;
GRANT ALL ON public.ical_blocks TO service_role;
ALTER TABLE public.ical_blocks ENABLE ROW LEVEL SECURITY;
CREATE POLICY "auth manage ical_blocks" ON public.ical_blocks FOR ALL TO authenticated USING (true) WITH CHECK (true);
CREATE TRIGGER trg_ical_blocks_updated BEFORE UPDATE ON public.ical_blocks FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE INDEX idx_ical_blocks_room_dates ON public.ical_blocks(room_id, check_in, check_out);

-- Sync log
CREATE TABLE public.ical_sync_log (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  feed_id UUID REFERENCES public.ical_feeds(id) ON DELETE CASCADE,
  status TEXT NOT NULL,
  message TEXT,
  events_added INT DEFAULT 0,
  events_updated INT DEFAULT 0,
  events_removed INT DEFAULT 0,
  conflicts_detected INT DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.ical_sync_log TO authenticated;
GRANT ALL ON public.ical_sync_log TO service_role;
ALTER TABLE public.ical_sync_log ENABLE ROW LEVEL SECURITY;
CREATE POLICY "auth manage ical_sync_log" ON public.ical_sync_log FOR ALL TO authenticated USING (true) WITH CHECK (true);

-- Quotes (preventivi)
CREATE TABLE public.quotes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT NOT NULL UNIQUE,
  room_id UUID REFERENCES public.rooms(id) ON DELETE SET NULL,
  guest_name TEXT NOT NULL,
  guest_email TEXT,
  guest_phone TEXT,
  check_in DATE NOT NULL,
  check_out DATE NOT NULL,
  adults INT NOT NULL DEFAULT 2,
  children INT NOT NULL DEFAULT 0,
  nights INT NOT NULL DEFAULT 1,
  rate_per_night NUMERIC(10,2) NOT NULL DEFAULT 0,
  tourist_tax NUMERIC(10,2) NOT NULL DEFAULT 0,
  discount NUMERIC(10,2) NOT NULL DEFAULT 0,
  total_amount NUMERIC(10,2) NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'draft',
  valid_until DATE,
  notes TEXT,
  converted_reservation_id UUID REFERENCES public.reservations(id) ON DELETE SET NULL,
  sent_at TIMESTAMPTZ,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.quotes TO authenticated;
GRANT ALL ON public.quotes TO service_role;
ALTER TABLE public.quotes ENABLE ROW LEVEL SECURITY;
CREATE POLICY "auth manage quotes" ON public.quotes FOR ALL TO authenticated USING (true) WITH CHECK (true);
CREATE TRIGGER trg_quotes_updated BEFORE UPDATE ON public.quotes FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
