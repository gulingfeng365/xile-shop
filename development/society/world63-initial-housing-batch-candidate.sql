-- Candidate batch approval and immutable scope guard. No formal data rows seeded.
CREATE TABLE world63_initial_housing_batch_approval_v1(
 epoch_id TEXT NOT NULL,epoch_at INTEGER NOT NULL,approval_id TEXT NOT NULL,issuer_key_id TEXT NOT NULL,quota_plan_sha TEXT NOT NULL CHECK(length(quota_plan_sha)=64),geometry_proof_sha TEXT NOT NULL CHECK(length(geometry_proof_sha)=64),
 max_homes INTEGER NOT NULL CHECK(max_homes BETWEEN 1 AND 1000),max_people INTEGER NOT NULL CHECK(max_people BETWEEN max_homes AND 4*max_homes),
 issued_at INTEGER NOT NULL,expires_at INTEGER NOT NULL,registered_at INTEGER NOT NULL,
 scope_json TEXT NOT NULL CHECK(json_valid(scope_json)),signature_hex TEXT NOT NULL CHECK(length(signature_hex)=128),approval_hash TEXT NOT NULL CHECK(length(approval_hash)=64),
 CHECK(issued_at<=registered_at AND registered_at<expires_at AND expires_at-issued_at<=86400000),
 PRIMARY KEY(epoch_id,epoch_at,approval_id),UNIQUE(approval_hash)
);
CREATE TABLE world63_initial_housing_batch_revocation_v1(
 epoch_id TEXT NOT NULL,epoch_at INTEGER NOT NULL,approval_id TEXT NOT NULL,revocation_receipt TEXT NOT NULL,revoked_at INTEGER NOT NULL,
 signature_hex TEXT NOT NULL CHECK(length(signature_hex)=128),PRIMARY KEY(epoch_id,epoch_at,approval_id),
 FOREIGN KEY(epoch_id,epoch_at,approval_id) REFERENCES world63_initial_housing_batch_approval_v1
);
CREATE TRIGGER world63_initial_housing_batch_approval_guard_v1 BEFORE INSERT ON world63_initial_housing_batch_approval_v1 BEGIN
 SELECT RAISE(ABORT,'initial_housing_batch_scope_mismatch') WHERE
 json_extract(NEW.scope_json,'$.domain') IS NOT 'world63-initial-public-occupancy-batch-v1' OR json_extract(NEW.scope_json,'$.basis') IS NOT 'new-public-initial-occupancy-use-no-existing-title-or-lease-change' OR json_extract(NEW.scope_json,'$.approvalId') IS NOT NEW.approval_id
 OR json_extract(NEW.scope_json,'$.epochId') IS NOT NEW.epoch_id OR json_extract(NEW.scope_json,'$.epochAt') IS NOT NEW.epoch_at OR json_extract(NEW.scope_json,'$.quotaPlanSha') IS NOT NEW.quota_plan_sha OR json_extract(NEW.scope_json,'$.geometryProofSha') IS NOT NEW.geometry_proof_sha
 OR json_array_length(NEW.scope_json,'$.allowed') IS NOT NEW.max_homes OR (SELECT sum(json_extract(value,'$.memberCount')) FROM json_each(NEW.scope_json,'$.allowed')) IS NOT NEW.max_people
 OR (SELECT count(DISTINCT json_extract(value,'$.homeId')) FROM json_each(NEW.scope_json,'$.allowed'))<>NEW.max_homes OR (SELECT count(DISTINCT json_extract(value,'$.householdId')) FROM json_each(NEW.scope_json,'$.allowed'))<>NEW.max_homes
 OR NOT EXISTS(SELECT 1 FROM (SELECT request_id,world_ms FROM society_receipts WHERE actor='' AND command='initial-national-world' AND delta=0 AND ((request_id='national-initial-world.formal.v1' AND version=1) OR (request_id='national-initial-world.formal.v2' AND version=2)) ORDER BY version DESC LIMIT 1) e WHERE e.request_id=NEW.epoch_id AND e.world_ms=NEW.epoch_at);
END;
CREATE TRIGGER world63_residential_batch_registration_required_v1 BEFORE INSERT ON world63_residential_unit_registration_v1 BEGIN
 SELECT RAISE(ABORT,'residential_batch_not_authorized') WHERE NOT EXISTS(SELECT 1 FROM world63_initial_housing_batch_approval_v1 a,json_each(a.scope_json,'$.allowed') j
 WHERE a.epoch_id=NEW.epoch_id AND a.epoch_at=NEW.epoch_at AND a.approval_id=NEW.batch_approval_id AND a.geometry_proof_sha=NEW.catalogue_proof_sha AND NEW.registered_at>=a.issued_at AND NEW.registered_at<a.expires_at
 AND json_extract(j.value,'$.homeId')=NEW.home_id AND json_extract(j.value,'$.geometrySha')=NEW.geometry_sha AND json_extract(j.value,'$.district')=NEW.district AND NOT EXISTS(SELECT 1 FROM world63_initial_housing_batch_revocation_v1 v WHERE v.epoch_id=a.epoch_id AND v.epoch_at=a.epoch_at AND v.approval_id=a.approval_id));
END;
CREATE TRIGGER world63_c38_initial_household_batch_required_v1 BEFORE INSERT ON world63_c38_initial_household_receipt_v1 BEGIN
 SELECT RAISE(ABORT,'initial_household_batch_not_authorized') WHERE NOT EXISTS(SELECT 1 FROM world63_initial_housing_batch_approval_v1 a,json_each(a.scope_json,'$.allowed') j
 WHERE a.epoch_id=NEW.epoch_id AND a.epoch_at=NEW.epoch_at AND a.approval_id=NEW.batch_approval_id AND NEW.registered_at>=a.issued_at AND NEW.registered_at<a.expires_at AND json_extract(j.value,'$.householdId')=NEW.household_id AND json_extract(j.value,'$.sourceDigest')=NEW.source_digest AND json_extract(j.value,'$.district')=NEW.district AND json_extract(j.value,'$.cohort')=NEW.cohort AND json_extract(j.value,'$.memberCount')=NEW.member_count
 AND NOT EXISTS(SELECT 1 FROM world63_initial_housing_batch_revocation_v1 v WHERE v.epoch_id=a.epoch_id AND v.epoch_at=a.epoch_at AND v.approval_id=a.approval_id)
 AND a.max_homes>(SELECT count(*) FROM world63_c38_initial_household_receipt_v1 h WHERE h.epoch_id=a.epoch_id AND h.epoch_at=a.epoch_at AND h.batch_approval_id=a.approval_id)
 AND a.max_people>=NEW.member_count+(SELECT COALESCE(sum(member_count),0) FROM world63_c38_initial_household_receipt_v1 h WHERE h.epoch_id=a.epoch_id AND h.epoch_at=a.epoch_at AND h.batch_approval_id=a.approval_id));
END;
CREATE TRIGGER world63_residential_assignment_batch_required_v1 BEFORE INSERT ON world63_residential_family_assignment_v1 BEGIN
 SELECT RAISE(ABORT,'residential_assignment_batch_not_authorized') WHERE NOT EXISTS(SELECT 1 FROM world63_initial_housing_batch_approval_v1 a JOIN world63_residential_unit_registration_v1 r ON r.epoch_id=a.epoch_id AND r.epoch_at=a.epoch_at AND r.batch_approval_id=a.approval_id JOIN world63_c38_initial_household_receipt_v1 f ON f.epoch_id=a.epoch_id AND f.epoch_at=a.epoch_at AND f.batch_approval_id=a.approval_id JOIN world63_residential_urban_quota_use_v1 q ON q.epoch_id=a.epoch_id AND q.epoch_at=a.epoch_at AND q.assignment_id=NEW.assignment_id JOIN json_each(a.scope_json,'$.allowed') j
 WHERE a.epoch_id=NEW.epoch_id AND a.epoch_at=NEW.epoch_at AND a.approval_id=NEW.batch_approval_id AND r.home_id=NEW.home_id AND f.household_id=NEW.household_id AND f.member_count=NEW.member_count AND NEW.public_availability_receipt='public-initial-use:'||a.approval_id||':'||r.home_id
 AND q.plan_sha=a.quota_plan_sha AND json_extract(j.value,'$.homeId')=r.home_id AND json_extract(j.value,'$.householdId')=f.household_id AND json_extract(j.value,'$.sourceDigest')=f.source_digest AND json_extract(j.value,'$.district')=r.district AND json_extract(j.value,'$.settlementClass')=q.settlement_class AND json_extract(j.value,'$.cohort')=q.cohort AND json_extract(j.value,'$.memberCount')=NEW.member_count
 AND NEW.assigned_at>=a.issued_at AND NEW.assigned_at<a.expires_at AND NOT EXISTS(SELECT 1 FROM world63_initial_housing_batch_revocation_v1 v WHERE v.epoch_id=a.epoch_id AND v.epoch_at=a.epoch_at AND v.approval_id=a.approval_id)
 AND a.max_homes>(SELECT count(*) FROM world63_residential_family_assignment_v1 h WHERE h.epoch_id=a.epoch_id AND h.epoch_at=a.epoch_at AND h.batch_approval_id=a.approval_id)
 AND a.max_people>=NEW.member_count+(SELECT COALESCE(sum(member_count),0) FROM world63_residential_family_assignment_v1 h WHERE h.epoch_id=a.epoch_id AND h.epoch_at=a.epoch_at AND h.batch_approval_id=a.approval_id));
END;
CREATE TRIGGER world63_initial_housing_batch_approval_v1_update_guard BEFORE UPDATE ON world63_initial_housing_batch_approval_v1 BEGIN SELECT RAISE(ABORT,'immutable housing batch'); END;
CREATE TRIGGER world63_initial_housing_batch_approval_v1_delete_guard BEFORE DELETE ON world63_initial_housing_batch_approval_v1 BEGIN SELECT RAISE(ABORT,'immutable housing batch'); END;
CREATE TRIGGER world63_initial_housing_batch_revocation_v1_update_guard BEFORE UPDATE ON world63_initial_housing_batch_revocation_v1 BEGIN SELECT RAISE(ABORT,'immutable housing batch'); END;
CREATE TRIGGER world63_initial_housing_batch_revocation_v1_delete_guard BEFORE DELETE ON world63_initial_housing_batch_revocation_v1 BEGIN SELECT RAISE(ABORT,'immutable housing batch'); END;
