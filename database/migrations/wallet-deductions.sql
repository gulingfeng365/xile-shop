CREATE TABLE IF NOT EXISTS wallet_deductions (
  id TEXT PRIMARY KEY,
  target_uid TEXT NOT NULL REFERENCES users(id),
  operator_uid TEXT NOT NULL REFERENCES users(id),
  amount INTEGER NOT NULL CHECK(amount > 0),
  reason TEXT NOT NULL,
  created_at TEXT NOT NULL,
  CHECK(target_uid <> operator_uid)
);
CREATE INDEX IF NOT EXISTS wallet_deductions_target ON wallet_deductions(target_uid, created_at DESC);
CREATE TRIGGER IF NOT EXISTS debit_admin_deduction AFTER INSERT ON wallet_deductions BEGIN
  UPDATE users SET balance = balance - NEW.amount
    WHERE id = NEW.target_uid AND balance >= NEW.amount;
  SELECT CASE WHEN changes() <> 1 THEN RAISE(ABORT, 'insufficient admin deduction balance') END;
END;
