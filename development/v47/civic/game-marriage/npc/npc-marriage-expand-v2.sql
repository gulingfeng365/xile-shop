DROP TRIGGER xile_npc_marriage_op_guard_v1;
DROP TRIGGER xile_npc_marriage_op_apply_v1;
DROP TRIGGER xile_marriage_player_has_npc_v1;
DROP INDEX xile_npc_marriage_person_v1;
DROP INDEX xile_npc_marriage_pending_npc_v1;
ALTER TABLE xile_npc_marriage_app_v1 RENAME TO xile_npc_marriage_app_migrate_old;
ALTER TABLE xile_npc_marriage_certificate_v1 RENAME TO xile_npc_marriage_cert_migrate_old;
CREATE TABLE IF NOT EXISTS xile_npc_marriage_app_v1(
 id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 npc_id TEXT NOT NULL CHECK(npc_id IN ('NPC-001','NPC-002','NPC-003','NPC-004','NPC-005','NPC-006','NPC-007','NPC-008','NPC-147','NPC-148','NPC-149','NPC-150')),
 stage TEXT NOT NULL CHECK(stage IN ('pending','refused','consented','withdrawn','issued')),
 created_utc INTEGER NOT NULL, response_utc INTEGER NOT NULL, updated_utc INTEGER NOT NULL,
 response TEXT, consent_until INTEGER
) STRICT;;
CREATE INDEX IF NOT EXISTS xile_npc_marriage_person_v1 ON xile_npc_marriage_app_v1(user_id,created_utc DESC);;
CREATE INDEX IF NOT EXISTS xile_npc_marriage_pending_npc_v1 ON xile_npc_marriage_app_v1(npc_id,stage,consent_until);;
CREATE TABLE IF NOT EXISTS xile_npc_marriage_certificate_v1(
 id TEXT PRIMARY KEY REFERENCES xile_npc_marriage_app_v1(id) ON DELETE CASCADE,
 user_id TEXT NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
 npc_id TEXT NOT NULL UNIQUE, issued_utc INTEGER NOT NULL, source TEXT NOT NULL CHECK(source='npc-consent-v1')
) STRICT;;
CREATE TRIGGER IF NOT EXISTS xile_npc_marriage_op_guard_v1 BEFORE INSERT ON xile_npc_marriage_op_v1
BEGIN
 SELECT CASE WHEN NEW.action='apply' AND (
 NEW.npc_id NOT IN ('NPC-001','NPC-002','NPC-003','NPC-004','NPC-005','NPC-006','NPC-007','NPC-008','NPC-147','NPC-148','NPC-149','NPC-150') OR NEW.eligible_at<=NEW.at
 OR EXISTS(SELECT 1 FROM xile_npc_marriage_certificate_v1 c WHERE c.user_id=NEW.user_id OR c.npc_id=NEW.npc_id)
 OR EXISTS(SELECT 1 FROM xile_marriage_member_v1 c WHERE c.user_id=NEW.user_id)
 OR EXISTS(SELECT 1 FROM xile_npc_marriage_app_v1 a WHERE a.user_id=NEW.user_id AND (
   a.stage='pending' OR (a.stage='consented' AND a.consent_until>NEW.at) OR
   (a.npc_id=NEW.npc_id AND a.updated_utc>NEW.at-259200000 AND a.stage IN('refused','withdrawn','consented')))))
 THEN RAISE(ABORT,'xile-npc-marriage-unavailable') END;
 SELECT CASE WHEN NEW.action<>'apply' AND NOT EXISTS(
 SELECT 1 FROM xile_npc_marriage_app_v1 a WHERE a.id=NEW.app_id AND a.user_id=NEW.user_id AND
 ((NEW.action='withdraw' AND a.stage IN ('pending','consented')) OR
 (NEW.action='check' AND a.stage='pending' AND a.response_utc<=NEW.at AND NEW.outcome IN('refused','consented') AND length(NEW.answer)>0) OR
 (NEW.action='confirm' AND a.stage='consented' AND a.consent_until>NEW.at)))
 THEN RAISE(ABORT,'xile-npc-marriage-state-changed') END;
 SELECT CASE WHEN NEW.action IN('check','confirm') AND (NEW.action='confirm' OR NEW.outcome='consented') AND (
   EXISTS(SELECT 1 FROM xile_marriage_member_v1 m WHERE m.user_id=NEW.user_id) OR
   EXISTS(SELECT 1 FROM xile_npc_marriage_app_v1 a JOIN xile_npc_marriage_certificate_v1 c
     ON c.user_id=NEW.user_id OR c.npc_id=a.npc_id WHERE a.id=NEW.app_id) OR
   EXISTS(SELECT 1 FROM xile_npc_marriage_app_v1 a JOIN xile_npc_marriage_app_v1 b
     ON a.npc_id=b.npc_id AND b.id<>a.id AND b.stage='consented' AND b.consent_until>NEW.at WHERE a.id=NEW.app_id))
 THEN RAISE(ABORT,'xile-npc-marriage-unavailable') END;
END;;
CREATE TRIGGER IF NOT EXISTS xile_npc_marriage_op_apply_v1 AFTER INSERT ON xile_npc_marriage_op_v1
BEGIN
 INSERT INTO xile_npc_marriage_app_v1(id,user_id,npc_id,stage,created_utc,response_utc,updated_utc)
 SELECT NEW.app_id,NEW.user_id,NEW.npc_id,'pending',NEW.at,NEW.eligible_at,NEW.at WHERE NEW.action='apply';
 UPDATE xile_npc_marriage_app_v1 SET stage=NEW.outcome,response=NEW.answer,updated_utc=NEW.at,
 consent_until=CASE WHEN NEW.outcome='consented' THEN NEW.at+604800000 ELSE NULL END WHERE NEW.action='check' AND id=NEW.app_id;
 UPDATE xile_npc_marriage_app_v1 SET stage='withdrawn',updated_utc=NEW.at WHERE NEW.action='withdraw' AND id=NEW.app_id;
 UPDATE xile_npc_marriage_app_v1 SET stage='issued',updated_utc=NEW.at WHERE NEW.action='confirm' AND id=NEW.app_id;
 INSERT INTO xile_npc_marriage_certificate_v1(id,user_id,npc_id,issued_utc,source)
 SELECT a.id,a.user_id,a.npc_id,NEW.at,'npc-consent-v1' FROM xile_npc_marriage_app_v1 a WHERE a.id=NEW.app_id AND NEW.action='confirm';
END;;
CREATE TRIGGER IF NOT EXISTS xile_marriage_player_has_npc_v1 BEFORE INSERT ON xile_marriage_member_v1
WHEN EXISTS(SELECT 1 FROM xile_npc_marriage_certificate_v1 WHERE user_id=NEW.user_id)
BEGIN
 SELECT CASE WHEN EXISTS(SELECT 1 FROM xile_marriage_certificate_v1 WHERE id=NEW.certificate_id AND source='admin')
 THEN RAISE(ABORT,'xile-marriage-spouse-conflict') ELSE RAISE(ABORT,'xile-marriage-pair-unavailable') END;
END;;
INSERT INTO xile_npc_marriage_app_v1 SELECT * FROM xile_npc_marriage_app_migrate_old;
INSERT INTO xile_npc_marriage_certificate_v1 SELECT * FROM xile_npc_marriage_cert_migrate_old;
CREATE TABLE xile_npc_marriage_copy_guard_v2(verified INTEGER CHECK (verified=1)) STRICT;
INSERT INTO xile_npc_marriage_copy_guard_v2 VALUES(CASE WHEN EXISTS(SELECT * FROM xile_npc_marriage_app_v1 EXCEPT SELECT * FROM xile_npc_marriage_app_migrate_old) OR EXISTS(SELECT * FROM xile_npc_marriage_app_migrate_old EXCEPT SELECT * FROM xile_npc_marriage_app_v1) OR EXISTS(SELECT * FROM xile_npc_marriage_certificate_v1 EXCEPT SELECT * FROM xile_npc_marriage_cert_migrate_old) OR EXISTS(SELECT * FROM xile_npc_marriage_cert_migrate_old EXCEPT SELECT * FROM xile_npc_marriage_certificate_v1) THEN 0 ELSE 1 END);
DROP TABLE xile_npc_marriage_cert_migrate_old;
DROP TABLE xile_npc_marriage_app_migrate_old;
DROP TABLE xile_npc_marriage_copy_guard_v2