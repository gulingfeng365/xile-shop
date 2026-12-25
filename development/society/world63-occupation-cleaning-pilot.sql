-- Explicit private synthetic cleaning work order only, after identity/economy,
-- duty and scene tables. No formal contamination, asset, player or wage writes.
CREATE TABLE pop_pilot_cleaning_job(
 pilot_id TEXT NOT NULL,epoch TEXT NOT NULL,work_order TEXT NOT NULL,proof_id TEXT NOT NULL,
 employer_id TEXT NOT NULL,city INTEGER NOT NULL,room TEXT NOT NULL,patch_x INTEGER NOT NULL,patch_y INTEGER NOT NULL,drop_x INTEGER NOT NULL,drop_y INTEGER NOT NULL,
 dirt INTEGER NOT NULL CHECK(dirt>=0),cloth INTEGER NOT NULL CHECK(cloth>=0),bags INTEGER NOT NULL CHECK(bags>=0),
 held INTEGER NOT NULL CHECK(held>=0),collected INTEGER NOT NULL CHECK(collected>=0),
 completed INTEGER NOT NULL DEFAULT 0 CHECK(completed IN(0,1)),revision INTEGER NOT NULL DEFAULT 1 CHECK(revision>=1),
 PRIMARY KEY(pilot_id,epoch)
);
CREATE TABLE pop_pilot_cleaning_actions(
 pilot_id TEXT NOT NULL,epoch TEXT NOT NULL,request_id TEXT NOT NULL,worker_id TEXT NOT NULL,
 op TEXT NOT NULL CHECK(op IN ('start','walk','clean','return','return-walk','dispose')),
 expected_world INTEGER NOT NULL,expected_scene INTEGER NOT NULL,expected_ms INTEGER NOT NULL,expected_motion INTEGER NOT NULL,economy_rev INTEGER NOT NULL,
 actor_seq INTEGER NOT NULL,actor_index INTEGER NOT NULL,cid TEXT NOT NULL,generation INTEGER NOT NULL,identity_rev INTEGER NOT NULL,
 assignment_id TEXT NOT NULL,assignment_rev INTEGER NOT NULL,employer_id TEXT NOT NULL,employer_rev INTEGER NOT NULL,role_key TEXT NOT NULL,shift_start INTEGER NOT NULL,
 expected_job_rev INTEGER NOT NULL,work_order TEXT NOT NULL,proof_id TEXT NOT NULL,
 before_body TEXT NOT NULL CHECK(json_valid(before_body)),after_body TEXT NOT NULL CHECK(json_valid(after_body)),
 before_dirt INTEGER NOT NULL,after_dirt INTEGER NOT NULL,before_cloth INTEGER NOT NULL,after_cloth INTEGER NOT NULL,before_bags INTEGER NOT NULL,after_bags INTEGER NOT NULL,
 before_held INTEGER NOT NULL,after_held INTEGER NOT NULL,before_collected INTEGER NOT NULL,after_collected INTEGER NOT NULL,
 next_ms INTEGER NOT NULL,next_motion INTEGER NOT NULL,service TEXT CHECK(service IS NULL OR json_valid(service)),
 PRIMARY KEY(pilot_id,epoch,request_id)
);
CREATE TRIGGER pop_pilot_cleaning_seed_guard BEFORE INSERT ON pop_pilot_cleaning_job BEGIN
 SELECT CASE WHEN (SELECT count(*) FROM pop_pilot_meta)!=1 OR NOT EXISTS(SELECT 1 FROM pop_pilot_meta WHERE pilot_id=NEW.pilot_id AND epoch=NEW.epoch AND mode='isolated-nonplayer-v1')
 OR EXISTS(SELECT 1 FROM sqlite_master WHERE type='table' AND lower(name) IN ('society_world','society_entities','society_receipts','users','bank_accounts','sessions'))
 OR NOT EXISTS(SELECT 1 FROM pop_pilot_duty_head WHERE epoch_id=NEW.epoch AND scope='private-pop-duty-d1-v1')
 OR NEW.completed!=0 OR NEW.revision!=1 OR NEW.held!=0 OR NEW.collected!=0 OR NEW.dirt<=0 OR NEW.room!='district-'||NEW.city||'-9:1' THEN RAISE(ABORT,'cleaning bootstrap marker') END;
END;
CREATE TRIGGER pop_pilot_cleaning_proof_immutable BEFORE UPDATE OF pilot_id,epoch,work_order,proof_id,employer_id,city,room,patch_x,patch_y,drop_x,drop_y ON pop_pilot_cleaning_job BEGIN SELECT RAISE(ABORT,'cleaning work order immutable'); END;
CREATE TRIGGER pop_pilot_cleaning_proof_no_delete BEFORE DELETE ON pop_pilot_cleaning_job BEGIN SELECT RAISE(ABORT,'cleaning work order immutable'); END;
CREATE TRIGGER pop_pilot_cleaning_seed_head AFTER INSERT ON pop_pilot_cleaning_job BEGIN
 UPDATE pop_pilot_duty_head SET world_version=world_version+1,scene_rev=scene_rev+1 WHERE epoch_id=NEW.epoch;
END;
CREATE TRIGGER pop_pilot_cleaning_no_concurrent_commute BEFORE INSERT ON pop_pilot_scene_receipts
 WHEN EXISTS(SELECT 1 FROM pop_pilot_cleaning_actions WHERE pilot_id=NEW.pilot_id AND epoch=NEW.epoch) BEGIN SELECT RAISE(ABORT,'cleaning scene active'); END;
CREATE TRIGGER pop_pilot_cleaning_check BEFORE INSERT ON pop_pilot_cleaning_actions BEGIN
 SELECT CASE WHEN (SELECT count(*) FROM pop_pilot_meta)!=1 OR NOT EXISTS(SELECT 1 FROM pop_pilot_meta WHERE pilot_id=NEW.pilot_id AND epoch=NEW.epoch AND mode='isolated-nonplayer-v1')
 OR EXISTS(SELECT 1 FROM sqlite_master WHERE type='table' AND lower(name) IN ('society_world','society_entities','society_receipts','users','bank_accounts','sessions')) THEN RAISE(ABORT,'cleaning marker') END;
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM pop_pilot_duty_head WHERE epoch_id=NEW.epoch AND scope='private-pop-duty-d1-v1' AND world_version=NEW.expected_world AND scene_rev=NEW.expected_scene AND world_ms=NEW.expected_ms AND motion_ms=NEW.expected_motion)
 OR NOT EXISTS(SELECT 1 FROM pop_pilot_economy_head WHERE pilot_id=NEW.pilot_id AND epoch=NEW.epoch AND revision=NEW.economy_rev)
 OR NOT EXISTS(SELECT 1 FROM pop_pilot_identity_attested WHERE pilot_id=NEW.pilot_id AND epoch=NEW.epoch AND local_id=NEW.worker_id AND cid=NEW.cid AND generation=NEW.generation AND revision=NEW.identity_rev)
 OR (SELECT count(*) FROM pop_pilot_scene_state WHERE pilot_id=NEW.pilot_id AND epoch=NEW.epoch)!=1
 OR NOT EXISTS(SELECT 1 FROM pop_pilot_scene_state WHERE pilot_id=NEW.pilot_id AND epoch=NEW.epoch AND local_id=NEW.worker_id AND actor_index=NEW.actor_index AND cid=NEW.cid AND generation=NEW.generation AND seq=NEW.actor_seq AND body=NEW.before_body)
 OR NOT EXISTS(SELECT 1 FROM pop_pilot_duty_receipt WHERE epoch_id=NEW.epoch AND kind='checkin' AND actor_index=NEW.actor_index AND cid=NEW.cid AND generation=NEW.generation AND assignment_id=NEW.assignment_id AND assignment_rev=NEW.assignment_rev AND employer_id=NEW.employer_id AND employer_rev=NEW.employer_rev AND role_key=NEW.role_key AND shift_start=NEW.shift_start AND performed_at<=NEW.expected_ms)
 OR NOT EXISTS(SELECT 1 FROM pop_pilot_cleaning_job WHERE pilot_id=NEW.pilot_id AND epoch=NEW.epoch AND work_order=NEW.work_order AND proof_id=NEW.proof_id AND employer_id=NEW.employer_id AND revision=NEW.expected_job_rev AND completed=0 AND dirt=NEW.before_dirt AND cloth=NEW.before_cloth AND bags=NEW.before_bags AND held=NEW.before_held AND collected=NEW.before_collected)
 OR NEW.role_key!='extra:cleaner' OR coalesce(json_extract(NEW.after_body,'$.seq'),-9)!=NEW.actor_seq+1 THEN RAISE(ABORT,'cleaning authority changed') END;
 SELECT CASE WHEN (NEW.op IN ('walk','return-walk','clean') AND (NEW.next_ms-NEW.expected_ms!=8000 OR NEW.next_motion-NEW.expected_motion!=8000))
 OR (NEW.op NOT IN ('walk','return-walk','clean') AND (NEW.next_ms!=NEW.expected_ms OR NEW.next_motion!=NEW.expected_motion))
 OR (NEW.op NOT IN ('clean','dispose') AND (NEW.service IS NOT NULL OR NEW.before_dirt!=NEW.after_dirt OR NEW.before_cloth!=NEW.after_cloth OR NEW.before_bags!=NEW.after_bags OR NEW.before_held!=NEW.after_held OR NEW.before_collected!=NEW.after_collected))
 OR (NEW.op='clean' AND (NEW.service IS NOT NULL OR NEW.before_dirt<=0 OR NEW.before_cloth<=0 OR NEW.after_dirt!=max(0,NEW.before_dirt-25) OR NEW.after_cloth!=NEW.before_cloth-1 OR NEW.before_bags!=NEW.after_bags OR NEW.before_collected!=NEW.after_collected OR NEW.after_held!=NEW.before_held+(NEW.before_dirt-NEW.after_dirt)
 OR NOT EXISTS(SELECT 1 FROM pop_pilot_cleaning_job j WHERE j.pilot_id=NEW.pilot_id AND j.epoch=NEW.epoch AND json_extract(NEW.before_body,'$.room')=j.room AND json_extract(NEW.before_body,'$.phase')='cleaning-ready' AND json_extract(NEW.before_body,'$.position[0]')=j.patch_x AND json_extract(NEW.before_body,'$.position[1]')=j.patch_y)))
 OR (NEW.op='dispose' AND (NEW.service IS NULL OR NEW.before_dirt!=0 OR NEW.after_dirt!=0 OR NEW.before_held<=0 OR NEW.after_held!=0 OR NEW.before_bags<=0 OR NEW.after_bags!=NEW.before_bags-1 OR NEW.before_cloth!=NEW.after_cloth OR NEW.after_collected!=NEW.before_collected+NEW.before_held OR json_extract(NEW.service,'$.ok') IS NOT 1 OR json_extract(NEW.service,'$.service') IS NOT 'cleaning' OR json_extract(NEW.service,'$.performedAt') IS NOT NEW.expected_ms
 OR NOT EXISTS(SELECT 1 FROM pop_pilot_cleaning_job j WHERE j.pilot_id=NEW.pilot_id AND j.epoch=NEW.epoch AND json_extract(NEW.before_body,'$.room')=j.room AND json_extract(NEW.before_body,'$.phase')='disposal-ready' AND json_extract(NEW.before_body,'$.position[0]')=j.drop_x AND json_extract(NEW.before_body,'$.position[1]')=j.drop_y)))
 THEN RAISE(ABORT,'cleaning movement or ledger mismatch') END;
END;
CREATE TRIGGER pop_pilot_cleaning_apply AFTER INSERT ON pop_pilot_cleaning_actions BEGIN
 UPDATE pop_pilot_scene_state SET seq=seq+1,body=NEW.after_body WHERE pilot_id=NEW.pilot_id AND epoch=NEW.epoch AND local_id=NEW.worker_id;
 UPDATE pop_pilot_cleaning_job SET dirt=NEW.after_dirt,cloth=NEW.after_cloth,bags=NEW.after_bags,held=NEW.after_held,collected=NEW.after_collected,
 completed=CASE WHEN NEW.op='dispose' THEN 1 ELSE 0 END,revision=revision+1 WHERE pilot_id=NEW.pilot_id AND epoch=NEW.epoch;
 UPDATE pop_pilot_duty_head SET world_version=world_version+1,scene_rev=scene_rev+1,world_ms=NEW.next_ms,motion_ms=NEW.next_motion WHERE epoch_id=NEW.epoch;
 INSERT INTO pop_pilot_duty_receipt SELECT NEW.epoch,'cleaning:'||NEW.request_id,NEW.actor_index,NEW.cid,NEW.generation,NEW.assignment_id,NEW.assignment_rev,NEW.employer_id,NEW.employer_rev,NEW.role_key,NEW.shift_start,
 'service','cleaning:'||NEW.work_order,'cleaner:'||NEW.request_id,NEW.expected_ms WHERE NEW.op='dispose';
END;
