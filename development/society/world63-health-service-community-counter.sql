-- Optional fresh, independent training store only. Exactly one already
-- authorized receptionist, check-in, booking and funded
-- clinic shift. Store the actual station evidence once. The original
-- hospital still admits exactly one active doctor's moving scene.
CREATE TABLE pop_pilot_community_counter(
 pilot_id TEXT PRIMARY KEY REFERENCES pop_pilot_community_slot(pilot_id),
 epoch TEXT NOT NULL CHECK(epoch='synthetic.pop.community.city5.v2'),
 request_id TEXT NOT NULL UNIQUE,permit TEXT NOT NULL,
 expected_world INTEGER NOT NULL,expected_scene INTEGER NOT NULL,expected_motion INTEGER NOT NULL,
 economy_rev INTEGER NOT NULL,local_id TEXT NOT NULL,cid TEXT NOT NULL,generation INTEGER NOT NULL,
 assignment_id TEXT NOT NULL,shift_id TEXT NOT NULL,shift_start INTEGER NOT NULL,shift_end INTEGER NOT NULL,
 station TEXT NOT NULL,arrival TEXT NOT NULL,checkin TEXT NOT NULL,
 body TEXT NOT NULL CHECK(json_valid(body) AND length(body)<160000)
) STRICT;
CREATE TRIGGER pop_pilot_reception_check BEFORE INSERT ON pop_pilot_community_counter BEGIN
 SELECT CASE WHEN NOT EXISTS(
  SELECT 1 FROM pop_pilot_community_slot s
  JOIN pop_pilot_work_desk w ON w.pilot_id=s.pilot_id AND w.epoch=s.epoch AND w.local_id=s.guide_id
   AND w.employer_id=s.clinic_id AND w.role_key='extra:medical-receptionist' AND w.required_service='clinic'
  JOIN pop_pilot_scene_state v ON v.pilot_id=w.pilot_id AND v.epoch=w.epoch AND v.local_id=w.local_id
   AND v.actor_index=w.actor_index AND v.cid=w.cid AND v.generation=w.generation AND v.seq=w.scene_seq
  WHERE NEW.pilot_id=s.pilot_id AND NEW.epoch=s.epoch AND s.permit=NEW.permit AND s.forms=1 AND s.places=1
   AND NEW.expected_world=w.world_version AND NEW.expected_scene=w.scene_rev AND NEW.expected_motion=w.motion_ms
   AND NEW.economy_rev=w.economy_rev AND NEW.local_id=w.local_id AND NEW.cid=w.cid AND NEW.generation=w.generation
   AND NEW.assignment_id=w.assignment_id AND NEW.shift_id=w.shift_id AND NEW.shift_start=w.shift_start
   AND NEW.shift_end=w.shift_end AND w.shift_start<s.start_ms AND w.shift_end>s.start_ms
   AND w.world_ms=w.shift_start AND w.checked_in_at=w.shift_start
   AND NEW.station=s.plot_id||':1/reception' AND w.desk_room=s.plot_id||':1' AND NEW.body=v.body
   AND NEW.arrival=w.arrival_receipt AND NEW.checkin=w.checkin_receipt
   AND NOT EXISTS(SELECT 1 FROM pop_pilot_community_event)
 ) THEN RAISE(ABORT,'verified arrival, check-in and funding required') END;
END;
-- Follow the existing hospital team station handoff. Transfer only the
-- matching synthetic moving pose. Identity, commute, contract and all
-- historical receipts remain intact. Failed checks roll the insert back.
CREATE TRIGGER pop_pilot_reception_move AFTER INSERT ON pop_pilot_community_counter BEGIN
 DELETE FROM pop_pilot_scene_state WHERE pilot_id=NEW.pilot_id AND epoch=NEW.epoch
  AND local_id=NEW.local_id AND cid=NEW.cid AND generation=NEW.generation AND body=NEW.body;
 SELECT CASE WHEN changes()!=1 THEN RAISE(ABORT,'arrival changed') END;
 UPDATE pop_pilot_duty_head SET world_version=world_version+1,scene_rev=scene_rev+1
  WHERE epoch_id=NEW.epoch AND world_version=NEW.expected_world AND scene_rev=NEW.expected_scene
   AND world_ms=NEW.shift_start AND motion_ms=NEW.expected_motion;
 SELECT CASE WHEN changes()!=1 THEN RAISE(ABORT,'counter clock changed') END;
END;
CREATE TRIGGER pop_pilot_reception_seated BEFORE INSERT ON pop_pilot_scene_receipts
 WHEN EXISTS(SELECT 1 FROM pop_pilot_community_counter c WHERE c.pilot_id=NEW.pilot_id AND c.epoch=NEW.epoch
  AND (c.local_id=NEW.local_id OR c.cid=NEW.cid)) BEGIN SELECT RAISE(ABORT,'receptionist already on duty'); END;
CREATE TRIGGER pop_pilot_reception_immutable BEFORE UPDATE ON pop_pilot_community_counter BEGIN
 SELECT RAISE(ABORT,'counter immutable'); END;
CREATE TRIGGER pop_pilot_reception_retain BEFORE DELETE ON pop_pilot_community_counter BEGIN
 SELECT RAISE(ABORT,'counter immutable'); END;

CREATE TRIGGER pop_pilot_reception_present BEFORE INSERT ON pop_pilot_community_event BEGIN
 SELECT CASE WHEN NOT EXISTS(
  SELECT 1 FROM pop_pilot_community_counter c JOIN pop_pilot_work_held w
   ON w.pilot_id=c.pilot_id AND w.epoch=c.epoch AND w.local_id=c.local_id AND w.cid=c.cid
   AND w.generation=c.generation AND w.assignment_id=c.assignment_id AND w.shift_id=c.shift_id
   AND w.role_key='extra:medical-receptionist' AND w.required_service='clinic'
   AND w.shift_start=c.shift_start AND w.shift_end=c.shift_end AND w.economy_rev=c.economy_rev
  JOIN pop_pilot_duty_receipt k ON k.epoch_id=c.epoch AND k.request_id=c.checkin AND k.kind='checkin'
   AND k.actor_index=w.actor_index AND k.cid=w.cid AND k.generation=w.generation AND k.role_key=w.role_key
   AND k.assignment_id=w.assignment_id AND k.assignment_rev=w.assignment_rev AND k.employer_id=w.employer_id
   AND k.employer_rev=w.contract_rev AND k.shift_start=w.shift_start AND k.performed_at=w.shift_start
  WHERE c.pilot_id=NEW.pilot_id AND c.epoch=NEW.epoch AND c.cid=NEW.guide_cid
   AND c.permit=NEW.offer AND c.request_id=json_extract(NEW.record,'$.counter')
   AND c.station=json_extract(NEW.record,'$.employeeStation')
   AND c.assignment_id=json_extract(NEW.record,'$.guideAssignment')
   AND c.shift_start=json_extract(NEW.record,'$.shiftStart') AND c.shift_start<NEW.world_ms AND NEW.world_ms<c.shift_end
   AND (NEW.stage!=0 OR (
    json_extract(NEW.record,'$.walkStart')=c.shift_start AND json_extract(NEW.record,'$.walkMotion')=c.expected_motion
    AND NEW.motion_ms-c.expected_motion=NEW.world_ms-c.shift_start AND NEW.world_ms-c.shift_start BETWEEN 1 AND 600000
    AND json_extract(NEW.record,'$.employee.room')=w.desk_room
    AND json_extract(NEW.record,'$.employee.position[0]')=w.desk_x AND json_extract(NEW.record,'$.employee.position[1]')=w.desk_y
    AND json_extract(NEW.record,'$.employee.endMs')=(SELECT next_ms FROM pop_pilot_scene_receipts
     WHERE pilot_id=c.pilot_id AND epoch=c.epoch AND request_id=c.arrival AND cid=c.cid AND op='advance-commute')))
 ) THEN RAISE(ABORT,'authorized receptionist not at counter') END;
END;
-- Referral is a team support event. It cannot be recorded as a clinical
-- diagnosis, a prescription, a charge or a doctor's consultation.
CREATE TRIGGER pop_pilot_reception_service AFTER INSERT ON pop_pilot_community_event WHEN NEW.stage=1 BEGIN
 INSERT INTO pop_pilot_duty_receipt
 SELECT w.epoch,'intake:'||NEW.request_id,w.actor_index,w.cid,w.generation,w.assignment_id,w.assignment_rev,
  w.employer_id,w.contract_rev,w.role_key,w.shift_start,'service','clinic:team:refer','guide:'||NEW.request_id,NEW.world_ms
 FROM pop_pilot_community_counter c JOIN pop_pilot_work_held w
  ON w.pilot_id=c.pilot_id AND w.epoch=c.epoch AND w.shift_id=c.shift_id AND w.cid=c.cid
 JOIN pop_pilot_community_event q ON q.pilot_id=c.pilot_id AND q.epoch=c.epoch AND q.stage=0
  AND q.guide_cid=c.cid AND q.patient_cid=NEW.patient_cid AND q.offer=NEW.offer
 WHERE c.pilot_id=NEW.pilot_id AND c.epoch=NEW.epoch AND c.cid=NEW.guide_cid
  AND NEW.world_ms-q.world_ms>=600000 AND json_array_length(NEW.record,'$.attendance')>=10
  AND json_array_length(NEW.record,'$.attendance')=json_array_length(NEW.record,'$.intervals');
 SELECT CASE WHEN changes()!=1 THEN RAISE(ABORT,'signed waiting intervals required') END;
END;
