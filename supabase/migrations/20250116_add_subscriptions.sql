-- Add subscription fields to user_profiles table
ALTER TABLE user_profiles
ADD COLUMN IF NOT EXISTS subscription_type TEXT DEFAULT 'trial' CHECK (subscription_type IN ('trial', 'starter', 'growth', 'business')),
ADD COLUMN IF NOT EXISTS subscription_status TEXT DEFAULT 'active' CHECK (subscription_status IN ('active', 'expired', 'cancelled', 'past_due')),
ADD COLUMN IF NOT EXISTS trial_end_date TIMESTAMPTZ,
ADD COLUMN IF NOT EXISTS current_plan_id TEXT,
ADD COLUMN IF NOT EXISTS billing_interval TEXT CHECK (billing_interval IN ('monthly', 'yearly')),
ADD COLUMN IF NOT EXISTS website_scans_used INTEGER DEFAULT 0,
ADD COLUMN IF NOT EXISTS website_leads_used INTEGER DEFAULT 0,
ADD COLUMN IF NOT EXISTS client_scans_used INTEGER DEFAULT 0,
ADD COLUMN IF NOT EXISTS client_leads_used INTEGER DEFAULT 0,
ADD COLUMN IF NOT EXISTS ai_insights_used INTEGER DEFAULT 0,
ADD COLUMN IF NOT EXISTS usage_reset_date TIMESTAMPTZ DEFAULT DATE_TRUNC('month', NOW());

-- Create index for subscription queries
CREATE INDEX IF NOT EXISTS idx_user_profiles_subscription_status ON user_profiles(subscription_status);
CREATE INDEX IF NOT EXISTS idx_user_profiles_trial_end_date ON user_profiles(trial_end_date);

-- Function to initialize trial on user creation
CREATE OR REPLACE FUNCTION public.initialize_user_trial()
RETURNS TRIGGER AS $$
BEGIN
  -- Set trial end date to 7 days from now
  UPDATE user_profiles
  SET 
    subscription_type = 'trial',
    subscription_status = 'active',
    trial_end_date = NOW() + INTERVAL '7 days',
    usage_reset_date = DATE_TRUNC('month', NOW())
  WHERE user_id = NEW.id;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Update the handle_new_user function to also initialize trial
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
DECLARE
  user_name TEXT;
BEGIN
  -- Try to get name from user metadata
  IF NEW.raw_user_meta_data IS NOT NULL THEN
    user_name := NEW.raw_user_meta_data->>'name';
  END IF;
  
  INSERT INTO public.user_profiles (user_id, name, subscription_type, subscription_status, trial_end_date, usage_reset_date)
  VALUES (
    NEW.id, 
    user_name,
    'trial',
    'active',
    NOW() + INTERVAL '7 days',
    DATE_TRUNC('month', NOW())
  )
  ON CONFLICT (user_id) DO NOTHING;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to reset monthly usage (can be called via cron or manually)
CREATE OR REPLACE FUNCTION public.reset_monthly_usage()
RETURNS void AS $$
BEGIN
  UPDATE user_profiles
  SET 
    website_scans_used = 0,
    website_leads_used = 0,
    client_scans_used = 0,
    client_leads_used = 0,
    ai_insights_used = 0,
    usage_reset_date = DATE_TRUNC('month', NOW())
  WHERE usage_reset_date < DATE_TRUNC('month', NOW());
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Add comment
COMMENT ON COLUMN user_profiles.subscription_type IS 'Subscription tier: trial, starter, growth, or business';
COMMENT ON COLUMN user_profiles.subscription_status IS 'Subscription status: active, expired, cancelled, or past_due';
COMMENT ON COLUMN user_profiles.trial_end_date IS 'Date when free trial ends (7 days from signup)';
COMMENT ON COLUMN user_profiles.usage_reset_date IS 'Date when usage counters reset (monthly)';
