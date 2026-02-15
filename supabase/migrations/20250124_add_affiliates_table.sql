-- Create affiliates table to manage affiliate partners and their commission structures
CREATE TABLE IF NOT EXISTS affiliates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL, -- e.g., "Youtuber XYZ"
  discount_code TEXT NOT NULL UNIQUE, -- The discount code that also serves as tracking code
  commission_rate_tier1 DECIMAL(5, 2) NOT NULL DEFAULT 20.00, -- Commission % for first tier (e.g., first 100 users)
  commission_rate_tier2 DECIMAL(5, 2), -- Commission % for second tier (e.g., after 100 users)
  tier1_threshold INTEGER DEFAULT 100, -- Number of successful referrals before moving to tier 2
  is_active BOOLEAN DEFAULT true,
  tracking_slug TEXT UNIQUE, -- Unique slug for tracking link (e.g., "youtuberxy")
  notes TEXT, -- Admin notes about this affiliate
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Create indexes for efficient queries
CREATE INDEX IF NOT EXISTS idx_affiliates_discount_code ON affiliates(discount_code);
CREATE INDEX IF NOT EXISTS idx_affiliates_is_active ON affiliates(is_active);
CREATE INDEX IF NOT EXISTS idx_affiliates_tracking_slug ON affiliates(tracking_slug);

-- Enable RLS
ALTER TABLE affiliates ENABLE ROW LEVEL SECURITY;

-- RLS Policies
-- Admins can read all affiliates
CREATE POLICY "Admins can read all affiliates"
  ON affiliates FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE user_profiles.user_id = auth.uid()
      AND user_profiles.is_admin = true
    )
  );

-- Admins can insert affiliates
CREATE POLICY "Admins can insert affiliates"
  ON affiliates FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE user_profiles.user_id = auth.uid()
      AND user_profiles.is_admin = true
    )
  );

-- Admins can update affiliates
CREATE POLICY "Admins can update affiliates"
  ON affiliates FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE user_profiles.user_id = auth.uid()
      AND user_profiles.is_admin = true
    )
  );

-- Public read access for tracking links (affiliates can view their own stats)
-- We'll handle this in the API by validating the tracking link token

-- Add comment
COMMENT ON TABLE affiliates IS 'Stores affiliate partner information, discount codes, and tiered commission structures';
