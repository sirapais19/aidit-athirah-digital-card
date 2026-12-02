-- D1 schema for guest photo sharing (used by Cloudflare Pages Functions).
CREATE TABLE IF NOT EXISTS guest_photos (
  id TEXT PRIMARY KEY,
  guest_name TEXT,
  message TEXT,
  image_key TEXT NOT NULL,
  is_visible INTEGER NOT NULL DEFAULT 1,
  visitor_id TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS guest_photos_created_at_idx
  ON guest_photos (created_at DESC);

CREATE INDEX IF NOT EXISTS guest_photos_visitor_idx
  ON guest_photos (visitor_id, created_at);

CREATE TABLE IF NOT EXISTS guest_photo_likes (
  id TEXT PRIMARY KEY,
  photo_id TEXT NOT NULL,
  visitor_id TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE(photo_id, visitor_id)
);

CREATE INDEX IF NOT EXISTS guest_photo_likes_photo_idx
  ON guest_photo_likes (photo_id);
