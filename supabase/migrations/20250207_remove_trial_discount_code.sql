-- Remove trial_discount_code; discount is stored in checkout_sessions.discount_code.
-- Revert subscription_type to starter/growth/business only (no 'trial').
ALTER TABLE user_profiles
DROP COLUMN IF EXISTS trial_discount_code;

-- Migrate legacy 'trial' to 'starter' before tightening constraint
UPDATE user_profiles SET subscription_type = 'starter' WHERE subscription_type = 'trial';

ALTER TABLE user_profiles
DROP CONSTRAINT IF EXISTS user_profiles_subscription_type_check;

ALTER TABLE user_profiles
ADD CONSTRAINT user_profiles_subscription_type_check
CHECK (subscription_type IS NULL OR subscription_type IN ('starter', 'growth', 'business'));
