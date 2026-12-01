-- Run once on an existing guest-photo D1 database.
-- New databases get this column from cloudflare/schema.sql already.
ALTER TABLE guest_photos ADD COLUMN is_visible INTEGER NOT NULL DEFAULT 1;
