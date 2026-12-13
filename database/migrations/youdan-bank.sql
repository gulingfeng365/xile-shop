CREATE TABLE IF NOT EXISTS bank_accounts (
 user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
 deposit INTEGER NOT NULL DEFAULT 0 CHECK (deposit BETWEEN 0 AND 9007199254740991),
 card_token TEXT NOT NULL UNIQUE,
 frozen INTEGER NOT NULL DEFAULT 0 CHECK (frozen IN (0,1)),
 created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS bank_events (
 user_id TEXT NOT NULL REFERENCES bank_accounts(user_id) ON DELETE CASCADE,
 request_id TEXT NOT NULL,
 kind TEXT NOT NULL CHECK(kind IN ('deposit','withdraw','open','freeze','unfreeze')),
 amount INTEGER NOT NULL CHECK((kind IN ('deposit','withdraw') AND amount BETWEEN 1 AND 100000000) OR (kind IN ('open','freeze','unfreeze') AND amount=0)),
 created_at TEXT NOT NULL,
 PRIMARY KEY (user_id, request_id)
);
CREATE INDEX IF NOT EXISTS bank_events_recent ON bank_events(user_id, created_at DESC, request_id DESC);
CREATE TRIGGER IF NOT EXISTS bank_events_apply AFTER INSERT ON bank_events
BEGIN
 UPDATE users SET balance = balance + CASE NEW.kind WHEN 'withdraw' THEN NEW.amount ELSE -NEW.amount END
 WHERE id=NEW.user_id AND NEW.kind IN ('deposit','withdraw');
 UPDATE bank_accounts SET deposit = deposit + CASE NEW.kind WHEN 'deposit' THEN NEW.amount WHEN 'withdraw' THEN -NEW.amount ELSE 0 END,
 frozen=CASE NEW.kind WHEN 'freeze' THEN 1 WHEN 'unfreeze' THEN 0 ELSE frozen END
 WHERE user_id=NEW.user_id;
END;
