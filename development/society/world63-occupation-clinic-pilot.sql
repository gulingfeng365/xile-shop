-- Proposed standalone private nonplayer clinic pilot only. Install after
-- dedicated identity/economy/duty/scene, never formal XILE_DB. Its patient
-- balance and clinic stock/cash are independent isolated service accounts.
CREATE TABLE pop_pilot_clinic_unit(
 pilot_id TEXT NOT NULL,epoch TEXT NOT NULL,employer_id TEXT NOT NULL,city INTEGER NOT NULL,firm_index INTEGER NOT NULL,
 proof_id TEXT NOT NULL,stock INTEGER NOT NULL CHECK(stock>=0),cash INTEGER NOT NULL CHECK(cash>=0),
 PRIMARY KEY(pilot_id,epoch)
);
CREATE TABLE pop_pilot_clinic_patient(
 pilot_id TEXT NOT NULL,epoch TEXT NOT NULL,local_id TEXT NOT NULL,cid TEXT NOT NULL,generation INTEGER NOT NULL,city INTEGER NOT NULL,
 home_plot TEXT NOT NULL,proof_id TEXT NOT NULL,proof_revision INTEGER NOT NULL,balance INTEGER NOT NULL CHECK(balance>=0),
 body TEXT NOT NULL CHECK(json_valid(body)),motion TEXT CHECK(motion IS NULL OR json_valid(motion)),seq INTEGER NOT NULL DEFAULT -1,
 PRIMARY KEY(pilot_id,epoch),UNIQUE(pilot_id,epoch,cid)
);
CREATE TABLE pop_pilot_clinic_actions(
 pilot_id TEXT NOT NULL,epoch TEXT NOT NULL,request_id TEXT NOT NULL,doctor_id TEXT NOT NULL,op TEXT NOT NULL CHECK(op IN ('patient-start','patient-step','care')),
 expected_world INTEGER NOT NULL,expected_scene INTEGER NOT NULL,expected_ms INTEGER NOT NULL,expected_motion INTEGER NOT NULL,economy_rev INTEGER NOT NULL,
 expected_doctor_seq INTEGER NOT NULL,doctor_cid TEXT NOT NULL,doctor_gen INTEGER NOT NULL,doctor_identity_rev INTEGER NOT NULL,
 doctor_index INTEGER NOT NULL,assignment_id TEXT NOT NULL,assignment_rev INTEGER NOT NULL,employer_id TEXT NOT NULL,employer_rev INTEGER NOT NULL,role_key TEXT NOT NULL,shift_start INTEGER NOT NULL,
 patient_seq INTEGER NOT NULL,patient_cid TEXT NOT NULL,patient_proof_rev INTEGER NOT NULL,
 before_body TEXT NOT NULL CHECK(json_valid(before_body)),after_body TEXT NOT NULL CHECK(json_valid(after_body)),patient_motion TEXT NOT NULL CHECK(json_valid(patient_motion)),
 before_balance INTEGER NOT NULL,after_balance INTEGER NOT NULL,before_stock INTEGER NOT NULL,after_stock INTEGER NOT NULL,before_cash INTEGER NOT NULL,after_cash INTEGER NOT NULL,
 next_ms INTEGER NOT NULL,next_motion INTEGER NOT NULL,service TEXT CHECK(service IS NULL OR json_valid(service)),
 PRIMARY KEY(pilot_id,epoch,request_id)
);
CREATE TRIGGER pop_pilot_clinic_unit_check BEFORE INSERT ON pop_pilot_clinic_unit BEGIN
 SELECT CASE WHEN (SELECT count(*) FROM pop_pilot_meta)!=1 OR NOT EXISTS(SELECT 1 FROM pop_pilot_meta WHERE pilot_id=NEW.pilot_id AND epoch=NEW.epoch AND mode='isolated-nonplayer-v1')
 OR EXISTS(SELECT 1 FROM sqlite_master WHERE type='table' AND lower(name) IN ('society_world','society_entities','society_receipts','users','bank_accounts','sessions'))
 OR NOT EXISTS(SELECT 1 FROM pop_pilot_duty_head WHERE epoch_id=NEW.epoch AND scope='private-pop-duty-d1-v1')
  THEN RAISE(ABORT,'clinic bootstrap marker') END;
END;
CREATE TRIGGER pop_pilot_clinic_patient_check BEFORE INSERT ON pop_pilot_clinic_patient BEGIN
 SELECT CASE WHEN (SELECT count(*) FROM pop_pilot_meta)!=1 OR NOT EXISTS(SELECT 1 FROM pop_pilot_meta WHERE pilot_id=NEW.pilot_id AND epoch=NEW.epoch AND mode='isolated-nonplayer-v1')
 OR EXISTS(SELECT 1 FROM sqlite_master WHERE type='table' AND lower(name) IN ('society_world','society_entities','society_receipts','users','bank_accounts','sessions'))
 OR NOT EXISTS(SELECT 1 FROM pop_pilot_duty_head WHERE epoch_id=NEW.epoch AND scope='private-pop-duty-d1-v1')
 OR NEW.seq!=-1 OR NEW.motion IS NOT NULL OR EXISTS(SELECT 1 FROM pop_pilot_identity_attested WHERE pilot_id=NEW.pilot_id AND epoch=NEW.epoch AND local_id=NEW.local_id) OR NOT EXISTS(SELECT 1 FROM pop_pilot_clinic_unit WHERE pilot_id=NEW.pilot_id AND epoch=NEW.epoch AND city=NEW.city) THEN RAISE(ABORT,'clinic bootstrap marker') END;
END;
-- Internal enrollment is immutable; no health, account or appointment
-- identity can be switched to a different actor in this existing trial.
CREATE TRIGGER pop_pilot_clinic_patient_immutable BEFORE UPDATE OF pilot_id,epoch,local_id,cid,generation,city,home_plot,proof_id,proof_revision ON pop_pilot_clinic_patient BEGIN SELECT RAISE(ABORT,'patient proof immutable'); END;
CREATE TRIGGER pop_pilot_clinic_patient_delete BEFORE DELETE ON pop_pilot_clinic_patient BEGIN SELECT RAISE(ABORT,'patient proof immutable'); END;
CREATE TRIGGER pop_pilot_clinic_unit_immutable BEFORE UPDATE OF pilot_id,epoch,employer_id,city,firm_index,proof_id ON pop_pilot_clinic_unit BEGIN SELECT RAISE(ABORT,'clinic proof immutable'); END;
CREATE TRIGGER pop_pilot_clinic_unit_delete BEFORE DELETE ON pop_pilot_clinic_unit BEGIN SELECT RAISE(ABORT,'clinic proof immutable'); END;
CREATE TRIGGER pop_pilot_clinic_patient_head AFTER INSERT ON pop_pilot_clinic_patient BEGIN UPDATE pop_pilot_duty_head SET world_version=world_version+1,scene_rev=scene_rev+1 WHERE epoch_id=NEW.epoch; END;
-- No second worker commute during the one-doctor/one-patient service trial.
CREATE TRIGGER pop_pilot_clinic_no_extra_workers BEFORE INSERT ON pop_pilot_scene_receipts
 WHEN EXISTS(SELECT 1 FROM pop_pilot_clinic_actions WHERE pilot_id=NEW.pilot_id AND epoch=NEW.epoch) BEGIN SELECT RAISE(ABORT,'clinic scene active'); END;
CREATE TRIGGER pop_pilot_clinic_check BEFORE INSERT ON pop_pilot_clinic_actions BEGIN
 SELECT CASE WHEN (SELECT count(*) FROM pop_pilot_meta)!=1 OR NOT EXISTS(SELECT 1 FROM pop_pilot_meta WHERE pilot_id=NEW.pilot_id AND epoch=NEW.epoch AND mode='isolated-nonplayer-v1')
 OR EXISTS(SELECT 1 FROM sqlite_master WHERE type='table' AND lower(name) IN ('society_world','society_entities','society_receipts','users','bank_accounts','sessions'))
 THEN RAISE(ABORT,'clinic marker') END;
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM pop_pilot_duty_head WHERE epoch_id=NEW.epoch AND scope='private-pop-duty-d1-v1' AND world_version=NEW.expected_world AND scene_rev=NEW.expected_scene AND world_ms=NEW.expected_ms AND motion_ms=NEW.expected_motion)
 OR NOT EXISTS(SELECT 1 FROM pop_pilot_economy_head WHERE pilot_id=NEW.pilot_id AND epoch=NEW.epoch AND revision=NEW.economy_rev)
 OR NOT EXISTS(SELECT 1 FROM pop_pilot_identity_attested WHERE pilot_id=NEW.pilot_id AND epoch=NEW.epoch AND local_id=NEW.doctor_id AND cid=NEW.doctor_cid AND generation=NEW.doctor_gen AND revision=NEW.doctor_identity_rev)
 OR (SELECT count(*) FROM pop_pilot_scene_state WHERE pilot_id=NEW.pilot_id AND epoch=NEW.epoch)!=1
 OR NOT EXISTS(SELECT 1 FROM pop_pilot_scene_state WHERE pilot_id=NEW.pilot_id AND epoch=NEW.epoch AND local_id=NEW.doctor_id AND cid=NEW.doctor_cid AND generation=NEW.doctor_gen AND seq=NEW.expected_doctor_seq AND actor_index=NEW.doctor_index
  AND json_extract(body,'$.phase')='arrived' AND json_extract(body,'$.room')='district-'||json_extract(body,'$.city')||'-4:1' AND json_extract(body,'$.position[0]')=420 AND json_extract(body,'$.position[1]')=250
  AND json_extract(body,'$.assignmentId')=NEW.assignment_id AND json_extract(body,'$.assignmentRevision')=NEW.assignment_rev AND json_extract(body,'$.employerId')=NEW.employer_id AND json_extract(body,'$.employerRevision')=NEW.employer_rev AND json_extract(body,'$.roleKey')=NEW.role_key)
 OR NOT EXISTS(SELECT 1 FROM pop_pilot_duty_receipt WHERE epoch_id=NEW.epoch AND kind='checkin' AND actor_index=NEW.doctor_index AND cid=NEW.doctor_cid AND generation=NEW.doctor_gen
  AND assignment_id=NEW.assignment_id AND assignment_rev=NEW.assignment_rev AND employer_id=NEW.employer_id AND employer_rev=NEW.employer_rev AND role_key=NEW.role_key AND shift_start=NEW.shift_start AND performed_at<=NEW.expected_ms)
 OR NOT EXISTS(SELECT 1 FROM pop_pilot_clinic_patient WHERE pilot_id=NEW.pilot_id AND epoch=NEW.epoch AND cid=NEW.patient_cid AND cid!=NEW.doctor_cid AND proof_revision=NEW.patient_proof_rev AND seq=NEW.patient_seq AND body=NEW.before_body AND balance=NEW.before_balance)
 OR NOT EXISTS(SELECT 1 FROM pop_pilot_clinic_unit WHERE pilot_id=NEW.pilot_id AND epoch=NEW.epoch AND employer_id=NEW.employer_id AND stock=NEW.before_stock AND cash=NEW.before_cash)
 THEN RAISE(ABORT,'clinic authority changed') END;
 SELECT CASE WHEN (NEW.op='patient-step' AND (NEW.next_ms-NEW.expected_ms!=8000 OR NEW.next_motion-NEW.expected_motion!=8000))
 OR (NEW.op!='patient-step' AND (NEW.next_ms!=NEW.expected_ms OR NEW.next_motion!=NEW.expected_motion))
 OR (NEW.op='patient-start' AND NEW.patient_seq!=-1)
 OR (NEW.op IN ('patient-start','patient-step') AND (NEW.service IS NOT NULL OR NEW.before_body!=NEW.after_body OR NEW.before_balance!=NEW.after_balance OR NEW.before_stock!=NEW.after_stock OR NEW.before_cash!=NEW.after_cash OR coalesce(json_extract(NEW.patient_motion,'$.seq'),-9)!=NEW.patient_seq+1))
 THEN RAISE(ABORT,'clinic motion mismatch') END;
 -- At care no position mutation, and the stored physically reached patient
 -- must be at the mapped receiving point beside the doctor.
 SELECT CASE WHEN NEW.op='care' AND (NEW.service IS NULL OR NEW.before_balance-NEW.after_balance!=12 OR NEW.after_cash-NEW.before_cash!=12 OR NEW.before_stock-NEW.after_stock!=1
 OR json_extract(NEW.after_body,'$.health') IS NOT min(100,json_extract(NEW.before_body,'$.health')+35) OR json_extract(NEW.after_body,'$.energy') IS NOT min(100,json_extract(NEW.before_body,'$.energy')+40)
 OR json_extract(NEW.service,'$.verified.ok') IS NOT 1 OR json_extract(NEW.service,'$.verified.service') IS NOT 'clinic' OR json_extract(NEW.service,'$.verified.performedAt') IS NOT NEW.expected_ms
 OR NOT EXISTS(SELECT 1 FROM pop_pilot_clinic_patient p WHERE p.pilot_id=NEW.pilot_id AND p.epoch=NEW.epoch AND p.motion=NEW.patient_motion AND json_extract(p.motion,'$.phase')='arrived' AND json_extract(p.motion,'$.room')='district-'||p.city||'-4:1' AND json_extract(p.motion,'$.position[0]')=420 AND json_extract(p.motion,'$.position[1]')=290)
 ) THEN RAISE(ABORT,'actual clinic event unavailable') END;
END;
CREATE TRIGGER pop_pilot_clinic_apply AFTER INSERT ON pop_pilot_clinic_actions BEGIN
 UPDATE pop_pilot_clinic_patient SET seq=seq+1,motion=NEW.patient_motion WHERE pilot_id=NEW.pilot_id AND epoch=NEW.epoch AND NEW.op IN ('patient-start','patient-step');
 UPDATE pop_pilot_clinic_patient SET body=NEW.after_body,balance=NEW.after_balance WHERE pilot_id=NEW.pilot_id AND epoch=NEW.epoch AND NEW.op='care';
 UPDATE pop_pilot_clinic_unit SET stock=NEW.after_stock,cash=NEW.after_cash WHERE pilot_id=NEW.pilot_id AND epoch=NEW.epoch AND NEW.op='care';
 UPDATE pop_pilot_duty_head SET world_version=world_version+1,scene_rev=scene_rev+1,world_ms=NEW.next_ms,motion_ms=NEW.next_motion WHERE epoch_id=NEW.epoch;
 INSERT INTO pop_pilot_duty_receipt SELECT NEW.epoch,'clinic:'||NEW.request_id,NEW.doctor_index,NEW.doctor_cid,NEW.doctor_gen,NEW.assignment_id,NEW.assignment_rev,NEW.employer_id,NEW.employer_rev,NEW.role_key,NEW.shift_start,'service',
 'clinic:'||NEW.request_id,'clinician:'||NEW.request_id,NEW.expected_ms WHERE NEW.op='care';
END;
