CREATE TABLE IF NOT EXISTS shop_admins (uid TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE);
CREATE TABLE IF NOT EXISTS shop_mail (
 id TEXT PRIMARY KEY, recipient TEXT NOT NULL REFERENCES users(id),
 sender TEXT NOT NULL REFERENCES users(id), subject TEXT NOT NULL, body TEXT NOT NULL,
 created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS shop_mail_recipient ON shop_mail(recipient, created_at DESC);
CREATE TABLE IF NOT EXISTS currency_issuance (
 id TEXT PRIMARY KEY, recipient TEXT NOT NULL REFERENCES users(id),
 issuer TEXT NOT NULL REFERENCES users(id), amount INTEGER NOT NULL CHECK(amount > 0),
 created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS currency_issuance_recipient ON currency_issuance(recipient, created_at DESC);
CREATE TRIGGER IF NOT EXISTS credit_issuance AFTER INSERT ON currency_issuance BEGIN
 UPDATE users SET balance = balance + NEW.amount
 WHERE id = NEW.recipient AND balance <= 9007199254740991 - NEW.amount;
 SELECT CASE WHEN changes() != 1 THEN RAISE(ABORT, 'balance limit') END;
END;
