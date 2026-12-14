CREATE TABLE IF NOT EXISTS xile_marriage_app_v1 (
 id TEXT PRIMARY KEY, proposer TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 recipient TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 state TEXT NOT NULL CHECK(state IN ('pending','issued','declined','cancelled','superseded')),
 created_at TEXT NOT NULL, updated_at TEXT NOT NULL, CHECK(proposer<>recipient)
) STRICT;
CREATE UNIQUE INDEX IF NOT EXISTS xile_marriage_active_pair_v1 ON xile_marriage_app_v1(min(proposer,recipient),max(proposer,recipient)) WHERE state='pending';
CREATE INDEX IF NOT EXISTS xile_marriage_by_recipient_v1 ON xile_marriage_app_v1(recipient,state,created_at);
CREATE INDEX IF NOT EXISTS xile_marriage_by_proposer_v1 ON xile_marriage_app_v1(proposer,state,created_at);
CREATE TABLE IF NOT EXISTS xile_marriage_certificate_v1 (
 id TEXT PRIMARY KEY REFERENCES xile_marriage_app_v1(id) ON DELETE CASCADE,
 issued_at TEXT NOT NULL
) STRICT;
CREATE TABLE IF NOT EXISTS xile_marriage_member_v1 (
 user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
 certificate_id TEXT NOT NULL REFERENCES xile_marriage_certificate_v1(id) ON DELETE CASCADE
) STRICT;
CREATE INDEX IF NOT EXISTS xile_marriage_certificate_parties_v1 ON xile_marriage_member_v1(certificate_id);
CREATE TABLE IF NOT EXISTS xile_marriage_command_v1 (
 actor TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, request_id TEXT NOT NULL,
 fingerprint TEXT NOT NULL CHECK(length(fingerprint)=64),
 action TEXT NOT NULL CHECK(action IN ('request','accept','decline','cancel')),
 target TEXT REFERENCES users(id) ON DELETE SET NULL, application_id TEXT NOT NULL, created_at TEXT NOT NULL,
 PRIMARY KEY(actor,request_id)
) STRICT, WITHOUT ROWID;
CREATE TRIGGER IF NOT EXISTS xile_marriage_command_guard_v1 BEFORE INSERT ON xile_marriage_command_v1
BEGIN
 SELECT CASE WHEN NEW.action='request' AND (NEW.target IS NULL OR NEW.target=NEW.actor)
   THEN RAISE(ABORT,'xile-marriage-party-unavailable') END;
 SELECT CASE WHEN NEW.action='request' AND (
  EXISTS(SELECT 1 FROM xile_marriage_member_v1 m WHERE m.user_id IN(NEW.actor,NEW.target))
  OR EXISTS(SELECT 1 FROM xile_marriage_app_v1 a WHERE a.state='pending' AND min(a.proposer,a.recipient)=min(NEW.actor,NEW.target) AND max(a.proposer,a.recipient)=max(NEW.actor,NEW.target)))
  THEN RAISE(ABORT,'xile-marriage-pair-unavailable') END;
 SELECT CASE WHEN NEW.action='request' AND (
 (SELECT count(*) FROM xile_marriage_app_v1 WHERE proposer=NEW.actor AND state='pending')>=64
 OR (SELECT count(*) FROM xile_marriage_app_v1 WHERE recipient=NEW.target AND state='pending')>=64)
 THEN RAISE(ABORT,'xile-marriage-pair-unavailable') END;
 SELECT CASE WHEN NEW.action<>'request' AND NOT EXISTS(
  SELECT 1 FROM xile_marriage_app_v1 a WHERE a.id=NEW.application_id AND a.state='pending'
  AND ((NEW.action IN ('accept','decline') AND a.recipient=NEW.actor) OR (NEW.action='cancel' AND a.proposer=NEW.actor)))
  THEN RAISE(ABORT,'xile-marriage-application-unavailable') END;
 SELECT CASE WHEN NEW.action='accept' AND EXISTS (
  SELECT 1 FROM xile_marriage_app_v1 a JOIN xile_marriage_member_v1 m ON m.user_id IN(a.proposer,a.recipient)
  WHERE a.id=NEW.application_id)
  THEN RAISE(ABORT,'xile-marriage-pair-unavailable') END;
END;
CREATE TRIGGER IF NOT EXISTS xile_marriage_command_apply_v1 AFTER INSERT ON xile_marriage_command_v1
BEGIN
 INSERT INTO xile_marriage_app_v1 (id,proposer,recipient,state,created_at,updated_at)
   SELECT NEW.application_id,NEW.actor,NEW.target,'pending',NEW.created_at,NEW.created_at WHERE NEW.action='request';
 UPDATE xile_marriage_app_v1 SET state=CASE NEW.action WHEN 'accept' THEN 'issued' WHEN 'decline' THEN 'declined' ELSE 'cancelled' END,updated_at=NEW.created_at
   WHERE id=NEW.application_id AND NEW.action IN ('accept','decline','cancel');
 INSERT INTO xile_marriage_certificate_v1 (id,issued_at) SELECT NEW.application_id,NEW.created_at WHERE NEW.action='accept';
 INSERT INTO xile_marriage_member_v1 (user_id,certificate_id)
   SELECT a.proposer,a.id FROM xile_marriage_app_v1 a WHERE NEW.action='accept' AND a.id=NEW.application_id
   UNION ALL SELECT b.recipient,b.id FROM xile_marriage_app_v1 b WHERE NEW.action='accept' AND b.id=NEW.application_id;
 UPDATE xile_marriage_app_v1 SET state='superseded',updated_at=NEW.created_at
   WHERE NEW.action='accept' AND state='pending' AND EXISTS(
     SELECT 1 FROM xile_marriage_member_v1 m WHERE m.certificate_id=NEW.application_id AND m.user_id IN(proposer,recipient));
END;