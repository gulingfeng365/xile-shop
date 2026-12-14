-- Virtual prepaid voice: no retrospective, ringing, no-media, or one-sided billing.
CREATE TABLE IF NOT EXISTS xile_telecom_voice_policy(
 singleton INTEGER PRIMARY KEY CHECK(singleton=1), enabled INTEGER NOT NULL CHECK(enabled IN(0,1)),
 centi_per_minute INTEGER NOT NULL CHECK(centi_per_minute BETWEEN 1 AND 10000)
) STRICT;
INSERT OR IGNORE INTO xile_telecom_voice_policy VALUES(1,0,30);
CREATE TABLE IF NOT EXISTS xile_telecom_voice_peer(
 call_id TEXT NOT NULL REFERENCES telecom_calls(id) ON DELETE CASCADE,
 user_id TEXT NOT NULL REFERENCES telecom_profiles(user_id),
 confirmed_ms INTEGER NOT NULL CHECK(confirmed_ms>0), PRIMARY KEY(call_id,user_id)
) STRICT, WITHOUT ROWID;
CREATE TABLE IF NOT EXISTS xile_telecom_voice_meter(
 call_id TEXT PRIMARY KEY REFERENCES telecom_calls(id) ON DELETE CASCADE,
 charged_units INTEGER NOT NULL CHECK(charged_units BETWEEN 1 AND 31),
 connected_ms INTEGER NOT NULL CHECK(connected_ms BETWEEN 0 AND 1800000),
 joint_ms INTEGER NOT NULL CHECK(joint_ms>0)
) STRICT, WITHOUT ROWID;
CREATE TABLE IF NOT EXISTS xile_telecom_voice_pulse(
 call_id TEXT NOT NULL REFERENCES telecom_calls(id) ON DELETE CASCADE,
 user_id TEXT NOT NULL REFERENCES telecom_profiles(user_id),
 observed_ms INTEGER NOT NULL CHECK(observed_ms>0), observed_utc TEXT NOT NULL,
 PRIMARY KEY(call_id,user_id)
) STRICT, WITHOUT ROWID;

CREATE TRIGGER IF NOT EXISTS xile_telecom_voice_pulse_guard BEFORE INSERT ON xile_telecom_voice_pulse
BEGIN
 SELECT RAISE(ABORT,'telecom_voice_billing_inactive') WHERE NOT EXISTS(
 SELECT 1 FROM xile_telecom_voice_policy WHERE singleton=1 AND enabled=1);
 SELECT RAISE(ABORT,'telecom_voice_not_connected') WHERE NOT EXISTS(
  SELECT 1 FROM telecom_calls WHERE id=NEW.call_id AND (sender=NEW.user_id OR recipient=NEW.user_id)
   AND state='answered' AND expires_at>NEW.observed_utc
   AND offer LIKE 'v=0%' AND answer LIKE 'v=0%' AND instr(offer,'m=audio')>0 AND instr(answer,'m=audio')>0
 );
END;

-- The pair supplies observed peers independently. Database time comes only from server action.
-- Bill processing starts upon the first joint sample. Later increments only count the
-- interval between fresh joint samples; a lost connection is never bridged as billable time.
CREATE TRIGGER IF NOT EXISTS xile_telecom_voice_pulse_fold AFTER INSERT ON xile_telecom_voice_pulse
BEGIN
 INSERT INTO xile_telecom_voice_peer(call_id,user_id,confirmed_ms) VALUES(NEW.call_id,NEW.user_id,NEW.observed_ms)
 ON CONFLICT(call_id,user_id) DO UPDATE SET confirmed_ms=MAX(confirmed_ms,excluded.confirmed_ms);
 INSERT INTO xile_telecom_voice_meter(call_id,charged_units,connected_ms,joint_ms)
 SELECT NEW.call_id,1,0,MIN(a.confirmed_ms,b.confirmed_ms)
 FROM telecom_calls c
 JOIN xile_telecom_voice_peer a ON a.call_id=c.id AND a.user_id=c.sender
 JOIN xile_telecom_voice_peer b ON b.call_id=c.id AND b.user_id=c.recipient
 WHERE c.id=NEW.call_id AND ABS(a.confirmed_ms-b.confirmed_ms)<=14000
   AND MAX(a.confirmed_ms,b.confirmed_ms)<=NEW.observed_ms
 ON CONFLICT(call_id) DO UPDATE SET
   connected_ms=MIN(1800000,connected_ms+CASE WHEN excluded.joint_ms-joint_ms<=14000 THEN excluded.joint_ms-joint_ms ELSE 0 END),
   charged_units=1+MIN(1800000,connected_ms+CASE WHEN excluded.joint_ms-joint_ms<=14000 THEN excluded.joint_ms-joint_ms ELSE 0 END)/60000,
   joint_ms=excluded.joint_ms WHERE excluded.joint_ms>joint_ms;
 DELETE FROM xile_telecom_voice_pulse WHERE call_id=NEW.call_id AND user_id=NEW.user_id;
END;
CREATE TRIGGER IF NOT EXISTS xile_telecom_voice_charge_start AFTER INSERT ON xile_telecom_voice_meter
BEGIN
 UPDATE xile_telecom_prepaid SET balance_centi=balance_centi-(SELECT centi_per_minute FROM xile_telecom_voice_policy WHERE singleton=1),
   updated_at=strftime('%Y-%m-%dT%H:%M:%fZ',NEW.joint_ms/1000.0,'unixepoch')
 WHERE user_id=(SELECT sender FROM telecom_calls WHERE id=NEW.call_id)
   AND balance_centi>=(SELECT centi_per_minute FROM xile_telecom_voice_policy WHERE singleton=1);
 SELECT RAISE(ABORT,'telecom_prepaid_insufficient') WHERE changes()<>1;
 INSERT INTO xile_telecom_usage(kind,source_id,user_id,charge_centi,created_at)
 SELECT 'call',NEW.call_id||':1',sender,centi_per_minute,strftime('%Y-%m-%dT%H:%M:%fZ',NEW.joint_ms/1000.0,'unixepoch')
 FROM telecom_calls CROSS JOIN xile_telecom_voice_policy WHERE telecom_calls.id=NEW.call_id AND singleton=1;
END;
CREATE TRIGGER IF NOT EXISTS xile_telecom_voice_charge_next AFTER UPDATE OF charged_units ON xile_telecom_voice_meter
WHEN NEW.charged_units=OLD.charged_units+1
BEGIN
 UPDATE xile_telecom_prepaid SET balance_centi=balance_centi-(SELECT centi_per_minute FROM xile_telecom_voice_policy WHERE singleton=1),
   updated_at=strftime('%Y-%m-%dT%H:%M:%fZ',NEW.joint_ms/1000.0,'unixepoch')
 WHERE user_id=(SELECT sender FROM telecom_calls WHERE id=NEW.call_id)
   AND balance_centi>=(SELECT centi_per_minute FROM xile_telecom_voice_policy WHERE singleton=1);
 SELECT RAISE(ABORT,'telecom_prepaid_insufficient') WHERE changes()<>1;
 INSERT INTO xile_telecom_usage(kind,source_id,user_id,charge_centi,created_at)
 SELECT 'call',NEW.call_id||':'||NEW.charged_units,sender,centi_per_minute,strftime('%Y-%m-%dT%H:%M:%fZ',NEW.joint_ms/1000.0,'unixepoch')
 FROM telecom_calls CROSS JOIN xile_telecom_voice_policy WHERE telecom_calls.id=NEW.call_id AND singleton=1;
END;
