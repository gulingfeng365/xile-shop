-- Additive Accounts D1 migration, isolated to game identity/telecom.
CREATE TABLE IF NOT EXISTS xile_telecom_admin_credential_event (
 seq INTEGER PRIMARY KEY AUTOINCREMENT,
 actor_id TEXT NOT NULL,
 target_id TEXT NOT NULL,
 request_id TEXT NOT NULL,
 kind TEXT NOT NULL CHECK(kind IN ('identity','sim')),
 action TEXT NOT NULL CHECK(action IN ('issue','revoke')),
 reason TEXT NOT NULL CHECK(length(reason) BETWEEN 1 AND 280),
 issued_before INTEGER NOT NULL CHECK(issued_before IN (0,1)),
 decided_at TEXT NOT NULL,
 UNIQUE(actor_id,request_id)
) STRICT;
CREATE INDEX IF NOT EXISTS xile_telecom_credential_latest ON xile_telecom_admin_credential_event(target_id,kind,seq DESC);
CREATE VIEW IF NOT EXISTS xile_telecom_effective_profile AS
SELECT u.user_id,
 CASE i.action WHEN 'revoke' THEN NULL WHEN 'issue' THEN i.decided_at ELSE NULLIF(p.identity_at,'') END identity_at,
 CASE s.action WHEN 'revoke' THEN NULL WHEN 'issue' THEN s.decided_at ELSE p.sim_at END sim_at,
 i.action identity_admin_action,s.action sim_admin_action
FROM player_uids u LEFT JOIN telecom_profiles p ON p.user_id=u.user_id
LEFT JOIN xile_telecom_admin_credential_event i ON i.seq=(SELECT seq FROM xile_telecom_admin_credential_event WHERE target_id=u.user_id AND kind='identity' ORDER BY seq DESC LIMIT 1)
LEFT JOIN xile_telecom_admin_credential_event s ON s.seq=(SELECT seq FROM xile_telecom_admin_credential_event WHERE target_id=u.user_id AND kind='sim' ORDER BY seq DESC LIMIT 1);
CREATE TRIGGER IF NOT EXISTS xile_telecom_credential_no_replace BEFORE INSERT ON xile_telecom_admin_credential_event
 WHEN EXISTS(SELECT 1 FROM xile_telecom_admin_credential_event WHERE actor_id=NEW.actor_id AND request_id=NEW.request_id)
BEGIN SELECT RAISE(IGNORE); END;
CREATE TRIGGER IF NOT EXISTS xile_telecom_credential_no_update BEFORE UPDATE ON xile_telecom_admin_credential_event
BEGIN SELECT RAISE(ABORT,'credential_event_immutable'); END;
CREATE TRIGGER IF NOT EXISTS xile_telecom_credential_no_delete BEFORE DELETE ON xile_telecom_admin_credential_event
BEGIN SELECT RAISE(ABORT,'credential_event_immutable'); END;
CREATE TRIGGER IF NOT EXISTS xile_telecom_credential_profile AFTER INSERT ON xile_telecom_admin_credential_event
WHEN NEW.action='issue'
BEGIN
 INSERT INTO telecom_profiles(user_id,identity_at,sim_at)
 VALUES(NEW.target_id,CASE NEW.kind WHEN 'identity' THEN NEW.decided_at ELSE '' END,CASE NEW.kind WHEN 'sim' THEN NEW.decided_at ELSE NULL END)
 ON CONFLICT(user_id) DO UPDATE SET sim_at=COALESCE(telecom_profiles.sim_at,excluded.sim_at) WHERE NEW.kind='sim';
END;
CREATE TRIGGER IF NOT EXISTS xile_telecom_credential_end_calls AFTER INSERT ON xile_telecom_admin_credential_event
WHEN NEW.kind='sim' AND NEW.action='revoke'
BEGIN
 UPDATE telecom_profiles SET sim_at=NULL WHERE user_id=NEW.target_id;
 UPDATE telecom_calls SET state='ended',updated_at=NEW.decided_at,expires_at=NEW.decided_at
 WHERE state IN ('ringing','answered') AND expires_at>NEW.decided_at AND (sender=NEW.target_id OR recipient=NEW.target_id);
END;
CREATE TRIGGER IF NOT EXISTS xile_telecom_credential_sms_guard BEFORE INSERT ON telecom_sms
WHEN NOT EXISTS(SELECT 1 FROM xile_telecom_effective_profile WHERE user_id=NEW.sender AND sim_at IS NOT NULL)
 OR NOT EXISTS(SELECT 1 FROM xile_telecom_effective_profile WHERE user_id=NEW.recipient AND sim_at IS NOT NULL)
BEGIN SELECT RAISE(ABORT,'xile_credential_sim_inactive'); END;
CREATE TRIGGER IF NOT EXISTS xile_telecom_credential_dial_guard BEFORE INSERT ON telecom_calls
WHEN NOT EXISTS(SELECT 1 FROM xile_telecom_effective_profile WHERE user_id=NEW.sender AND sim_at IS NOT NULL)
 OR NOT EXISTS(SELECT 1 FROM xile_telecom_effective_profile WHERE user_id=NEW.recipient AND sim_at IS NOT NULL)
BEGIN SELECT RAISE(ABORT,'xile_credential_sim_inactive'); END;
CREATE TRIGGER IF NOT EXISTS xile_telecom_credential_answer_guard BEFORE UPDATE OF state ON telecom_calls
WHEN NEW.state='answered' AND (NOT EXISTS(SELECT 1 FROM xile_telecom_effective_profile WHERE user_id=NEW.sender AND sim_at IS NOT NULL)
 OR NOT EXISTS(SELECT 1 FROM xile_telecom_effective_profile WHERE user_id=NEW.recipient AND sim_at IS NOT NULL))
BEGIN SELECT RAISE(ABORT,'xile_credential_sim_inactive'); END;
