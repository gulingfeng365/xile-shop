-- Optional, new, isolated community rehearsal only. Installed after the
-- unchanged private identity, employment, scene, work and clinic schemas.
-- There is no migration, player table or wage/medical action here.
CREATE TABLE pop_pilot_community_slot(
 pilot_id TEXT PRIMARY KEY CHECK(pilot_id='trial-community-city5'),
 epoch TEXT NOT NULL CHECK(epoch='synthetic.pop.community.city5.v1'),
 permit TEXT NOT NULL UNIQUE,plot_id TEXT NOT NULL,city INTEGER NOT NULL CHECK(city=5),
 district_id TEXT NOT NULL,guide_id TEXT NOT NULL,doctor_id TEXT NOT NULL,
 patient_cid TEXT NOT NULL UNIQUE,clinic_id TEXT NOT NULL,hospital_id TEXT NOT NULL,
 forms INTEGER NOT NULL CHECK(forms IN (0,1)),places INTEGER NOT NULL CHECK(places IN (0,1)),
 start_ms INTEGER NOT NULL,close_ms INTEGER NOT NULL,
 CHECK(guide_id!=doctor_id AND clinic_id!=hospital_id AND start_ms<close_ms),
 FOREIGN KEY(pilot_id,epoch,patient_cid) REFERENCES pop_pilot_clinic_patient(pilot_id,epoch,cid)
) STRICT;
CREATE TABLE pop_pilot_community_event(
 pilot_id TEXT NOT NULL REFERENCES pop_pilot_community_slot(pilot_id),epoch TEXT NOT NULL,
 request_id TEXT NOT NULL,stage INTEGER NOT NULL CHECK(stage BETWEEN 0 AND 2),op TEXT NOT NULL,
 world_version INTEGER NOT NULL,scene_rev INTEGER NOT NULL,world_ms INTEGER NOT NULL,motion_ms INTEGER NOT NULL,
 economy_rev INTEGER NOT NULL,guide_cid TEXT NOT NULL,doctor_cid TEXT NOT NULL,patient_cid TEXT NOT NULL,
 offer TEXT NOT NULL,record TEXT NOT NULL CHECK(json_valid(record) AND length(record)<12000),
 PRIMARY KEY(pilot_id,epoch,request_id),UNIQUE(pilot_id,epoch,stage),
 CHECK(guide_cid!=doctor_cid AND patient_cid NOT IN(guide_cid,doctor_cid)),
 CHECK(op=CASE stage WHEN 0 THEN 'queue' WHEN 1 THEN 'refer' ELSE 'return-home' END)
) STRICT;
CREATE VIEW pop_pilot_community_open AS
 SELECT s.*,h.world_ms,h.world_version,h.scene_rev,h.motion_ms,e.revision economy_rev,p.local_id patient_id,
 p.home_plot,p.generation,p.balance,u.stock,gi.cid guide_cid,di.cid doctor_cid,
 (SELECT count(*) FROM pop_pilot_community_event) stage
 FROM pop_pilot_community_slot s
 JOIN pop_pilot_meta t ON t.pilot_id=s.pilot_id AND t.epoch=s.epoch AND t.mode='isolated-nonplayer-v1'
 JOIN pop_pilot_duty_head h ON h.epoch_id=s.epoch AND h.scope='private-pop-duty-d1-v1'
 JOIN pop_pilot_clinic_patient p ON p.pilot_id=s.pilot_id AND p.epoch=s.epoch AND p.cid=s.patient_cid
  AND p.city=s.city AND p.seq=-1 AND p.motion IS NULL
 JOIN pop_pilot_clinic_unit u ON u.pilot_id=s.pilot_id AND u.epoch=s.epoch AND u.employer_id=s.hospital_id AND u.city=s.city
 JOIN pop_pilot_economy_head e ON e.pilot_id=s.pilot_id AND e.epoch=s.epoch
 JOIN pop_pilot_identity_employable gi ON gi.pilot_id=s.pilot_id AND gi.epoch=s.epoch AND gi.local_id=s.guide_id
  AND gi.city=s.city AND gi.district_id=s.district_id AND gi.active=1 AND gi.formal=0
 JOIN pop_pilot_identity_employable di ON di.pilot_id=s.pilot_id AND di.epoch=s.epoch AND di.local_id=s.doctor_id
  AND di.city=s.city AND di.district_id=s.district_id AND di.active=1 AND di.formal=0
 WHERE (SELECT count(*) FROM pop_pilot_meta)=1 AND NOT EXISTS(SELECT 1 FROM pop_pilot_clinic_actions)
  AND NOT EXISTS(SELECT 1 FROM pop_pilot_scene_state);
CREATE TRIGGER pop_pilot_community_verify BEFORE INSERT ON pop_pilot_community_event BEGIN
 SELECT CASE WHEN NOT EXISTS(
  SELECT 1 FROM pop_pilot_community_open o WHERE o.pilot_id=NEW.pilot_id AND o.epoch=NEW.epoch
   AND o.world_ms=NEW.world_ms AND o.world_version=NEW.world_version AND o.motion_ms=NEW.motion_ms
   AND o.scene_rev=NEW.scene_rev AND o.economy_rev=NEW.economy_rev AND o.stage=NEW.stage
   AND o.guide_cid=NEW.guide_cid AND o.doctor_cid=NEW.doctor_cid AND o.patient_cid=NEW.patient_cid
   AND o.permit=NEW.offer AND o.start_ms>NEW.world_ms AND o.forms=1 AND o.places=1 AND o.stock>=1 AND o.balance>=12
   AND (NEW.stage=0 OR EXISTS(
    SELECT 1 FROM pop_pilot_community_event p WHERE p.stage=NEW.stage-1
     AND p.world_ms<NEW.world_ms AND p.world_version<NEW.world_version AND p.scene_rev<NEW.scene_rev
     AND p.guide_cid=NEW.guide_cid AND p.doctor_cid=NEW.doctor_cid AND p.patient_cid=NEW.patient_cid
     AND p.offer=NEW.offer AND p.economy_rev=NEW.economy_rev
     AND (NEW.stage!=1 OR NEW.world_ms-p.world_ms>=600000)))
 ) THEN RAISE(ABORT,'intake state changed') END;
END;
-- The district owner starts a separate visit from the patient's verified
-- home. No second copy at the clinic, free transfer or mid-route reset.
CREATE TRIGGER pop_pilot_community_release BEFORE INSERT ON pop_pilot_clinic_actions BEGIN
 SELECT CASE WHEN NOT EXISTS(
  SELECT 1 FROM pop_pilot_community_slot s JOIN pop_pilot_community_event r
   ON r.pilot_id=s.pilot_id AND r.epoch=s.epoch AND r.offer=s.permit AND r.stage=2
  WHERE NEW.pilot_id=s.pilot_id AND NEW.epoch=s.epoch AND NEW.doctor_id=s.doctor_id
   AND NEW.employer_id=s.hospital_id AND NEW.patient_cid=s.patient_cid AND NEW.doctor_cid=r.doctor_cid
   AND NEW.expected_ms>=s.start_ms AND NEW.expected_ms<s.close_ms
   AND (NEW.op!='patient-start' OR
    (json_extract(NEW.patient_motion,'$.room')=json_extract(r.record,'$.arrival.room')
     AND json_extract(NEW.patient_motion,'$.position')=json_extract(r.record,'$.arrival.position')))
 ) THEN RAISE(ABORT,'pending trip has no hospital handoff') END;
 SELECT CASE WHEN NEW.op='care' AND EXISTS(SELECT 1 FROM pop_pilot_clinic_actions WHERE op='care')
  THEN RAISE(ABORT,'appointment already used') END;
 -- Waiting in the community is distinct from waiting at the hospital.
 -- Require the first complete ten-minute doctor interval after arrival.
 SELECT CASE WHEN NEW.op='care' AND NOT EXISTS(
  SELECT 1 FROM pop_pilot_clinic_actions a JOIN pop_pilot_work_interval w
   ON w.pilot_id=a.pilot_id AND w.epoch=a.epoch AND w.cid=a.doctor_cid AND w.generation=a.doctor_gen
    AND w.assignment_id=a.assignment_id AND w.assignment_rev=a.assignment_rev AND w.employer_id=a.employer_id
    AND w.contract_rev=a.employer_rev AND w.role_key=a.role_key AND w.shift_start=a.shift_start
    AND w.start_ms=a.next_ms AND w.end_ms=a.next_ms+600000 AND w.end_ms<=NEW.expected_ms
   WHERE a.op='patient-step' AND a.patient_motion=NEW.patient_motion AND a.doctor_cid=NEW.doctor_cid
    AND a.patient_cid=NEW.patient_cid AND a.assignment_id=NEW.assignment_id AND a.shift_start=NEW.shift_start
    AND json_extract(a.patient_motion,'$.phase')='arrived'
 ) THEN RAISE(ABORT,'no verified hospital waiting interval') END;
END;
CREATE TRIGGER pop_pilot_community_retain BEFORE DELETE ON pop_pilot_community_event BEGIN SELECT RAISE(ABORT,'immutable intake'); END;
CREATE TRIGGER pop_pilot_community_immutable BEFORE UPDATE ON pop_pilot_community_event BEGIN SELECT RAISE(ABORT,'immutable intake'); END;
CREATE TRIGGER pop_pilot_community_slot_retain BEFORE DELETE ON pop_pilot_community_slot BEGIN SELECT RAISE(ABORT,'immutable approval'); END;
CREATE TRIGGER pop_pilot_community_slot_immutable BEFORE UPDATE ON pop_pilot_community_slot BEGIN SELECT RAISE(ABORT,'immutable approval'); END;

-- This optional view is deliberately empty in the standard work schema.
-- Install the measured clinic segment only in the fresh private rehearsal.
-- The original doctor has to stay at the verified desk while the referred
-- patient advances in physical 8-second steps. A referral is not service.
DROP VIEW pop_pilot_work_external_span;
CREATE VIEW pop_pilot_work_external_span AS
 SELECT w.pilot_id,w.epoch,w.local_id,w.actor_index,w.cid,w.generation,w.identity_rev,w.assignment_id,
  w.assignment_rev,w.employer_id,w.contract_rev,w.role_key,w.shift_id,w.shift_start,w.shift_end,
  a.expected_ms start_ms,a.next_ms end_ms,a.expected_world+1 world_version,
  a.expected_scene+1 clock_revision,'patient-step:'||a.request_id receipt_id
 FROM pop_pilot_work_desk w JOIN pop_pilot_clinic_actions a
  ON a.pilot_id=w.pilot_id AND a.epoch=w.epoch AND a.doctor_id=w.local_id
  AND a.doctor_cid=w.cid AND a.doctor_gen=w.generation AND a.doctor_identity_rev=w.identity_rev
  AND a.doctor_index=w.actor_index AND a.assignment_id=w.assignment_id AND a.assignment_rev=w.assignment_rev
  AND a.employer_id=w.employer_id AND a.employer_rev=w.contract_rev AND a.role_key=w.role_key
  AND a.shift_start=w.shift_start AND a.expected_doctor_seq=w.scene_seq AND w.checked_in_at<=a.expected_ms
  AND a.expected_ms>=w.shift_start AND a.next_ms<=w.shift_end AND a.op='patient-step'
  AND a.next_ms=a.expected_ms+8000 AND a.next_motion=a.expected_motion+8000
 JOIN pop_pilot_clinic_patient p ON p.pilot_id=w.pilot_id AND p.epoch=w.epoch AND p.cid=a.patient_cid
  AND p.proof_revision=a.patient_proof_rev AND json_extract(a.patient_motion,'$.cid')=p.cid
 JOIN pop_pilot_community_event r ON r.pilot_id=w.pilot_id AND r.epoch=w.epoch AND r.stage=2
  AND r.patient_cid=p.cid AND r.doctor_cid=w.cid AND r.world_ms<w.shift_start
 WHERE w.required_service='clinic' AND w.role_key='base:0';
CREATE TRIGGER pop_pilot_community_bill_retain BEFORE DELETE ON pop_pilot_clinic_actions BEGIN SELECT RAISE(ABORT,'immutable clinic'); END;
CREATE TRIGGER pop_pilot_community_bill_immutable BEFORE UPDATE ON pop_pilot_clinic_actions BEGIN SELECT RAISE(ABORT,'immutable clinic'); END;
