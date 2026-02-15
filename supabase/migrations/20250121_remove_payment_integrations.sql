-- Remove all payment integration columns from user_profiles table

-- Drop Dodo Payments columns
ALTER TABLE user_profiles
DROP COLUMN IF EXISTS dodo_customer_id,
DROP COLUMN IF EXISTS dodo_subscription_id;

-- Drop Stripe columns
ALTER TABLE user_profiles
DROP COLUMN IF EXISTS stripe_customer_id,
DROP COLUMN IF EXISTS stripe_subscription_id;

-- Drop indexes related to payment integrations
DROP INDEX IF EXISTS idx_user_profiles_dodo_customer_id;
DROP INDEX IF EXISTS idx_user_profiles_stripe_customer_id;

-- Remove comments
COMMENT ON COLUMN user_profiles.dodo_customer_id IS NULL;
COMMENT ON COLUMN user_profiles.dodo_subscription_id IS NULL;
COMMENT ON COLUMN user_profiles.stripe_customer_id IS NULL;
COMMENT ON COLUMN user_profiles.stripe_subscription_id IS NULL;
