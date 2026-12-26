-- Fresh, isolated multirole pilot only. No migration or new clock.
CREATE TABLE pop_pilot_safety_shifts(
  epoch TEXT PRIMARY KEY REFERENCES pop_pilot_duty_head(epoch_id),
  revision INTEGER NOT NULL DEFAULT 0 CHECK(revision>=0),
  body TEXT NOT NULL CHECK(json_valid(body) AND length(body)<160000),
  request_id TEXT, op TEXT, actor_index INTEGER, attendance_id TEXT,
  elapsed INTEGER NOT NULL DEFAULT 0 CHECK(elapsed BETWEEN 0 AND 600000),
  service_ref TEXT, position TEXT CHECK(position IS NULL OR json_valid(position))
);
CREATE TABLE pop_pilot_safety_shift_actions(
  epoch TEXT NOT NULL REFERENCES pop_pilot_duty_head(epoch_id),
  seq INTEGER NOT NULL, request_id TEXT NOT NULL, op TEXT NOT NULL, team INTEGER NOT NULL,
  actor_index INTEGER, attendance_id TEXT, call_number INTEGER, service_ref TEXT,
  world_ms INTEGER NOT NULL, motion_ms INTEGER NOT NULL, stage TEXT NOT NULL,
  room TEXT, x REAL, y REAL, walked REAL, doors INTEGER,
  PRIMARY KEY(epoch,request_id), UNIQUE(epoch,seq), UNIQUE(epoch,service_ref)
);
CREATE UNIQUE INDEX pop_pilot_safety_shift_once ON pop_pilot_safety_shift_actions(epoch,op,call_number)
  WHERE op IN ('intake-call','relay-call','dispatch-call','resolve-call');
CREATE UNIQUE INDEX pop_pilot_safety_shift_handover ON pop_pilot_safety_shift_actions(epoch,op)
  WHERE op IN ('offer-handover','accept-handover');
CREATE TRIGGER pop_pilot_safety_shift_step AFTER UPDATE ON pop_pilot_safety_shifts BEGIN
  SELECT CASE WHEN OLD.revision+1<>NEW.revision OR OLD.epoch<>NEW.epoch
    OR NEW.epoch<>'synthetic.pop.safety.shifts.city1.v2'
    OR (SELECT count(*) FROM pop_pilot_meta)<>1
    OR NOT EXISTS(SELECT 1 FROM pop_pilot_meta m JOIN pop_pilot_scene_v2_config c USING(pilot_id,epoch)
      WHERE m.pilot_id='trial-shifts-city1' AND m.epoch=NEW.epoch AND m.mode='isolated-nonplayer-v1'
      AND c.employer_id='pilot:trial-shifts-city1:police' AND c.version='private-pop-scene-multirole-v2'
      AND c.capacity=4)
    THEN RAISE(ABORT,'missing independent shift authority') END;
  SELECT CASE WHEN NEW.op NOT IN ('reporter-walk','call-help','call-property','call-hazard')
    AND NOT (NEW.op IN ('command-visit','command-home','command-alert') AND NEW.actor_index IS NULL
      AND coalesce(json_extract(OLD.body,'$.combined.phase'),'') IN ('visit','home','alert')
      AND EXISTS(SELECT 1 FROM sqlite_master WHERE type='trigger' AND name='pop_pilot_safety_shift_command_gate'))
    AND NOT (NEW.op IN ('call-fire','call-flood') AND NEW.actor_index IS NULL
      AND coalesce(json_extract(OLD.body,'$.combined.phase'),'')='emergency'
      AND EXISTS(SELECT 1 FROM sqlite_master WHERE type='trigger' AND name='pop_pilot_safety_shift_joint_gate'))
    AND NOT EXISTS(SELECT 1 FROM pop_pilot_duty_receipt r
      JOIN pop_pilot_duty_binding b USING(epoch_id,actor_index,cid,generation,assignment_id,
        assignment_rev,employer_id,employer_rev,role_key)
      JOIN pop_pilot_identity_attested i ON i.epoch=b.epoch_id AND i.local_id=b.actor_id AND i.cid=b.cid
        AND i.generation=b.generation AND i.revision=b.identity_rev
      JOIN pop_pilot_duty_head h ON h.epoch_id=b.epoch_id
      WHERE r.epoch_id=NEW.epoch AND r.kind='checkin' AND r.request_id=NEW.attendance_id
        AND r.actor_index=NEW.actor_index AND r.performed_at<=h.world_ms
        AND b.origin='authorized-local-placement'
        AND (b.employer_id='pilot:trial-shifts-city1:police'
          OR (NEW.op LIKE 'command-%' AND json_extract(OLD.body,'$.combined.phase') IN ('local','field','stage-watch','handover','emergency')
            AND b.employer_id IN ('pilot:trial-shifts-city1:support','pilot:trial-shifts-city1:fire')
            AND EXISTS(SELECT 1 FROM sqlite_master WHERE type='trigger' AND name='pop_pilot_safety_shift_command_gate')))
        AND CASE WHEN NEW.op IN ('release-watch','walk-home') THEN r.shift_start+14400000<=h.world_ms
          ELSE r.shift_start+14400000>h.world_ms AND r.shift_start+14400000>=h.world_ms+NEW.elapsed END)
    THEN RAISE(ABORT,'missing shift attendance') END;
  SELECT CASE WHEN NEW.op IN ('offer-handover','accept-handover') AND
    ((SELECT count(*) FROM pop_pilot_duty_receipt r JOIN pop_pilot_duty_head h USING(epoch_id)
      WHERE r.epoch_id=NEW.epoch AND r.kind='checkin' AND r.performed_at<=h.world_ms
        AND r.shift_start+14400000>h.world_ms)<>4 OR json_extract(OLD.body,'$.dispatchLink') IS NOT NULL
      OR json_extract(OLD.body,'$.stage') NOT IN ('queued','ready','quiet'))
    THEN RAISE(ABORT,'handover team or return missing') END;
  SELECT CASE WHEN (NEW.op='resolve-call' AND (
    json_extract(NEW.body,'$.stage') IS NOT 'closed' OR json_extract(NEW.body,'$.service.verified.ok') IS NOT 1
    OR json_extract(NEW.body,'$.service.verified.service') IS NOT 'police-case'
    OR json_extract(NEW.body,'$.service.verified.payable') IS NOT 0 OR NEW.service_ref IS NULL
    OR json_extract(NEW.body,'$.call.dispatch.actorScope[1]') IS NOT
      (SELECT cid FROM pop_pilot_duty_receipt WHERE epoch_id=NEW.epoch AND request_id=NEW.attendance_id)))
    THEN RAISE(ABORT,'resolution lacks field evidence') END;
  INSERT INTO pop_pilot_safety_shift_actions
    SELECT NEW.epoch,NEW.revision,NEW.request_id,NEW.op,json_extract(NEW.body,'$.team'),
      NEW.actor_index,NEW.attendance_id,
      CASE WHEN NEW.op IN ('intake-call','relay-call','review-call','dispatch-call','resolve-call')
        OR NEW.op LIKE 'call-%' THEN json_extract(NEW.body,'$.call.number') END,
      NEW.service_ref,world_ms+NEW.elapsed,motion_ms+NEW.elapsed,json_extract(NEW.body,'$.stage'),
      json_extract(NEW.position,'$.room'),json_extract(NEW.position,'$.position[0]'),
      json_extract(NEW.position,'$.position[1]'),json_extract(NEW.position,'$.walked'),
      json_extract(NEW.position,'$.crossedDoors')
    FROM pop_pilot_duty_head WHERE epoch_id=NEW.epoch;
  INSERT INTO pop_pilot_duty_receipt
    SELECT NEW.epoch,'shift:'||NEW.request_id,r.actor_index,r.cid,r.generation,r.assignment_id,
      r.assignment_rev,r.employer_id,r.employer_rev,r.role_key,r.shift_start,'service',
      NEW.service_ref,'shift-scene:'||NEW.request_id,h.world_ms
    FROM pop_pilot_duty_receipt r JOIN pop_pilot_duty_head h USING(epoch_id)
    WHERE r.epoch_id=NEW.epoch AND r.kind='checkin' AND r.request_id=NEW.attendance_id
      AND NEW.op='resolve-call' AND NEW.service_ref IS NOT NULL;
  UPDATE pop_pilot_duty_head SET world_version=world_version+1,scene_rev=scene_rev+1,
    world_ms=world_ms+NEW.elapsed,motion_ms=motion_ms+NEW.elapsed WHERE epoch_id=NEW.epoch;
END;
