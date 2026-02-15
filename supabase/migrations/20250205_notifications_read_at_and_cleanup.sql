-- Add read_at timestamp so we can delete read notifications 7 days after being read
ALTER TABLE notifications
ADD COLUMN IF NOT EXISTS read_at TIMESTAMPTZ NULL;

-- Backfill: for notifications already marked read, set read_at to created_at
-- so they become eligible for cleanup 7 days after that date
UPDATE notifications
SET read_at = created_at
WHERE read = true AND read_at IS NULL;

-- Index for efficient cleanup: find read notifications with read_at older than 7 days
CREATE INDEX IF NOT EXISTS idx_notifications_read_at
ON notifications (read_at)
WHERE read = true;

COMMENT ON COLUMN notifications.read_at IS 'When the notification was marked read; deleted automatically 7 days after read when notifications are fetched (no cron, no user setting).';
