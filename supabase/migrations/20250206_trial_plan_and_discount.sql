-- Add support for separate $0 trial product and store discount for reuse on Starter upgrade
-- 1. Allow subscription_type = 'trial' (separate trial product, then upgrade to Starter)
-- 2. Store discount code when user completes trial so we can apply it on Upgrade now / auto-upgrade

-- Allow 'trial' in subscription_type
ALTER TABLE user_profiles
DROP CONSTRAINT IF EXISTS user_profiles_subscription_type_check;

ALTER TABLE user_profiles
ADD CONSTRAINT user_profiles_subscription_type_check
CHECK (subscription_type IS NULL OR subscription_type IN ('trial', 'starter', 'growth', 'business'));

-- Store discount code from trial checkout so it can be applied when user upgrades to Starter
ALTER TABLE user_profiles
ADD COLUMN IF NOT EXISTS trial_discount_code TEXT;

COMMENT ON COLUMN user_profiles.trial_discount_code IS 'Discount code applied at trial signup; reused when upgrading to Starter (Upgrade now or auto-upgrade).';
