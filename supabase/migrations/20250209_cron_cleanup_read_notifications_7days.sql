-- 7-day cleanup of read notifications: ensure read_at column, function + daily cron job
-- (read_at may already exist from 20250205_notifications_read_at_and_cleanup.sql)

ALTER TABLE notifications
ADD COLUMN IF NOT EXISTS read_at TIMESTAMPTZ NULL;

CREATE INDEX IF NOT EXISTS idx_notifications_read_at
ON notifications (read_at)
WHERE read = true;

-- Function: delete read notifications where read_at is older than 7 days
CREATE OR REPLACE FUNCTION public.cleanup_old_read_notifications()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  DELETE FROM public.notifications
  WHERE read = true
    AND read_at IS NOT NULL
    AND read_at < (now() - interval '7 days');
END;
$$;

COMMENT ON FUNCTION public.cleanup_old_read_notifications() IS
  'Deletes notifications that were marked read more than 7 days ago. Run daily via pg_cron.';

-- Schedule daily at 3:00 AM UTC (enable pg_cron in Dashboard → Integrations → Cron if needed)
SELECT cron.schedule(
  'cleanup-read-notifications-7days',
  '0 3 * * *',
  $$SELECT public.cleanup_old_read_notifications();$$
);
