
-- =========================================
-- DEA Central Room - Gestionale B&B
-- =========================================

-- Helper: updated_at trigger function
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER LANGUAGE plpgsql SET search_path = public AS $$
BEGIN NEW.updated_at = now(); RETURN NEW; END; $$;

-- =========================================
-- PROFILES (staff)
-- =========================================
CREATE TABLE public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT,
  full_name TEXT,
  role TEXT NOT NULL DEFAULT 'staff',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.profiles TO authenticated;
GRANT ALL ON public.profiles TO service_role;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "auth can read profiles" ON public.profiles FOR SELECT TO authenticated USING (true);
CREATE POLICY "users can update own profile" ON public.profiles FOR UPDATE TO authenticated USING (auth.uid() = id);
CREATE POLICY "users can insert own profile" ON public.profiles FOR INSERT TO authenticated WITH CHECK (auth.uid() = id);
CREATE TRIGGER trg_profiles_updated BEFORE UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO public.profiles (id, email, full_name)
  VALUES (NEW.id, NEW.email, COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.email))
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END; $$;
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created AFTER INSERT ON auth.users
FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- =========================================
-- PROPERTY (single struttura)
-- =========================================
CREATE TABLE public.property (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  address TEXT,
  city TEXT,
  province TEXT,
  postal_code TEXT,
  country TEXT DEFAULT 'IT',
  phone TEXT,
  email TEXT,
  vat_number TEXT,
  fiscal_code TEXT,
  alloggiati_user TEXT,
  alloggiati_struttura_id TEXT,
  istat_code TEXT,
  cir_code TEXT,
  logo_url TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.property TO authenticated;
GRANT ALL ON public.property TO service_role;
ALTER TABLE public.property ENABLE ROW LEVEL SECURITY;
CREATE POLICY "auth manage property" ON public.property FOR ALL TO authenticated USING (true) WITH CHECK (true);
CREATE TRIGGER trg_property_updated BEFORE UPDATE ON public.property FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

INSERT INTO public.property (name, address, city, province, postal_code, country, phone)
VALUES ('DEA Central Room', 'Via Antonio Luise 18', 'Torre del Greco', 'NA', '80059', 'IT', NULL);

-- =========================================
-- ROOMS
-- =========================================
CREATE TABLE public.rooms (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  property_id UUID REFERENCES public.property(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  description TEXT,
  max_occupancy INT NOT NULL DEFAULT 2,
  base_price NUMERIC(10,2) NOT NULL DEFAULT 0,
  active BOOLEAN NOT NULL DEFAULT true,
  color TEXT DEFAULT '#3b82f6',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.rooms TO authenticated;
GRANT ALL ON public.rooms TO service_role;
ALTER TABLE public.rooms ENABLE ROW LEVEL SECURITY;
CREATE POLICY "auth manage rooms" ON public.rooms FOR ALL TO authenticated USING (true) WITH CHECK (true);
CREATE TRIGGER trg_rooms_updated BEFORE UPDATE ON public.rooms FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

INSERT INTO public.rooms (property_id, name, description, max_occupancy, base_price)
SELECT id, 'Camera Principale', 'Camera matrimoniale DEA Central Room', 2, 80.00 FROM public.property LIMIT 1;

-- =========================================
-- RATE PLANS
-- =========================================
CREATE TABLE public.rate_plans (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  room_id UUID REFERENCES public.rooms(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  price NUMERIC(10,2) NOT NULL,
  min_stay INT DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.rate_plans TO authenticated;
GRANT ALL ON public.rate_plans TO service_role;
ALTER TABLE public.rate_plans ENABLE ROW LEVEL SECURITY;
CREATE POLICY "auth manage rate_plans" ON public.rate_plans FOR ALL TO authenticated USING (true) WITH CHECK (true);

-- =========================================
-- GUESTS (anagrafica)
-- =========================================
CREATE TABLE public.guests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  first_name TEXT NOT NULL,
  last_name TEXT NOT NULL,
  gender TEXT,
  birth_date DATE,
  birth_place TEXT,
  birth_province TEXT,
  birth_country TEXT DEFAULT 'IT',
  citizenship TEXT DEFAULT 'IT',
  document_type TEXT,
  document_number TEXT,
  document_issue_place TEXT,
  document_issue_country TEXT DEFAULT 'IT',
  residence_country TEXT,
  residence_city TEXT,
  residence_province TEXT,
  email TEXT,
  phone TEXT,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.guests TO authenticated;
GRANT ALL ON public.guests TO service_role;
ALTER TABLE public.guests ENABLE ROW LEVEL SECURITY;
CREATE POLICY "auth manage guests" ON public.guests FOR ALL TO authenticated USING (true) WITH CHECK (true);
CREATE TRIGGER trg_guests_updated BEFORE UPDATE ON public.guests FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE INDEX idx_guests_name ON public.guests (last_name, first_name);

-- =========================================
-- RESERVATIONS
-- =========================================
CREATE TABLE public.reservations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT UNIQUE NOT NULL DEFAULT ('DCR-' || to_char(now(),'YYMMDD') || '-' || substr(md5(random()::text), 1, 5)),
  room_id UUID NOT NULL REFERENCES public.rooms(id) ON DELETE RESTRICT,
  primary_guest_id UUID REFERENCES public.guests(id) ON DELETE SET NULL,
  check_in DATE NOT NULL,
  check_out DATE NOT NULL,
  adults INT NOT NULL DEFAULT 1,
  children INT NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'confirmed', -- pending, confirmed, checked_in, checked_out, cancelled, no_show
  channel TEXT NOT NULL DEFAULT 'direct', -- direct, booking, airbnb, expedia, other
  channel_reference TEXT,
  total_amount NUMERIC(10,2) NOT NULL DEFAULT 0,
  paid_amount NUMERIC(10,2) NOT NULL DEFAULT 0,
  tourist_tax NUMERIC(10,2) NOT NULL DEFAULT 0,
  commission NUMERIC(10,2) NOT NULL DEFAULT 0,
  notes TEXT,
  internal_notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (check_out > check_in)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.reservations TO authenticated;
GRANT ALL ON public.reservations TO service_role;
ALTER TABLE public.reservations ENABLE ROW LEVEL SECURITY;
CREATE POLICY "auth manage reservations" ON public.reservations FOR ALL TO authenticated USING (true) WITH CHECK (true);
CREATE TRIGGER trg_reservations_updated BEFORE UPDATE ON public.reservations FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE INDEX idx_res_dates ON public.reservations (check_in, check_out);
CREATE INDEX idx_res_room ON public.reservations (room_id);
CREATE INDEX idx_res_status ON public.reservations (status);

-- =========================================
-- RESERVATION GUESTS (per Alloggiati Web)
-- =========================================
CREATE TABLE public.reservation_guests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  reservation_id UUID NOT NULL REFERENCES public.reservations(id) ON DELETE CASCADE,
  guest_id UUID NOT NULL REFERENCES public.guests(id) ON DELETE CASCADE,
  guest_type TEXT NOT NULL DEFAULT 'capo_famiglia', -- ospite_singolo, capo_famiglia, capo_gruppo, familiare, membro_gruppo
  arrived_at DATE,
  nights INT,
  alloggiati_sent BOOLEAN NOT NULL DEFAULT false,
  alloggiati_sent_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (reservation_id, guest_id)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.reservation_guests TO authenticated;
GRANT ALL ON public.reservation_guests TO service_role;
ALTER TABLE public.reservation_guests ENABLE ROW LEVEL SECURITY;
CREATE POLICY "auth manage reservation_guests" ON public.reservation_guests FOR ALL TO authenticated USING (true) WITH CHECK (true);

-- =========================================
-- PAYMENTS
-- =========================================
CREATE TABLE public.payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  reservation_id UUID NOT NULL REFERENCES public.reservations(id) ON DELETE CASCADE,
  amount NUMERIC(10,2) NOT NULL,
  method TEXT NOT NULL DEFAULT 'cash', -- cash, card, transfer, pos, online
  paid_at DATE NOT NULL DEFAULT CURRENT_DATE,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.payments TO authenticated;
GRANT ALL ON public.payments TO service_role;
ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;
CREATE POLICY "auth manage payments" ON public.payments FOR ALL TO authenticated USING (true) WITH CHECK (true);

-- =========================================
-- HOUSEKEEPING
-- =========================================
CREATE TABLE public.housekeeping_tasks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  room_id UUID NOT NULL REFERENCES public.rooms(id) ON DELETE CASCADE,
  reservation_id UUID REFERENCES public.reservations(id) ON DELETE SET NULL,
  task_date DATE NOT NULL DEFAULT CURRENT_DATE,
  task_type TEXT NOT NULL DEFAULT 'cleaning', -- cleaning, checkout_cleaning, maintenance, inspection
  status TEXT NOT NULL DEFAULT 'pending', -- pending, in_progress, done
  assignee TEXT,
  notes TEXT,
  completed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.housekeeping_tasks TO authenticated;
GRANT ALL ON public.housekeeping_tasks TO service_role;
ALTER TABLE public.housekeeping_tasks ENABLE ROW LEVEL SECURITY;
CREATE POLICY "auth manage housekeeping" ON public.housekeeping_tasks FOR ALL TO authenticated USING (true) WITH CHECK (true);
CREATE TRIGGER trg_house_updated BEFORE UPDATE ON public.housekeeping_tasks FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- =========================================
-- TOURIST TAX CONFIG
-- =========================================
CREATE TABLE public.tourist_tax_config (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  amount_per_person NUMERIC(10,2) NOT NULL DEFAULT 2.00,
  max_nights INT NOT NULL DEFAULT 3,
  exempt_under_age INT NOT NULL DEFAULT 14,
  active BOOLEAN NOT NULL DEFAULT true,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.tourist_tax_config TO authenticated;
GRANT ALL ON public.tourist_tax_config TO service_role;
ALTER TABLE public.tourist_tax_config ENABLE ROW LEVEL SECURITY;
CREATE POLICY "auth manage tax" ON public.tourist_tax_config FOR ALL TO authenticated USING (true) WITH CHECK (true);
CREATE TRIGGER trg_tax_updated BEFORE UPDATE ON public.tourist_tax_config FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
INSERT INTO public.tourist_tax_config (amount_per_person, max_nights, exempt_under_age) VALUES (2.00, 3, 14);

-- =========================================
-- ALLOGGIATI EXPORTS (storico file)
-- =========================================
CREATE TABLE public.alloggiati_exports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  export_date DATE NOT NULL DEFAULT CURRENT_DATE,
  guest_count INT NOT NULL DEFAULT 0,
  file_content TEXT,
  notes TEXT,
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.alloggiati_exports TO authenticated;
GRANT ALL ON public.alloggiati_exports TO service_role;
ALTER TABLE public.alloggiati_exports ENABLE ROW LEVEL SECURITY;
CREATE POLICY "auth manage alloggiati_exports" ON public.alloggiati_exports FOR ALL TO authenticated USING (true) WITH CHECK (true);

-- =========================================
-- APP SETTINGS (key/value)
-- =========================================
CREATE TABLE public.app_settings (
  key TEXT PRIMARY KEY,
  value JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.app_settings TO authenticated;
GRANT ALL ON public.app_settings TO service_role;
ALTER TABLE public.app_settings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "auth manage settings" ON public.app_settings FOR ALL TO authenticated USING (true) WITH CHECK (true);
