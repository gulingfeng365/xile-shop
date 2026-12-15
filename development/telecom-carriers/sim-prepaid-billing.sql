-- Requires election_owner's immutable SIM registry and xile_telecom_sim_status view.
-- NEVER migrate an existing player's balance; legacy_routing=1 continues to use
-- xile_telecom_prepaid. This namespace belongs only to independent secondary SIMs.
CREATE TABLE IF NOT EXISTS xile_telecom_sim_prepaid (
 sim_id TEXT PRIMARY KEY REFERENCES xile_telecom_sim_registry(sim_id),
 balance_centi INTEGER NOT NULL DEFAULT 0 CHECK(balance_centi BETWEEN 0 AND 100000000),
 updated_at TEXT NOT NULL
) STRICT, WITHOUT ROWID;
CREATE TABLE IF NOT EXISTS xile_telecom_sim_funding_policy (
 carrier_id TEXT PRIMARY KEY CHECK(carrier_id IN('federal','huacheng','xielian')),
 enabled INTEGER NOT NULL CHECK(enabled IN(0,1))
) STRICT, WITHOUT ROWID;
INSERT OR IGNORE INTO xile_telecom_sim_funding_policy VALUES('federal',0),('huacheng',0),('xielian',0);
CREATE TABLE IF NOT EXISTS xile_telecom_sim_topup (
 id TEXT PRIMARY KEY,sim_id TEXT NOT NULL REFERENCES xile_telecom_sim_registry(sim_id),
 user_id TEXT NOT NULL REFERENCES users(id), request_id TEXT NOT NULL,
 coins INTEGER NOT NULL CHECK(coins BETWEEN 1 AND 10000), created_at TEXT NOT NULL,
 UNIQUE(user_id,request_id)
) STRICT;
CREATE TRIGGER IF NOT EXISTS xile_telecom_sim_topup_post
AFTER INSERT ON xile_telecom_sim_topup
BEGIN
 SELECT RAISE(ABORT,'telecom_sim_funding_unavailable') WHERE NOT EXISTS(
  SELECT 1 FROM xile_telecom_sim_status s JOIN xile_telecom_sim_funding_policy f ON f.carrier_id=s.carrier_id
  WHERE s.sim_id=NEW.sim_id AND s.user_id=NEW.user_id AND s.active=1 AND s.legacy_routing=0 AND f.enabled=1
 );
 UPDATE users SET balance=balance-NEW.coins WHERE id=NEW.user_id AND balance>=NEW.coins;
 SELECT RAISE(ABORT,'telecom_wallet_insufficient') WHERE changes()<>1;
 INSERT INTO xile_telecom_sim_prepaid(sim_id,balance_centi,updated_at)
 VALUES(NEW.sim_id,NEW.coins*100,NEW.created_at)
 ON CONFLICT(sim_id) DO UPDATE SET balance_centi=balance_centi+excluded.balance_centi,updated_at=excluded.updated_at;
 INSERT INTO wallet_ledger(id,user_id,amount,kind,reference_id,description,created_at)
 VALUES('telecom-sim-topup:'||NEW.id,NEW.user_id,-NEW.coins,'purchase','telecom-sim-topup:'||NEW.id,'站内通信 SIM 话费充值',NEW.created_at);
END;
