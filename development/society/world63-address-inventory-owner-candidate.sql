-- Candidate only; deploy only after approved additive migration and backup.
-- Separate scope from existing public occupancy batch. No existing rows modified.
CREATE TABLE world63_address_inventory_approval_v1 (
 epoch_id TEXT NOT NULL,epoch_at INTEGER NOT NULL,approval_id TEXT NOT NULL CHECK(approval_id GLOB 'address-inventory-*'),
 issuer_key_id TEXT NOT NULL,manifest_sha TEXT NOT NULL CHECK(length(manifest_sha)=64),geometry_digest TEXT NOT NULL CHECK(length(geometry_digest)=64),
 world_version INTEGER NOT NULL CHECK(world_version>0),world_ms INTEGER NOT NULL,
 max_homes INTEGER NOT NULL CHECK(max_homes BETWEEN 1 AND 5743),group_count INTEGER NOT NULL CHECK(group_count BETWEEN 1 AND 90),
 issued_at INTEGER NOT NULL,expires_at INTEGER NOT NULL,approved_at INTEGER NOT NULL,
 scope_json TEXT NOT NULL CHECK(json_valid(scope_json)),signature_hex TEXT NOT NULL CHECK(length(signature_hex)=128),scope_hash TEXT NOT NULL CHECK(length(scope_hash)=64),
 CHECK(issued_at<=approved_at AND approved_at<expires_at AND expires_at-issued_at<=86400000),
 PRIMARY KEY(epoch_id,epoch_at,approval_id),UNIQUE(scope_hash)
);
CREATE TABLE world63_address_inventory_group_v1 (
 epoch_id TEXT NOT NULL,epoch_at INTEGER NOT NULL,approval_id TEXT NOT NULL,group_offset INTEGER NOT NULL CHECK(group_offset>=0 AND group_offset%64=0),
 group_digest TEXT NOT NULL CHECK(length(group_digest)=64),candidate_count INTEGER NOT NULL CHECK(candidate_count BETWEEN 1 AND 64),
 entries_json TEXT NOT NULL CHECK(json_valid(entries_json) AND json_array_length(entries_json)=candidate_count),
 plan_hash TEXT NOT NULL CHECK(length(plan_hash)=64),reviewed_at INTEGER NOT NULL,
 PRIMARY KEY(epoch_id,epoch_at,approval_id,group_offset),
 FOREIGN KEY(epoch_id,epoch_at,approval_id) REFERENCES world63_address_inventory_approval_v1(epoch_id,epoch_at,approval_id)
);
CREATE TABLE world63_address_inventory_revocation_v1 (
 epoch_id TEXT NOT NULL,epoch_at INTEGER NOT NULL,approval_id TEXT NOT NULL,issuer_key_id TEXT NOT NULL,
 revoked_at INTEGER NOT NULL,revocation_json TEXT NOT NULL CHECK(json_valid(revocation_json)),signature_hex TEXT NOT NULL CHECK(length(signature_hex)=128),
 PRIMARY KEY(epoch_id,epoch_at,approval_id),
 FOREIGN KEY(epoch_id,epoch_at,approval_id) REFERENCES world63_address_inventory_approval_v1(epoch_id,epoch_at,approval_id)
);
CREATE TRIGGER world63_address_inventory_approval_immutable_u BEFORE UPDATE ON world63_address_inventory_approval_v1 BEGIN SELECT RAISE(ABORT,'address scope immutable'); END;
CREATE TRIGGER world63_address_inventory_approval_immutable_d BEFORE DELETE ON world63_address_inventory_approval_v1 BEGIN SELECT RAISE(ABORT,'address scope immutable'); END;
CREATE TRIGGER world63_address_inventory_group_immutable_u BEFORE UPDATE ON world63_address_inventory_group_v1 BEGIN SELECT RAISE(ABORT,'address group immutable'); END;
CREATE TRIGGER world63_address_inventory_group_immutable_d BEFORE DELETE ON world63_address_inventory_group_v1 BEGIN SELECT RAISE(ABORT,'address group immutable'); END;
CREATE TRIGGER world63_address_inventory_revocation_immutable_u BEFORE UPDATE ON world63_address_inventory_revocation_v1 BEGIN SELECT RAISE(ABORT,'address revocation immutable'); END;
CREATE TRIGGER world63_address_inventory_revocation_immutable_d BEFORE DELETE ON world63_address_inventory_revocation_v1 BEGIN SELECT RAISE(ABORT,'address revocation immutable'); END;
CREATE TRIGGER world63_address_inventory_group_guard BEFORE INSERT ON world63_address_inventory_group_v1 BEGIN
 SELECT RAISE(ABORT,'address_group_scope_or_head_changed') WHERE NOT EXISTS(
 SELECT 1 FROM world63_address_inventory_approval_v1 a JOIN society_world w ON w.singleton=1
 WHERE a.epoch_id=NEW.epoch_id AND a.epoch_at=NEW.epoch_at AND a.approval_id=NEW.approval_id
  AND w.version=a.world_version AND json_extract(w.body,'$.now')=a.world_ms
  AND NEW.group_offset/64<a.group_count AND NEW.reviewed_at>=a.issued_at AND NEW.reviewed_at<a.expires_at
  AND NOT EXISTS(SELECT 1 FROM world63_address_inventory_revocation_v1 r WHERE r.epoch_id=a.epoch_id AND r.epoch_at=a.epoch_at AND r.approval_id=a.approval_id)
 );
 SELECT RAISE(ABORT,'address_group_capacity') WHERE NEW.candidate_count+(SELECT COALESCE(sum(candidate_count),0) FROM world63_address_inventory_group_v1 g WHERE g.epoch_id=NEW.epoch_id AND g.epoch_at=NEW.epoch_at AND g.approval_id=NEW.approval_id)>(SELECT max_homes FROM world63_address_inventory_approval_v1 a WHERE a.epoch_id=NEW.epoch_id AND a.epoch_at=NEW.epoch_at AND a.approval_id=NEW.approval_id);
END;
-- The original registry trigger is still required and remains unchanged.
-- Address-only scopes cannot insert via other flows or imply occupancy.
CREATE TRIGGER world63_address_inventory_child_guard BEFORE INSERT ON world63_residential_unit_registration_v1
 WHEN NEW.batch_approval_id GLOB 'address-inventory-*'
 BEGIN
 SELECT RAISE(ABORT,'address_child_not_in_current_scope') WHERE NOT EXISTS(
 SELECT 1 FROM world63_address_inventory_approval_v1 a JOIN world63_address_inventory_group_v1 g ON g.epoch_id=a.epoch_id AND g.epoch_at=a.epoch_at AND g.approval_id=a.approval_id
 JOIN society_world w ON w.singleton=1 JOIN json_each(g.entries_json) j
 WHERE a.epoch_id=NEW.epoch_id AND a.epoch_at=NEW.epoch_at AND a.approval_id=NEW.batch_approval_id
 AND a.issuer_key_id=NEW.issuer_key_id AND a.world_version=NEW.world_version AND w.version=a.world_version AND json_extract(w.body,'$.now')=a.world_ms
 AND NEW.issued_at>=a.issued_at AND NEW.expires_at<=a.expires_at AND NEW.registered_at>=a.issued_at AND NEW.registered_at<a.expires_at
 AND NEW.grant_id GLOB 'address-reg-*' AND NEW.decision_receipt GLOB 'address-decision-*'
 AND json_extract(j.value,'$[0]')=NEW.home_id AND json_extract(j.value,'$[1]')=NEW.geometry_sha AND json_extract(j.value,'$[2]')=NEW.verified_sleeping_places
 AND NOT EXISTS(SELECT 1 FROM world63_address_inventory_revocation_v1 r WHERE r.epoch_id=a.epoch_id AND r.epoch_at=a.epoch_at AND r.approval_id=a.approval_id)
 );
 SELECT RAISE(ABORT,'address_child_typed_right_conflict') WHERE EXISTS(SELECT 1 FROM society_npc_economic_principals e JOIN json_each(json_array(json_extract(e.actor_json,'$.birthHome'),json_extract(e.actor_json,'$.lease'),json_extract(e.actor_json,'$.homeTitle'))) j
 WHERE j.type='object' AND (
 (json_extract(j.value,'$.home')=NEW.door_id OR json_extract(j.value,'$.home')=NEW.floor_key OR json_extract(j.value,'$.home')=NEW.home_id)
 OR (substr(json_extract(j.value,'$.home'),1,length(NEW.door_id)+1)=NEW.door_id||'#' AND
  (CAST(substr(json_extract(j.value,'$.home'),length(NEW.door_id)+2) AS INTEGER)/100=NEW.floor OR (substr(json_extract(j.value,'$.home'),length(NEW.door_id)+2) NOT GLOB '[0-9]*' OR substr(json_extract(j.value,'$.home'),length(NEW.door_id)+2) GLOB '*[^0-9]*')))
 OR ((json_extract(j.value,'$.door')=NEW.door_id OR json_extract(j.value,'$.unit')=NEW.legacy_market_unit) AND
 (json_type(j.value,'$.floor') IS NOT 'integer' OR json_extract(j.value,'$.floor')=NEW.floor))
 ));
END;
-- Registration-only scope is not an occupancy grant.
CREATE TRIGGER world63_address_inventory_no_assignment BEFORE INSERT ON world63_residential_family_assignment_v1
 WHEN NEW.batch_approval_id GLOB 'address-inventory-*' BEGIN SELECT RAISE(ABORT,'address-only scope cannot allocate'); END;
