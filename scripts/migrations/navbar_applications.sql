-- Run in Supabase Dashboard → SQL Editor (project gyxrimynoaffemanewdj)
-- Table for Refer & Earn and Share & Get Rewarded applications from the navbar.
-- Only server-side (service role) reads/writes; no client access.

CREATE TABLE IF NOT EXISTS public.navbar_applications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  type text NOT NULL CHECK (type IN ('refer_and_earn', 'share_and_reward')),
  user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  email text NOT NULL,
  name text,
  post_url text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_navbar_applications_type ON public.navbar_applications(type);
CREATE INDEX IF NOT EXISTS idx_navbar_applications_created_at ON public.navbar_applications(created_at DESC);

ALTER TABLE public.navbar_applications ENABLE ROW LEVEL SECURITY;

-- No policies: only service role (API routes) can read/write.
COMMENT ON TABLE public.navbar_applications IS 'Refer & Earn and Share & Get Rewarded applications from navbar; admin list at /backend/applications.';
