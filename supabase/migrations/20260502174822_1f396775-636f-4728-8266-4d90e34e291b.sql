-- Add new columns (additive only, no breaking changes)
ALTER TABLE public.appointments
  ADD COLUMN IF NOT EXISTS urgency text NOT NULL DEFAULT 'normal',
  ADD COLUMN IF NOT EXISTS attachments jsonb NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS assigned_at timestamptz,
  ADD COLUMN IF NOT EXISTS accepted_at timestamptz,
  ADD COLUMN IF NOT EXISTS completed_at timestamptz;

-- Validation trigger for urgency
CREATE OR REPLACE FUNCTION public.validate_appointment_urgency()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF NEW.urgency NOT IN ('low','normal','high','emergency') THEN
    RAISE EXCEPTION 'Invalid urgency: %', NEW.urgency;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS appointments_validate_urgency ON public.appointments;
CREATE TRIGGER appointments_validate_urgency
  BEFORE INSERT OR UPDATE ON public.appointments
  FOR EACH ROW EXECUTE FUNCTION public.validate_appointment_urgency();

-- Storage bucket for appointment attachments (private)
INSERT INTO storage.buckets (id, name, public)
VALUES ('appointment-files', 'appointment-files', false)
ON CONFLICT (id) DO NOTHING;

-- Patients manage own folder
CREATE POLICY "Patients upload own appointment files"
ON storage.objects FOR INSERT TO authenticated
WITH CHECK (bucket_id = 'appointment-files' AND auth.uid()::text = (storage.foldername(name))[1]);

CREATE POLICY "Patients view own appointment files"
ON storage.objects FOR SELECT TO authenticated
USING (
  bucket_id = 'appointment-files' AND (
    auth.uid()::text = (storage.foldername(name))[1]
    OR public.has_role(auth.uid(), 'doctor')
    OR public.has_role(auth.uid(), 'admin')
  )
);

CREATE POLICY "Patients delete own appointment files"
ON storage.objects FOR DELETE TO authenticated
USING (bucket_id = 'appointment-files' AND auth.uid()::text = (storage.foldername(name))[1]);