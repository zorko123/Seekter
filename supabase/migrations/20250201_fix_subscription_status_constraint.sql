-- Fix subscription_status constraint to include 'on_hold' and 'pending'
-- This allows admins to suspend users and track pending subscriptions

ALTER TABLE user_profiles
DROP CONSTRAINT IF EXISTS user_profiles_subscription_status_check;

ALTER TABLE user_profiles
ADD CONSTRAINT user_profiles_subscription_status_check 
CHECK (subscription_status IN ('active', 'expired', 'cancelled', 'past_due', 'on_hold', 'pending'));

-- Update comment to reflect new statuses
COMMENT ON COLUMN user_profiles.subscription_status IS 'Subscription status: active, on_hold, cancelled, expired, past_due, or pending';
