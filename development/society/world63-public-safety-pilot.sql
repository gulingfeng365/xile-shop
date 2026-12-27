-- NEW dedicated synthetic nonplayer D1 only. Requires the common pilot
-- marker, identity, economy, duty and scene schema. No production migration.
-- Keep one bounded movement snapshot. History holds compact event receipts,
-- not copies of entire routes or identities.
CREATE TABLE pop_pilot_safety_state(
  epoch TEXT PRIMARY KEY REFERENCES pop_pilot_duty_head(epoch_id),
  revision INTEGER NOT NULL DEFAULT 0 CHECK(revision >= 0),
  body TEXT NOT NULL CHECK(json_valid(body) AND length(body) <= 160000),
  request_id TEXT, op TEXT, elapsed INTEGER NOT NULL DEFAULT 0,
  attendance_id TEXT,
  CHECK(elapsed IN (0,8000,60000,120000))
);
CREATE TABLE pop_pilot_safety_actions(
  epoch TEXT NOT NULL REFERENCES pop_pilot_duty_head(epoch_id),
  request_id TEXT NOT NULL,
  seq INTEGER NOT NULL,
  op TEXT NOT NULL,
  from_stage TEXT NOT NULL, to_stage TEXT NOT NULL,
  call_number INTEGER, attendance_id TEXT,
  world_ms INTEGER NOT NULL, motion_ms INTEGER NOT NULL, scene_rev INTEGER NOT NULL,
  room TEXT, x REAL, y REAL, door_count INTEGER, walked REAL, wait_ms INTEGER,
  service_ref TEXT,
  PRIMARY KEY(epoch, request_id), UNIQUE(epoch, seq), UNIQUE(epoch, service_ref)
);
CREATE UNIQUE INDEX pop_pilot_safety_one_dispatch
 ON pop_pilot_safety_actions(epoch, call_number) WHERE op='dispatch-call';
CREATE UNIQUE INDEX pop_pilot_safety_one_crew
 ON pop_pilot_safety_actions(epoch, call_number) WHERE op='crew-dispatch';
CREATE UNIQUE INDEX pop_pilot_safety_one_kit
 ON pop_pilot_safety_actions(epoch, call_number) WHERE op='crew-issue';
CREATE UNIQUE INDEX pop_pilot_safety_one_close
 ON pop_pilot_safety_actions(epoch, call_number) WHERE op='resolve-call';

-- A single UPDATE ... WHERE revision=? and exact authority snapshot is the
-- CAS. Receipt, clock and optional occupation service are in the same write.
CREATE TRIGGER pop_pilot_safety_step AFTER UPDATE ON pop_pilot_safety_state BEGIN
  SELECT CASE WHEN NEW.epoch <> OLD.epoch OR NEW.revision <> OLD.revision + 1
    OR NEW.epoch <> 'synthetic.pop.safety.city1.v1'
    OR (SELECT count(*) FROM pop_pilot_meta) <> 1
    OR NOT EXISTS(SELECT 1 FROM pop_pilot_meta WHERE epoch=NEW.epoch
      AND pilot_id='trial-safety-city1' AND mode='isolated-nonplayer-v1')
    OR EXISTS(SELECT 1 FROM sqlite_master WHERE type IN ('table','view','trigger')
      AND name NOT GLOB 'sqlite_*' AND NOT (type='table' AND name='_cf_KV' AND replace(replace(sql,char(10),''),' ','')='CREATETABLE_cf_KV(keyTEXTPRIMARYKEY,valueBLOB)WITHOUTROWID') AND name NOT IN ('_cf_METADATA','d1_migrations','pop_pilot_meta')
      AND name NOT GLOB 'pop_pilot_identity_*' AND name NOT GLOB 'pop_pilot_economy_*'
      AND name NOT GLOB 'pop_pilot_scene_*' AND name NOT GLOB 'pop_pilot_duty_*'
      AND name NOT GLOB 'pop_pilot_safety_*')
    THEN RAISE(ABORT,'private safety pilot required') END;
  SELECT CASE WHEN NEW.op NOT IN ('reporter-walk','call-help','call-property','call-hazard','call-fire','call-flood')
    AND NOT EXISTS(SELECT 1 FROM pop_pilot_duty_receipt r
      JOIN pop_pilot_duty_binding b ON b.epoch_id=r.epoch_id AND b.actor_index=r.actor_index
        AND b.cid=r.cid AND b.generation=r.generation AND b.assignment_id=r.assignment_id
        AND b.assignment_rev=r.assignment_rev AND b.employer_id=r.employer_id
        AND b.employer_rev=r.employer_rev AND b.role_key=r.role_key
      JOIN pop_pilot_identity_attested i ON i.epoch=b.epoch_id AND i.local_id=b.actor_id
        AND i.cid=b.cid AND i.generation=b.generation AND i.revision=b.identity_rev
      JOIN pop_pilot_duty_head h ON h.epoch_id=r.epoch_id
      WHERE r.epoch_id=NEW.epoch AND r.request_id=NEW.attendance_id AND r.kind='checkin'
        AND r.performed_at<=h.world_ms AND r.shift_start+14400000>h.world_ms+NEW.elapsed
        AND r.role_key='base:0' AND r.employer_id='pilot:trial-safety-city1:police')
    THEN RAISE(ABORT,'safety attendance missing') END;
  SELECT CASE WHEN NEW.op='resolve-call' AND (
      json_extract(OLD.body,'$.stage') IS NOT 'assisted'
      OR json_extract(NEW.body,'$.stage') IS NOT 'closed'
      OR json_extract(NEW.body,'$.unit.room') IS NOT 'street'
      OR json_extract(NEW.body,'$.service.verified.ok') IS NOT 1
      OR json_extract(NEW.body,'$.service.verified.service') IS NOT 'police-case'
      OR json_extract(NEW.body,'$.service.verified.phase') IS NOT 'completed'
      OR json_extract(NEW.body,'$.service.verified.payable') IS NOT 0
      OR json_extract(NEW.body,'$.service.verified.performedAt') IS NOT
        (SELECT world_ms FROM pop_pilot_duty_head WHERE epoch_id=NEW.epoch)
      OR json_extract(NEW.body,'$.call.dispatch.actorScope[1]') IS NOT
        (SELECT cid FROM pop_pilot_duty_receipt WHERE epoch_id=NEW.epoch AND request_id=NEW.attendance_id))
    THEN RAISE(ABORT,'safety service not proven') END;
  -- The regular pilot desk reader accepts civic addresses only. Verify the
  -- distinct branch post against the same attested actor, appointment, scene
  -- and shift. This trigger never creates an assignment or a paid shift.
  INSERT INTO pop_pilot_duty_binding
    SELECT NEW.epoch, m.actor_index, m.local_id, m.cid, m.generation, m.identity_rev,
      json_extract(m.body,'$.assignmentId'), json_extract(m.body,'$.assignmentRevision'),
      json_extract(m.body,'$.employerId'), json_extract(m.body,'$.employerRevision'),
      json_extract(m.body,'$.roleKey'), 0, 'authorized-local-placement'
    FROM pop_pilot_scene_receipts m JOIN pop_pilot_scene_state v
      USING(pilot_id,epoch,local_id,actor_index,cid,generation)
      JOIN pop_pilot_identity_attested a USING(pilot_id,epoch,local_id,actor_index,cid,generation)
    WHERE NEW.op='crew-check-in' AND m.epoch=NEW.epoch AND m.op='advance-commute' AND m.body=v.body
      AND m.identity_rev=a.revision AND m.request_id=json_extract(NEW.body,'$.response.duty.arrivalReceipt')
      AND json_extract(m.body,'$.room')='post-1-2:1' AND json_extract(m.body,'$.phase')='arrived'
      AND json_extract(m.body,'$.position[0]')=420 AND json_extract(m.body,'$.position[1]')=250
      AND json_extract(m.body,'$.walked')>0 AND json_extract(m.body,'$.crossedDoors')=2
      AND json_extract(m.body,'$.employerId')='pilot:trial-safety-city1:fire'
      AND json_extract(m.body,'$.roleKey') IN ('extra:firefighter','extra:rescue-worker');
  INSERT INTO pop_pilot_duty_receipt
    SELECT NEW.epoch,NEW.request_id,b.actor_index,b.cid,b.generation,b.assignment_id,b.assignment_rev,
      b.employer_id,b.employer_rev,b.role_key,json_extract(NEW.body,'$.response.duty.shiftStart'),
      'checkin','desk:post-1-2:1','desk:'||NEW.request_id,h.world_ms
    FROM pop_pilot_duty_binding b JOIN pop_pilot_duty_head h USING(epoch_id)
    WHERE NEW.op='crew-check-in' AND b.epoch_id=NEW.epoch
      AND b.employer_id='pilot:trial-safety-city1:fire'
      AND h.world_ms=json_extract(NEW.body,'$.response.duty.checkedInAt');
  SELECT CASE WHEN NEW.op LIKE 'crew-%' AND (
    json_extract(OLD.body,'$.stage') IS NOT 'arrived'
    OR json_extract(NEW.body,'$.response.incident.number') IS NOT json_extract(OLD.body,'$.call.number')
    OR json_extract(NEW.body,'$.response.incident.kind') IS NOT json_extract(OLD.body,'$.call.emergency')
    OR NOT EXISTS(SELECT 1 FROM pop_pilot_duty_receipt r
      JOIN pop_pilot_duty_binding b USING(epoch_id,actor_index,cid,generation,assignment_id,assignment_rev,
        employer_id,employer_rev,role_key)
      JOIN pop_pilot_identity_attested a ON a.epoch=b.epoch_id AND b.actor_id=a.local_id
        AND a.cid=b.cid AND a.generation=b.generation AND a.revision=b.identity_rev
      JOIN pop_pilot_duty_head h ON h.epoch_id=r.epoch_id
      WHERE r.kind='checkin' AND r.epoch_id=NEW.epoch AND r.employer_id='pilot:trial-safety-city1:fire'
        AND r.request_id=json_extract(NEW.body,'$.response.duty.requestId')
        AND r.role_key=json_extract(NEW.body,'$.response.roleKey') AND r.performed_at<=h.world_ms
        AND h.world_ms+NEW.elapsed<r.shift_start+14400000))
    THEN RAISE(ABORT,'crew attendance missing') END;
  SELECT CASE WHEN NEW.op='crew-complete' AND (
    json_extract(OLD.body,'$.response.stage') IS NOT 'assisting'
    OR json_extract(NEW.body,'$.response.stage') IS NOT 'served'
    OR json_extract(NEW.body,'$.response.unit.room') IS NOT 'street'
    OR json_extract(NEW.body,'$.response.service.service') IS NOT 'fire-rescue'
    OR json_extract(NEW.body,'$.response.service.payable') IS NOT 0
    OR json_extract(NEW.body,'$.response.service.performedAt') IS NOT
      (SELECT world_ms FROM pop_pilot_duty_head WHERE epoch_id=NEW.epoch))
    THEN RAISE(ABORT,'crew service not proven') END;
  INSERT INTO pop_pilot_duty_receipt
    SELECT NEW.epoch,'response:'||NEW.request_id,actor_index,cid,generation,assignment_id,
      assignment_rev,employer_id,employer_rev,role_key,shift_start,'service',
      json_extract(NEW.body,'$.response.incident.reference'),'scene:'||NEW.request_id,
      json_extract(NEW.body,'$.response.service.performedAt')
    FROM pop_pilot_duty_receipt WHERE epoch_id=NEW.epoch AND kind='checkin'
      AND request_id=json_extract(NEW.body,'$.response.duty.requestId') AND NEW.op='crew-complete';
  INSERT INTO pop_pilot_safety_actions
    SELECT NEW.epoch, NEW.request_id, NEW.revision, NEW.op,
      json_extract(OLD.body,'$.stage'), json_extract(NEW.body,'$.stage'),
      CASE WHEN NEW.op LIKE 'call-%' OR NEW.op IN ('review-call','dispatch-call')
        OR json_extract(NEW.body,'$.mission')='call' THEN json_extract(NEW.body,'$.call.number') END,
      CASE WHEN NEW.op LIKE 'crew-%' THEN json_extract(NEW.body,'$.response.duty.requestId')
        ELSE NEW.attendance_id END,
      world_ms+NEW.elapsed, motion_ms+NEW.elapsed, scene_rev+1,
      json_extract(unit,'$.room'), json_extract(unit,'$.position[0]'), json_extract(unit,'$.position[1]'),
      json_extract(unit,'$.crossedDoors'), json_extract(unit,'$.walked'), json_extract(unit,'$.waitMs'),
      CASE WHEN NEW.op='resolve-call' THEN json_extract(NEW.body,'$.service.reference')
        WHEN NEW.op='crew-complete' THEN json_extract(NEW.body,'$.response.incident.reference') END
    FROM (SELECT *, json_extract(NEW.body,CASE WHEN NEW.op LIKE 'crew-%' THEN '$.response.unit'
      ELSE '$.unit' END) AS unit FROM pop_pilot_duty_head WHERE epoch_id=NEW.epoch);
  INSERT INTO pop_pilot_duty_receipt
    SELECT NEW.epoch,'safety:'||NEW.request_id,actor_index,cid,generation,assignment_id,
      assignment_rev,employer_id,employer_rev,role_key,shift_start,'service',
      json_extract(NEW.body,'$.service.reference'),'scene:'||NEW.request_id,
      json_extract(NEW.body,'$.service.verified.performedAt')
    FROM pop_pilot_duty_receipt WHERE epoch_id=NEW.epoch AND request_id=NEW.attendance_id
      AND kind='checkin' AND NEW.op='resolve-call';
  UPDATE pop_pilot_duty_head SET world_version=world_version+1, scene_rev=scene_rev+1,
    world_ms=world_ms+NEW.elapsed, motion_ms=motion_ms+NEW.elapsed WHERE epoch_id=NEW.epoch;
END;
