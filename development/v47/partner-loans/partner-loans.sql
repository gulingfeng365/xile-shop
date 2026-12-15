-- Game-only. Empty until an authorized funding and terms decision. Never seed capital here.
CREATE TABLE IF NOT EXISTS xile_partner_loan_products_v1(
 bank_id TEXT PRIMARY KEY CHECK(bank_id IN ('wangxian','xueyang')),
 revision INTEGER NOT NULL CHECK(revision>0),
 rate_bp INTEGER NOT NULL CHECK(rate_bp BETWEEN 0 AND 10000),
 max_principal INTEGER NOT NULL CHECK(max_principal BETWEEN 1 AND 100000000),
 liquidity INTEGER NOT NULL CHECK(liquidity BETWEEN 0 AND 9007199254740991),
 enabled INTEGER NOT NULL CHECK(enabled IN (0,1))
) STRICT, WITHOUT ROWID;
CREATE TABLE IF NOT EXISTS xile_partner_loan_contracts_v1(
 id TEXT PRIMARY KEY, owner TEXT NOT NULL REFERENCES users(id), bank_id TEXT NOT NULL REFERENCES xile_partner_loan_products_v1(bank_id),
 product_revision INTEGER NOT NULL, principal INTEGER NOT NULL CHECK(principal BETWEEN 1 AND 100000000),
 rate_bp INTEGER NOT NULL CHECK(rate_bp BETWEEN 0 AND 10000),
 total_due INTEGER NOT NULL CHECK(total_due=principal+(principal*rate_bp+9999)/10000),
 outstanding INTEGER NOT NULL CHECK(outstanding BETWEEN 0 AND total_due),
 created_at TEXT NOT NULL
) STRICT, WITHOUT ROWID;
CREATE UNIQUE INDEX IF NOT EXISTS xile_partner_open_loan_v1 ON xile_partner_loan_contracts_v1(owner,bank_id) WHERE outstanding>0;
CREATE TABLE IF NOT EXISTS xile_partner_loan_receipts_v1(
 id TEXT PRIMARY KEY, owner TEXT NOT NULL REFERENCES users(id), loan_id TEXT NOT NULL REFERENCES xile_partner_loan_contracts_v1(id),
 amount INTEGER NOT NULL CHECK(amount BETWEEN 1 AND 200000000), created_at TEXT NOT NULL
) STRICT, WITHOUT ROWID;
CREATE TRIGGER IF NOT EXISTS xile_partner_loan_admit_v1 BEFORE INSERT ON xile_partner_loan_contracts_v1
BEGIN
 SELECT RAISE(ABORT,'loan unavailable') WHERE NOT EXISTS(
  SELECT 1 FROM xile_partner_loan_products_v1 p JOIN xile_partner_game_bank_opening_v1 a ON a.bank_id=p.bank_id
   JOIN users u ON u.id=a.user_id WHERE a.user_id=NEW.owner AND p.bank_id=NEW.bank_id AND p.enabled=1
   AND p.revision=NEW.product_revision AND p.rate_bp=NEW.rate_bp AND p.max_principal>=NEW.principal
   AND p.liquidity>=NEW.principal AND u.balance<=9007199254740991-NEW.principal
 ) OR NEW.outstanding<>NEW.total_due;
END;
CREATE TRIGGER IF NOT EXISTS xile_partner_loan_transfer_v1 AFTER INSERT ON xile_partner_loan_contracts_v1
BEGIN
 UPDATE xile_partner_loan_products_v1 SET liquidity=liquidity-NEW.principal WHERE bank_id=NEW.bank_id;
 UPDATE users SET balance=balance+NEW.principal WHERE id=NEW.owner;
END;
CREATE TRIGGER IF NOT EXISTS xile_partner_loan_repay_v1 BEFORE INSERT ON xile_partner_loan_receipts_v1
BEGIN
 SELECT RAISE(ABORT,'repayment unavailable') WHERE NOT EXISTS(
  SELECT 1 FROM xile_partner_loan_contracts_v1 l JOIN users u ON u.id=l.owner
  JOIN xile_partner_loan_products_v1 p ON p.bank_id=l.bank_id
  WHERE l.id=NEW.loan_id AND l.owner=NEW.owner AND l.outstanding>=NEW.amount AND u.balance>=NEW.amount
   AND p.liquidity<=9007199254740991-NEW.amount
 );
END;
CREATE TRIGGER IF NOT EXISTS xile_partner_loan_collect_v1 AFTER INSERT ON xile_partner_loan_receipts_v1
BEGIN
 UPDATE users SET balance=balance-NEW.amount WHERE id=NEW.owner;
 UPDATE xile_partner_loan_contracts_v1 SET outstanding=outstanding-NEW.amount WHERE id=NEW.loan_id;
 UPDATE xile_partner_loan_products_v1 SET liquidity=liquidity+NEW.amount WHERE bank_id=(SELECT bank_id FROM xile_partner_loan_contracts_v1 WHERE id=NEW.loan_id);
END;
CREATE TRIGGER IF NOT EXISTS xile_partner_loan_no_replace_v1 BEFORE INSERT ON xile_partner_loan_contracts_v1
WHEN EXISTS(SELECT 1 FROM xile_partner_loan_contracts_v1 WHERE id=NEW.id OR (owner=NEW.owner AND bank_id=NEW.bank_id AND outstanding>0))
BEGIN SELECT RAISE(ABORT,'loan already exists'); END;
CREATE TRIGGER IF NOT EXISTS xile_partner_payment_no_replace_v1 BEFORE INSERT ON xile_partner_loan_receipts_v1
WHEN EXISTS(SELECT 1 FROM xile_partner_loan_receipts_v1 WHERE id=NEW.id)
BEGIN SELECT RAISE(ABORT,'receipt already exists'); END;
CREATE TRIGGER IF NOT EXISTS xile_partner_payment_no_update_v1 BEFORE UPDATE ON xile_partner_loan_receipts_v1 BEGIN SELECT RAISE(ABORT,'immutable receipt'); END;
CREATE TRIGGER IF NOT EXISTS xile_partner_payment_no_delete_v1 BEFORE DELETE ON xile_partner_loan_receipts_v1 BEGIN SELECT RAISE(ABORT,'immutable receipt'); END;
CREATE TRIGGER IF NOT EXISTS xile_partner_loan_no_delete_v1 BEFORE DELETE ON xile_partner_loan_contracts_v1 BEGIN SELECT RAISE(ABORT,'immutable contract'); END;
