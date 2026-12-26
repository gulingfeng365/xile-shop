-- Optional extension for a NEW, isolated, four-seat #534 rehearsal only.
-- A single named receiving entrance and one simultaneous external response.
-- The original shift state, action log, attendance, case and service own all
-- transitions. No extra incident, payroll, identity, movement or clock table.
CREATE TABLE pop_pilot_safety_shift_aid(
  epoch TEXT PRIMARY KEY REFERENCES pop_pilot_duty_head(epoch_id),
  agreement TEXT NOT NULL UNIQUE, requesting_receipt TEXT NOT NULL, sending_receipt TEXT NOT NULL,
  receiving TEXT NOT NULL CHECK(receiving='YD-XL-02-D02/police'),
  sending TEXT NOT NULL CHECK(sending='YD-XL-02-D01/police'),
  coordinating TEXT NOT NULL CHECK(coordinating='YD-XL-02/police'),
  incident_site TEXT NOT NULL CHECK(incident_site='district-1-3'),
  door_x INTEGER NOT NULL, door_y INTEGER NOT NULL,
  starts INTEGER NOT NULL, ends INTEGER NOT NULL CHECK(ends>starts AND ends-starts<=1800000),
  limit_out INTEGER NOT NULL CHECK(limit_out=1), retained INTEGER NOT NULL CHECK(retained=3),
  CHECK(requesting_receipt<>sending_receipt)
);
CREATE TRIGGER pop_pilot_safety_shift_aid_initial BEFORE INSERT ON pop_pilot_safety_shift_aid BEGIN
  SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM pop_pilot_safety_shifts s JOIN pop_pilot_duty_head h ON h.epoch_id=s.epoch
    WHERE s.epoch=NEW.epoch AND s.revision=0 AND h.world_version=1 AND h.scene_rev=1
      AND json_extract(s.body,'$.stage')='quiet')
    OR EXISTS(SELECT 1 FROM pop_pilot_duty_receipt)
    OR EXISTS(SELECT 1 FROM pop_pilot_scene_state)
    OR EXISTS(SELECT 1 FROM pop_pilot_economy_receipts)
    THEN RAISE(ABORT,'aid requires fresh isolated shifts') END;
END;
CREATE TRIGGER pop_pilot_safety_shift_aid_fixed BEFORE UPDATE ON pop_pilot_safety_shift_aid
  BEGIN SELECT RAISE(ABORT,'fixed trial agreement'); END;
CREATE TRIGGER pop_pilot_safety_shift_aid_keep BEFORE DELETE ON pop_pilot_safety_shift_aid
  BEGIN SELECT RAISE(ABORT,'fixed trial agreement'); END;

-- Normal shift or district APIs cannot skip the agreement, real call intake,
-- two distinct on-site signers, staff reserve, handover or withdrawal.
CREATE TRIGGER pop_pilot_safety_shift_aid_gate BEFORE UPDATE ON pop_pilot_safety_shifts
 WHEN coalesce(json_extract(OLD.body,'$.combined.phase'),'aid')='aid'
   OR NOT EXISTS(SELECT 1 FROM sqlite_master WHERE type='trigger' AND name='pop_pilot_safety_shift_command_gate')
 BEGIN
  SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM pop_pilot_safety_shift_aid WHERE epoch=OLD.epoch)
    OR NEW.op IN ('call-property','call-hazard')
    OR (NEW.op='start-patrol' AND (json_extract(OLD.body,'$.patrolCount')<>0
      OR json_extract(OLD.body,'$.caller') IS NOT NULL))
    OR (NEW.op='advance-watch' AND json_extract(OLD.body,'$.caller') IS NOT NULL)
    OR (NEW.op='reporter-walk' AND (json_extract(OLD.body,'$.call') IS NOT NULL OR NEW.elapsed<>8000))
    THEN RAISE(ABORT,'unauthorized response operation') END;
  SELECT CASE WHEN NEW.op IN ('reporter-walk','call-help','intake-call','request-aid','approve-aid','withdraw-aid',
      'offer-handover','accept-handover','relay-call','review-call','dispatch-call')
    AND NOT EXISTS(SELECT 1 FROM pop_pilot_safety_shift_aid g JOIN pop_pilot_duty_head h ON h.epoch_id=g.epoch
      WHERE g.epoch=NEW.epoch AND h.world_ms>=g.starts AND h.world_ms+NEW.elapsed<g.ends
        AND json_extract(OLD.body,'$.departures') IS NULL AND json_extract(OLD.body,'$.dispatchLink') IS NULL
        AND json_extract(OLD.body,'$.call.dispatch') IS NULL AND
          (SELECT count(DISTINCT b.actor_index) FROM pop_pilot_duty_receipt r JOIN pop_pilot_duty_binding b
            USING(epoch_id,actor_index,cid,generation,assignment_id,assignment_rev,employer_id,employer_rev,role_key)
            JOIN pop_pilot_identity_attested i ON i.epoch=b.epoch_id AND i.local_id=b.actor_id AND i.cid=b.cid
              AND i.generation=b.generation AND i.revision=b.identity_rev
            JOIN pop_pilot_scene_state v ON v.epoch=i.epoch AND v.cid=i.cid AND v.local_id=i.local_id
              AND v.actor_index=i.actor_index AND v.generation=i.generation
            WHERE r.kind='checkin' AND r.epoch_id=g.epoch AND r.performed_at<=h.world_ms
              AND r.shift_start+14400000>=g.ends AND b.employer_id='pilot:trial-shifts-city1:police'
              AND b.actor_index BETWEEN 4800 AND 4803 AND json_extract(v.body,'$.phase')='arrived'
              AND json_extract(v.body,'$.room')='district-1-1:1' AND json_extract(v.body,'$.crossedDoors')=2
              AND json_extract(v.body,'$.roleKey')=b.role_key)=g.retained+g.limit_out)
    THEN RAISE(ABORT,'aid staffing reserve not met') END;
  SELECT CASE WHEN NEW.op='call-help' AND (json_extract(OLD.body,'$.call') IS NOT NULL OR NOT EXISTS(
    SELECT 1 FROM pop_pilot_safety_shift_aid g WHERE g.epoch=NEW.epoch
      AND json_extract(OLD.body,'$.visit.arrivedAt') IS NOT NULL
      AND json_extract(OLD.body,'$.caller.phase')='arrived'
      AND json_extract(OLD.body,'$.caller.room')='street'
      AND json_extract(OLD.body,'$.caller.position[0]')=g.door_x AND json_extract(OLD.body,'$.caller.position[1]')=g.door_y
      AND json_extract(NEW.body,'$.call.location.x')=g.door_x AND json_extract(NEW.body,'$.call.location.y')=g.door_y))
    THEN RAISE(ABORT,'outside aid entrance') END;
  SELECT CASE WHEN NEW.op IN ('request-aid','approve-aid','withdraw-aid') AND (
    NEW.actor_index IS NOT CASE NEW.op WHEN 'approve-aid' THEN 4801 ELSE 4800 END
    OR json_extract(OLD.body,'$.intake.by') IS NOT 0
    OR json_extract(OLD.body,'$.intake.number') IS NOT json_extract(OLD.body,'$.call.number')
    OR json_extract(NEW.body,'$.call') IS NOT json_extract(OLD.body,'$.call')
    OR json_extract(NEW.body,'$.aid.number') IS NOT json_extract(OLD.body,'$.call.number')
    OR json_extract(NEW.body,'$.aid.at') IS NOT json_extract(OLD.body,'$.call.at')
    OR json_extract(NEW.body,'$.aid.agreement') IS NOT (SELECT agreement FROM pop_pilot_safety_shift_aid WHERE epoch=NEW.epoch)
    OR NEW.op='request-aid' AND (coalesce(json_extract(OLD.body,'$.aid.status'),'none') NOT IN ('none','withdrawn')
      OR json_extract(NEW.body,'$.aid.status') IS NOT 'requested')
    OR NEW.op='approve-aid' AND (json_extract(OLD.body,'$.aid.status') IS NOT 'requested'
      OR json_extract(NEW.body,'$.aid.status') IS NOT 'approved')
    OR NEW.op='withdraw-aid' AND (coalesce(json_extract(OLD.body,'$.aid.status'),'none') NOT IN ('requested','approved')
      OR json_extract(NEW.body,'$.aid.status') IS NOT 'withdrawn'))
    THEN RAISE(ABORT,'aid disposition conflict') END;
  SELECT CASE WHEN NEW.op NOT IN ('request-aid','approve-aid','withdraw-aid')
    AND json_extract(OLD.body,'$.aid') IS NOT json_extract(NEW.body,'$.aid')
    THEN RAISE(ABORT,'unauthorized aid mutation') END;
  SELECT CASE WHEN NEW.op IN ('offer-handover','accept-handover','relay-call','review-call','dispatch-call',
      'exit-station','depart-call','walk-field','arrive-call','assist-call','resolve-call')
    AND NOT EXISTS(SELECT 1 FROM pop_pilot_safety_shift_aid g
      JOIN pop_pilot_safety_shift_actions a ON a.epoch=g.epoch AND a.op='request-aid' AND a.actor_index=4800
      JOIN pop_pilot_safety_shift_actions b ON b.epoch=g.epoch AND b.op='approve-aid' AND b.actor_index=4801
      JOIN pop_pilot_duty_head h ON h.epoch_id=g.epoch
      WHERE g.epoch=OLD.epoch AND json_extract(OLD.body,'$.aid.status')='approved'
        AND json_extract(OLD.body,'$.aid.agreement')=g.agreement
        AND json_extract(OLD.body,'$.aid.number')=json_extract(OLD.body,'$.call.number')
        AND json_extract(OLD.body,'$.aid.at')=json_extract(OLD.body,'$.call.at')
        AND json_extract(OLD.body,'$.call.location.x')=g.door_x AND json_extract(OLD.body,'$.call.location.y')=g.door_y
        AND a.request_id=json_extract(OLD.body,'$.aid.requestId') AND b.request_id=json_extract(OLD.body,'$.aid.approvalId')
        AND a.seq<b.seq AND b.seq<=OLD.revision
        AND NOT EXISTS(SELECT 1 FROM pop_pilot_safety_shift_actions w WHERE w.epoch=g.epoch
          AND w.op='withdraw-aid' AND w.seq>a.seq)
        AND h.world_ms+NEW.elapsed<g.ends)
    THEN RAISE(ABORT,'approved aid required') END;
  SELECT CASE WHEN NEW.op='dispatch-call' AND (NEW.actor_index IS NOT 4803 OR json_extract(OLD.body,'$.team') IS NOT 1
    OR json_extract(OLD.body,'$.handover.pendingNumber') IS NOT json_extract(OLD.body,'$.call.number')
    OR json_extract(OLD.body,'$.handover.acceptedAt') IS NULL
    OR json_extract(OLD.body,'$.relay.by') IS NOT 1 OR json_extract(OLD.body,'$.relay.to') IS NOT 3
    OR EXISTS(SELECT 1 FROM pop_pilot_safety_shift_actions WHERE epoch=NEW.epoch AND op='dispatch-call')
    OR NOT EXISTS(SELECT 1 FROM pop_pilot_safety_shift_aid g JOIN pop_pilot_duty_head h ON h.epoch_id=g.epoch
      WHERE g.epoch=NEW.epoch AND g.ends-h.world_ms>=1200000))
    THEN RAISE(ABORT,'aid limit or handover unmet') END;
END;
