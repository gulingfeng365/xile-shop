-- New isolated trial only. Immutable authority, live seat reservations and
-- movement evidence. The occupation ledger, identity, duty head and shift
-- action journal remain the only owners of money, people, time and cases.
CREATE TABLE pop_pilot_safety_shift_command(
  epoch TEXT PRIMARY KEY REFERENCES pop_pilot_safety_shift_aid(epoch),
  version TEXT NOT NULL CHECK(version='isolated-command-v1'),
  initial_vest INTEGER NOT NULL CHECK(initial_vest IN (0,1)),
  initial_kit INTEGER NOT NULL CHECK(initial_kit IN (0,1)),
  surveys TEXT NOT NULL CHECK(json_valid(surveys) AND length(surveys)<120000)
);
CREATE TRIGGER pop_pilot_safety_shift_command_fixed BEFORE UPDATE ON pop_pilot_safety_shift_command
  BEGIN SELECT RAISE(ABORT,'command survey fixed'); END;
CREATE TRIGGER pop_pilot_safety_shift_command_keep BEFORE DELETE ON pop_pilot_safety_shift_command
  BEGIN SELECT RAISE(ABORT,'command survey fixed'); END;

CREATE TABLE pop_pilot_safety_shift_command_claims(
  epoch TEXT NOT NULL REFERENCES pop_pilot_safety_shift_command(epoch),
  actor_index INTEGER NOT NULL, cid TEXT NOT NULL, slot TEXT NOT NULL, attendance TEXT NOT NULL,
  opens INTEGER NOT NULL, ends INTEGER CHECK(ends IS NULL OR ends>opens),
  PRIMARY KEY(epoch,actor_index), UNIQUE(epoch,cid), UNIQUE(epoch,attendance),
  FOREIGN KEY(epoch,actor_index) REFERENCES pop_pilot_duty_binding(epoch_id,actor_index),
  FOREIGN KEY(epoch,attendance) REFERENCES pop_pilot_duty_receipt(epoch_id,request_id)
);
CREATE UNIQUE INDEX pop_pilot_safety_shift_one_desk
  ON pop_pilot_safety_shift_command_claims(epoch,slot) WHERE ends IS NULL;
CREATE TABLE pop_pilot_safety_shift_command_log(
  epoch TEXT NOT NULL REFERENCES pop_pilot_safety_shift_command(epoch),
  seq INTEGER NOT NULL, request_id TEXT NOT NULL, op TEXT NOT NULL, actor_index INTEGER NOT NULL,
  room TEXT NOT NULL, x REAL NOT NULL, y REAL NOT NULL, walked REAL NOT NULL, doors INTEGER NOT NULL,
  phase TEXT NOT NULL, at_ms INTEGER NOT NULL, vest INTEGER NOT NULL, kit INTEGER NOT NULL,
  checkouts INTEGER NOT NULL, service_ref TEXT, visitor TEXT CHECK(visitor IS NULL OR json_valid(visitor)),
  PRIMARY KEY(epoch,seq), UNIQUE(epoch,request_id), UNIQUE(epoch,service_ref)
);
CREATE UNIQUE INDEX pop_pilot_safety_shift_command_once ON pop_pilot_safety_shift_command_log(epoch,actor_index,op)
  WHERE op NOT IN ('command-commute','command-back','command-walk-field','command-walk-visitor',
    'command-walk-watch','command-crew-walk-kit','command-crew-exit','command-crew-walk-field','command-crew-walk-back');

-- The additional roles may only enter the authority through the normal
-- career CAS after both earlier employees really left the overlapping desks.
CREATE TRIGGER pop_pilot_safety_shift_command_applicant BEFORE INSERT ON pop_pilot_economy_receipts
 WHEN json_extract(NEW.intent,'$.target.employerId')<>'pilot:trial-shifts-city1:police'
 BEGIN
  SELECT CASE WHEN NEW.kind<>'transition' OR NOT EXISTS(
    SELECT 1 FROM pop_pilot_safety_shifts s JOIN pop_pilot_safety_shift_command c USING(epoch)
      JOIN pop_pilot_duty_head h ON h.epoch_id=s.epoch
    WHERE s.epoch=NEW.epoch AND json_extract(s.body,'$.combined.phase')='roster'
      AND json_extract(s.body,'$.combined.index')+4=json_extract(NEW.intent,'$.expectedGroupRevision')
      AND json_extract(s.body,'$.departures."0".phase')='arrived'
      AND json_extract(s.body,'$.departures."2".phase')='arrived'
      AND NOT EXISTS(SELECT 1 FROM pop_pilot_safety_shift_actions WHERE epoch=NEW.epoch AND request_id=NEW.request_id)
      AND (SELECT count(*) FROM pop_pilot_safety_shift_command_claims WHERE epoch=NEW.epoch AND ends IS NULL)<2)
    THEN RAISE(ABORT,'overlapping duty') END;
END;

CREATE TRIGGER pop_pilot_safety_shift_command_gate BEFORE UPDATE ON pop_pilot_safety_shifts BEGIN
  SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM pop_pilot_safety_shift_command c WHERE c.epoch=NEW.epoch
        AND json_extract(NEW.body,'$.combined.vest') BETWEEN 0 AND c.initial_vest
        AND json_extract(NEW.body,'$.combined.kit') BETWEEN 0 AND c.initial_kit)
    OR json_extract(NEW.body,'$.combined.phase') IS NULL
    OR EXISTS(SELECT 1 FROM pop_pilot_economy_receipts WHERE epoch=NEW.epoch AND request_id=NEW.request_id)
    OR json_extract(NEW.body,'$.combined.vest')-json_extract(OLD.body,'$.combined.vest') IS NOT
      CASE NEW.op WHEN 'command-issue-vest' THEN -1 WHEN 'command-lend-vest' THEN -1
        WHEN 'command-return-vest' THEN 1 ELSE 0 END
    OR json_extract(NEW.body,'$.combined.kit')-json_extract(OLD.body,'$.combined.kit') IS NOT
      CASE NEW.op WHEN 'command-issue-kit' THEN -1 WHEN 'command-restock-kit' THEN 1 ELSE 0 END
    OR json_extract(NEW.body,'$.combined.checkouts')-json_extract(OLD.body,'$.combined.checkouts') IS NOT
      CASE NEW.op WHEN 'command-issue-vest' THEN 1 WHEN 'command-lend-vest' THEN 1 ELSE 0 END
    THEN RAISE(ABORT,'command inventory or authority conflict') END;
  SELECT CASE WHEN (json_extract(OLD.body,'$.combined.phase')='aid' AND NEW.op<>'command-begin'
      AND json_extract(NEW.body,'$.combined') IS NOT json_extract(OLD.body,'$.combined'))
    OR (NEW.op='command-begin' AND (json_extract(OLD.body,'$.combined.phase') IS NOT 'aid'
      OR json_extract(NEW.body,'$.combined.phase') IS NOT 'release' OR OLD.op<>'sign-return'
      OR NEW.actor_index IS NOT 4801 OR json_extract(OLD.body,'$.aid.status') IS NOT 'approved'
      OR json_extract(OLD.body,'$.call.dispatch.resolvedAt') IS NULL
      OR json_extract(OLD.body,'$.returnedAt') IS NULL OR json_extract(OLD.body,'$.dispatchLink') IS NOT NULL
      OR json_extract(OLD.body,'$.unit.crossedDoors') IS NOT 2
      OR NOT EXISTS(SELECT 1 FROM pop_pilot_duty_receipt WHERE epoch_id=NEW.epoch AND kind='service'
        AND actor_index=4803 AND reference_key=json_extract(OLD.body,'$.service.reference'))))
    OR (json_extract(OLD.body,'$.combined.phase')<>'aid' AND (
      json_extract(NEW.body,'$.combined.phase')='aid' OR json_extract(NEW.body,'$.aid') IS NOT json_extract(OLD.body,'$.aid')
      OR json_extract(OLD.body,'$.combined.phase')='complete'
      OR NEW.op LIKE '%-aid' OR NEW.op IN ('start-patrol','reporter-walk','advance-watch','offer-handover','accept-handover')
      OR (NEW.op LIKE 'call-%' AND ((NOT (NEW.op='call-help' AND json_extract(OLD.body,'$.combined.phase')='local'
          AND json_extract(OLD.body,'$.serviceCount')=1) AND NOT (NEW.op IN ('call-fire','call-flood')
          AND json_extract(OLD.body,'$.combined.phase')='emergency' AND json_type(OLD.body,'$.combined.joint') IS 'object'
          AND EXISTS(SELECT 1 FROM sqlite_master WHERE type='trigger' AND name='pop_pilot_safety_shift_joint_gate')))
        OR json_extract(NEW.body,'$.call.location.x') IS NOT json_extract(OLD.body,'$.visit.origin[0]')
        OR json_extract(NEW.body,'$.call.location.y') IS NOT json_extract(OLD.body,'$.visit.origin[1]')))
      OR (NEW.op IN ('intake-call','relay-call','dispatch-call','resolve-call')
        AND json_extract(OLD.body,'$.combined.phase')<>'emergency' AND NOT EXISTS(
        SELECT 1 FROM pop_pilot_duty_receipt r JOIN pop_pilot_safety_shift_command_claims k
          ON k.epoch=r.epoch_id AND k.actor_index=r.actor_index AND k.ends IS NULL
        WHERE r.epoch_id=NEW.epoch AND r.role_key='extra:dispatch-operator' AND r.kind='service'
          AND r.reference_key='command:register:'||json_extract(OLD.body,'$.call.number')))
      OR (NEW.op='dispatch-call' AND (NEW.actor_index IS NOT 4803
        OR json_extract(NEW.body,'$.combined.localVerified') IS NOT json_extract(OLD.body,'$.call.number')))))
    THEN RAISE(ABORT,'command handover or local evidence missing') END;
END;

-- The shift update, motion log, binding, receipt, stock and seat either all
-- succeed or all roll back. An unsigned commute is witnessed by the leader.
CREATE TRIGGER pop_pilot_safety_shift_command_step BEFORE UPDATE ON pop_pilot_safety_shifts
 WHEN NEW.op LIKE 'command-%' AND NEW.op NOT IN ('command-begin','command-watch','command-visit','command-home','command-alert')
 BEGIN
  INSERT INTO pop_pilot_safety_shift_command_log
    SELECT NEW.epoch,NEW.revision,NEW.request_id,NEW.op,i.actor_index,
      json_extract(NEW.body,'$.combined.last.room'),json_extract(NEW.body,'$.combined.last.position[0]'),
      json_extract(NEW.body,'$.combined.last.position[1]'),json_extract(NEW.body,'$.combined.last.walked'),
      json_extract(NEW.body,'$.combined.last.doors'),json_extract(NEW.body,'$.combined.last.phase'),
      h.world_ms+NEW.elapsed,json_extract(NEW.body,'$.combined.vest'),json_extract(NEW.body,'$.combined.kit'),
      json_extract(NEW.body,'$.combined.checkouts'),NEW.service_ref,json_extract(NEW.body,'$.combined.last.visitor')
    FROM pop_pilot_identity_employable i JOIN pop_pilot_duty_head h ON h.epoch_id=i.epoch
      JOIN pop_pilot_economy_head e ON e.epoch=i.epoch JOIN json_each(e.body,'$.assignments') a
    WHERE i.epoch=NEW.epoch AND i.actor_index=json_extract(NEW.body,'$.combined.last.actor')
      AND i.actor_index IN (4900,4901,4902,4904,4905,4702,4703)
      AND i.cid=json_extract(a.value,'$.cid') AND i.local_id=json_extract(a.value,'$.localId')
      AND i.generation=json_extract(a.value,'$.generation') AND i.revision=json_extract(a.value,'$.identityRevision')
      AND json_extract(a.value,'$.active')=1 AND json_extract(a.value,'$.shiftGroup')=
        CASE i.actor_index WHEN 4702 THEN 1 WHEN 4703 THEN 2 ELSE 0 END
      AND json_extract(a.value,'$.roleKey')=json_extract(NEW.body,'$.combined.last.role')
      AND NOT EXISTS(SELECT 1 FROM pop_pilot_scene_state v WHERE v.epoch=NEW.epoch
        AND (v.cid=i.cid OR v.actor_index=i.actor_index OR v.local_id=i.local_id));
  SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM pop_pilot_safety_shift_command_log
      WHERE epoch=NEW.epoch AND seq=NEW.revision AND request_id=NEW.request_id)
    OR (NEW.op IN ('command-start','command-commute','command-sign','command-leave','command-back')
      AND NEW.actor_index IS NOT 4801)
    THEN RAISE(ABORT,'command movement lacks identity or sponsor') END;

  INSERT INTO pop_pilot_duty_binding
    SELECT NEW.epoch,i.actor_index,i.local_id,i.cid,i.generation,i.revision,json_extract(a.value,'$.id'),
      json_extract(a.value,'$.revision'),json_extract(a.value,'$.employerId'),json_extract(u.value,'$.contractRevision'),
      json_extract(a.value,'$.roleKey'),json_extract(a.value,'$.shiftGroup'),'authorized-local-placement'
    FROM pop_pilot_identity_employable i JOIN pop_pilot_duty_head h ON h.epoch_id=i.epoch
      JOIN pop_pilot_economy_head e ON e.epoch=i.epoch JOIN json_each(e.body,'$.assignments') a
      JOIN json_each(e.body,'$.employers') u ON json_extract(u.value,'$.id')=json_extract(a.value,'$.employerId')
      JOIN pop_pilot_safety_shift_command_log v ON v.epoch=i.epoch AND v.actor_index=i.actor_index AND v.seq=OLD.revision
    WHERE NEW.op='command-sign' AND i.epoch=NEW.epoch AND i.actor_index=json_extract(NEW.body,'$.combined.last.actor')
      AND i.cid=json_extract(a.value,'$.cid') AND json_extract(u.value,'$.open')=1
      AND v.op='command-commute' AND v.doors=2 AND v.walked>0 AND v.phase='arrived' AND v.at_ms=h.world_ms
      AND v.room=json_extract(u.value,'$.desk.room') AND v.room=json_extract(NEW.body,'$.combined.last.room')
      AND v.x=json_extract(NEW.body,'$.combined.last.position[0]') AND v.y=json_extract(NEW.body,'$.combined.last.position[1]')
      AND v.x=CASE i.actor_index WHEN 4905 THEN 704 ELSE 420 END
      AND v.y=CASE i.actor_index WHEN 4905 THEN 297 WHEN 4904 THEN 153 ELSE 250 END
      AND json_extract(OLD.body,'$.departures."0".phase')='arrived'
      AND json_extract(OLD.body,'$.departures."2".phase')='arrived'
      AND json_extract(NEW.body,'$.combined.last.shiftStart')=(SELECT ends FROM pop_pilot_safety_shift_aid WHERE epoch=i.epoch)
        +CASE i.actor_index WHEN 4702 THEN 1800000 WHEN 4703 THEN 2700000 ELSE 0 END
      AND h.world_ms BETWEEN json_extract(NEW.body,'$.combined.last.shiftStart') AND
        json_extract(NEW.body,'$.combined.last.shiftStart')+14399999
      AND (SELECT count(*) FROM pop_pilot_safety_shift_command_claims WHERE epoch=i.epoch AND ends IS NULL)<2;
  INSERT INTO pop_pilot_duty_receipt
    SELECT NEW.epoch,'join:'||NEW.request_id,b.actor_index,b.cid,b.generation,b.assignment_id,b.assignment_rev,
      b.employer_id,b.employer_rev,b.role_key,json_extract(NEW.body,'$.combined.last.shiftStart'),
      'checkin','desk:'||json_extract(NEW.body,'$.combined.last.slot'),'arrival:'||OLD.request_id,h.world_ms
    FROM pop_pilot_duty_binding b JOIN pop_pilot_duty_head h USING(epoch_id)
    WHERE NEW.op='command-sign' AND b.epoch_id=NEW.epoch AND b.actor_index=json_extract(NEW.body,'$.combined.last.actor');
  INSERT INTO pop_pilot_safety_shift_command_claims
    SELECT NEW.epoch,actor_index,cid,json_extract(NEW.body,'$.combined.last.slot'),request_id,performed_at,NULL
    FROM pop_pilot_duty_receipt WHERE NEW.op='command-sign' AND epoch_id=NEW.epoch AND request_id='join:'||NEW.request_id;
  SELECT CASE WHEN NEW.op NOT IN ('command-start','command-commute') AND NOT EXISTS(
      SELECT 1 FROM pop_pilot_safety_shift_command_claims k WHERE k.epoch=NEW.epoch
        AND k.actor_index=json_extract(NEW.body,'$.combined.last.actor') AND k.ends IS NULL
        AND k.slot=json_extract(NEW.body,'$.combined.last.slot')
        AND (NEW.op IN ('command-sign','command-leave','command-back')
          OR (k.attendance=NEW.attendance_id AND k.actor_index=NEW.actor_index)))
    THEN RAISE(ABORT,'no exclusive active command post') END;
  INSERT INTO pop_pilot_duty_receipt
    SELECT NEW.epoch,'task:'||NEW.request_id,r.actor_index,r.cid,r.generation,r.assignment_id,r.assignment_rev,
      r.employer_id,r.employer_rev,r.role_key,r.shift_start,'service',NEW.service_ref,'activity:'||NEW.request_id,
      json_extract(NEW.body,'$.combined.last.performedAt')
    FROM pop_pilot_duty_receipt r JOIN pop_pilot_duty_head h USING(epoch_id)
    WHERE NEW.op IN ('command-register','command-audit','command-sign-return','command-crew-sign-return')
      AND r.epoch_id=NEW.epoch AND r.request_id=NEW.attendance_id AND r.kind='checkin'
      AND json_extract(NEW.body,'$.combined.last.performedAt') BETWEEN r.performed_at AND h.world_ms
      AND (NEW.op='command-register' AND r.role_key='extra:dispatch-operator' AND json_extract(OLD.body,'$.stage')='queued'
        OR NEW.op='command-audit' AND r.role_key='base:4' AND OLD.op='sign-return'
           AND json_extract(OLD.body,'$.serviceCount')=2 AND json_extract(OLD.body,'$.returnedAt') IS NOT NULL
        OR NEW.op='command-sign-return' AND json_extract(NEW.body,'$.combined.field.stage')='done'
           AND json_extract(NEW.body,'$.combined.field.service.payable')=0
           AND json_extract(NEW.body,'$.combined.field.available')=1
        OR NEW.op='command-crew-sign-return' AND r.role_key=json_extract(NEW.body,'$.response.roleKey')
           AND json_extract(NEW.body,'$.response.stage')='standby'
           AND json_extract(NEW.body,'$.response.service.payable')=0
           AND json_extract(NEW.body,'$.response.service.performedAt')=json_extract(NEW.body,'$.call.supportedAt')
           AND json_extract(NEW.body,'$.response.incident.reference')=NEW.service_ref);
  SELECT CASE WHEN NEW.op IN ('command-register','command-audit','command-sign-return','command-crew-sign-return','command-leave','command-back')
    AND NOT EXISTS(SELECT 1 FROM pop_pilot_duty_receipt r WHERE r.epoch_id=NEW.epoch
      AND r.actor_index=json_extract(NEW.body,'$.combined.last.actor') AND r.kind='service'
      AND (NEW.op IN ('command-leave','command-back') OR r.reference_key=NEW.service_ref))
    THEN RAISE(ABORT,'command service evidence missing') END;
  UPDATE pop_pilot_safety_shift_command_claims SET ends=(SELECT world_ms FROM pop_pilot_duty_head WHERE epoch_id=NEW.epoch)+NEW.elapsed
    WHERE NEW.op='command-back' AND epoch=NEW.epoch AND actor_index=json_extract(NEW.body,'$.combined.last.actor')
      AND json_extract(NEW.body,'$.combined.last.phase')='arrived' AND json_extract(NEW.body,'$.combined.last.doors')=2
      AND json_extract(NEW.body,'$.combined.last.room')=(SELECT home_plot_id||':1' FROM pop_pilot_identity_attested
        WHERE epoch=NEW.epoch AND actor_index=json_extract(NEW.body,'$.combined.last.actor'));
END;

-- Optional fire and rescue endorsement for the same fresh command pilot.
-- No extra table or binding. A prior nine-role store remains read-compatible.
CREATE TRIGGER pop_pilot_safety_shift_joint_gate BEFORE UPDATE ON pop_pilot_safety_shifts
 WHEN json_type(OLD.body,'$.combined.joint') IS NOT NULL OR json_type(NEW.body,'$.combined.joint') IS NOT NULL
 BEGIN
  SELECT CASE WHEN json_type(OLD.body,'$.combined.joint') IS NOT 'object'
    OR json_type(NEW.body,'$.combined.joint') IS NOT 'object'
    OR json_extract(NEW.body,'$.combined.joint.supplied') IS NOT json_extract(OLD.body,'$.combined.joint.supplied')
    OR json_extract(NEW.body,'$.combined.joint.stock.fire')-json_extract(OLD.body,'$.combined.joint.stock.fire')
      IS NOT CASE WHEN NEW.op='command-crew-issue' AND NEW.actor_index=4702 THEN -1 ELSE 0 END
    OR json_extract(NEW.body,'$.combined.joint.stock.flood')-json_extract(OLD.body,'$.combined.joint.stock.flood')
      IS NOT CASE WHEN NEW.op='command-crew-issue' AND NEW.actor_index=4703 THEN -1 ELSE 0 END
    OR json_extract(NEW.body,'$.combined.joint.used.fire')-json_extract(OLD.body,'$.combined.joint.used.fire')
      IS NOT CASE WHEN NEW.op='command-crew-assist' AND NEW.actor_index=4702 THEN 1 ELSE 0 END
    OR json_extract(NEW.body,'$.combined.joint.used.flood')-json_extract(OLD.body,'$.combined.joint.used.flood')
      IS NOT CASE WHEN NEW.op='command-crew-assist' AND NEW.actor_index=4703 THEN 1 ELSE 0 END
    OR json_extract(NEW.body,'$.combined.joint.stock.fire')<0 OR json_extract(NEW.body,'$.combined.joint.stock.flood')<0
    THEN RAISE(ABORT,'invalid response stock') END;
  SELECT CASE WHEN NEW.op IN ('command-fire-offer','command-fire-accept') AND
    (json_extract(OLD.body,'$.combined.phase') IS NOT 'handover'
      OR (SELECT count(*) FROM pop_pilot_safety_shift_command_claims k JOIN pop_pilot_duty_receipt r
          ON k.epoch=r.epoch_id AND k.attendance=r.request_id AND k.actor_index=r.actor_index AND k.cid=r.cid
          JOIN pop_pilot_duty_head h ON h.epoch_id=r.epoch_id
        WHERE k.epoch=OLD.epoch AND k.ends IS NULL AND r.kind='checkin' AND r.performed_at<=h.world_ms
          AND r.shift_start+14400000>h.world_ms AND r.employer_id='pilot:trial-shifts-city1:fire')<>2
      OR NEW.actor_index IS NOT CASE json_extract(OLD.body,'$.combined.index')
        WHEN 5 THEN CASE NEW.op WHEN 'command-fire-offer' THEN 4901 ELSE 4702 END
        WHEN 6 THEN CASE NEW.op WHEN 'command-fire-offer' THEN 4702 ELSE 4703 END END
      OR (NEW.op='command-fire-accept' AND (OLD.op<>'command-fire-offer'
        OR json_extract(OLD.body,'$.combined.pending.offerId') IS NOT OLD.request_id
        OR OLD.actor_index=NEW.actor_index OR json_extract(NEW.body,'$.response.duty.requestId') IS NOT NEW.attendance_id)))
    THEN RAISE(ABORT,'two distinct signed fire shifts required') END;
  SELECT CASE WHEN NEW.op IN ('call-fire','call-flood') AND
    (json_extract(OLD.body,'$.combined.phase') IS NOT 'emergency' OR json_extract(OLD.body,'$.dispatchLink') IS NOT NULL
      OR json_extract(OLD.body,'$.response.stage') IS NOT 'standby' OR json_extract(OLD.body,'$.caller.crossedDoors') IS NOT 1
      OR json_extract(NEW.body,'$.call.number') IS NOT CASE NEW.op WHEN 'call-fire' THEN 3 ELSE 4 END
      OR json_extract(NEW.body,'$.call.emergency') IS NOT CASE NEW.op WHEN 'call-fire' THEN 'fire' ELSE 'flood' END
      OR NOT EXISTS(SELECT 1 FROM pop_pilot_safety_shift_command_claims k
        JOIN pop_pilot_safety_shift_command_log l ON l.epoch=k.epoch AND l.actor_index=k.actor_index
        WHERE k.epoch=NEW.epoch AND k.ends IS NULL AND l.op='command-fire-accept'
          AND k.attendance=json_extract(OLD.body,'$.response.duty.requestId')
          AND k.actor_index=CASE NEW.op WHEN 'call-fire' THEN 4702 ELSE 4703 END))
    THEN RAISE(ABORT,'emergency endorsement unavailable') END;
  SELECT CASE WHEN NEW.op LIKE 'command-crew-%' AND
    (json_extract(OLD.body,'$.combined.phase') IS NOT 'emergency' OR json_extract(OLD.body,'$.stage') IS NOT 'arrived'
      OR json_extract(OLD.body,'$.call.dispatch.arrivedAt') IS NULL OR json_extract(OLD.body,'$.call.supportedAt') IS NOT NULL
      OR NEW.actor_index IS NOT CASE json_extract(OLD.body,'$.call.emergency') WHEN 'fire' THEN 4702 WHEN 'flood' THEN 4703 END
      OR NEW.attendance_id IS NOT json_extract(OLD.body,'$.response.duty.requestId')
      OR json_extract(OLD.body,'$.response.incident.number') IS NOT json_extract(OLD.body,'$.call.number')
      OR (NEW.op='command-crew-dispatch' AND (json_extract(NEW.body,'$.combined.joint.dispatch') IS NOT
        json_extract(OLD.body,'$.call.number') OR json_extract(OLD.body,'$.response.stage') IS NOT 'requested'))
      OR (NEW.op='command-crew-sign-return' AND (json_extract(NEW.body,'$.response.unit.phase') IS NOT 'arrived'
        OR json_extract(NEW.body,'$.response.unit.room') IS NOT 'post-1-2:1'
        OR json_extract(NEW.body,'$.response.unit.crossedDoors') IS NOT 2
        OR json_extract(NEW.body,'$.response.incident.care.healthChanged') IS NOT 0
        OR json_extract(NEW.body,'$.response.incident.care.visibleInjury') IS NOT 0)))
    THEN RAISE(ABORT,'unverified response') END;
  SELECT CASE WHEN json_extract(OLD.body,'$.combined.phase')='emergency' AND NEW.op='resolve-call'
    AND NOT EXISTS(SELECT 1 FROM pop_pilot_duty_receipt r JOIN pop_pilot_safety_shift_command_claims k
      ON r.epoch_id=k.epoch AND r.actor_index=k.actor_index AND r.cid=k.cid
      WHERE r.epoch_id=NEW.epoch AND r.kind='service' AND k.ends IS NULL
        AND r.reference_key=json_extract(OLD.body,'$.response.incident.reference')
        AND r.performed_at=json_extract(OLD.body,'$.call.supportedAt'))
    THEN RAISE(ABORT,'response has not returned') END;
END;
