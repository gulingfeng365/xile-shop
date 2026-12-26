-- Only after the original identity, economy, duty, scene, work and clinic
-- schemas in a NEW, marked, private D1. Never migrate trial-clinic-city1.
CREATE TABLE pop_pilot_health_visit(
 pilot_id TEXT PRIMARY KEY CHECK(pilot_id='trial-health-city1'),
 epoch TEXT NOT NULL CHECK(epoch='synthetic.pop.health.city1.v2'),
 patient_cid TEXT NOT NULL,employer_id TEXT NOT NULL CHECK(employer_id='pilot:trial-health-city1:hospital'),
 forms INTEGER NOT NULL CHECK(forms>=0),nursing_kits INTEGER NOT NULL CHECK(nursing_kits>=0),
 lab_packs INTEGER NOT NULL CHECK(lab_packs>=0),revision INTEGER NOT NULL DEFAULT 0,
 queued_ms INTEGER,care_request TEXT,closed_ms INTEGER
) STRICT;
-- Archive the full arrival and the subsequent collision-checked physical move.
-- One worker leaves the shared check-in desk before another one may use it.
-- All historic movement, assignment, check-in and identity rows remain intact.
CREATE TABLE pop_pilot_health_post(
 pilot_id TEXT NOT NULL REFERENCES pop_pilot_health_visit(pilot_id),epoch TEXT NOT NULL,
 local_id TEXT NOT NULL,actor_index INTEGER NOT NULL,cid TEXT NOT NULL UNIQUE,generation INTEGER NOT NULL,
 role_key TEXT NOT NULL UNIQUE CHECK(role_key!='base:0'),checkin TEXT NOT NULL UNIQUE,
 request_id TEXT NOT NULL UNIQUE,expected_world INTEGER NOT NULL,expected_scene INTEGER NOT NULL,
 expected_ms INTEGER NOT NULL,expected_motion INTEGER NOT NULL,economy_rev INTEGER NOT NULL,
 from_body TEXT NOT NULL CHECK(json_valid(from_body)),body TEXT NOT NULL CHECK(json_valid(body)),
 steps INTEGER NOT NULL CHECK(steps IN(1,2)),x INTEGER NOT NULL,y INTEGER NOT NULL,
 PRIMARY KEY(pilot_id,epoch,local_id),UNIQUE(x,y)
) STRICT;
-- Current contracts and receipt links are joined, not cached as permanent authority.
CREATE VIEW pop_pilot_health_active AS
 SELECT v.pilot_id,v.epoch,v.patient_cid,v.employer_id,v.revision,h.world_version,h.scene_rev,h.world_ms,h.motion_ms,
  m.revision AS economy_rev,i.local_id,i.actor_index,i.cid,i.generation,i.revision AS identity_rev,
  d.assignment_id,d.assignment_rev,d.employer_rev,d.role_key,d.shift_start,d.request_id AS checkin,
  d.performed_at AS checked_in,d.shift_start+json_extract(e.value,'$.shiftMs') AS shift_end
 FROM pop_pilot_health_visit v
 JOIN pop_pilot_meta t ON t.pilot_id=v.pilot_id AND t.epoch=v.epoch AND t.mode='isolated-nonplayer-v1'
 JOIN pop_pilot_duty_head h ON h.epoch_id=v.epoch AND h.scope='private-pop-duty-d1-v1'
 JOIN pop_pilot_economy_head m ON m.pilot_id=v.pilot_id AND m.epoch=v.epoch
 JOIN json_each(m.body,'$.employers') e ON json_extract(e.value,'$.id')=v.employer_id
  AND json_extract(e.value,'$.open')=1 AND json_extract(e.value,'$.sector')=4 AND json_extract(e.value,'$.city')=1
  AND json_extract(e.value,'$.worksite.plotId')='district-1-4' AND json_extract(e.value,'$.worksite.floor')=1
  AND json_extract(e.value,'$.desk.room')='district-1-4:1'
  AND json_extract(e.value,'$.desk.position[0]')=420 AND json_extract(e.value,'$.desk.position[1]')=250
 JOIN json_each(m.body,'$.assignments') a ON json_extract(a.value,'$.employerId')=v.employer_id AND json_extract(a.value,'$.active')=1
 JOIN pop_pilot_identity_employable i ON i.epoch=v.epoch AND i.pilot_id=v.pilot_id AND i.formal=0 AND i.active=1
  AND i.cid=json_extract(a.value,'$.cid') AND i.generation=json_extract(a.value,'$.generation')
  AND i.local_id=json_extract(a.value,'$.localId') AND i.revision=json_extract(a.value,'$.identityRevision')
  AND i.city=1 AND i.district_id=json_extract(e.value,'$.districtId')
 JOIN pop_pilot_duty_binding b ON b.epoch_id=v.epoch AND b.actor_index=i.actor_index
  AND b.actor_id=i.local_id AND b.cid=i.cid AND b.generation=i.generation AND b.identity_rev=i.revision
  AND b.assignment_id=json_extract(a.value,'$.id') AND b.assignment_rev=json_extract(a.value,'$.revision')
  AND b.employer_id=v.employer_id AND b.employer_rev=json_extract(e.value,'$.contractRevision')
  AND b.role_key=json_extract(a.value,'$.roleKey') AND b.shift_group=json_extract(a.value,'$.shiftGroup')
  AND b.origin='authorized-local-placement'
 JOIN pop_pilot_duty_receipt d ON d.epoch_id=b.epoch_id AND d.actor_index=b.actor_index AND d.cid=b.cid
  AND d.generation=b.generation AND d.assignment_id=b.assignment_id AND d.assignment_rev=b.assignment_rev
  AND d.employer_id=b.employer_id AND d.employer_rev=b.employer_rev AND d.role_key=b.role_key
  AND d.kind='checkin' AND d.reference_key='desk' AND d.performed_at<=h.world_ms
  AND d.shift_start+json_extract(e.value,'$.shiftMs')>h.world_ms
  AND (d.shift_start+28800000)%86400000=json_extract(e.value,'$.shifts['||b.shift_group||'].startMinute')*60000
 WHERE (SELECT count(*) FROM pop_pilot_meta)=1
  AND NOT EXISTS(SELECT 1 FROM sqlite_master WHERE lower(name) IN
    ('users','sessions','accounts','bank_accounts','society_world','society_entities','society_receipts'));

CREATE TRIGGER pop_pilot_health_post_verify BEFORE INSERT ON pop_pilot_health_post BEGIN
 SELECT CASE WHEN NOT EXISTS(
  SELECT 1 FROM pop_pilot_work_desk d WHERE d.pilot_id=NEW.pilot_id AND d.epoch=NEW.epoch
   AND d.local_id=NEW.local_id AND d.cid=NEW.cid AND d.actor_index=NEW.actor_index AND d.generation=NEW.generation
   AND d.role_key=NEW.role_key AND d.checkin_receipt=NEW.checkin AND d.required_service='clinic'
   AND d.checked_in_at=d.shift_start AND d.shift_start=NEW.expected_ms AND d.economy_rev=NEW.economy_rev
   AND d.world_version=NEW.expected_world AND d.scene_rev=NEW.expected_scene AND d.motion_ms=NEW.expected_motion
 ) THEN RAISE(ABORT,'funded exact-start check-in required') END;
 SELECT CASE WHEN NOT EXISTS(
  SELECT 1 FROM pop_pilot_health_active a
  JOIN pop_pilot_scene_state s ON s.pilot_id=a.pilot_id AND s.epoch=a.epoch AND s.cid=a.cid
   AND s.local_id=a.local_id AND s.actor_index=a.actor_index AND s.generation=a.generation
  JOIN pop_pilot_scene_receipts r ON r.pilot_id=s.pilot_id AND r.epoch=s.epoch AND r.local_id=s.local_id AND r.cid=s.cid
   AND r.request_id=json_extract(s.body,'$.lastReceipt') AND r.op='advance-commute'
   AND r.identity_rev=a.identity_rev AND r.generation=a.generation AND r.actor_index=a.actor_index
   AND r.next_ms<=a.checked_in AND json_remove(r.body,'$.seq')=json_remove(s.body,'$.seq')
  WHERE a.pilot_id=NEW.pilot_id AND a.epoch=NEW.epoch AND a.local_id=NEW.local_id AND a.role_key=NEW.role_key
   AND a.actor_index=NEW.actor_index AND a.cid=NEW.cid AND a.generation=NEW.generation AND a.checkin=NEW.checkin
   AND a.world_version=NEW.expected_world AND a.scene_rev=NEW.expected_scene AND a.world_ms=NEW.expected_ms
   AND a.motion_ms=NEW.expected_motion AND a.economy_rev=NEW.economy_rev AND a.shift_end>a.world_ms+NEW.steps*8000
   AND s.body=NEW.from_body AND s.seq=json_extract(s.body,'$.seq') AND json_extract(s.body,'$.phase')='arrived'
   AND json_extract(s.body,'$.room')='district-1-4:1' AND json_extract(s.body,'$.crossedDoors')=2
   AND json_extract(s.body,'$.position[0]')=420 AND json_extract(s.body,'$.position[1]')=250
   AND json_extract(s.body,'$.assignmentId')=a.assignment_id AND json_extract(s.body,'$.assignmentRevision')=a.assignment_rev
   AND json_extract(s.body,'$.roleKey')=a.role_key AND json_extract(s.body,'$.employerRevision')=a.employer_rev
   AND json_extract(NEW.body,'$.localId')=a.local_id AND json_extract(NEW.body,'$.cid')=a.cid
   AND json_extract(NEW.body,'$.phase')='arrived' AND json_extract(NEW.body,'$.room')='district-1-4:1'
   AND json_extract(NEW.body,'$.position[0]')=NEW.x AND json_extract(NEW.body,'$.position[1]')=NEW.y
   AND json_extract(NEW.body,'$.walked')>json_extract(s.body,'$.walked') AND json_extract(NEW.body,'$.seq')=s.seq+NEW.steps
   AND NOT EXISTS(SELECT 1 FROM pop_pilot_clinic_actions)
 ) THEN RAISE(ABORT,'health post evidence changed') END;
END;
CREATE TRIGGER pop_pilot_health_post_transfer AFTER INSERT ON pop_pilot_health_post BEGIN
 -- Transfer exactly this transient desk occupant, after persisting the source
 -- verbatim above. The original scene owner is not the stationary post owner.
 DELETE FROM pop_pilot_scene_state WHERE pilot_id=NEW.pilot_id AND epoch=NEW.epoch
  AND local_id=NEW.local_id AND cid=NEW.cid AND generation=NEW.generation AND body=NEW.from_body;
 SELECT CASE WHEN changes()!=1 THEN RAISE(ABORT,'desk transfer lost') END;
 UPDATE pop_pilot_duty_head SET world_version=world_version+1,scene_rev=scene_rev+1,
  world_ms=world_ms+NEW.steps*8000,motion_ms=motion_ms+NEW.steps*8000 WHERE epoch_id=NEW.epoch;
END;
CREATE TRIGGER pop_pilot_health_no_second_commute BEFORE INSERT ON pop_pilot_scene_receipts
 WHEN EXISTS(SELECT 1 FROM pop_pilot_health_post p WHERE p.pilot_id=NEW.pilot_id AND p.epoch=NEW.epoch AND p.cid=NEW.cid)
 OR (NEW.op='start-commute' AND EXISTS(SELECT 1 FROM pop_pilot_scene_state))
 BEGIN SELECT RAISE(ABORT,'desk occupied or already posted'); END;
CREATE TRIGGER pop_pilot_health_posts_no_rewrite BEFORE UPDATE ON pop_pilot_health_post BEGIN SELECT RAISE(ABORT,'stationary post immutable'); END;
CREATE TRIGGER pop_pilot_health_posts_no_delete BEFORE DELETE ON pop_pilot_health_post BEGIN SELECT RAISE(ABORT,'stationary post immutable'); END;

-- Spatial capacity checks are on-duty work, independent of any patient.
-- Keep them separate from appointments, clinical outcomes and paid care.
CREATE TABLE pop_pilot_health_opening(
 request_id TEXT PRIMARY KEY,op TEXT NOT NULL UNIQUE,pilot_id TEXT NOT NULL REFERENCES pop_pilot_health_visit(pilot_id),
 epoch TEXT NOT NULL,role_key TEXT NOT NULL UNIQUE,local_id TEXT NOT NULL,cid TEXT NOT NULL UNIQUE,
 checkin TEXT NOT NULL,expected_world INTEGER NOT NULL,expected_scene INTEGER NOT NULL,expected_ms INTEGER NOT NULL,
 economy_rev INTEGER NOT NULL,post_request TEXT NOT NULL REFERENCES pop_pilot_health_post(request_id),
 routes TEXT NOT NULL CHECK(json_valid(routes) AND json_type(routes)='array')
) STRICT;
CREATE TRIGGER pop_pilot_health_verify_opening BEFORE INSERT ON pop_pilot_health_opening BEGIN
 SELECT CASE WHEN NOT EXISTS(
  SELECT 1 FROM pop_pilot_health_active a JOIN pop_pilot_health_post p ON p.cid=a.cid
   AND p.role_key=a.role_key AND p.local_id=a.local_id AND p.checkin=a.checkin AND p.generation=a.generation
  WHERE a.pilot_id=NEW.pilot_id AND a.epoch=NEW.epoch AND a.cid=NEW.cid AND a.local_id=NEW.local_id
   AND a.checkin=NEW.checkin AND a.role_key=NEW.role_key AND a.economy_rev=NEW.economy_rev
   AND a.world_version=NEW.expected_world AND a.scene_rev=NEW.expected_scene AND a.world_ms=NEW.expected_ms
   AND a.revision=0 AND p.request_id=NEW.post_request AND NOT EXISTS(SELECT 1 FROM pop_pilot_clinic_actions)
   AND (SELECT count(*) FROM pop_pilot_health_active)=11
   AND CASE NEW.op
    WHEN 'transfer-route' THEN a.role_key='base:3' AND json_array_length(NEW.routes)=1
     AND json_extract(NEW.routes,'$[0].to')='[420,290]'
    WHEN 'family-space' THEN a.role_key='extra:pediatrician' AND json_array_length(NEW.routes)=2
     AND json_extract(NEW.routes,'$[0].to')='[210,294]' AND json_extract(NEW.routes,'$[1].to')='[246,294]'
    WHEN 'dental-space' THEN a.role_key='extra:dentist' AND json_array_length(NEW.routes)=1
     AND json_extract(NEW.routes,'$[0].to')='[644,276]'
    ELSE 0 END
 ) THEN RAISE(ABORT,'opening requires staffed service space') END;
END;
CREATE TRIGGER pop_pilot_health_record_opening AFTER INSERT ON pop_pilot_health_opening BEGIN
 INSERT INTO pop_pilot_duty_receipt
 SELECT epoch,'health:'||NEW.request_id,actor_index,cid,generation,assignment_id,assignment_rev,employer_id,employer_rev,
  role_key,shift_start,'service','clinic:team:'||NEW.op,'health-post:'||NEW.request_id,world_ms
 FROM pop_pilot_health_active WHERE cid=NEW.cid AND checkin=NEW.checkin;
 SELECT CASE WHEN changes()!=1 THEN RAISE(ABORT,'opening duty evidence unavailable') END;
 UPDATE pop_pilot_duty_head SET world_version=world_version+1,scene_rev=scene_rev+1 WHERE epoch_id=NEW.epoch;
END;
CREATE TRIGGER pop_pilot_health_opening_no_rewrite BEFORE UPDATE ON pop_pilot_health_opening BEGIN SELECT RAISE(ABORT,'opening immutable'); END;
CREATE TRIGGER pop_pilot_health_opening_no_delete BEFORE DELETE ON pop_pilot_health_opening BEGIN SELECT RAISE(ABORT,'opening immutable'); END;
CREATE TRIGGER pop_pilot_health_open BEFORE INSERT ON pop_pilot_clinic_actions BEGIN
 SELECT CASE WHEN (SELECT count(*) FROM pop_pilot_health_opening o
   JOIN pop_pilot_health_active a ON a.checkin=o.checkin AND a.cid=o.cid AND a.role_key=o.role_key
   JOIN pop_pilot_duty_receipt d ON d.epoch_id=o.epoch AND d.request_id='health:'||o.request_id
    AND d.cid=o.cid AND d.kind='service' AND d.reference_key='clinic:team:'||o.op AND d.proof_key='health-post:'||o.request_id
   WHERE o.pilot_id=NEW.pilot_id AND o.epoch=NEW.epoch)!=3 OR (SELECT count(*) FROM pop_pilot_health_active)!=11
  THEN RAISE(ABORT,'staff or opening proof lost') END;
END;

CREATE TABLE pop_pilot_health_task(
 request_id TEXT PRIMARY KEY,op TEXT NOT NULL UNIQUE,pilot_id TEXT NOT NULL REFERENCES pop_pilot_health_visit(pilot_id),epoch TEXT NOT NULL,
 patient_cid TEXT NOT NULL,role_key TEXT NOT NULL,local_id TEXT NOT NULL,cid TEXT NOT NULL,checkin TEXT NOT NULL,
 expected_world INTEGER NOT NULL,expected_scene INTEGER NOT NULL,expected_ms INTEGER NOT NULL,economy_rev INTEGER NOT NULL,
 expected_rev INTEGER NOT NULL UNIQUE,post_request TEXT NOT NULL REFERENCES pop_pilot_health_post(request_id)
) STRICT;
CREATE TRIGGER pop_pilot_health_task_verify BEFORE INSERT ON pop_pilot_health_task BEGIN
 SELECT CASE WHEN NOT EXISTS(
  SELECT 1 FROM pop_pilot_health_active a JOIN pop_pilot_health_post p ON p.pilot_id=a.pilot_id
   AND p.epoch=a.epoch AND p.local_id=a.local_id AND p.cid=a.cid AND p.generation=a.generation
   AND p.role_key=a.role_key AND p.actor_index=a.actor_index AND p.checkin=a.checkin
  JOIN pop_pilot_clinic_patient c ON c.pilot_id=a.pilot_id AND c.epoch=a.epoch AND c.cid=a.patient_cid
  JOIN pop_pilot_clinic_unit u ON u.pilot_id=a.pilot_id AND u.epoch=a.epoch AND u.employer_id=a.employer_id
  WHERE a.pilot_id=NEW.pilot_id AND a.epoch=NEW.epoch AND a.cid=NEW.cid AND a.patient_cid=NEW.patient_cid
   AND a.local_id=NEW.local_id AND a.role_key=NEW.role_key AND a.checkin=NEW.checkin AND p.request_id=NEW.post_request
   AND a.world_version=NEW.expected_world AND a.scene_rev=NEW.expected_scene AND a.world_ms=NEW.expected_ms
   AND a.economy_rev=NEW.economy_rev AND a.revision=NEW.expected_rev
   AND json_extract(c.motion,'$.phase')='arrived' AND json_extract(c.motion,'$.room')='district-1-4:1'
   AND json_extract(c.motion,'$.position[0]')=420 AND json_extract(c.motion,'$.position[1]')=290
   AND json_extract(c.motion,'$.crossedDoors')=2 AND c.seq=json_extract(c.motion,'$.seq')
   AND EXISTS(SELECT 1 FROM pop_pilot_clinic_actions x WHERE x.patient_cid=c.cid AND x.op='patient-step' AND x.patient_motion=c.motion)
   AND (NEW.op!='pharmacy' OR (u.stock>0 AND c.balance>=12))
 ) THEN RAISE(ABORT,'await actual patient and staff') END;
 -- Actions have different meanings. A station readiness check never claims
 -- that this patient underwent a procedure or that a result was obtained.
 SELECT CASE WHEN NOT EXISTS(
  SELECT 1 FROM pop_pilot_health_visit v WHERE v.revision=NEW.expected_rev AND v.closed_ms IS NULL AND
   CASE NEW.op
    WHEN 'queue' THEN NEW.role_key='extra:medical-receptionist' AND v.revision=0 AND v.forms>0
    WHEN 'nursing' THEN NEW.role_key='base:1' AND v.revision=1 AND v.nursing_kits>0 AND NEW.expected_ms>=v.queued_ms+600000
    WHEN 'review' THEN NEW.role_key='extra:family-doctor' AND v.revision=2
    WHEN 'laboratory' THEN NEW.role_key='extra:lab-technician' AND v.revision=3 AND v.lab_packs>0
    WHEN 'pharmacy' THEN NEW.role_key='base:2' AND v.revision=4
    WHEN 'rehab' THEN NEW.role_key='extra:physiotherapist' AND v.revision=6 AND v.care_request IS NOT NULL
    WHEN 'audit' THEN NEW.role_key='base:4' AND v.revision=7 AND EXISTS(
     SELECT 1 FROM pop_pilot_clinic_actions x JOIN pop_pilot_duty_receipt d ON d.epoch_id=x.epoch
      AND d.request_id='clinic:'||x.request_id AND d.kind='service' AND d.cid=x.doctor_cid
      AND d.reference_key='clinic:'||x.request_id AND d.proof_key='clinician:'||x.request_id
     JOIN pop_pilot_clinic_patient c ON c.cid=x.patient_cid AND c.balance=x.after_balance AND c.body=x.after_body
     JOIN pop_pilot_clinic_unit u ON u.employer_id=x.employer_id AND u.stock=x.after_stock AND u.cash=x.after_cash
     WHERE x.request_id=v.care_request AND x.op='care' AND x.patient_cid=v.patient_cid)
    ELSE 0 END
 ) THEN RAISE(ABORT,'invalid task sequence or resources') END;
END;
CREATE TRIGGER pop_pilot_health_task_commit AFTER INSERT ON pop_pilot_health_task BEGIN
 INSERT INTO pop_pilot_duty_receipt
 SELECT epoch,'health:'||NEW.request_id,actor_index,cid,generation,assignment_id,assignment_rev,employer_id,employer_rev,
  role_key,shift_start,'service','clinic:team:'||NEW.op,'health-post:'||NEW.request_id,world_ms
 FROM pop_pilot_health_active WHERE cid=NEW.cid AND checkin=NEW.checkin;
 SELECT CASE WHEN changes()!=1 THEN RAISE(ABORT,'health task duty proof missing') END;
 UPDATE pop_pilot_health_visit SET revision=revision+1,forms=forms-(NEW.op='queue'),
  nursing_kits=nursing_kits-(NEW.op='nursing'),lab_packs=lab_packs-(NEW.op='laboratory'),
  queued_ms=CASE WHEN NEW.op='queue' THEN NEW.expected_ms ELSE queued_ms END,
  closed_ms=CASE WHEN NEW.op='audit' THEN NEW.expected_ms ELSE closed_ms END WHERE pilot_id=NEW.pilot_id;
 UPDATE pop_pilot_duty_head SET world_version=world_version+1,scene_rev=scene_rev+1 WHERE epoch_id=NEW.epoch;
END;
CREATE TRIGGER pop_pilot_health_tasks_no_rewrite BEFORE UPDATE ON pop_pilot_health_task BEGIN SELECT RAISE(ABORT,'task immutable'); END;
CREATE TRIGGER pop_pilot_health_tasks_no_delete BEFORE DELETE ON pop_pilot_health_task BEGIN SELECT RAISE(ABORT,'task immutable'); END;
-- Conserve one approved visit even for concurrent, different browser IDs.
-- The original clinic trigger still exclusively owns all stock, money and body changes.
CREATE UNIQUE INDEX pop_pilot_health_one_charge ON pop_pilot_clinic_actions(patient_cid) WHERE op='care';
CREATE TRIGGER pop_pilot_health_can_charge BEFORE INSERT ON pop_pilot_clinic_actions WHEN NEW.op='care' BEGIN
 SELECT CASE WHEN NOT EXISTS(
  SELECT 1 FROM pop_pilot_health_visit v JOIN pop_pilot_health_active a ON a.pilot_id=v.pilot_id AND a.cid=NEW.doctor_cid
  WHERE v.revision=5 AND v.patient_cid=NEW.patient_cid AND v.care_request IS NULL AND a.role_key='base:0'
   AND a.checkin IS NOT NULL AND a.world_ms=NEW.expected_ms
   AND (SELECT count(*) FROM pop_pilot_health_task t
    JOIN pop_pilot_health_active f ON f.cid=t.cid AND f.role_key=t.role_key AND f.checkin=t.checkin
    JOIN pop_pilot_health_post p ON p.request_id=t.post_request AND p.checkin=f.checkin
    JOIN pop_pilot_duty_receipt d ON d.request_id='health:'||t.request_id AND d.cid=t.cid AND d.kind='service'
     AND d.proof_key='health-post:'||t.request_id AND d.reference_key='clinic:team:'||t.op
    WHERE t.patient_cid=v.patient_cid AND t.op IN ('queue','nursing','review','laboratory','pharmacy'))=5
 ) THEN RAISE(ABORT,'no billable active visit') END;
END;
CREATE TRIGGER pop_pilot_health_billed AFTER INSERT ON pop_pilot_clinic_actions WHEN NEW.op='care' BEGIN
 UPDATE pop_pilot_health_visit SET care_request=NEW.request_id,revision=6 WHERE patient_cid=NEW.patient_cid;
END;

-- Record simultaneous work at the ten support stations. Only a transition
-- signed by the shared scene, desk handoff, original patient or work owner
-- can advance this record. A change to the clock alone cannot generate pay.
-- The worker at the common check-in desk is still handled by the original
-- owner. Its exact-start reservation is verified before the physical walk.
CREATE TABLE pop_pilot_health_frame(
 pilot_id TEXT NOT NULL,epoch TEXT NOT NULL,local_id TEXT NOT NULL,actor_index INTEGER NOT NULL,
 cid TEXT NOT NULL,generation INTEGER NOT NULL,identity_rev INTEGER NOT NULL,assignment_id TEXT NOT NULL,
 assignment_rev INTEGER NOT NULL,employer_id TEXT NOT NULL,contract_rev INTEGER NOT NULL,role_key TEXT NOT NULL,
 shift_id TEXT NOT NULL,shift_start INTEGER NOT NULL,shift_end INTEGER NOT NULL,start_ms INTEGER NOT NULL,
 end_ms INTEGER NOT NULL,world_version INTEGER NOT NULL,clock_revision INTEGER NOT NULL,receipt_id TEXT NOT NULL UNIQUE,
 PRIMARY KEY(shift_id,start_ms),CHECK(start_ms>=shift_start AND end_ms<=shift_end AND end_ms>start_ms AND end_ms-start_ms<=600000)
) STRICT;
CREATE TRIGGER pop_pilot_health_capture AFTER UPDATE OF world_ms ON pop_pilot_duty_head
 WHEN NEW.world_ms>OLD.world_ms AND NEW.world_ms-OLD.world_ms<=600000
 AND NEW.world_version=OLD.world_version+1 AND NEW.scene_rev=OLD.scene_rev+1 AND OLD.epoch_id=NEW.epoch_id
 AND (
  EXISTS(SELECT 1 FROM pop_pilot_health_post p WHERE p.epoch=OLD.epoch_id AND p.expected_world=OLD.world_version
   AND p.expected_scene=OLD.scene_rev AND p.expected_ms=OLD.world_ms AND p.expected_motion=OLD.motion_ms
   AND NEW.world_ms=OLD.world_ms+p.steps*8000 AND NEW.motion_ms=OLD.motion_ms+p.steps*8000)
  OR EXISTS(SELECT 1 FROM pop_pilot_scene_receipts r WHERE r.epoch=OLD.epoch_id AND r.expected_world=OLD.world_version
   AND r.expected_scene=OLD.scene_rev AND r.op IN('advance-commute','wait-for-shift')
   AND r.expected_ms=OLD.world_ms AND r.next_ms=NEW.world_ms AND r.expected_motion=OLD.motion_ms AND r.next_motion=NEW.motion_ms)
  OR EXISTS(SELECT 1 FROM pop_pilot_clinic_actions a WHERE a.epoch=OLD.epoch_id AND a.expected_world=OLD.world_version
   AND a.expected_scene=OLD.scene_rev AND a.op='patient-step' AND a.expected_ms=OLD.world_ms AND a.next_ms=NEW.world_ms
   AND a.expected_motion=OLD.motion_ms AND a.next_motion=NEW.motion_ms)
  OR EXISTS(SELECT 1 FROM pop_pilot_work_interval i WHERE i.epoch=OLD.epoch_id AND i.expected_world=OLD.world_version
   AND i.expected_scene=OLD.scene_rev AND i.start_ms=OLD.world_ms AND i.end_ms=NEW.world_ms
   AND i.expected_motion=OLD.motion_ms AND NEW.motion_ms=OLD.motion_ms AND i.role_key='base:0')
 ) BEGIN
 INSERT INTO pop_pilot_health_frame
 SELECT w.pilot_id,w.epoch,w.local_id,w.actor_index,w.cid,w.generation,w.identity_rev,w.assignment_id,
  w.assignment_rev,w.employer_id,w.contract_rev,w.role_key,w.shift_id,w.shift_start,w.shift_end,
  OLD.world_ms,min(w.shift_end,NEW.world_ms),NEW.world_version,NEW.scene_rev,
  'health-station:'||w.actor_index||':'||NEW.world_version
 FROM pop_pilot_work_held w
 JOIN pop_pilot_health_post p ON p.pilot_id=w.pilot_id AND p.epoch=w.epoch AND p.cid=w.cid
  AND p.local_id=w.local_id AND p.actor_index=w.actor_index AND p.generation=w.generation AND p.role_key=w.role_key
  AND p.expected_ms=w.shift_start AND p.expected_world<=OLD.world_version AND p.economy_rev<=w.economy_rev
 JOIN pop_pilot_duty_binding b ON b.epoch_id=w.epoch AND b.actor_index=w.actor_index AND b.cid=w.cid
  AND b.generation=w.generation AND b.identity_rev=w.identity_rev AND b.assignment_id=w.assignment_id
  AND b.assignment_rev=w.assignment_rev AND b.employer_id=w.employer_id AND b.employer_rev=w.contract_rev
  AND b.role_key=w.role_key AND b.shift_group=w.shift_group AND b.origin='authorized-local-placement'
 JOIN pop_pilot_duty_receipt d ON d.epoch_id=b.epoch_id AND d.actor_index=b.actor_index AND d.cid=b.cid
  AND d.generation=b.generation AND d.assignment_id=b.assignment_id AND d.assignment_rev=b.assignment_rev
  AND d.employer_id=b.employer_id AND d.employer_rev=b.employer_rev AND d.role_key=b.role_key
  AND d.kind='checkin' AND d.request_id=p.checkin AND d.performed_at=w.shift_start AND d.shift_start=w.shift_start
 WHERE w.epoch=OLD.epoch_id AND w.required_service='clinic' AND w.shift_start<=OLD.world_ms AND w.shift_end>OLD.world_ms
  AND json_extract(p.body,'$.assignmentId')=w.assignment_id AND json_extract(p.body,'$.assignmentRevision')=w.assignment_rev
  AND json_extract(p.body,'$.employerId')=w.employer_id AND json_extract(p.body,'$.employerRevision')=w.contract_rev;
END;
CREATE TRIGGER pop_pilot_health_frame_immutable BEFORE UPDATE ON pop_pilot_health_frame BEGIN SELECT RAISE(ABORT,'station work immutable'); END;
CREATE TRIGGER pop_pilot_health_frame_retain BEFORE DELETE ON pop_pilot_health_frame BEGIN SELECT RAISE(ABORT,'station work immutable'); END;

-- The original work owner provides an empty, deliberate extension point.
-- Only measured patient motion while the checked-in doctor remained at the
-- verified desk fills that interval, using the same owner as the teacher.
DROP VIEW pop_pilot_work_external_span;
CREATE VIEW pop_pilot_work_external_span AS
 SELECT w.pilot_id,w.epoch,w.local_id,w.actor_index,w.cid,w.generation,w.identity_rev,w.assignment_id,
  w.assignment_rev,w.employer_id,w.contract_rev,w.role_key,w.shift_id,w.shift_start,w.shift_end,
  x.expected_ms AS start_ms,x.next_ms AS end_ms,x.expected_world+1 AS world_version,
  x.expected_scene+1 AS clock_revision,'patient-step:'||x.request_id AS receipt_id
 FROM pop_pilot_work_desk w JOIN pop_pilot_clinic_actions x
  ON x.pilot_id=w.pilot_id AND x.epoch=w.epoch AND x.doctor_id=w.local_id
  AND x.doctor_cid=w.cid AND x.doctor_gen=w.generation AND x.doctor_identity_rev=w.identity_rev
  AND x.doctor_index=w.actor_index AND x.assignment_id=w.assignment_id AND x.assignment_rev=w.assignment_rev
  AND x.employer_id=w.employer_id AND x.employer_rev=w.contract_rev AND x.role_key=w.role_key
  AND x.shift_start=w.shift_start AND x.expected_doctor_seq=w.scene_seq AND w.checked_in_at<=x.expected_ms
  AND x.expected_ms>=w.shift_start AND x.next_ms<=w.shift_end AND x.op='patient-step'
  AND x.next_ms=x.expected_ms+8000 AND x.next_motion=x.expected_motion+8000
 JOIN pop_pilot_clinic_patient c ON c.pilot_id=w.pilot_id AND c.epoch=w.epoch AND c.cid=x.patient_cid
  AND c.proof_revision=x.patient_proof_rev AND json_extract(x.patient_motion,'$.cid')=c.cid
 WHERE w.required_service='clinic' AND w.role_key='base:0'
 UNION ALL SELECT * FROM pop_pilot_health_frame;
CREATE TRIGGER pop_pilot_health_clinic_no_rewrite BEFORE UPDATE ON pop_pilot_clinic_actions BEGIN SELECT RAISE(ABORT,'clinic evidence immutable'); END;
CREATE TRIGGER pop_pilot_health_clinic_no_delete BEFORE DELETE ON pop_pilot_clinic_actions BEGIN SELECT RAISE(ABORT,'clinic evidence immutable'); END;
