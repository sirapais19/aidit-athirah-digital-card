-- Run once on an existing guest-photo D1 database.
-- New databases get this table from cloudflare/schema.sql already.
CREATE TABLE IF NOT EXISTS guest_photo_likes (
  id TEXT PRIMARY KEY,
  photo_id TEXT NOT NULL,
  visitor_id TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE(photo_id, visitor_id)
);

CREATE INDEX IF NOT EXISTS guest_photo_likes_photo_idx
  ON guest_photo_likes (photo_id);
