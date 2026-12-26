-- Fresh private nonplayer field trial only. No ALTER, production binding or
-- additional identity, money, payroll or time source. The populated route is
-- a one-time survey by the shared pilot pathfinder.
CREATE TABLE pop_pilot_safety_field(
  epoch TEXT PRIMARY KEY REFERENCES pop_pilot_duty_head(epoch_id),
  role_key TEXT NOT NULL CHECK(role_key IN ('extra:traffic-officer','extra:security-guard','extra:fire-inspector')),
  survey TEXT NOT NULL CHECK(json_valid(survey) AND length(survey)<100000),
  body TEXT NOT NULL CHECK(json_valid(body) AND length(body)<160000),
  revision INTEGER NOT NULL DEFAULT 0 CHECK(revision >= 0),
  request_id TEXT, attendance_id TEXT, op TEXT,
  elapsed INTEGER NOT NULL DEFAULT 0 CHECK(elapsed IN (0,8000,60000,120000))
);
CREATE TABLE pop_pilot_safety_field_log(
  epoch TEXT NOT NULL REFERENCES pop_pilot_duty_head(epoch_id), seq INTEGER NOT NULL,
  request_id TEXT NOT NULL, op TEXT NOT NULL, attendance_id TEXT NOT NULL,
  from_stage TEXT NOT NULL, to_stage TEXT NOT NULL, scene_rev INTEGER NOT NULL,
  world_ms INTEGER NOT NULL, motion_ms INTEGER NOT NULL, visitor INTEGER NOT NULL,
  room TEXT, x REAL, y REAL, doors INTEGER, walked REAL, wait_ms INTEGER,
  stock INTEGER NOT NULL CHECK(stock IN (0,1)), service_ref TEXT,
  PRIMARY KEY(epoch,request_id), UNIQUE(epoch,seq), UNIQUE(epoch,service_ref)
);
CREATE UNIQUE INDEX pop_pilot_safety_field_once
  ON pop_pilot_safety_field_log(epoch,op) WHERE op NOT IN ('walk-field','walk-visitor');

-- Called only under a CAS of the private marker, current appointment, scene,
-- duty clock, stock and event state. The durable log and service are atomic.
CREATE TRIGGER pop_pilot_safety_field_apply AFTER UPDATE ON pop_pilot_safety_field BEGIN
  SELECT CASE WHEN NEW.epoch<>OLD.epoch OR NEW.role_key<>OLD.role_key OR NEW.survey<>OLD.survey
    OR NEW.revision<>OLD.revision+1 OR NEW.epoch<>'synthetic.pop.safety.field.city1.v1'
    OR json_extract(NEW.body,'$.supplied') IS NOT json_extract(OLD.body,'$.supplied')
    OR (SELECT count(*) FROM pop_pilot_meta)<>1
    OR NOT EXISTS(SELECT 1 FROM pop_pilot_meta WHERE epoch=NEW.epoch
      AND pilot_id='trial-field-city1' AND mode='isolated-nonplayer-v1')
    OR EXISTS(SELECT 1 FROM sqlite_master WHERE type IN ('table','view','trigger')
      AND name NOT GLOB 'sqlite_*'
      AND NOT (type='table' AND name='_cf_KV' AND replace(replace(sql,char(10),''),' ','')=
        'CREATETABLE_cf_KV(keyTEXTPRIMARYKEY,valueBLOB)WITHOUTROWID')
      AND name NOT IN ('_cf_METADATA','d1_migrations','pop_pilot_meta')
      AND name NOT GLOB 'pop_pilot_identity_*' AND name NOT GLOB 'pop_pilot_economy_*'
      AND name NOT GLOB 'pop_pilot_scene_*' AND name NOT GLOB 'pop_pilot_duty_*'
      AND name NOT GLOB 'pop_pilot_safety_field*')
    THEN RAISE(ABORT,'field authority changed') END;

  -- Civic attendance comes directly from the occupation scene. The fire
  -- post is a separate branch. Its arrival proof must survive an early
  -- wait at the desk (which may only increment the scene sequence).
  INSERT INTO pop_pilot_duty_binding
    SELECT NEW.epoch,m.actor_index,m.local_id,m.cid,m.generation,m.identity_rev,
      json_extract(m.body,'$.assignmentId'),json_extract(m.body,'$.assignmentRevision'),
      json_extract(m.body,'$.employerId'),json_extract(m.body,'$.employerRevision'),
      NEW.role_key,0,'authorized-local-placement'
    FROM pop_pilot_scene_receipts m JOIN pop_pilot_scene_state v
      USING(pilot_id,epoch,local_id,actor_index,cid,generation)
      JOIN pop_pilot_identity_attested a USING(pilot_id,epoch,local_id,actor_index,cid,generation)
    WHERE NEW.op='check-in' AND NEW.role_key='extra:fire-inspector' AND m.epoch=NEW.epoch
      AND m.op='advance-commute' AND m.request_id=json_extract(v.body,'$.lastReceipt')
      AND json_remove(m.body,'$.seq')=json_remove(v.body,'$.seq')
      AND m.identity_rev=a.revision AND json_extract(m.body,'$.phase')='arrived'
      AND json_extract(m.body,'$.room')='post-1-2:1' AND json_extract(m.body,'$.crossedDoors')=2
      AND json_extract(m.body,'$.position[0]')=420 AND json_extract(m.body,'$.position[1]')=250
      AND json_extract(m.body,'$.walked')>0 AND json_extract(m.body,'$.roleKey')=NEW.role_key
      AND json_extract(m.body,'$.employerId')='pilot:trial-field-city1:inspection';
  INSERT INTO pop_pilot_duty_receipt
    SELECT NEW.epoch,NEW.request_id,b.actor_index,b.cid,b.generation,b.assignment_id,b.assignment_rev,
      b.employer_id,b.employer_rev,b.role_key,h.world_ms,'checkin','desk:post-1-2:1',
      'desk:'||NEW.request_id,h.world_ms
    FROM pop_pilot_duty_binding b JOIN pop_pilot_duty_head h USING(epoch_id)
    WHERE NEW.op='check-in' AND b.epoch_id=NEW.epoch AND b.role_key='extra:fire-inspector'
      AND h.world_ms%86400000=0 AND NEW.request_id=NEW.attendance_id;

  SELECT CASE WHEN NOT EXISTS(
    SELECT 1 FROM pop_pilot_duty_receipt r JOIN pop_pilot_duty_binding b
      USING(epoch_id,actor_index,cid,generation,assignment_id,assignment_rev,employer_id,employer_rev,role_key)
      JOIN pop_pilot_identity_attested a ON a.epoch=b.epoch_id AND a.local_id=b.actor_id
        AND a.cid=b.cid AND a.generation=b.generation AND a.revision=b.identity_rev
      JOIN pop_pilot_duty_head h USING(epoch_id)
    WHERE r.epoch_id=NEW.epoch AND r.role_key=NEW.role_key AND r.request_id=NEW.attendance_id
      AND r.kind='checkin' AND r.performed_at<=h.world_ms AND h.world_ms+NEW.elapsed<r.shift_start+14400000
      AND b.origin='authorized-local-placement' AND b.shift_group=0)
    THEN RAISE(ABORT,'verified field attendance required') END;
  SELECT CASE WHEN NEW.op='sign-return' AND (
      json_extract(OLD.body,'$.stage') IS NOT 'reception' OR json_extract(NEW.body,'$.stage') IS NOT 'done'
      OR json_extract(NEW.body,'$.unit.position[0]') IS NOT 420
      OR json_extract(NEW.body,'$.unit.position[1]') IS NOT 250
      OR json_extract(NEW.body,'$.unit.phase') IS NOT 'arrived'
      OR json_extract(NEW.body,'$.unit.room') IS NOT CASE NEW.role_key
        WHEN 'extra:fire-inspector' THEN 'post-1-2:1' ELSE 'district-1-1:1' END
      OR json_extract(NEW.body,'$.unit.crossedDoors') IS NOT CASE NEW.role_key
        WHEN 'extra:fire-inspector' THEN 4 ELSE 2 END
      OR json_extract(NEW.body,'$.available') IS NOT 1
      OR json_extract(NEW.body,'$.service.payable') IS NOT 0
      OR json_extract(NEW.body,'$.service.completedShift') IS NOT 0
      OR json_extract(NEW.body,'$.service.service') IS NOT CASE NEW.role_key
        WHEN 'extra:fire-inspector' THEN 'fire-inspection'
        WHEN 'extra:traffic-officer' THEN 'traffic-control' ELSE 'lost-property-return' END
      OR json_extract(NEW.body,'$.service.performedAt') IS NOT json_extract(OLD.body,'$.event.performedAt')
      OR json_extract(NEW.body,'$.event.returnedAt') IS NOT
        (SELECT world_ms FROM pop_pilot_duty_head WHERE epoch_id=NEW.epoch))
    THEN RAISE(ABORT,'field return not proven') END;
  INSERT INTO pop_pilot_duty_receipt
    SELECT NEW.epoch,'field:'||NEW.request_id,actor_index,cid,generation,assignment_id,
      assignment_rev,employer_id,employer_rev,role_key,shift_start,'service',
      json_extract(NEW.body,'$.service.reference'),'scene:'||NEW.request_id,
      json_extract(NEW.body,'$.service.performedAt')
    FROM pop_pilot_duty_receipt WHERE epoch_id=NEW.epoch AND kind='checkin'
      AND request_id=NEW.attendance_id AND NEW.op='sign-return';
  INSERT INTO pop_pilot_safety_field_log
    SELECT NEW.epoch,NEW.revision,NEW.request_id,NEW.op,NEW.attendance_id,
      json_extract(OLD.body,'$.stage'),json_extract(NEW.body,'$.stage'),
      scene_rev+1,world_ms+NEW.elapsed,motion_ms+NEW.elapsed,NEW.op='walk-visitor',
      json_extract(person,'$.room'),json_extract(person,'$.position[0]'),json_extract(person,'$.position[1]'),
      json_extract(person,'$.crossedDoors'),json_extract(person,'$.walked'),json_extract(person,'$.waitMs'),
      json_extract(NEW.body,'$.available'),json_extract(NEW.body,'$.service.reference')
    FROM (SELECT *,json_extract(NEW.body,CASE WHEN NEW.op='walk-visitor' THEN '$.visitor' ELSE '$.unit' END)
      AS person FROM pop_pilot_duty_head WHERE epoch_id=NEW.epoch);
  UPDATE pop_pilot_duty_head SET world_version=world_version+1,scene_rev=scene_rev+1,
    world_ms=world_ms+NEW.elapsed,motion_ms=motion_ms+NEW.elapsed WHERE epoch_id=NEW.epoch;
END;
