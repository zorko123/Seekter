-- Add Dodo Payments fields to user_profiles table
ALTER TABLE user_profiles
ADD COLUMN IF NOT EXISTS dodo_customer_id TEXT,
ADD COLUMN IF NOT EXISTS dodo_subscription_id TEXT;

-- Create index for Dodo Payments customer queries
CREATE INDEX IF NOT EXISTS idx_user_profiles_dodo_customer_id ON user_profiles(dodo_customer_id);

-- Add comments
COMMENT ON COLUMN user_profiles.dodo_customer_id IS 'Dodo Payments customer ID';
COMMENT ON COLUMN user_profiles.dodo_subscription_id IS 'Dodo Payments subscription ID';
