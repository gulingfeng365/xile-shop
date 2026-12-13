CREATE TABLE IF NOT EXISTS bank_debit_purchases(
 order_id TEXT PRIMARY KEY,
 user_id TEXT NOT NULL REFERENCES bank_accounts(user_id) ON DELETE CASCADE,
 amount INTEGER NOT NULL CHECK(amount BETWEEN 1 AND 100000),
 created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS bank_debit_by_user ON bank_debit_purchases(user_id,created_at DESC);
CREATE TRIGGER IF NOT EXISTS bank_debit_purchase_book AFTER INSERT ON bank_debit_purchases BEGIN
 UPDATE bank_accounts SET deposit=deposit-NEW.amount WHERE user_id=NEW.user_id AND frozen=0 AND deposit>=NEW.amount;
 SELECT CASE WHEN changes()<>1 THEN RAISE(ABORT,'debit unavailable') END;
END;
