-- Proposed additive FORMAL migration only. Not executed in production.
-- Consent registration only; no operation touches bank, housing, payroll or
-- society state. Old epoch/life memberships remain historical, never inherited.
-- Deliberately no foreign keys INTO existing users: account deletion is not
-- blocked by these new historical rows; the role view requires current users.
CREATE VIEW IF NOT EXISTS xile_household_verified_role_v1 AS
 WITH head AS (SELECT version,body FROM society_world WHERE singleton=1 AND version>0 AND json_valid(body)),
 epoch AS (SELECT request_id,world_ms,version FROM society_receipts WHERE actor='' AND delta=0 AND command='initial-national-world'
  AND ((request_id='national-initial-world.formal.v1' AND version=1) OR (request_id='national-initial-world.formal.v2' AND version=2))
  ORDER BY version DESC LIMIT 1)
 SELECT e.entity_id AS uid,json_extract(e.body,'$.cid') cid,json_extract(e.body,'$.generation') generation,
  epoch.request_id||':'||epoch.world_ms AS epoch,head.version revision
 FROM society_entities e CROSS JOIN head CROSS JOIN epoch
 WHERE json_extract(head.body,'$.format')=2 AND e.kind='people' AND e.revision<=head.version AND head.version>=epoch.version
  AND EXISTS(SELECT 1 FROM users u WHERE u.id=e.entity_id)
  AND json_valid(e.body) AND json_type(e.body,'$.cid')='text' AND length(json_extract(e.body,'$.cid')) BETWEEN 1 AND 128
  AND trim(json_extract(e.body,'$.cid'))=json_extract(e.body,'$.cid')
  AND json_type(e.body,'$.generation')='integer' AND json_extract(e.body,'$.generation')>=1
  AND coalesce(json_extract(e.body,'$.deceased'),0)<>1 AND coalesce(json_extract(e.body,'$.lifeStatus'),'')<>'deceased'
  AND coalesce(json_extract(e.body,'$.incident.stage'),'')<>'dead';

CREATE TABLE IF NOT EXISTS xile_household_group_v1(
 id TEXT PRIMARY KEY,epoch TEXT NOT NULL,owner_uid TEXT NOT NULL,
 owner_cid TEXT NOT NULL,owner_generation INTEGER NOT NULL CHECK(owner_generation>=1),
 revision INTEGER NOT NULL DEFAULT 1 CHECK(revision>=1),created_ms INTEGER NOT NULL CHECK(created_ms>=0),closed_ms INTEGER
) STRICT;
CREATE TABLE IF NOT EXISTS xile_household_member_v1(
 id TEXT PRIMARY KEY,group_id TEXT NOT NULL REFERENCES xile_household_group_v1(id),uid TEXT NOT NULL,cid TEXT NOT NULL,
 generation INTEGER NOT NULL CHECK(generation>=1),epoch TEXT NOT NULL,joined_ms INTEGER NOT NULL CHECK(joined_ms>=0),left_ms INTEGER
) STRICT;
CREATE UNIQUE INDEX IF NOT EXISTS xile_household_one_active_life_v1 ON xile_household_member_v1(uid,cid,generation,epoch) WHERE left_ms IS NULL;
CREATE INDEX IF NOT EXISTS xile_household_members_group_v1 ON xile_household_member_v1(group_id,left_ms);
CREATE TABLE IF NOT EXISTS xile_household_invite_v1(
 id TEXT PRIMARY KEY,group_id TEXT NOT NULL REFERENCES xile_household_group_v1(id),epoch TEXT NOT NULL,
 inviter_uid TEXT NOT NULL,inviter_cid TEXT NOT NULL,inviter_generation INTEGER NOT NULL,
 invitee_uid TEXT NOT NULL,invitee_cid TEXT NOT NULL,invitee_generation INTEGER NOT NULL,
 state TEXT NOT NULL DEFAULT 'pending' CHECK(state IN ('pending','accepted','declined','cancelled')),
 revision INTEGER NOT NULL DEFAULT 1 CHECK(revision>=1),created_ms INTEGER NOT NULL CHECK(created_ms>=0),updated_ms INTEGER NOT NULL,
 CHECK(inviter_uid<>invitee_uid)
) STRICT;
CREATE UNIQUE INDEX IF NOT EXISTS xile_household_single_pending_invite_v1 ON xile_household_invite_v1(group_id,invitee_uid,invitee_cid,invitee_generation,epoch) WHERE state='pending';
CREATE INDEX IF NOT EXISTS xile_household_inbox_v1 ON xile_household_invite_v1(invitee_uid,epoch,state,updated_ms);
CREATE TABLE IF NOT EXISTS xile_household_command_v1(
 id TEXT PRIMARY KEY,actor_uid TEXT NOT NULL,actor_cid TEXT NOT NULL,actor_generation INTEGER NOT NULL,
 epoch TEXT NOT NULL,request_id TEXT NOT NULL,kind TEXT NOT NULL CHECK(kind IN ('create','invite','accept','decline','cancel','leave','close')),
 subject TEXT,target_uid TEXT,target_cid TEXT,target_generation INTEGER,expected_revision INTEGER,
 payload TEXT NOT NULL CHECK(json_valid(payload)),created_ms INTEGER NOT NULL CHECK(created_ms>=0),
 UNIQUE(actor_uid,actor_cid,actor_generation,epoch,request_id)
) STRICT;

-- An INSERT into the append-only command table is the ONLY supported write
-- path. Every check and state change runs inside that single SQLite statement.
CREATE TRIGGER IF NOT EXISTS xile_household_command_guard_v1 BEFORE INSERT ON xile_household_command_v1 BEGIN
 SELECT RAISE(ABORT,'household-life-changed') WHERE NOT EXISTS(SELECT 1 FROM xile_household_verified_role_v1 r
  WHERE r.uid=NEW.actor_uid AND r.cid=NEW.actor_cid AND r.generation=NEW.actor_generation AND r.epoch=NEW.epoch);
 SELECT RAISE(ABORT,'household-already-member') WHERE NEW.kind='create' AND EXISTS(SELECT 1 FROM xile_household_member_v1 m
  WHERE m.uid=NEW.actor_uid AND m.cid=NEW.actor_cid AND m.generation=NEW.actor_generation AND m.epoch=NEW.epoch AND m.left_ms IS NULL);
 SELECT RAISE(ABORT,'household-not-current-owner') WHERE NEW.kind IN ('invite','close') AND NOT EXISTS(
  SELECT 1 FROM xile_household_group_v1 g WHERE g.id=NEW.subject AND g.epoch=NEW.epoch AND g.closed_ms IS NULL
   AND g.owner_uid=NEW.actor_uid AND g.owner_cid=NEW.actor_cid AND g.owner_generation=NEW.actor_generation AND g.revision=NEW.expected_revision);
 SELECT RAISE(ABORT,'household-target-unavailable') WHERE NEW.kind='invite' AND (
  NEW.target_uid IS NULL OR NEW.target_uid=NEW.actor_uid OR NOT EXISTS(SELECT 1 FROM xile_household_verified_role_v1 r
  WHERE r.uid=NEW.target_uid AND r.cid=NEW.target_cid AND r.generation=NEW.target_generation AND r.epoch=NEW.epoch));
 SELECT RAISE(ABORT,'household-already-member') WHERE NEW.kind='invite' AND EXISTS(SELECT 1 FROM xile_household_member_v1 m
  WHERE m.uid=NEW.target_uid AND m.cid=NEW.target_cid AND m.generation=NEW.target_generation AND m.epoch=NEW.epoch AND m.left_ms IS NULL);
 -- Pending request and effective active member count have a technical bound.
 SELECT RAISE(ABORT,'household-capacity') WHERE NEW.kind='invite' AND
  ((SELECT count(*) FROM xile_household_invite_v1 WHERE group_id=NEW.subject AND epoch=NEW.epoch AND state='pending')>=64
   OR (SELECT count(*) FROM xile_household_member_v1 m JOIN xile_household_verified_role_v1 r ON r.uid=m.uid AND r.cid=m.cid AND r.generation=m.generation AND r.epoch=m.epoch WHERE m.group_id=NEW.subject AND m.left_ms IS NULL)>=64);
 SELECT RAISE(ABORT,'household-invite-unavailable') WHERE NEW.kind IN ('accept','decline','cancel') AND NOT EXISTS(
  SELECT 1 FROM xile_household_invite_v1 i JOIN xile_household_group_v1 g ON g.id=i.group_id
  WHERE i.id=NEW.subject AND i.epoch=NEW.epoch AND i.state='pending' AND i.revision=NEW.expected_revision AND g.closed_ms IS NULL
   AND ((NEW.kind='cancel' AND i.inviter_uid=NEW.actor_uid AND i.inviter_cid=NEW.actor_cid AND i.inviter_generation=NEW.actor_generation
      AND g.owner_uid=NEW.actor_uid AND g.owner_cid=NEW.actor_cid AND g.owner_generation=NEW.actor_generation)
    OR (NEW.kind IN ('accept','decline') AND i.invitee_uid=NEW.actor_uid AND i.invitee_cid=NEW.actor_cid AND i.invitee_generation=NEW.actor_generation)));
 SELECT RAISE(ABORT,'household-owner-life-changed') WHERE NEW.kind='accept' AND NOT EXISTS(
  SELECT 1 FROM xile_household_invite_v1 i JOIN xile_household_group_v1 g ON g.id=i.group_id JOIN xile_household_verified_role_v1 r
   ON r.uid=g.owner_uid AND r.cid=g.owner_cid AND r.generation=g.owner_generation AND r.epoch=g.epoch WHERE i.id=NEW.subject);
 SELECT RAISE(ABORT,'household-already-member') WHERE NEW.kind='accept' AND EXISTS(
  SELECT 1 FROM xile_household_member_v1 m WHERE m.uid=NEW.actor_uid AND m.cid=NEW.actor_cid AND m.generation=NEW.actor_generation
   AND m.epoch=NEW.epoch AND m.left_ms IS NULL);
 SELECT RAISE(ABORT,'household-capacity') WHERE NEW.kind='accept' AND
  (SELECT count(*) FROM xile_household_member_v1 m JOIN xile_household_invite_v1 i ON i.group_id=m.group_id JOIN xile_household_verified_role_v1 r ON r.uid=m.uid AND r.cid=m.cid AND r.generation=m.generation AND r.epoch=m.epoch WHERE i.id=NEW.subject AND m.left_ms IS NULL)>=64;
 SELECT RAISE(ABORT,'household-not-current-member') WHERE NEW.kind='leave' AND NOT EXISTS(
  SELECT 1 FROM xile_household_member_v1 m JOIN xile_household_group_v1 g ON g.id=m.group_id
  WHERE m.group_id=NEW.subject AND m.uid=NEW.actor_uid AND m.cid=NEW.actor_cid AND m.generation=NEW.actor_generation
   AND m.epoch=NEW.epoch AND m.left_ms IS NULL AND g.closed_ms IS NULL AND g.revision=NEW.expected_revision
   AND (g.owner_uid<>NEW.actor_uid OR g.owner_cid<>NEW.actor_cid OR g.owner_generation<>NEW.actor_generation));
 SELECT RAISE(ABORT,'household-close-not-empty') WHERE NEW.kind='close' AND EXISTS(
  SELECT 1 FROM xile_household_member_v1 m JOIN xile_household_verified_role_v1 r ON r.uid=m.uid AND r.cid=m.cid AND r.generation=m.generation AND r.epoch=m.epoch
   WHERE m.group_id=NEW.subject AND m.left_ms IS NULL AND m.uid<>NEW.actor_uid);
END;

CREATE TRIGGER IF NOT EXISTS xile_household_command_apply_v1 AFTER INSERT ON xile_household_command_v1 BEGIN
 INSERT INTO xile_household_group_v1(id,epoch,owner_uid,owner_cid,owner_generation,created_ms)
  SELECT NEW.id,NEW.epoch,NEW.actor_uid,NEW.actor_cid,NEW.actor_generation,NEW.created_ms WHERE NEW.kind='create';
 INSERT INTO xile_household_member_v1(id,group_id,uid,cid,generation,epoch,joined_ms)
  SELECT NEW.id,NEW.id,NEW.actor_uid,NEW.actor_cid,NEW.actor_generation,NEW.epoch,NEW.created_ms WHERE NEW.kind='create';
 INSERT INTO xile_household_invite_v1(id,group_id,epoch,inviter_uid,inviter_cid,inviter_generation,invitee_uid,invitee_cid,invitee_generation,created_ms,updated_ms)
  SELECT NEW.id,NEW.subject,NEW.epoch,NEW.actor_uid,NEW.actor_cid,NEW.actor_generation,NEW.target_uid,NEW.target_cid,NEW.target_generation,NEW.created_ms,NEW.created_ms
  WHERE NEW.kind='invite';
 INSERT INTO xile_household_member_v1(id,group_id,uid,cid,generation,epoch,joined_ms)
  SELECT NEW.id,i.group_id,NEW.actor_uid,NEW.actor_cid,NEW.actor_generation,NEW.epoch,NEW.created_ms FROM xile_household_invite_v1 i
  WHERE NEW.kind='accept' AND i.id=NEW.subject;
 UPDATE xile_household_invite_v1 SET state=CASE NEW.kind WHEN 'accept' THEN 'accepted' WHEN 'decline' THEN 'declined' ELSE 'cancelled' END,
  revision=revision+1,updated_ms=NEW.created_ms WHERE NEW.kind IN ('accept','decline','cancel') AND id=NEW.subject;
 UPDATE xile_household_invite_v1 SET state='cancelled',revision=revision+1,updated_ms=NEW.created_ms
  WHERE NEW.kind='close' AND group_id=NEW.subject AND state='pending';
 UPDATE xile_household_member_v1 SET left_ms=NEW.created_ms WHERE NEW.kind='leave' AND group_id=NEW.subject
  AND uid=NEW.actor_uid AND cid=NEW.actor_cid AND generation=NEW.actor_generation AND epoch=NEW.epoch AND left_ms IS NULL;
 UPDATE xile_household_member_v1 SET left_ms=NEW.created_ms WHERE NEW.kind='close' AND group_id=NEW.subject AND left_ms IS NULL;
 UPDATE xile_household_group_v1 SET revision=revision+1,closed_ms=CASE WHEN NEW.kind='close' THEN NEW.created_ms ELSE closed_ms END
  WHERE (NEW.kind IN ('invite','leave','close') AND id=NEW.subject)
    OR(NEW.kind IN ('accept','decline','cancel') AND id=(SELECT group_id FROM xile_household_invite_v1 WHERE id=NEW.subject));
END;

-- History remains append-only through the supported registry.
CREATE TRIGGER IF NOT EXISTS xile_household_command_immutable_update_v1 BEFORE UPDATE ON xile_household_command_v1 BEGIN
 SELECT RAISE(ABORT,'household-command-immutable');
END;
CREATE TRIGGER IF NOT EXISTS xile_household_command_immutable_delete_v1 BEFORE DELETE ON xile_household_command_v1 BEGIN
 SELECT RAISE(ABORT,'household-command-immutable');
END;
