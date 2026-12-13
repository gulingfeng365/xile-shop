CREATE TABLE IF NOT EXISTS mailbox_hidden (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  mail_id TEXT NOT NULL REFERENCES shop_mail(id) ON DELETE CASCADE,
  side TEXT NOT NULL CHECK(side IN ('inbox','sent')),
  hidden_at TEXT NOT NULL,
  PRIMARY KEY(user_id, mail_id, side)
);
