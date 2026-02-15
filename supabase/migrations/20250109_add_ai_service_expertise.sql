-- Add ai_service_expertise column to user_settings table
ALTER TABLE user_settings 
ADD COLUMN IF NOT EXISTS ai_service_expertise TEXT;

-- Add comment to explain the column
COMMENT ON COLUMN user_settings.ai_service_expertise IS 'User''s service expertise (e.g., "Webflow", "design", "automation") to tailor AI insights';
