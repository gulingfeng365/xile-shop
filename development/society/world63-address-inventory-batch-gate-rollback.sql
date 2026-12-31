-- Exact pre-migration production trigger definition read from sqlite_master.
-- Restore only this trigger atomically; never revert or delete durable registry rows.
DROP TRIGGER world63_residential_batch_registration_required_v1;
CREATE TRIGGER world63_residential_batch_registration_required_v1 BEFORE INSERT ON world63_residential_unit_registration_v1 BEGIN
 SELECT RAISE(ABORT,'residential_batch_not_authorized') WHERE NOT EXISTS(SELECT 1 FROM world63_initial_housing_batch_approval_v1 a,json_each(a.scope_json,'$.allowed') j
 WHERE a.epoch_id=NEW.epoch_id AND a.epoch_at=NEW.epoch_at AND a.approval_id=NEW.batch_approval_id AND a.geometry_proof_sha=NEW.catalogue_proof_sha AND NEW.registered_at>=a.issued_at AND NEW.registered_at<a.expires_at
 AND json_extract(j.value,'$.homeId')=NEW.home_id AND json_extract(j.value,'$.geometrySha')=NEW.geometry_sha AND json_extract(j.value,'$.district')=NEW.district AND NOT EXISTS(SELECT 1 FROM world63_initial_housing_batch_revocation_v1 v WHERE v.epoch_id=a.epoch_id AND v.epoch_at=a.epoch_at AND v.approval_id=a.approval_id));
END;
