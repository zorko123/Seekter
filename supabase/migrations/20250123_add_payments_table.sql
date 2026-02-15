-- Create payments table to track actual payment amounts with discounts and referral codes
CREATE TABLE IF NOT EXISTS payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  dodo_customer_id TEXT,
  dodo_subscription_id TEXT,
  dodo_checkout_session_id TEXT,
  dodo_payment_id TEXT,
  amount_paid DECIMAL(10, 2) NOT NULL, -- Actual amount paid (after discounts)
  amount_original DECIMAL(10, 2), -- Original amount before discounts
  currency TEXT DEFAULT 'USD',
  plan_id TEXT NOT NULL CHECK (plan_id IN ('starter', 'growth', 'business')),
  billing_interval TEXT NOT NULL CHECK (billing_interval IN ('monthly', 'yearly')),
  discount_code TEXT, -- Discount/promo code used
  referral_code TEXT, -- Referral code used (if applicable)
  payment_status TEXT NOT NULL DEFAULT 'completed' CHECK (payment_status IN ('completed', 'pending', 'failed', 'refunded')),
  payment_date TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Create indexes for efficient queries
CREATE INDEX IF NOT EXISTS idx_payments_user_id ON payments(user_id);
CREATE INDEX IF NOT EXISTS idx_payments_dodo_subscription_id ON payments(dodo_subscription_id);
CREATE INDEX IF NOT EXISTS idx_payments_dodo_checkout_session_id ON payments(dodo_checkout_session_id);
CREATE INDEX IF NOT EXISTS idx_payments_payment_date ON payments(payment_date);
CREATE INDEX IF NOT EXISTS idx_payments_payment_status ON payments(payment_status);

-- Note: We can't create an index on DATE_TRUNC directly as it's not IMMUTABLE
-- Monthly revenue queries will use the payment_date index and filter in the query

-- Enable RLS
ALTER TABLE payments ENABLE ROW LEVEL SECURITY;

-- RLS Policies
-- Users can read their own payments
CREATE POLICY "Users can read own payments"
  ON payments FOR SELECT
  USING (auth.uid() = user_id);

-- Admins can read all payments
CREATE POLICY "Admins can read all payments"
  ON payments FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE user_profiles.user_id = auth.uid()
      AND user_profiles.is_admin = true
    )
  );

-- System can insert payments (via service role)
-- Note: This will be handled by admin client in webhooks, so we don't need insert policy for users

-- Add comment
COMMENT ON TABLE payments IS 'Stores actual payment amounts from Dodo Payments, including discounts and referral codes';
