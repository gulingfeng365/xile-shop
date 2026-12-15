-- Additive independent carrier registry for fictional game SIMs only.
CREATE TABLE IF NOT EXISTS xile_telecom_sim_registry (
 sim_id TEXT PRIMARY KEY NOT NULL CHECK(length(sim_id)=36 AND substr(sim_id,1,4)='SIM-' AND substr(sim_id,5) NOT GLOB '*[^a-f0-9]*'),
 user_id TEXT NOT NULL,
 carrier_id TEXT NOT NULL CHECK(carrier_id IN ('federal','huacheng','xielian')),
 phone_number TEXT NOT NULL UNIQUE CHECK(length(phone_number) BETWEEN 8 AND 20),
 legacy_routing INTEGER NOT NULL CHECK(legacy_routing IN (0,1)),
 assigned_at TEXT NOT NULL,
 source TEXT NOT NULL CHECK(source IN ('legacy-selection-adoption','owner-issue')),
 UNIQUE(user_id,carrier_id)
) STRICT, WITHOUT ROWID;
CREATE UNIQUE INDEX IF NOT EXISTS xile_telecom_sim_registry_single_legacy ON xile_telecom_sim_registry(user_id) WHERE legacy_routing=1;
CREATE TABLE IF NOT EXISTS xile_telecom_carrier_sim_event (
 seq INTEGER PRIMARY KEY AUTOINCREMENT,
 actor_id TEXT NOT NULL,
 target_id TEXT NOT NULL,
 public_uid INTEGER NOT NULL,
 request_id TEXT NOT NULL CHECK(length(request_id)=36),
 carrier_id TEXT NOT NULL CHECK(carrier_id IN ('federal','huacheng','xielian')),
 action TEXT NOT NULL CHECK(action IN ('issue','revoke')),
 reason TEXT NOT NULL CHECK(length(reason) BETWEEN 1 AND 280),
 issued_before INTEGER NOT NULL CHECK(issued_before IN (0,1)),
 decided_at TEXT NOT NULL,
 UNIQUE(actor_id,request_id)
) STRICT;
CREATE INDEX IF NOT EXISTS xile_telecom_sim_event_head ON xile_telecom_carrier_sim_event(target_id,carrier_id,seq DESC);
CREATE VIEW IF NOT EXISTS xile_telecom_sim_status AS
 SELECT r.sim_id,r.user_id,r.carrier_id,r.phone_number,r.legacy_routing,r.assigned_at,r.source,
 CASE e.action WHEN 'issue' THEN 1 WHEN 'revoke' THEN 0
  ELSE CASE WHEN r.legacy_routing=1 AND r.source='legacy-selection-adoption' AND p.sim_at IS NOT NULL THEN 1 ELSE 0 END END active
 FROM xile_telecom_sim_registry r LEFT JOIN xile_telecom_effective_profile p ON p.user_id=r.user_id
 LEFT JOIN xile_telecom_carrier_sim_event e ON e.seq=(SELECT seq FROM xile_telecom_carrier_sim_event e
  WHERE e.target_id=r.user_id AND e.carrier_id=r.carrier_id ORDER BY seq DESC LIMIT 1);
CREATE TRIGGER IF NOT EXISTS xile_telecom_sim_registry_no_replace BEFORE INSERT ON xile_telecom_sim_registry
WHEN EXISTS(SELECT 1 FROM xile_telecom_sim_registry WHERE sim_id=NEW.sim_id OR phone_number=NEW.phone_number OR
 (user_id=NEW.user_id AND (carrier_id=NEW.carrier_id OR legacy_routing+NEW.legacy_routing=2)))
BEGIN SELECT RAISE(ABORT,'xile_sim_registry_collision'); END;
CREATE TRIGGER IF NOT EXISTS xile_telecom_sim_registry_no_update BEFORE UPDATE ON xile_telecom_sim_registry
BEGIN SELECT RAISE(ABORT,'xile_sim_registry_immutable'); END;
CREATE TRIGGER IF NOT EXISTS xile_telecom_sim_registry_no_delete BEFORE DELETE ON xile_telecom_sim_registry
BEGIN SELECT RAISE(ABORT,'xile_sim_registry_immutable'); END;
CREATE TRIGGER IF NOT EXISTS xile_telecom_sim_event_no_update BEFORE UPDATE ON xile_telecom_carrier_sim_event
BEGIN SELECT RAISE(ABORT,'xile_sim_event_immutable'); END;
CREATE TRIGGER IF NOT EXISTS xile_telecom_sim_event_no_delete BEFORE DELETE ON xile_telecom_carrier_sim_event
BEGIN SELECT RAISE(ABORT,'xile_sim_event_immutable'); END;
CREATE TRIGGER IF NOT EXISTS xile_telecom_sim_event_guard BEFORE INSERT ON xile_telecom_carrier_sim_event
BEGIN
 SELECT RAISE(IGNORE) WHERE EXISTS(SELECT 1 FROM xile_telecom_carrier_sim_event WHERE actor_id=NEW.actor_id AND request_id=NEW.request_id);
 SELECT RAISE(ABORT,'xile_sim_request_used') WHERE EXISTS(SELECT 1 FROM xile_telecom_admin_credential_event WHERE actor_id=NEW.actor_id AND request_id=NEW.request_id);
 SELECT RAISE(ABORT,'xile_sim_target_mismatch') WHERE NOT EXISTS(
  SELECT 1 FROM player_uids WHERE user_id=NEW.target_id AND public_uid=NEW.public_uid);
 SELECT RAISE(ABORT,'xile_sim_legacy_carrier_unassigned')
 WHERE NOT EXISTS(SELECT 1 FROM xile_telecom_sim_registry WHERE user_id=NEW.target_id AND legacy_routing=1)
  AND EXISTS(SELECT 1 FROM xile_telecom_effective_profile WHERE user_id=NEW.target_id AND sim_at IS NOT NULL)
  AND NOT EXISTS(SELECT 1 FROM xile_telecom_carrier_choice WHERE user_id=NEW.target_id);
 SELECT RAISE(ABORT,'xile_sim_selected_not_active') WHERE NEW.action='revoke' AND NEW.issued_before=0;
 SELECT RAISE(ABORT,'xile_sim_state_changed') WHERE NEW.issued_before<>COALESCE(
  (SELECT active FROM xile_telecom_sim_status WHERE user_id=NEW.target_id AND carrier_id=NEW.carrier_id),
  EXISTS(SELECT 1 FROM xile_telecom_effective_profile p JOIN xile_telecom_carrier_choice c USING(user_id)
   WHERE p.user_id=NEW.target_id AND c.carrier_id=NEW.carrier_id AND p.sim_at IS NOT NULL AND NOT EXISTS(
    SELECT 1 FROM xile_telecom_sim_registry WHERE user_id=NEW.target_id AND legacy_routing=1)));
END;
CREATE TRIGGER IF NOT EXISTS xile_telecom_sim_event_apply AFTER INSERT ON xile_telecom_carrier_sim_event
BEGIN
 -- Adopt the already active G-UID once, by its saved existing preference.
 INSERT INTO xile_telecom_sim_registry(sim_id,user_id,carrier_id,phone_number,legacy_routing,assigned_at,source)
 SELECT 'SIM-'||lower(hex(randomblob(16))),NEW.target_id,c.carrier_id,'G-'||CAST(NEW.public_uid+100000 AS TEXT),1,NEW.decided_at,'legacy-selection-adoption'
 FROM xile_telecom_effective_profile p JOIN xile_telecom_carrier_choice c USING(user_id)
 WHERE p.user_id=NEW.target_id AND p.sim_at IS NOT NULL AND NOT EXISTS(
  SELECT 1 FROM xile_telecom_sim_registry WHERE user_id=NEW.target_id AND legacy_routing=1);
 -- Allocate the chosen carrier's one permanent address. The first live
 -- route keeps G-UID. Lettered secondary addresses cannot collide.
 INSERT INTO xile_telecom_sim_registry(sim_id,user_id,carrier_id,phone_number,legacy_routing,assigned_at,source)
 SELECT 'SIM-'||lower(hex(randomblob(16))),NEW.target_id,NEW.carrier_id,
   CASE WHEN EXISTS(SELECT 1 FROM xile_telecom_sim_registry WHERE user_id=NEW.target_id AND legacy_routing=1)
    THEN CASE NEW.carrier_id WHEN 'federal' THEN 'G-F-' WHEN 'huacheng' THEN 'G-H-' ELSE 'G-X-' END
    ELSE 'G-' END || CAST(NEW.public_uid+100000 AS TEXT),
   NOT EXISTS(SELECT 1 FROM xile_telecom_sim_registry WHERE user_id=NEW.target_id AND legacy_routing=1),NEW.decided_at,'owner-issue'
 WHERE NEW.action='issue' AND NOT EXISTS(SELECT 1 FROM xile_telecom_sim_registry WHERE user_id=NEW.target_id AND carrier_id=NEW.carrier_id);
 -- Mirror only the old G-UID route; secondary changes never touch it.
 INSERT INTO xile_telecom_admin_credential_event(actor_id,target_id,request_id,kind,action,reason,issued_before,decided_at)
 SELECT NEW.actor_id,NEW.target_id,NEW.request_id,'sim',NEW.action,NEW.reason,NEW.issued_before,NEW.decided_at
  WHERE EXISTS(SELECT 1 FROM xile_telecom_sim_registry WHERE user_id=NEW.target_id AND carrier_id=NEW.carrier_id AND legacy_routing=1);
END;
CREATE TRIGGER IF NOT EXISTS xile_telecom_sim_event_cross_kind BEFORE INSERT ON xile_telecom_admin_credential_event
WHEN NEW.kind='identity' AND EXISTS(SELECT 1 FROM xile_telecom_carrier_sim_event WHERE actor_id=NEW.actor_id AND request_id=NEW.request_id)
BEGIN SELECT RAISE(ABORT,'xile_sim_request_used'); END;
