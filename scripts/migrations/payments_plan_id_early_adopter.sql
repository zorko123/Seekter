-- Add early_adopter to payments.plan_id check constraint
-- Run this in Supabase SQL Editor if you get: payments_plan_id_check violation

ALTER TABLE public.payments
  DROP CONSTRAINT IF EXISTS payments_plan_id_check;

ALTER TABLE public.payments
  ADD CONSTRAINT payments_plan_id_check
  CHECK (plan_id IN ('early_adopter', 'starter', 'growth', 'business'));
