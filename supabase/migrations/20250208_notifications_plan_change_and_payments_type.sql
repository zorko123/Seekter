-- Allow admin-only plan change notifications (no user_id; only admins see these)
ALTER TABLE notifications
DROP CONSTRAINT IF EXISTS notifications_type_check;

ALTER TABLE notifications
ADD CONSTRAINT notifications_type_check
CHECK (type IN ('ticket', 'system', 'user', 'monetization', 'lead', 'ai_insight', 'follow_up', 'plan_change'));

COMMENT ON TABLE notifications IS 'In-app notifications; plan_change = admin-only subscription/plan change events';

-- Optional: payment_type for revenue display (upgrade_difference vs full/renewal)
ALTER TABLE payments
ADD COLUMN IF NOT EXISTS payment_type TEXT CHECK (payment_type IS NULL OR payment_type IN ('initial', 'renewal', 'upgrade_full', 'upgrade_difference'));

COMMENT ON COLUMN payments.payment_type IS 'initial = first payment; renewal = recurring; upgrade_full = full new plan charge; upgrade_difference = prorated difference only';
