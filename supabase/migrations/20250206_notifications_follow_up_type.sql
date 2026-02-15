-- Add 'follow_up' notification type for outreach follow-up reminders (per user)
ALTER TABLE notifications
DROP CONSTRAINT IF EXISTS notifications_type_check;

ALTER TABLE notifications
ADD CONSTRAINT notifications_type_check
CHECK (type IN ('ticket', 'system', 'user', 'monetization', 'lead', 'ai_insight', 'follow_up'));

COMMENT ON TABLE notifications IS 'In-app notifications; follow_up = outreach next follow-up reminder (user-scoped)';
