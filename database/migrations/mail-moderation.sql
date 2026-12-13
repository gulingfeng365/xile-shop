CREATE TABLE IF NOT EXISTS mail_restrictions (
  uid TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  restricted_by TEXT NOT NULL REFERENCES users(id),
  reason TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS mail_moderation_log (
  id TEXT PRIMARY KEY, target_uid TEXT NOT NULL REFERENCES users(id),
  operator_uid TEXT NOT NULL REFERENCES users(id), action TEXT NOT NULL CHECK(action IN ('restrict','restore')),
  reason TEXT NOT NULL, created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS site_broadcasts (
  id TEXT PRIMARY KEY, message TEXT NOT NULL, author_uid TEXT NOT NULL REFERENCES users(id),
  created_at TEXT NOT NULL, expires_at TEXT NOT NULL, cancelled_at TEXT
);
CREATE INDEX IF NOT EXISTS site_broadcasts_created ON site_broadcasts(created_at DESC);
CREATE INDEX IF NOT EXISTS shop_mail_sender_time ON shop_mail(sender, created_at DESC);
