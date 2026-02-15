-- Remove automatic trial initialization
-- Users must go through checkout to get a subscription (even for trial)

-- Update the handle_new_user function to NOT set trial automatically
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
DECLARE
  user_name TEXT;
BEGIN
  -- Try to get name from user metadata
  IF NEW.raw_user_meta_data IS NOT NULL THEN
    user_name := NEW.raw_user_meta_data->>'name';
  END IF;
  
  -- Create profile WITHOUT subscription - user must go through checkout
  INSERT INTO public.user_profiles (user_id, name, subscription_type, subscription_status, usage_reset_date)
  VALUES (
    NEW.id, 
    user_name,
    NULL, -- No subscription until user goes through checkout
    'active', -- Default status, but they won't have access without dodo_subscription_id
    DATE_TRUNC('month', NOW())
  )
  ON CONFLICT (user_id) DO NOTHING;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Update default subscription_type to NULL instead of 'trial'
ALTER TABLE user_profiles
ALTER COLUMN subscription_type DROP DEFAULT;

ALTER TABLE user_profiles
ALTER COLUMN subscription_type SET DEFAULT NULL;

-- Update the check constraint to allow NULL (users without subscription)
ALTER TABLE user_profiles
DROP CONSTRAINT IF EXISTS user_profiles_subscription_type_check;

ALTER TABLE user_profiles
ADD CONSTRAINT user_profiles_subscription_type_check 
CHECK (subscription_type IS NULL OR subscription_type IN ('starter', 'growth', 'business'));

-- Remove the old initialize_user_trial function (no longer needed)
DROP FUNCTION IF EXISTS public.initialize_user_trial();

-- Update comments
COMMENT ON COLUMN user_profiles.subscription_type IS 'Subscription tier: starter, growth, or business. NULL means user has not subscribed yet.';
COMMENT ON COLUMN user_profiles.subscription_status IS 'Subscription status: active, on_hold, cancelled, expired, or pending';
COMMENT ON COLUMN user_profiles.trial_end_date IS 'Date when free trial ends (only for Starter plan with 7-day trial)';
