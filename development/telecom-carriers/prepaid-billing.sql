-- Additive. No historical usage is migrated or charged. Enable only after billing UI.
CREATE TABLE IF NOT EXISTS xile_telecom_prepaid (
 user_id TEXT PRIMARY KEY REFERENCES telecom_profiles(user_id) ON DELETE CASCADE,
 balance_centi INTEGER NOT NULL DEFAULT 0 CHECK(balance_centi BETWEEN 0 AND 100000000),
 updated_at TEXT NOT NULL
) STRICT, WITHOUT ROWID;
CREATE TABLE IF NOT EXISTS xile_telecom_topup (
 id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES telecom_profiles(user_id),
 request_id TEXT NOT NULL, coins INTEGER NOT NULL CHECK(coins BETWEEN 1 AND 10000), created_at TEXT NOT NULL,
 UNIQUE(user_id,request_id)
) STRICT;
CREATE TABLE IF NOT EXISTS xile_telecom_usage (
 kind TEXT NOT NULL CHECK(kind IN ('sms','call')), source_id TEXT NOT NULL,
 user_id TEXT NOT NULL REFERENCES telecom_profiles(user_id),
 charge_centi INTEGER NOT NULL CHECK(charge_centi>0),
 created_at TEXT NOT NULL, PRIMARY KEY(kind,source_id)
) STRICT, WITHOUT ROWID;
CREATE INDEX IF NOT EXISTS xile_telecom_usage_user ON xile_telecom_usage(user_id,created_at);
CREATE TABLE IF NOT EXISTS xile_telecom_billing_policy (
 singleton INTEGER PRIMARY KEY CHECK(singleton=1), sms_enabled INTEGER NOT NULL CHECK(sms_enabled IN(0,1)),
 sms_centi INTEGER NOT NULL CHECK(sms_centi BETWEEN 1 AND 10000)
) STRICT;
INSERT OR IGNORE INTO xile_telecom_billing_policy VALUES(1,0,10);

-- Finalized purchase debits the game wallet, credits prepaid, and logs in one D1 transaction.
CREATE TRIGGER IF NOT EXISTS xile_telecom_topup_transfer
AFTER INSERT ON xile_telecom_topup
BEGIN
 SELECT RAISE(ABORT,'telecom_sim_required') WHERE NOT EXISTS(
  SELECT 1 FROM telecom_profiles WHERE user_id=NEW.user_id AND sim_at IS NOT NULL);
 UPDATE users SET balance=balance-NEW.coins WHERE id=NEW.user_id AND balance>=NEW.coins;
 SELECT RAISE(ABORT,'telecom_wallet_insufficient') WHERE changes()<>1;
 INSERT INTO xile_telecom_prepaid(user_id,balance_centi,updated_at)
 VALUES(NEW.user_id,NEW.coins*100,NEW.created_at)
 ON CONFLICT(user_id) DO UPDATE SET balance_centi=balance_centi+excluded.balance_centi,updated_at=excluded.updated_at;
 INSERT INTO wallet_ledger(id,user_id,amount,kind,reference_id,description,created_at)
 VALUES('telecom-topup:'||NEW.id,NEW.user_id,-NEW.coins,'purchase','telecom-topup:'||NEW.id,'站内通信话费充值',NEW.created_at);
END;

-- Fires once for a genuinely inserted message only. Duplicates and failures never bill.
-- Existing records are untouched. Insufficient funds rolls back the insert and debit together.
CREATE TRIGGER IF NOT EXISTS xile_telecom_sms_prepaid_charge
AFTER INSERT ON telecom_sms
WHEN (SELECT sms_enabled FROM xile_telecom_billing_policy WHERE singleton=1)=1
BEGIN
 UPDATE xile_telecom_prepaid
   SET balance_centi=balance_centi-(SELECT sms_centi FROM xile_telecom_billing_policy WHERE singleton=1),
       updated_at=NEW.created_at
   WHERE user_id=NEW.sender AND balance_centi>=(SELECT sms_centi FROM xile_telecom_billing_policy WHERE singleton=1);
 SELECT RAISE(ABORT,'telecom_prepaid_insufficient') WHERE changes()<>1;
 INSERT INTO xile_telecom_usage(kind,source_id,user_id,charge_centi,created_at)
   SELECT 'sms',NEW.id,NEW.sender,sms_centi,NEW.created_at FROM xile_telecom_billing_policy WHERE singleton=1;
END;
