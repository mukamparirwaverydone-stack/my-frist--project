-- Add verification fields to doctor_profiles
ALTER TABLE public.doctor_profiles
  ADD COLUMN IF NOT EXISTS license_number text,
  ADD COLUMN IF NOT EXISTS is_verified boolean NOT NULL DEFAULT false;

-- Allow admins to update doctor profiles for approval workflow
DROP POLICY IF EXISTS "Admins can update any doctor profile" ON public.doctor_profiles;
CREATE POLICY "Admins can update any doctor profile"
ON public.doctor_profiles
FOR UPDATE
TO authenticated
USING (public.has_role(auth.uid(), 'admin'))
WITH CHECK (public.has_role(auth.uid(), 'admin'));