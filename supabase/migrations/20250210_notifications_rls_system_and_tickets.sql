-- Allow regular users to read system/monetization (broadcast) and their own ticket notifications.
-- Previously "Users can read own notifications" only allowed user_id = auth.uid(), so system
-- (e.g. patch notes) and monetization notifications (user_id null) were hidden by RLS.

DROP POLICY IF EXISTS "Users can read own notifications" ON notifications;
CREATE POLICY "Users can read own notifications"
  ON notifications FOR SELECT
  USING (
    auth.uid() = user_id
    OR (type IN ('system', 'monetization') AND ticket_id IS NULL)
    OR (ticket_id IS NOT NULL AND ticket_id IN (SELECT id FROM tickets WHERE user_id = auth.uid()))
  );

-- Allow users to mark as read the same set (system, monetization, own tickets, own user_id)
DROP POLICY IF EXISTS "Users can update own notifications" ON notifications;
CREATE POLICY "Users can update own notifications"
  ON notifications FOR UPDATE
  USING (
    auth.uid() = user_id
    OR (type IN ('system', 'monetization') AND ticket_id IS NULL)
    OR (ticket_id IS NOT NULL AND ticket_id IN (SELECT id FROM tickets WHERE user_id = auth.uid()))
  );
