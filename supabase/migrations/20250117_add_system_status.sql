-- Create system_status table
CREATE TABLE IF NOT EXISTS system_status (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  status TEXT NOT NULL DEFAULT 'operational' CHECK (status IN ('operational', 'degraded', 'down')),
  message TEXT NOT NULL DEFAULT 'All systems operational',
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  updated_by UUID REFERENCES auth.users(id)
);

-- Insert default status
INSERT INTO system_status (id, status, message, updated_at)
VALUES (gen_random_uuid(), 'operational', 'All systems operational', NOW())
ON CONFLICT DO NOTHING;

-- Enable RLS
ALTER TABLE system_status ENABLE ROW LEVEL SECURITY;

-- Everyone can read system status
CREATE POLICY "Anyone can read system status"
  ON system_status FOR SELECT
  USING (true);

-- Only admins can update system status
CREATE POLICY "Admins can update system status"
  ON system_status FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE user_profiles.user_id = auth.uid()
      AND user_profiles.is_admin = true
    )
  );

-- Only admins can insert system status
CREATE POLICY "Admins can insert system status"
  ON system_status FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE user_profiles.user_id = auth.uid()
      AND user_profiles.is_admin = true
    )
  );

-- Create function to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_system_status_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  NEW.updated_by = auth.uid();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create trigger
CREATE TRIGGER update_system_status_timestamp
  BEFORE UPDATE ON system_status
  FOR EACH ROW
  EXECUTE FUNCTION update_system_status_updated_at();
