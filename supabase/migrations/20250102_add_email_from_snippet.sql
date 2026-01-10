-- Add email_from_snippet and phone_from_snippet columns to leads table
-- These store contact info extracted from Google Custom Search API snippet
-- as a fallback when different from the main contact fields

ALTER TABLE leads 
ADD COLUMN IF NOT EXISTS email_from_snippet TEXT,
ADD COLUMN IF NOT EXISTS phone_from_snippet TEXT;

COMMENT ON COLUMN leads.email_from_snippet IS 'Email address extracted from Google Custom Search API snippet, shown as secondary email if different from main email';
COMMENT ON COLUMN leads.phone_from_snippet IS 'Phone number extracted from Google Custom Search API snippet, shown as secondary phone if different from main phone';

