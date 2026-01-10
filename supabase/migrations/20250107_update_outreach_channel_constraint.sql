-- Migration: Update outreach_events channel constraint to replace 'linkedin' with 'socials'
-- Date: 2025-01-07
-- Description: Updates the check constraint on outreach_events.channel to accept 'socials' instead of 'linkedin'

-- Drop the existing constraint
ALTER TABLE outreach_events 
DROP CONSTRAINT IF EXISTS outreach_events_channel_check;

-- Add the new constraint with 'socials' instead of 'linkedin'
ALTER TABLE outreach_events 
ADD CONSTRAINT outreach_events_channel_check 
CHECK (channel IN ('email', 'phone', 'socials', 'other'));

-- Update any existing records that have 'linkedin' to 'socials'
UPDATE outreach_events 
SET channel = 'socials' 
WHERE channel = 'linkedin';
