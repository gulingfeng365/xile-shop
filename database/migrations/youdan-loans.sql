CREATE TABLE IF NOT EXISTS bank_loans(
 id TEXT PRIMARY KEY,user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 request_id TEXT NOT NULL, principal INTEGER NOT NULL CHECK(principal BETWEEN 20 AND 1000),
 weeks INTEGER NOT NULL CHECK(weeks IN (4,8,12)), apr_bps INTEGER NOT NULL CHECK(apr_bps=1200),
 start_at TEXT NOT NULL, closed_at TEXT, paid INTEGER NOT NULL DEFAULT 0 CHECK(paid>=0),
 UNIQUE(user_id,request_id)
);
CREATE UNIQUE INDEX IF NOT EXISTS bank_one_active_loan ON bank_loans(user_id) WHERE closed_at IS NULL;
CREATE TABLE IF NOT EXISTS bank_loan_payments(
 user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 request_id TEXT NOT NULL,
 loan_id TEXT NOT NULL REFERENCES bank_loans(id) ON DELETE CASCADE,
 amount INTEGER NOT NULL CHECK(amount>0),
 payoff INTEGER NOT NULL CHECK(payoff IN (0,1)),
 created_at TEXT NOT NULL,
 PRIMARY KEY(user_id,request_id)
);
CREATE INDEX IF NOT EXISTS bank_loan_receipts ON bank_loan_payments(user_id,created_at DESC);
CREATE TRIGGER IF NOT EXISTS bank_loan_fund AFTER INSERT ON bank_loans BEGIN
 UPDATE users SET balance=balance+NEW.principal WHERE id=NEW.user_id AND balance<=9007199254740991-NEW.principal;
 SELECT CASE WHEN changes()<>1 THEN RAISE(ABORT,'loan balance limit') END;
END;
CREATE TRIGGER IF NOT EXISTS bank_loan_collect AFTER INSERT ON bank_loan_payments BEGIN
 UPDATE users SET balance=balance-NEW.amount WHERE id=NEW.user_id AND balance>=NEW.amount;
 SELECT CASE WHEN changes()<>1 THEN RAISE(ABORT,'loan balance insufficient') END;
 UPDATE bank_loans SET paid=paid+NEW.amount,closed_at=CASE WHEN NEW.payoff=1 THEN NEW.created_at ELSE NULL END
 WHERE id=NEW.loan_id AND user_id=NEW.user_id AND closed_at IS NULL;
 SELECT CASE WHEN changes()<>1 THEN RAISE(ABORT,'loan unavailable') END;
END;
