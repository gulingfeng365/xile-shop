ALTER TABLE xile_marriage_certificate_v1 ADD COLUMN source TEXT NOT NULL DEFAULT 'mutual' CHECK(source IN ('mutual','admin'));
CREATE TABLE IF NOT EXISTS xile_marriage_admin_action_v1 (
 actor TEXT NOT NULL, request_id TEXT NOT NULL, fingerprint TEXT NOT NULL CHECK(length(fingerprint)=64),
 action TEXT NOT NULL CHECK(action IN ('issue','revoke')), certificate_id TEXT NOT NULL,
 first_user TEXT NOT NULL, second_user TEXT NOT NULL, effective_at TEXT NOT NULL,
 reason TEXT NOT NULL CHECK(length(reason) BETWEEN 1 AND 200),
 CHECK(first_user<>second_user), PRIMARY KEY(actor,request_id)
) STRICT, WITHOUT ROWID;
CREATE INDEX IF NOT EXISTS xile_marriage_admin_cert_v1 ON xile_marriage_admin_action_v1(certificate_id,action);
CREATE TRIGGER IF NOT EXISTS xile_marriage_admin_action_guard_v1 BEFORE INSERT ON xile_marriage_admin_action_v1
BEGIN
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM player_uids WHERE user_id=NEW.first_user)
 OR NOT EXISTS(SELECT 1 FROM player_uids WHERE user_id=NEW.second_user)
 THEN RAISE(ABORT,'xile-marriage-identity-unavailable') END;
 SELECT CASE WHEN NEW.action='issue' AND EXISTS(
  SELECT 1 FROM xile_marriage_member_v1 WHERE user_id IN(NEW.first_user,NEW.second_user))
 THEN RAISE(ABORT,'xile-marriage-spouse-conflict') END;
 SELECT CASE WHEN NEW.action='revoke' AND NOT EXISTS(
  SELECT 1 FROM xile_marriage_member_v1 a JOIN xile_marriage_member_v1 b ON a.certificate_id=b.certificate_id
  WHERE a.user_id=NEW.first_user AND b.user_id=NEW.second_user AND a.certificate_id=NEW.certificate_id)
 THEN RAISE(ABORT,'xile-marriage-certificate-changed') END;
END;
CREATE TRIGGER IF NOT EXISTS xile_marriage_admin_action_apply_v1 AFTER INSERT ON xile_marriage_admin_action_v1
BEGIN
 INSERT INTO xile_marriage_app_v1 (id,proposer,recipient,state,created_at,updated_at)
 SELECT NEW.certificate_id,NEW.first_user,NEW.second_user,'issued',NEW.effective_at,NEW.effective_at WHERE NEW.action='issue';
 INSERT INTO xile_marriage_certificate_v1 (id,issued_at,source)
 SELECT NEW.certificate_id,NEW.effective_at,'admin' WHERE NEW.action='issue';
 INSERT INTO xile_marriage_member_v1 (user_id,certificate_id)
 SELECT NEW.first_user,NEW.certificate_id WHERE NEW.action='issue'
 UNION ALL SELECT NEW.second_user,NEW.certificate_id WHERE NEW.action='issue';
 UPDATE xile_marriage_app_v1 SET state='superseded',updated_at=NEW.effective_at
 WHERE NEW.action='issue' AND state='pending' AND (
 proposer IN(NEW.first_user,NEW.second_user) OR recipient IN(NEW.first_user,NEW.second_user));
 DELETE FROM xile_marriage_member_v1 WHERE NEW.action='revoke' AND certificate_id=NEW.certificate_id;
END;
CREATE TRIGGER IF NOT EXISTS xile_marriage_admin_action_no_update_v1 BEFORE UPDATE ON xile_marriage_admin_action_v1
BEGIN SELECT RAISE(ABORT,'xile-marriage-admin-audit-immutable'); END;
CREATE TRIGGER IF NOT EXISTS xile_marriage_admin_action_no_delete_v1 BEFORE DELETE ON xile_marriage_admin_action_v1
BEGIN SELECT RAISE(ABORT,'xile-marriage-admin-audit-immutable'); END;