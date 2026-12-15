CREATE TABLE IF NOT EXISTS xile_partner_deposit_balances_v1(
 owner TEXT NOT NULL REFERENCES users(id), bank_id TEXT NOT NULL CHECK(bank_id IN('wangxian','xueyang')),
 balance INTEGER NOT NULL CHECK(balance BETWEEN 0 AND 9007199254740991), PRIMARY KEY(owner,bank_id)
) STRICT, WITHOUT ROWID;
CREATE TABLE IF NOT EXISTS xile_partner_deposit_ops_v1(
 owner TEXT NOT NULL REFERENCES users(id), request_id TEXT NOT NULL,
 bank_id TEXT NOT NULL CHECK(bank_id IN('wangxian','xueyang')), action TEXT NOT NULL CHECK(action IN('deposit','withdraw')),
 amount INTEGER NOT NULL CHECK(amount BETWEEN 1 AND 100000000), created_at TEXT NOT NULL, PRIMARY KEY(owner,request_id)
) STRICT, WITHOUT ROWID;
CREATE TRIGGER IF NOT EXISTS xile_partner_deposit_check_v1 BEFORE INSERT ON xile_partner_deposit_ops_v1 BEGIN
 SELECT RAISE(ABORT,'deposit unavailable') WHERE NOT EXISTS(
 SELECT 1 FROM users u JOIN xile_partner_game_bank_opening_v1 a ON a.user_id=u.id
 LEFT JOIN xile_partner_deposit_balances_v1 b ON b.owner=u.id AND b.bank_id=a.bank_id
 WHERE u.id=NEW.owner AND a.bank_id=NEW.bank_id AND (
 (NEW.action='deposit' AND u.balance>=NEW.amount AND COALESCE(b.balance,0)<=9007199254740991-NEW.amount)
 OR (NEW.action='withdraw' AND b.balance>=NEW.amount AND u.balance<=9007199254740991-NEW.amount)));
END;
CREATE TRIGGER IF NOT EXISTS xile_partner_deposit_move_v1 AFTER INSERT ON xile_partner_deposit_ops_v1 BEGIN
 INSERT INTO xile_partner_deposit_balances_v1(owner,bank_id,balance)
 SELECT NEW.owner,NEW.bank_id,NEW.amount WHERE NEW.action='deposit'
 ON CONFLICT(owner,bank_id) DO UPDATE SET balance=balance+NEW.amount;
 UPDATE xile_partner_deposit_balances_v1 SET balance=balance-NEW.amount 
 WHERE owner=NEW.owner AND bank_id=NEW.bank_id AND NEW.action='withdraw';
 UPDATE users SET balance=balance+CASE WHEN NEW.action='deposit' THEN -NEW.amount ELSE NEW.amount END WHERE id=NEW.owner;
END;
CREATE TRIGGER IF NOT EXISTS xile_partner_deposit_immutable_update_v1 BEFORE UPDATE ON xile_partner_deposit_ops_v1 BEGIN SELECT RAISE(ABORT,'immutable deposit receipt'); END;
CREATE TRIGGER IF NOT EXISTS xile_partner_deposit_immutable_delete_v1 BEFORE DELETE ON xile_partner_deposit_ops_v1 BEGIN SELECT RAISE(ABORT,'immutable deposit receipt'); END;
