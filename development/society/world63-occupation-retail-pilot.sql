-- Proposed standalone private nonplayer retail pilot only. Install after
-- dedicated identity/economy/duty/scene, never formal XILE_DB. Its customer
-- balance and retail stock/cash are independent isolated service accounts.
CREATE TABLE pop_pilot_retail_unit(
 pilot_id TEXT NOT NULL,epoch TEXT NOT NULL,employer_id TEXT NOT NULL,city INTEGER NOT NULL,firm_index INTEGER NOT NULL,
 proof_id TEXT NOT NULL,stock INTEGER NOT NULL CHECK(stock>=0),cash INTEGER NOT NULL CHECK(cash>=0),
 PRIMARY KEY(pilot_id,epoch)
);
CREATE TABLE pop_pilot_retail_customer(
 pilot_id TEXT NOT NULL,epoch TEXT NOT NULL,local_id TEXT NOT NULL,cid TEXT NOT NULL,generation INTEGER NOT NULL,city INTEGER NOT NULL,
 home_plot TEXT NOT NULL,proof_id TEXT NOT NULL,proof_revision INTEGER NOT NULL,balance INTEGER NOT NULL CHECK(balance>=0),
 body TEXT NOT NULL CHECK(json_valid(body)),motion TEXT CHECK(motion IS NULL OR json_valid(motion)),seq INTEGER NOT NULL DEFAULT -1,
 PRIMARY KEY(pilot_id,epoch),UNIQUE(pilot_id,epoch,cid)
);
CREATE TABLE pop_pilot_retail_actions(
 pilot_id TEXT NOT NULL,epoch TEXT NOT NULL,request_id TEXT NOT NULL,cashier_id TEXT NOT NULL,op TEXT NOT NULL CHECK(op IN ('customer-start','customer-step','checkout')),
 expected_world INTEGER NOT NULL,expected_scene INTEGER NOT NULL,expected_ms INTEGER NOT NULL,expected_motion INTEGER NOT NULL,economy_rev INTEGER NOT NULL,
 expected_cashier_seq INTEGER NOT NULL,cashier_cid TEXT NOT NULL,cashier_gen INTEGER NOT NULL,cashier_identity_rev INTEGER NOT NULL,
 cashier_index INTEGER NOT NULL,assignment_id TEXT NOT NULL,assignment_rev INTEGER NOT NULL,employer_id TEXT NOT NULL,employer_rev INTEGER NOT NULL,role_key TEXT NOT NULL,shift_start INTEGER NOT NULL,
 customer_seq INTEGER NOT NULL,customer_cid TEXT NOT NULL,customer_proof_rev INTEGER NOT NULL,
 before_body TEXT NOT NULL CHECK(json_valid(before_body)),after_body TEXT NOT NULL CHECK(json_valid(after_body)),customer_motion TEXT NOT NULL CHECK(json_valid(customer_motion)),
 before_balance INTEGER NOT NULL,after_balance INTEGER NOT NULL,before_stock INTEGER NOT NULL,after_stock INTEGER NOT NULL,before_cash INTEGER NOT NULL,after_cash INTEGER NOT NULL,
 next_ms INTEGER NOT NULL,next_motion INTEGER NOT NULL,service TEXT CHECK(service IS NULL OR json_valid(service)),
 PRIMARY KEY(pilot_id,epoch,request_id)
);
CREATE TRIGGER pop_pilot_retail_unit_check BEFORE INSERT ON pop_pilot_retail_unit BEGIN
 SELECT CASE WHEN (SELECT count(*) FROM pop_pilot_meta)!=1 OR NOT EXISTS(SELECT 1 FROM pop_pilot_meta WHERE pilot_id=NEW.pilot_id AND epoch=NEW.epoch AND mode='isolated-nonplayer-v1')
 OR EXISTS(SELECT 1 FROM sqlite_master WHERE type='table' AND lower(name) IN ('society_world','society_entities','society_receipts','users','bank_accounts','sessions')) OR EXISTS(SELECT 1 FROM sqlite_master WHERE lower(name) GLOB 'pop_pilot_clinic_*' OR lower(name) GLOB 'pop_pilot_cleaning_*' OR lower(name) GLOB 'pop_pilot_academic_*')
 OR NOT EXISTS(SELECT 1 FROM pop_pilot_duty_head WHERE epoch_id=NEW.epoch AND scope='private-pop-duty-d1-v1')
  THEN RAISE(ABORT,'retail bootstrap marker') END;
END;
CREATE TRIGGER pop_pilot_retail_customer_check BEFORE INSERT ON pop_pilot_retail_customer BEGIN
 SELECT CASE WHEN (SELECT count(*) FROM pop_pilot_meta)!=1 OR NOT EXISTS(SELECT 1 FROM pop_pilot_meta WHERE pilot_id=NEW.pilot_id AND epoch=NEW.epoch AND mode='isolated-nonplayer-v1')
 OR EXISTS(SELECT 1 FROM sqlite_master WHERE type='table' AND lower(name) IN ('society_world','society_entities','society_receipts','users','bank_accounts','sessions')) OR EXISTS(SELECT 1 FROM sqlite_master WHERE lower(name) GLOB 'pop_pilot_clinic_*' OR lower(name) GLOB 'pop_pilot_cleaning_*' OR lower(name) GLOB 'pop_pilot_academic_*')
 OR NOT EXISTS(SELECT 1 FROM pop_pilot_duty_head WHERE epoch_id=NEW.epoch AND scope='private-pop-duty-d1-v1')
 OR NEW.seq!=-1 OR NEW.motion IS NOT NULL OR EXISTS(SELECT 1 FROM pop_pilot_identity_attested WHERE pilot_id=NEW.pilot_id AND epoch=NEW.epoch AND local_id=NEW.local_id) OR NOT EXISTS(SELECT 1 FROM pop_pilot_retail_unit WHERE pilot_id=NEW.pilot_id AND epoch=NEW.epoch AND city=NEW.city) THEN RAISE(ABORT,'retail bootstrap marker') END;
END;
-- Internal enrollment is immutable; no customer, account or appointment
-- identity can be switched to a different actor in this existing trial.
CREATE TRIGGER pop_pilot_retail_customer_immutable BEFORE UPDATE OF pilot_id,epoch,local_id,cid,generation,city,home_plot,proof_id,proof_revision ON pop_pilot_retail_customer BEGIN SELECT RAISE(ABORT,'customer proof immutable'); END;
CREATE TRIGGER pop_pilot_retail_customer_delete BEFORE DELETE ON pop_pilot_retail_customer BEGIN SELECT RAISE(ABORT,'customer proof immutable'); END;
CREATE TRIGGER pop_pilot_retail_unit_immutable BEFORE UPDATE OF pilot_id,epoch,employer_id,city,firm_index,proof_id ON pop_pilot_retail_unit BEGIN SELECT RAISE(ABORT,'retail proof immutable'); END;
CREATE TRIGGER pop_pilot_retail_unit_delete BEFORE DELETE ON pop_pilot_retail_unit BEGIN SELECT RAISE(ABORT,'retail proof immutable'); END;
CREATE TRIGGER pop_pilot_retail_customer_head AFTER INSERT ON pop_pilot_retail_customer BEGIN UPDATE pop_pilot_duty_head SET world_version=world_version+1,scene_rev=scene_rev+1 WHERE epoch_id=NEW.epoch; END;
-- No second worker commute during the one-cashier/one-customer service trial.
CREATE TRIGGER pop_pilot_retail_no_extra_workers BEFORE INSERT ON pop_pilot_scene_receipts
 WHEN EXISTS(SELECT 1 FROM pop_pilot_retail_actions WHERE pilot_id=NEW.pilot_id AND epoch=NEW.epoch) BEGIN SELECT RAISE(ABORT,'retail scene active'); END;
CREATE TRIGGER pop_pilot_retail_check BEFORE INSERT ON pop_pilot_retail_actions BEGIN
 SELECT CASE WHEN (SELECT count(*) FROM pop_pilot_meta)!=1 OR NOT EXISTS(SELECT 1 FROM pop_pilot_meta WHERE pilot_id=NEW.pilot_id AND epoch=NEW.epoch AND mode='isolated-nonplayer-v1')
 OR EXISTS(SELECT 1 FROM sqlite_master WHERE type='table' AND lower(name) IN ('society_world','society_entities','society_receipts','users','bank_accounts','sessions')) OR EXISTS(SELECT 1 FROM sqlite_master WHERE lower(name) GLOB 'pop_pilot_clinic_*' OR lower(name) GLOB 'pop_pilot_cleaning_*' OR lower(name) GLOB 'pop_pilot_academic_*')
 THEN RAISE(ABORT,'retail marker') END;
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM pop_pilot_duty_head WHERE epoch_id=NEW.epoch AND scope='private-pop-duty-d1-v1' AND world_version=NEW.expected_world AND scene_rev=NEW.expected_scene AND world_ms=NEW.expected_ms AND motion_ms=NEW.expected_motion)
 OR NOT EXISTS(SELECT 1 FROM pop_pilot_economy_head WHERE pilot_id=NEW.pilot_id AND epoch=NEW.epoch AND revision=NEW.economy_rev)
 OR NOT EXISTS(SELECT 1 FROM pop_pilot_identity_attested WHERE pilot_id=NEW.pilot_id AND epoch=NEW.epoch AND local_id=NEW.cashier_id AND cid=NEW.cashier_cid AND generation=NEW.cashier_gen AND revision=NEW.cashier_identity_rev)
 OR (SELECT count(*) FROM pop_pilot_scene_state WHERE pilot_id=NEW.pilot_id AND epoch=NEW.epoch)!=1
 OR NOT EXISTS(SELECT 1 FROM pop_pilot_scene_state WHERE pilot_id=NEW.pilot_id AND epoch=NEW.epoch AND local_id=NEW.cashier_id AND cid=NEW.cashier_cid AND generation=NEW.cashier_gen AND seq=NEW.expected_cashier_seq AND actor_index=NEW.cashier_index
  AND json_extract(body,'$.phase')='arrived' AND json_extract(body,'$.room')='district-'||json_extract(body,'$.city')||'-6:1' AND json_extract(body,'$.position[0]')=420 AND json_extract(body,'$.position[1]')=250
  AND json_extract(body,'$.assignmentId')=NEW.assignment_id AND json_extract(body,'$.assignmentRevision')=NEW.assignment_rev AND json_extract(body,'$.employerId')=NEW.employer_id AND json_extract(body,'$.employerRevision')=NEW.employer_rev AND json_extract(body,'$.roleKey')=NEW.role_key)
 OR NOT EXISTS(SELECT 1 FROM pop_pilot_duty_receipt WHERE epoch_id=NEW.epoch AND kind='checkin' AND actor_index=NEW.cashier_index AND cid=NEW.cashier_cid AND generation=NEW.cashier_gen
  AND assignment_id=NEW.assignment_id AND assignment_rev=NEW.assignment_rev AND employer_id=NEW.employer_id AND employer_rev=NEW.employer_rev AND role_key=NEW.role_key AND shift_start=NEW.shift_start AND performed_at<=NEW.expected_ms)
 OR NOT EXISTS(SELECT 1 FROM pop_pilot_retail_customer WHERE pilot_id=NEW.pilot_id AND epoch=NEW.epoch AND cid=NEW.customer_cid AND cid!=NEW.cashier_cid AND proof_revision=NEW.customer_proof_rev AND seq=NEW.customer_seq AND body=NEW.before_body AND balance=NEW.before_balance)
 OR NOT EXISTS(SELECT 1 FROM pop_pilot_retail_unit WHERE pilot_id=NEW.pilot_id AND epoch=NEW.epoch AND employer_id=NEW.employer_id AND stock=NEW.before_stock AND cash=NEW.before_cash)
 THEN RAISE(ABORT,'retail authority changed') END;
 SELECT CASE WHEN (NEW.op='customer-step' AND (NEW.next_ms-NEW.expected_ms!=8000 OR NEW.next_motion-NEW.expected_motion!=8000))
 OR (NEW.op!='customer-step' AND (NEW.next_ms!=NEW.expected_ms OR NEW.next_motion!=NEW.expected_motion))
 OR (NEW.op='customer-start' AND NEW.customer_seq!=-1)
 OR (NEW.op IN ('customer-start','customer-step') AND (NEW.service IS NOT NULL OR NEW.before_body!=NEW.after_body OR NEW.before_balance!=NEW.after_balance OR NEW.before_stock!=NEW.after_stock OR NEW.before_cash!=NEW.after_cash OR coalesce(json_extract(NEW.customer_motion,'$.seq'),-9)!=NEW.customer_seq+1))
 THEN RAISE(ABORT,'retail motion mismatch') END;
 -- At checkout no position mutation, and the stored physically reached customer
 -- must be at the mapped receiving point beside the cashier.
 SELECT CASE WHEN NEW.op='checkout' AND (NEW.service IS NULL OR NEW.before_balance-NEW.after_balance!=24 OR NEW.after_cash-NEW.before_cash!=24 OR NEW.before_stock-NEW.after_stock!=1
 OR coalesce(json_extract(NEW.after_body,'$.bag."6"'),-1)!=coalesce(json_extract(NEW.before_body,'$.bag."6"'),0)+1
 OR json_extract(NEW.service,'$.price') IS NOT 24 OR NEW.role_key!='base:1'
 OR json_extract(NEW.service,'$.verified.ok') IS NOT 1 OR json_extract(NEW.service,'$.verified.service') IS NOT 'retail' OR json_extract(NEW.service,'$.verified.performedAt') IS NOT NEW.expected_ms
 OR NOT EXISTS(SELECT 1 FROM pop_pilot_retail_customer p WHERE p.pilot_id=NEW.pilot_id AND p.epoch=NEW.epoch AND p.motion=NEW.customer_motion AND json_extract(p.motion,'$.phase')='arrived' AND json_extract(p.motion,'$.room')='district-'||p.city||'-6:1' AND json_extract(p.motion,'$.position[0]')=420 AND json_extract(p.motion,'$.position[1]')=290)
 ) THEN RAISE(ABORT,'actual retail event unavailable') END;
END;
CREATE TRIGGER pop_pilot_retail_apply AFTER INSERT ON pop_pilot_retail_actions BEGIN
 UPDATE pop_pilot_retail_customer SET seq=seq+1,motion=NEW.customer_motion WHERE pilot_id=NEW.pilot_id AND epoch=NEW.epoch AND NEW.op IN ('customer-start','customer-step');
 UPDATE pop_pilot_retail_customer SET body=NEW.after_body,balance=NEW.after_balance WHERE pilot_id=NEW.pilot_id AND epoch=NEW.epoch AND NEW.op='checkout';
 UPDATE pop_pilot_retail_unit SET stock=NEW.after_stock,cash=NEW.after_cash WHERE pilot_id=NEW.pilot_id AND epoch=NEW.epoch AND NEW.op='checkout';
 UPDATE pop_pilot_duty_head SET world_version=world_version+1,scene_rev=scene_rev+1,world_ms=NEW.next_ms,motion_ms=NEW.next_motion WHERE epoch_id=NEW.epoch;
 INSERT INTO pop_pilot_duty_receipt SELECT NEW.epoch,'retail:'||NEW.request_id,NEW.cashier_index,NEW.cashier_cid,NEW.cashier_gen,NEW.assignment_id,NEW.assignment_rev,NEW.employer_id,NEW.employer_rev,NEW.role_key,NEW.shift_start,'service',
 'retail:'||NEW.request_id,'cashier:'||NEW.request_id,NEW.expected_ms WHERE NEW.op='checkout';
END;
