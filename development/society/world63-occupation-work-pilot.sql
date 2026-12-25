-- Approved dedicated synthetic POP D1 only. Depends on the dedicated identity,
-- economy, duty and scene migrations. No timer, no bootstrap and no real clock.
CREATE VIEW pop_pilot_work_held AS
 SELECT h.pilot_id AS pilot_id,h.epoch AS epoch,h.revision AS economy_rev,
  i.local_id AS local_id,i.actor_index AS actor_index,i.cid AS cid,i.generation AS generation,i.revision AS identity_rev,
  json_extract(a.value,'$.id') AS assignment_id,json_extract(a.value,'$.revision') AS assignment_rev,
  json_extract(e.value,'$.id') AS employer_id,json_extract(e.value,'$.contractRevision') AS contract_rev,
  json_extract(r.value,'$.key') AS role_key,json_extract(r.value,'$.service') AS required_service,
  json_extract(s.value,'$.shiftId') AS shift_id,json_extract(s.value,'$.startMs') AS shift_start,
  json_extract(s.value,'$.endMs') AS shift_end,json_extract(e.value,'$.desk.room') AS desk_room,
  json_extract(e.value,'$.desk.position[0]') AS desk_x,json_extract(e.value,'$.desk.position[1]') AS desk_y,
  json_extract(a.value,'$.shiftGroup') AS shift_group
 FROM pop_pilot_economy_head h
 JOIN pop_pilot_meta m ON m.pilot_id=h.pilot_id AND m.epoch=h.epoch AND m.mode='isolated-nonplayer-v1'
 JOIN json_each(h.body,'$.shifts') s
 JOIN json_each(h.body,'$.assignments') a ON json_extract(a.value,'$.id')=json_extract(s.value,'$.assignmentId')
 JOIN json_each(h.body,'$.employers') e ON json_extract(e.value,'$.id')=json_extract(a.value,'$.employerId')
 JOIN json_each(e.value,'$.roles') r ON json_extract(r.value,'$.key')=json_extract(a.value,'$.roleKey')
 JOIN pop_pilot_identity_employable i ON i.pilot_id=h.pilot_id AND i.epoch=h.epoch
  AND i.local_id=json_extract(a.value,'$.localId') AND i.cid=json_extract(a.value,'$.cid')
  AND i.generation=json_extract(a.value,'$.generation') AND i.revision=json_extract(a.value,'$.identityRevision')
  AND i.city=json_extract(e.value,'$.city') AND i.district_id=json_extract(e.value,'$.districtId')
  AND i.active=1 AND i.formal=0
 WHERE (SELECT count(*) FROM pop_pilot_meta)=1
 AND NOT EXISTS(SELECT 1 FROM sqlite_master WHERE type='table' AND lower(name)
  IN('society_world','society_entities','society_receipts','users','bank_accounts','sessions'))
 AND json_extract(h.body,'$.scope')='isolated-world63-occupation-economy-v1'
 AND json_extract(h.body,'$.formal')=0 AND json_extract(h.body,'$.epoch')=h.epoch
 AND json_extract(s.value,'$.status')='held' AND json_extract(s.value,'$.cid')=i.cid
 AND json_extract(s.value,'$.generation')=i.generation AND json_extract(s.value,'$.epoch')=h.epoch
 AND json_extract(s.value,'$.employerContractRevision')=json_extract(e.value,'$.contractRevision')
 AND json_extract(a.value,'$.active')=1 AND json_extract(e.value,'$.open')=1
 AND json_extract(e.value,'$.desk.source')='mapped-default-service-point';

CREATE VIEW pop_pilot_work_desk AS
 SELECT w.*,v.seq AS scene_seq,p.request_id AS arrival_receipt,d.request_id AS checkin_receipt,
  dh.world_version AS world_version,dh.scene_rev AS scene_rev,dh.world_ms AS world_ms,dh.motion_ms AS motion_ms,
  d.performed_at AS checked_in_at,w.shift_end AS post_until,'desk' AS post_kind
 FROM pop_pilot_work_held w
 JOIN pop_pilot_scene_state v ON v.pilot_id=w.pilot_id AND v.epoch=w.epoch AND v.local_id=w.local_id
  AND v.actor_index=w.actor_index AND v.cid=w.cid AND v.generation=w.generation
 JOIN pop_pilot_scene_receipts p ON p.pilot_id=v.pilot_id AND p.epoch=v.epoch AND p.local_id=v.local_id
  AND p.cid=v.cid AND p.generation=v.generation AND p.actor_index=v.actor_index AND p.identity_rev=w.identity_rev
  AND p.request_id=json_extract(v.body,'$.lastReceipt') AND p.op='advance-commute'
  AND p.expected_seq+1<=v.seq AND v.seq-(p.expected_seq+1)<=12
  AND json_remove(p.body,'$.seq')=json_remove(v.body,'$.seq')
 JOIN pop_pilot_duty_head dh ON dh.epoch_id=w.epoch AND dh.scope='private-pop-duty-d1-v1'
 JOIN pop_pilot_duty_binding b ON b.epoch_id=w.epoch AND b.actor_index=w.actor_index
  AND b.cid=w.cid AND b.generation=w.generation AND b.identity_rev=w.identity_rev
  AND b.assignment_id=w.assignment_id AND b.assignment_rev=w.assignment_rev AND b.role_key=w.role_key
  AND b.employer_id=w.employer_id AND b.employer_rev=w.contract_rev AND b.origin='authorized-local-placement'
  AND b.shift_group=w.shift_group
 JOIN pop_pilot_duty_receipt d ON d.epoch_id=w.epoch AND d.actor_index=w.actor_index
  AND d.assignment_id=w.assignment_id AND d.assignment_rev=w.assignment_rev AND d.cid=w.cid
  AND d.generation=w.generation AND d.role_key=w.role_key AND d.employer_id=w.employer_id
  AND d.employer_rev=w.contract_rev AND d.shift_start=w.shift_start AND d.kind='checkin'
  AND d.performed_at>=w.shift_start AND d.performed_at<=dh.world_ms AND d.performed_at<w.shift_end
  AND p.next_ms<=d.performed_at AND p.next_motion<=dh.motion_ms
  AND (SELECT count(DISTINCT x.expected_seq) FROM pop_pilot_scene_receipts x WHERE x.pilot_id=v.pilot_id AND x.epoch=v.epoch AND x.local_id=v.local_id
   AND x.actor_index=v.actor_index AND x.cid=v.cid AND x.generation=v.generation AND x.identity_rev=w.identity_rev
   AND x.op='wait-for-shift' AND x.expected_seq BETWEEN p.expected_seq+1 AND v.seq-1
   AND x.expected_ms>=p.next_ms AND x.next_ms<=d.performed_at AND x.next_motion<=dh.motion_ms
   AND json_extract(x.body,'$.seq')=x.expected_seq+1 AND json_remove(x.body,'$.seq')=json_remove(v.body,'$.seq')
  )=v.seq-(p.expected_seq+1)
 WHERE json_extract(v.body,'$.phase')='arrived'
 AND json_extract(v.body,'$.identityRevision')=w.identity_rev
 AND json_extract(v.body,'$.assignmentId')=w.assignment_id AND json_extract(v.body,'$.assignmentRevision')=w.assignment_rev
 AND json_extract(v.body,'$.employerId')=w.employer_id AND json_extract(v.body,'$.employerRevision')=w.contract_rev
 AND json_extract(v.body,'$.roleKey')=w.role_key AND json_extract(v.body,'$.room')=w.desk_room
 AND json_extract(v.body,'$.position[0]')=w.desk_x AND json_extract(v.body,'$.position[1]')=w.desk_y
 AND json_extract(v.body,'$.walked')>0 AND json_extract(v.body,'$.crossedDoors')>=2;

CREATE TABLE pop_pilot_work_interval(
 pilot_id TEXT NOT NULL,epoch TEXT NOT NULL,request_id TEXT NOT NULL,permit_id TEXT NOT NULL,
 principal TEXT NOT NULL,local_id TEXT NOT NULL,actor_index INTEGER NOT NULL,cid TEXT NOT NULL,
 generation INTEGER NOT NULL,identity_rev INTEGER NOT NULL,assignment_id TEXT NOT NULL,assignment_rev INTEGER NOT NULL,
 employer_id TEXT NOT NULL,contract_rev INTEGER NOT NULL,role_key TEXT NOT NULL,shift_id TEXT NOT NULL,
 shift_start INTEGER NOT NULL,shift_end INTEGER NOT NULL,scene_seq INTEGER NOT NULL,
 arrival_receipt TEXT NOT NULL,checkin_receipt TEXT NOT NULL,economy_rev INTEGER NOT NULL,
 expected_world INTEGER NOT NULL,expected_scene INTEGER NOT NULL,expected_motion INTEGER NOT NULL,
 start_ms INTEGER NOT NULL,end_ms INTEGER NOT NULL,
 PRIMARY KEY(pilot_id,epoch,request_id),
 UNIQUE(pilot_id,epoch,permit_id), UNIQUE(pilot_id,epoch,shift_id,start_ms),
 CHECK(start_ms>=shift_start AND end_ms<=shift_end AND end_ms>start_ms AND end_ms-start_ms<=600000)
) STRICT;
-- Empty, deliberate extension seams. An explicitly approved academic trial
-- can install its two audited projections after the real academic migration.
CREATE VIEW pop_pilot_work_classroom AS SELECT * FROM pop_pilot_work_desk WHERE 0;
CREATE VIEW pop_pilot_work_position AS SELECT * FROM pop_pilot_work_desk UNION ALL SELECT * FROM pop_pilot_work_classroom;
CREATE VIEW pop_pilot_work_external_span AS
 SELECT pilot_id,epoch,local_id,actor_index,cid,generation,identity_rev,assignment_id,assignment_rev,employer_id,contract_rev,
  role_key,shift_id,shift_start,shift_end,start_ms,end_ms,expected_world+1 AS world_version,
  expected_scene+1 AS clock_revision,request_id AS receipt_id FROM pop_pilot_work_interval WHERE 0;
-- Service records are independent of measured intervals. An academic
-- position or unlinked duty note cannot substitute for an actual class.
CREATE VIEW pop_pilot_work_academic_event AS
 SELECT pilot_id,epoch,local_id,shift_id,'' AS proof,shift_start AS performed_at FROM pop_pilot_work_held WHERE 0;
CREATE VIEW pop_pilot_work_verified_event AS
 SELECT w.pilot_id,w.epoch,w.local_id,w.shift_id,d.proof_key AS proof,d.performed_at AS performed_at
 FROM pop_pilot_work_held w JOIN pop_pilot_duty_receipt d ON d.epoch_id=w.epoch AND d.actor_index=w.actor_index
  AND d.cid=w.cid AND d.generation=w.generation AND d.assignment_id=w.assignment_id AND d.assignment_rev=w.assignment_rev
  AND d.role_key=w.role_key AND d.employer_id=w.employer_id AND d.employer_rev=w.contract_rev AND d.shift_start=w.shift_start
  AND d.kind='service' AND d.performed_at>=w.shift_start AND d.performed_at<w.shift_end
  AND substr(d.reference_key,1,length(w.required_service)+1)=w.required_service||':'
 WHERE w.required_service!='lesson'
 UNION ALL SELECT * FROM pop_pilot_work_academic_event;
CREATE VIEW pop_pilot_work_span AS
 SELECT pilot_id,epoch,local_id,actor_index,cid,generation,identity_rev,assignment_id,assignment_rev,employer_id,contract_rev,
  role_key,shift_id,shift_start,shift_end,start_ms,end_ms,expected_world+1 AS world_version,
  expected_scene+1 AS clock_revision,request_id AS receipt_id FROM pop_pilot_work_interval
 UNION ALL SELECT * FROM pop_pilot_work_external_span;
CREATE TRIGGER pop_pilot_work_validate BEFORE INSERT ON pop_pilot_work_interval BEGIN
 SELECT CASE WHEN NOT EXISTS(
  SELECT 1 FROM pop_pilot_work_position d WHERE d.pilot_id=NEW.pilot_id AND d.epoch=NEW.epoch
  AND d.local_id=NEW.local_id AND d.actor_index=NEW.actor_index AND d.cid=NEW.cid
  AND d.generation=NEW.generation AND d.identity_rev=NEW.identity_rev AND d.assignment_id=NEW.assignment_id
  AND d.assignment_rev=NEW.assignment_rev AND d.employer_id=NEW.employer_id AND d.contract_rev=NEW.contract_rev
  AND d.role_key=NEW.role_key AND d.shift_id=NEW.shift_id AND d.shift_start=NEW.shift_start AND d.shift_end=NEW.shift_end
  AND d.scene_seq=NEW.scene_seq AND d.arrival_receipt=NEW.arrival_receipt AND d.checkin_receipt=NEW.checkin_receipt
  AND d.economy_rev=NEW.economy_rev AND d.world_version=NEW.expected_world AND d.scene_rev=NEW.expected_scene
  AND d.motion_ms=NEW.expected_motion AND d.world_ms=NEW.start_ms AND NEW.end_ms<=d.post_until)
 THEN RAISE(ABORT,'pilot_work_authority_changed') END;
 SELECT CASE WHEN NEW.start_ms!=coalesce((SELECT max(i.end_ms) FROM pop_pilot_work_span i
 WHERE i.pilot_id=NEW.pilot_id AND i.epoch=NEW.epoch AND i.shift_id=NEW.shift_id),NEW.shift_start)
 THEN RAISE(ABORT,'pilot_work_gap') END;
END;
CREATE TRIGGER pop_pilot_work_commit AFTER INSERT ON pop_pilot_work_interval BEGIN
 UPDATE pop_pilot_duty_head SET world_version=world_version+1,scene_rev=scene_rev+1,world_ms=NEW.end_ms
 WHERE epoch_id=NEW.epoch AND scope='private-pop-duty-d1-v1' AND world_version=NEW.expected_world
 AND scene_rev=NEW.expected_scene AND world_ms=NEW.start_ms AND motion_ms=NEW.expected_motion;
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM pop_pilot_duty_head WHERE epoch_id=NEW.epoch
 AND scope='private-pop-duty-d1-v1' AND world_version=NEW.expected_world+1 AND scene_rev=NEW.expected_scene+1
 AND world_ms=NEW.end_ms AND motion_ms=NEW.expected_motion)
 THEN RAISE(ABORT,'pilot_work_clock_not_advanced') END;
END;
CREATE TRIGGER pop_pilot_work_no_rewrite BEFORE UPDATE ON pop_pilot_work_interval BEGIN
 SELECT RAISE(ABORT,'pilot_work_immutable');
END;
CREATE TRIGGER pop_pilot_work_no_delete BEFORE DELETE ON pop_pilot_work_interval BEGIN
 SELECT RAISE(ABORT,'pilot_work_immutable');
END;
