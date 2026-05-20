
-- HOSPITALS
CREATE TABLE public.hospitals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  type text NOT NULL DEFAULT 'clinic',
  district text,
  latitude double precision,
  longitude double precision,
  phone text,
  specialties text[] DEFAULT '{}',
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.hospitals ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Hospitals viewable by authenticated"
  ON public.hospitals FOR SELECT TO authenticated USING (true);
CREATE POLICY "Admins manage hospitals"
  ON public.hospitals FOR ALL TO authenticated
  USING (has_role(auth.uid(), 'admin'))
  WITH CHECK (has_role(auth.uid(), 'admin'));

INSERT INTO public.hospitals (name, type, district, latitude, longitude, phone, specialties) VALUES
('Rwamagana District Hospital', 'district', 'Rwamagana', -1.9486, 30.4347, '+250788000001', ARRAY['general','dermatology','pediatrics']),
('King Faisal Hospital', 'referral', 'Kigali', -1.9536, 30.0922, '+250788000002', ARRAY['oncology','dermatology','cardiology','neurology']),
('CHUK - Centre Hospitalier Universitaire de Kigali', 'referral', 'Kigali', -1.9614, 30.0588, '+250788000003', ARRAY['general','dermatology','surgery','oncology']),
('Kibagabaga Hospital', 'district', 'Kigali', -1.9244, 30.1186, '+250788000004', ARRAY['general','pediatrics','dermatology']),
('Butaro District Hospital', 'district', 'Burera', -1.4811, 29.8456, '+250788000005', ARRAY['general','oncology','dermatology']),
('Nyagatare Health Center', 'clinic', 'Nyagatare', -1.2978, 30.3258, '+250788000006', ARRAY['general']);

-- DOCTOR PROFILES
CREATE TABLE public.doctor_profiles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL UNIQUE,
  hospital_id uuid REFERENCES public.hospitals(id) ON DELETE SET NULL,
  full_name text,
  specialization text,
  bio text,
  available boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.doctor_profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Doctor profiles readable by authenticated"
  ON public.doctor_profiles FOR SELECT TO authenticated USING (true);
CREATE POLICY "Doctor manages own profile"
  ON public.doctor_profiles FOR ALL TO authenticated
  USING (auth.uid() = user_id OR has_role(auth.uid(), 'admin'))
  WITH CHECK (auth.uid() = user_id OR has_role(auth.uid(), 'admin'));
CREATE TRIGGER trg_doctor_profiles_updated_at
  BEFORE UPDATE ON public.doctor_profiles
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- APPOINTMENTS
CREATE TABLE public.appointments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_id uuid NOT NULL,
  doctor_id uuid,
  hospital_id uuid REFERENCES public.hospitals(id) ON DELETE SET NULL,
  scan_id uuid,
  scheduled_at timestamptz NOT NULL,
  reason text,
  status text NOT NULL DEFAULT 'pending',
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.appointments ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Patient views own appointments"
  ON public.appointments FOR SELECT TO authenticated
  USING (auth.uid() = patient_id);
CREATE POLICY "Doctor views assigned appointments"
  ON public.appointments FOR SELECT TO authenticated
  USING (auth.uid() = doctor_id OR has_role(auth.uid(), 'admin') OR has_role(auth.uid(), 'doctor'));
CREATE POLICY "Patient books appointment"
  ON public.appointments FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = patient_id);
CREATE POLICY "Patient updates own appointment"
  ON public.appointments FOR UPDATE TO authenticated
  USING (auth.uid() = patient_id);
CREATE POLICY "Doctor updates assigned appointment"
  ON public.appointments FOR UPDATE TO authenticated
  USING (auth.uid() = doctor_id OR has_role(auth.uid(), 'doctor') OR has_role(auth.uid(), 'admin'));
CREATE TRIGGER trg_appointments_updated_at
  BEFORE UPDATE ON public.appointments
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- NOTIFICATIONS
CREATE TABLE public.notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  title text NOT NULL,
  body text,
  link text,
  read boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users see own notifications"
  ON public.notifications FOR SELECT TO authenticated
  USING (auth.uid() = user_id);
CREATE POLICY "Users insert own notifications"
  ON public.notifications FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users update own notifications"
  ON public.notifications FOR UPDATE TO authenticated
  USING (auth.uid() = user_id);
