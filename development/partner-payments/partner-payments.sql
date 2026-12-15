
CREATE TABLE IF NOT EXISTS xile_partner_credit_reserve_v1(
 bank_id TEXT PRIMARY KEY CHECK(bank_id IN ('wangxian','xueyang')),
 available INTEGER NOT NULL CHECK(available>=0)
) STRICT;
CREATE TABLE IF NOT EXISTS xile_partner_payment_receipts_v1(
 user_id TEXT NOT NULL REFERENCES users(id), request_id TEXT NOT NULL,
 bank_id TEXT NOT NULL CHECK(bank_id IN ('wangxian','xueyang')),
 kind TEXT NOT NULL CHECK(kind IN ('debit','credit','repay')),
 amount INTEGER NOT NULL CHECK(amount BETWEEN 1 AND 100000000),
 order_id TEXT UNIQUE, fingerprint TEXT NOT NULL, created_at TEXT NOT NULL,
 PRIMARY KEY(user_id,request_id),
 CHECK((kind='repay')=(order_id IS NULL))
) STRICT;
CREATE INDEX IF NOT EXISTS xile_partner_payment_bank_v1 ON xile_partner_payment_receipts_v1(user_id,bank_id,kind);
CREATE TABLE IF NOT EXISTS xile_partner_deposit_delta_v1(
 id INTEGER PRIMARY KEY, owner TEXT NOT NULL, bank_id TEXT NOT NULL, delta INTEGER NOT NULL,
 changed_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
) STRICT;
CREATE INDEX IF NOT EXISTS xile_partner_deposit_delta_by_owner_v1 ON xile_partner_deposit_delta_v1(owner,bank_id,changed_at);
CREATE TRIGGER IF NOT EXISTS xile_partner_deposit_delta_insert_v1 AFTER INSERT ON xile_partner_deposit_balances_v1
 WHEN NEW.balance<>0 BEGIN
 INSERT INTO xile_partner_deposit_delta_v1(owner,bank_id,delta) VALUES(NEW.owner,NEW.bank_id,NEW.balance);
END;
CREATE TRIGGER IF NOT EXISTS xile_partner_deposit_delta_update_v1 AFTER UPDATE OF balance ON xile_partner_deposit_balances_v1
 WHEN NEW.balance<>OLD.balance BEGIN
 INSERT INTO xile_partner_deposit_delta_v1(owner,bank_id,delta) VALUES(NEW.owner,NEW.bank_id,NEW.balance-OLD.balance);
END;
CREATE TRIGGER IF NOT EXISTS xile_partner_deposit_delta_delete_v1 AFTER DELETE ON xile_partner_deposit_balances_v1
 WHEN OLD.balance<>0 BEGIN
 INSERT INTO xile_partner_deposit_delta_v1(owner,bank_id,delta) VALUES(OLD.owner,OLD.bank_id,-OLD.balance);
END;
CREATE VIEW IF NOT EXISTS xile_partner_credit_state_v1 AS
 WITH s AS (
 SELECT a.user_id,a.bank_id,c.issued_at,
 (SELECT action FROM xile_partner_game_card_admin_v1 n WHERE n.target_uid=a.user_id AND n.bank_id=a.bank_id AND n.kind='credit' ORDER BY seq DESC LIMIT 1) admin_action,
 (SELECT created_at FROM xile_partner_game_card_admin_v1 n WHERE n.target_uid=a.user_id AND n.bank_id=a.bank_id AND n.kind='credit' ORDER BY seq DESC LIMIT 1) admin_at,
 EXISTS(SELECT 1 FROM xile_partner_game_card_admin_v1 n WHERE n.target_uid=a.user_id AND n.bank_id=a.bank_id AND n.kind='credit' AND n.action='issue') prior_admin,
 strftime('%Y-%m-%dT%H:%M:%fZ','now','+8 hours','start of day','-6 days','weekday 1','-8 hours') week,
 COALESCE(d.balance,0) bal, COALESCE(r.available,0) reserve
 FROM xile_partner_game_bank_opening_v1 a LEFT JOIN xile_partner_self_credit_v1 c ON c.user_id=a.user_id AND c.bank_id=a.bank_id
 LEFT JOIN xile_partner_deposit_balances_v1 d ON d.owner=a.user_id AND d.bank_id=a.bank_id
 LEFT JOIN xile_partner_credit_reserve_v1 r ON r.bank_id=a.bank_id
 ), p AS (
 SELECT *, CASE WHEN admin_action='issue' THEN admin_at WHEN admin_action IS NULL AND prior_admin=0 THEN issued_at END active_at,
 COALESCE((SELECT SUM(CASE kind WHEN 'credit' THEN amount WHEN 'repay' THEN -amount ELSE 0 END)
 FROM xile_partner_payment_receipts_v1 e WHERE e.user_id=s.user_id AND e.bank_id=s.bank_id),0) debt
 FROM s)
 SELECT p.user_id,p.bank_id,p.bal balance,p.debt,p.reserve,p.active_at,p.week,
 CASE WHEN p.active_at IS NULL THEN 0 ELSE CAST(MAX(0,p.bal-COALESCE((
 SELECT SUM(d.delta) FROM xile_partner_deposit_delta_v1 d WHERE d.owner=p.user_id AND d.bank_id=p.bank_id
 AND ((p.active_at>=p.week AND d.changed_at>p.active_at) OR (p.active_at<p.week AND d.changed_at>=p.week))
 ),0))/5 AS INTEGER) END credit_limit FROM p;
CREATE TRIGGER IF NOT EXISTS xile_partner_payment_apply_v1 AFTER INSERT ON xile_partner_payment_receipts_v1 BEGIN
 UPDATE xile_partner_deposit_balances_v1 SET balance=balance-NEW.amount
 WHERE NEW.kind='debit' AND owner=NEW.user_id AND bank_id=NEW.bank_id AND balance>=NEW.amount;
 SELECT CASE WHEN NEW.kind='debit' AND changes()<>1 THEN RAISE(ABORT,'partner-payment-debit') END;
 UPDATE xile_partner_credit_reserve_v1 SET available=available-NEW.amount
 WHERE NEW.kind='credit' AND bank_id=NEW.bank_id AND available>=NEW.amount;
 SELECT CASE WHEN NEW.kind='credit' AND changes()<>1 THEN RAISE(ABORT,'partner-payment-credit') END;
 UPDATE users SET balance=balance-NEW.amount
 WHERE NEW.kind='repay' AND id=NEW.user_id AND balance>=NEW.amount;
 SELECT CASE WHEN NEW.kind='repay' AND changes()<>1 THEN RAISE(ABORT,'partner-payment-wallet') END;
 UPDATE xile_partner_credit_reserve_v1 SET available=available+NEW.amount
 WHERE NEW.kind='repay' AND bank_id=NEW.bank_id;
 SELECT CASE WHEN NEW.kind='repay' AND changes()<>1 THEN RAISE(ABORT,'partner-payment-reserve') END;
END;

CREATE TRIGGER IF NOT EXISTS xile_partner_payment_check_v1 BEFORE INSERT ON xile_partner_payment_receipts_v1 BEGIN
 SELECT CASE WHEN NEW.kind='debit' AND NOT EXISTS (
  SELECT 1 FROM xile_partner_game_bank_opening_v1 a JOIN xile_active_game_debit_card_by_bank_v2 d ON d.user_id=a.user_id AND d.bank_id=a.bank_id
  WHERE a.user_id=NEW.user_id AND a.bank_id=NEW.bank_id AND COALESCE((SELECT n.action FROM xile_partner_game_card_admin_v1 n WHERE n.target_uid=a.user_id AND n.bank_id=a.bank_id AND n.kind='bank' ORDER BY seq DESC LIMIT 1),'issue')='issue'
 ) THEN RAISE(ABORT,'partner-payment-card') END;
 SELECT CASE WHEN NEW.kind='credit' AND NOT EXISTS (
 SELECT 1 FROM xile_partner_credit_state_v1 v WHERE v.user_id=NEW.user_id AND v.bank_id=NEW.bank_id AND v.active_at IS NOT NULL AND v.credit_limit-v.debt>=NEW.amount
 ) THEN RAISE(ABORT,'partner-payment-limit') END;
 SELECT CASE WHEN NEW.kind='repay' AND NOT EXISTS (
 SELECT 1 FROM xile_partner_credit_state_v1 v WHERE v.user_id=NEW.user_id AND v.bank_id=NEW.bank_id AND v.debt>=NEW.amount
 ) THEN RAISE(ABORT,'partner-payment-debt') END;
END;
