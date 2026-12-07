CREATE TYPE public.app_role AS ENUM ('admin', 'staff');

CREATE TABLE public.user_roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  role public.app_role NOT NULL,
  UNIQUE (user_id, role)
);

GRANT SELECT ON public.user_roles TO authenticated;
GRANT ALL ON public.user_roles TO service_role;

ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can read own roles"
  ON public.user_roles
  FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role public.app_role)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.user_roles
    WHERE user_id = _user_id
      AND role = _role
  )
$$;

REVOKE EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) TO authenticated, service_role;

-- 1. alloggiati_comuni
DROP POLICY IF EXISTS "auth_read_write_comuni" ON public.alloggiati_comuni;
CREATE POLICY "admin manage alloggiati_comuni"
  ON public.alloggiati_comuni FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- 2. alloggiati_exports
DROP POLICY IF EXISTS "auth manage alloggiati_exports" ON public.alloggiati_exports;
CREATE POLICY "admin manage alloggiati_exports"
  ON public.alloggiati_exports FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- 3. alloggiati_stati
DROP POLICY IF EXISTS "auth_read_write_stati" ON public.alloggiati_stati;
CREATE POLICY "admin manage alloggiati_stati"
  ON public.alloggiati_stati FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- 4. app_settings
DROP POLICY IF EXISTS "auth manage settings" ON public.app_settings;
CREATE POLICY "admin manage app_settings"
  ON public.app_settings FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- 5. guests
DROP POLICY IF EXISTS "auth manage guests" ON public.guests;
CREATE POLICY "admin manage guests"
  ON public.guests FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- 6. housekeeping_tasks
DROP POLICY IF EXISTS "auth manage housekeeping" ON public.housekeeping_tasks;
CREATE POLICY "admin manage housekeeping_tasks"
  ON public.housekeeping_tasks FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- 7. ical_blocks
DROP POLICY IF EXISTS "auth manage ical_blocks" ON public.ical_blocks;
CREATE POLICY "admin manage ical_blocks"
  ON public.ical_blocks FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- 8. ical_feeds
DROP POLICY IF EXISTS "auth manage ical_feeds" ON public.ical_feeds;
CREATE POLICY "admin manage ical_feeds"
  ON public.ical_feeds FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- 9. ical_sync_log
DROP POLICY IF EXISTS "auth manage ical_sync_log" ON public.ical_sync_log;
CREATE POLICY "admin manage ical_sync_log"
  ON public.ical_sync_log FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- 10. payments
DROP POLICY IF EXISTS "auth manage payments" ON public.payments;
CREATE POLICY "admin manage payments"
  ON public.payments FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- 11. profiles
DROP POLICY IF EXISTS "auth can read profiles" ON public.profiles;
CREATE POLICY "users or admins can read profiles"
  ON public.profiles FOR SELECT TO authenticated
  USING (auth.uid() = id OR public.has_role(auth.uid(), 'admin'));

-- 12. property
DROP POLICY IF EXISTS "auth manage property" ON public.property;
CREATE POLICY "admin manage property"
  ON public.property FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- 13. quotes
DROP POLICY IF EXISTS "auth manage quotes" ON public.quotes;
CREATE POLICY "admin manage quotes"
  ON public.quotes FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- 14. rate_plans
DROP POLICY IF EXISTS "auth manage rate_plans" ON public.rate_plans;
CREATE POLICY "admin manage rate_plans"
  ON public.rate_plans FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- 15. reservation_guests
DROP POLICY IF EXISTS "auth manage reservation_guests" ON public.reservation_guests;
CREATE POLICY "admin manage reservation_guests"
  ON public.reservation_guests FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- 16. reservations
DROP POLICY IF EXISTS "auth manage reservations" ON public.reservations;
CREATE POLICY "admin manage reservations"
  ON public.reservations FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- 17. rooms
DROP POLICY IF EXISTS "auth manage rooms" ON public.rooms;
CREATE POLICY "admin manage rooms"
  ON public.rooms FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- 18. tourist_tax_config
DROP POLICY IF EXISTS "auth manage tax" ON public.tourist_tax_config;
CREATE POLICY "admin manage tourist_tax_config"
  ON public.tourist_tax_config FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- Storage policies for guest-documents
DROP POLICY IF EXISTS "auth read guest docs" ON storage.objects;
DROP POLICY IF EXISTS "auth insert guest docs" ON storage.objects;
DROP POLICY IF EXISTS "auth update guest docs" ON storage.objects;
DROP POLICY IF EXISTS "auth delete guest docs" ON storage.objects;

CREATE POLICY "admin read guest docs"
  ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'guest-documents' AND public.has_role(auth.uid(), 'admin'));

CREATE POLICY "admin insert guest docs"
  ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'guest-documents' AND public.has_role(auth.uid(), 'admin'));

CREATE POLICY "admin update guest docs"
  ON storage.objects FOR UPDATE TO authenticated
  USING (bucket_id = 'guest-documents' AND public.has_role(auth.uid(), 'admin'));

CREATE POLICY "admin delete guest docs"
  ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'guest-documents' AND public.has_role(auth.uid(), 'admin'));