-- Server delivery only: no import from any player's local or historical logs.
CREATE TABLE IF NOT EXISTS xile_telecom_npc_billing_policy(
 singleton INTEGER PRIMARY KEY CHECK(singleton=1), enabled INTEGER NOT NULL CHECK(enabled IN(0,1)),
 sms_centi INTEGER NOT NULL CHECK(sms_centi BETWEEN 1 AND 10000)
) STRICT;
INSERT OR IGNORE INTO xile_telecom_npc_billing_policy VALUES(1,0,10);
CREATE TABLE IF NOT EXISTS xile_telecom_npc_bond(
 user_id TEXT NOT NULL REFERENCES users(id),npc_uid TEXT NOT NULL,
 revision INTEGER NOT NULL CHECK(revision>=1),bond_json TEXT NOT NULL CHECK(json_valid(bond_json)),
 PRIMARY KEY(user_id,npc_uid)
) STRICT, WITHOUT ROWID;
CREATE TABLE IF NOT EXISTS xile_telecom_npc_sms(
 id TEXT PRIMARY KEY, request_id TEXT NOT NULL, user_id TEXT NOT NULL REFERENCES users(id),
 sim_id TEXT NOT NULL REFERENCES xile_telecom_sim_registry(sim_id),npc_uid TEXT NOT NULL,
 body TEXT NOT NULL CHECK(length(body) BETWEEN 1 AND 600),
 reply TEXT NOT NULL CHECK(length(reply) BETWEEN 1 AND 1000),
 prior_revision INTEGER NOT NULL CHECK(prior_revision>=0),
 bond_json TEXT NOT NULL CHECK(json_valid(bond_json)),
 agreed_centi INTEGER NOT NULL CHECK(agreed_centi BETWEEN 1 AND 10000),
 created_at TEXT NOT NULL, UNIQUE(user_id,request_id)
) STRICT;
CREATE INDEX IF NOT EXISTS xile_telecom_npc_sms_user ON xile_telecom_npc_sms(user_id,created_at);
CREATE TRIGGER IF NOT EXISTS xile_telecom_npc_sms_deliver AFTER INSERT ON xile_telecom_npc_sms
BEGIN
 SELECT RAISE(ABORT,'telecom_npc_rate_stale') WHERE NOT EXISTS(
  SELECT 1 FROM xile_telecom_npc_billing_policy WHERE singleton=1 AND enabled=1 AND sms_centi=NEW.agreed_centi);
 SELECT RAISE(ABORT,'telecom_npc_sim_unavailable') WHERE NOT EXISTS(
  SELECT 1 FROM xile_telecom_sim_status WHERE sim_id=NEW.sim_id AND user_id=NEW.user_id AND active=1
    AND (legacy_routing=1 OR carrier_id IN (SELECT carrier_id FROM xile_telecom_sim_funding_policy WHERE enabled=1)))
  OR EXISTS(SELECT 1 FROM mail_restrictions WHERE uid=NEW.user_id);
 SELECT RAISE(ABORT,'telecom_npc_bond_conflict') WHERE COALESCE(
  (SELECT revision FROM xile_telecom_npc_bond WHERE user_id=NEW.user_id AND npc_uid=NEW.npc_uid),0)<>NEW.prior_revision;
 UPDATE xile_telecom_prepaid SET balance_centi=balance_centi-NEW.agreed_centi,updated_at=NEW.created_at
  WHERE user_id=NEW.user_id AND balance_centi>=NEW.agreed_centi
  AND EXISTS(SELECT 1 FROM xile_telecom_sim_status WHERE sim_id=NEW.sim_id AND legacy_routing=1);
 SELECT RAISE(ABORT,'telecom_prepaid_insufficient') WHERE changes()<>1
  AND EXISTS(SELECT 1 FROM xile_telecom_sim_status WHERE sim_id=NEW.sim_id AND legacy_routing=1);
 UPDATE xile_telecom_sim_prepaid SET balance_centi=balance_centi-NEW.agreed_centi,updated_at=NEW.created_at
  WHERE sim_id=NEW.sim_id AND balance_centi>=NEW.agreed_centi
  AND EXISTS(SELECT 1 FROM xile_telecom_sim_status WHERE sim_id=NEW.sim_id AND legacy_routing=0);
 SELECT RAISE(ABORT,'telecom_prepaid_insufficient') WHERE changes()<>1
  AND EXISTS(SELECT 1 FROM xile_telecom_sim_status WHERE sim_id=NEW.sim_id AND legacy_routing=0);
 INSERT INTO xile_telecom_sim_usage(kind,source_id,sim_id,charge_centi,created_at)
 VALUES('sms',NEW.id,NEW.sim_id,NEW.agreed_centi,NEW.created_at);
 INSERT INTO xile_telecom_npc_bond(user_id,npc_uid,revision,bond_json)
 VALUES(NEW.user_id,NEW.npc_uid,NEW.prior_revision+1,NEW.bond_json)
 ON CONFLICT(user_id,npc_uid) DO UPDATE SET revision=excluded.revision,bond_json=excluded.bond_json;
END;
