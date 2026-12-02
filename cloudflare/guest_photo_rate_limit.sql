-- Add the visitor id used by the upload rate limit.
-- Run this once on an existing D1 database:
--   npx wrangler d1 execute wedding-photos --remote --file=cloudflare/guest_photo_rate_limit.sql

ALTER TABLE guest_photos ADD COLUMN visitor_id TEXT;

CREATE INDEX IF NOT EXISTS guest_photos_visitor_idx
  ON guest_photos (visitor_id, created_at);
