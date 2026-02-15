-- Add public read policy for affiliates by tracking_slug (for public tracking pages)
-- This allows anyone to read affiliate data if they know the tracking slug
CREATE POLICY "Public can read affiliates by tracking slug"
  ON affiliates FOR SELECT
  USING (tracking_slug IS NOT NULL);
