-- Staged only. Requires the immutable registry + per-SIM wallet. Legacy transport tables untouched.
CREATE TABLE IF NOT EXISTS xile_telecom_sim_sms_policy (
 singleton INTEGER PRIMARY KEY CHECK(singleton=1), enabled INTEGER NOT NULL CHECK(enabled IN(0,1)),
 sms_centi INTEGER NOT NULL CHECK(sms_centi BETWEEN 1 AND 10000)
) STRICT;
INSERT OR IGNORE INTO xile_telecom_sim_sms_policy VALUES(1,0,10);
CREATE TABLE IF NOT EXISTS xile_telecom_sim_sms (
 id TEXT PRIMARY KEY, request_id TEXT NOT NULL, sender_user_id TEXT NOT NULL REFERENCES users(id),
 sender_sim_id TEXT NOT NULL REFERENCES xile_telecom_sim_registry(sim_id),
 recipient_user_id TEXT NOT NULL REFERENCES users(id),
 recipient_sim_id TEXT NOT NULL REFERENCES xile_telecom_sim_registry(sim_id),
 body TEXT NOT NULL CHECK(length(body) BETWEEN 1 AND 600),
 agreed_centi INTEGER NOT NULL CHECK(agreed_centi BETWEEN 1 AND 10000),
 created_at TEXT NOT NULL, CHECK(sender_user_id<>recipient_user_id),
 UNIQUE(sender_user_id,request_id)
) STRICT;
CREATE INDEX IF NOT EXISTS xile_telecom_sim_sms_in ON xile_telecom_sim_sms(recipient_user_id,created_at);
CREATE INDEX IF NOT EXISTS xile_telecom_sim_sms_out ON xile_telecom_sim_sms(sender_user_id,created_at);
CREATE TABLE IF NOT EXISTS xile_telecom_sim_usage(
 kind TEXT NOT NULL CHECK(kind IN('sms','call')), source_id TEXT NOT NULL,
 sim_id TEXT NOT NULL REFERENCES xile_telecom_sim_registry(sim_id),
 charge_centi INTEGER NOT NULL CHECK(charge_centi>0), created_at TEXT NOT NULL,
 PRIMARY KEY(kind,source_id)
) STRICT, WITHOUT ROWID;

CREATE TRIGGER IF NOT EXISTS xile_telecom_sim_sms_charge AFTER INSERT ON xile_telecom_sim_sms
BEGIN
 SELECT RAISE(ABORT,'telecom_sim_sms_consent') WHERE NOT EXISTS(
  SELECT 1 FROM xile_telecom_sim_sms_policy WHERE singleton=1 AND enabled=1 AND sms_centi=NEW.agreed_centi);
 SELECT RAISE(ABORT,'telecom_sim_sms_unavailable') WHERE
  NOT EXISTS(SELECT 1 FROM xile_telecom_sim_status WHERE sim_id=NEW.sender_sim_id AND user_id=NEW.sender_user_id AND active=1
    AND (legacy_routing=1 OR carrier_id IN (SELECT carrier_id FROM xile_telecom_sim_funding_policy WHERE enabled=1)))
  OR NOT EXISTS(SELECT 1 FROM xile_telecom_sim_status WHERE sim_id=NEW.recipient_sim_id AND user_id=NEW.recipient_user_id AND active=1)
  OR EXISTS(SELECT 1 FROM mail_restrictions WHERE uid=NEW.sender_user_id);
 -- Legacy choice always uses old number's existing accounting, not an arbitrary selected operator.
 UPDATE xile_telecom_prepaid SET balance_centi=balance_centi-NEW.agreed_centi,updated_at=NEW.created_at
  WHERE user_id=NEW.sender_user_id AND balance_centi>=NEW.agreed_centi
  AND EXISTS(SELECT 1 FROM xile_telecom_sim_status WHERE sim_id=NEW.sender_sim_id AND legacy_routing=1);
 SELECT RAISE(ABORT,'telecom_prepaid_insufficient') WHERE changes()<>1
  AND EXISTS(SELECT 1 FROM xile_telecom_sim_status WHERE sim_id=NEW.sender_sim_id AND legacy_routing=1);
 UPDATE xile_telecom_sim_prepaid SET balance_centi=balance_centi-NEW.agreed_centi,updated_at=NEW.created_at
  WHERE sim_id=NEW.sender_sim_id AND balance_centi>=NEW.agreed_centi
  AND EXISTS(SELECT 1 FROM xile_telecom_sim_status WHERE sim_id=NEW.sender_sim_id AND legacy_routing=0);
 SELECT RAISE(ABORT,'telecom_prepaid_insufficient') WHERE changes()<>1
  AND EXISTS(SELECT 1 FROM xile_telecom_sim_status WHERE sim_id=NEW.sender_sim_id AND legacy_routing=0);
 INSERT INTO xile_telecom_sim_usage(kind,source_id,sim_id,charge_centi,created_at)
 VALUES('sms',NEW.id,NEW.sender_sim_id,NEW.agreed_centi,NEW.created_at);
END;
