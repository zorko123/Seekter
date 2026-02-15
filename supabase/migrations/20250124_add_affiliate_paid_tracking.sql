-- Add fields to track paid commissions for affiliates
ALTER TABLE affiliates 
ADD COLUMN IF NOT EXISTS last_paid_at TIMESTAMPTZ,
ADD COLUMN IF NOT EXISTS total_commissions_paid DECIMAL(10, 2) DEFAULT 0.00;

-- Create index for efficient queries
CREATE INDEX IF NOT EXISTS idx_affiliates_last_paid_at ON affiliates(last_paid_at);

-- Add comment
COMMENT ON COLUMN affiliates.last_paid_at IS 'Timestamp of when commissions were last marked as paid';
COMMENT ON COLUMN affiliates.total_commissions_paid IS 'Total cumulative amount of commissions paid to this affiliate';
