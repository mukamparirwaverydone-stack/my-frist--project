CREATE TABLE public.system_decision_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  request_id text NOT NULL,
  appointment_id uuid,
  patient_id uuid NOT NULL,
  selected_doctor_id uuid,
  hospital_id uuid,
  engine_version text NOT NULL DEFAULT 'mediroute-router-v1',
  total_score numeric NOT NULL DEFAULT 0,
  score_breakdown jsonb NOT NULL DEFAULT '{}'::jsonb,
  ranked_candidates jsonb NOT NULL DEFAULT '[]'::jsonb,
  reasoning text,
  patient_lat double precision,
  patient_lng double precision,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.system_decision_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Patient views own decision logs"
ON public.system_decision_logs FOR SELECT TO authenticated
USING (auth.uid() = patient_id);

CREATE POLICY "Doctor or admin views all decision logs"
ON public.system_decision_logs FOR SELECT TO authenticated
USING (public.has_role(auth.uid(), 'doctor'::app_role) OR public.has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Patient inserts own decision log"
ON public.system_decision_logs FOR INSERT TO authenticated
WITH CHECK (auth.uid() = patient_id);

CREATE INDEX idx_decision_logs_appointment ON public.system_decision_logs(appointment_id);
CREATE INDEX idx_decision_logs_patient ON public.system_decision_logs(patient_id);