CREATE TABLE IF NOT EXISTS bank_credit_cards (
 user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
 last4 TEXT NOT NULL CHECK(length(last4)=4),
 debt INTEGER NOT NULL DEFAULT 0 CHECK(debt BETWEEN 0 AND 9007199254740991),
 initial_limit INTEGER NOT NULL CHECK(initial_limit>=0),
 issued_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS bank_credit_events (
 user_id TEXT NOT NULL REFERENCES bank_credit_cards(user_id) ON DELETE CASCADE,
 event_key TEXT NOT NULL,
 kind TEXT NOT NULL CHECK(kind IN ('purchase','repay')),
 amount INTEGER NOT NULL CHECK(amount BETWEEN 1 AND 100000000),
 created_at TEXT NOT NULL,
 PRIMARY KEY(user_id,kind,event_key)
);
CREATE INDEX IF NOT EXISTS bank_credit_event_clock ON bank_credit_events(user_id,created_at);
CREATE TRIGGER IF NOT EXISTS bank_credit_book AFTER INSERT ON bank_credit_events BEGIN
 UPDATE users SET balance=balance-NEW.amount WHERE id=NEW.user_id AND NEW.kind='repay';
 UPDATE bank_credit_cards SET debt=debt+CASE NEW.kind WHEN 'purchase' THEN NEW.amount ELSE -NEW.amount END WHERE user_id=NEW.user_id;
END;
