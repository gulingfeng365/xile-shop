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
-- Source-only candidate. Backup and exact guard review before any migration.
-- Never change original approved scope/group/receipt or original registry guard.
CREATE VIEW world63_address_inventory_current_geometry_v1 AS SELECT w.version,json_extract(w.body,'$.now') processedMs,epoch.request_id epochId,epoch.world_ms epochAt,json_type(w.body,'$.works') worksType,json_extract(w.body,'$.works') works,
 json_type(w.body,'$.development') developmentType,json_extract(w.body,'$.development') development,
 (SELECT json_group_array(json_object('firm',CAST(f.entity_id AS INTEGER),'city',json_extract(f.body,'$.city'),'sector',json_extract(f.body,'$.sector'),
  'name',json_extract(f.body,'$.name'),'form',json_extract(f.body,'$.form'),'open',json_extract(f.body,'$.open'),'sealed',json_extract(f.body,'$.sealed'),
  'sites',json(json_extract(f.body,'$.sites')))) FROM society_entities f WHERE f.kind='firms' AND json_type(f.body,'$.sites')='array' AND json_array_length(f.body,'$.sites')>0) fronts FROM society_world w CROSS JOIN (SELECT request_id,world_ms FROM society_receipts WHERE actor='' AND command='initial-national-world' AND delta=0 AND ((request_id='national-initial-world.formal.v1' AND version=1) OR (request_id='national-initial-world.formal.v2' AND version=2)) ORDER BY version DESC LIMIT 1) epoch WHERE w.singleton=1 AND json_extract(w.body,'$.format')=2;
CREATE TABLE world63_address_inventory_frame_v1 (
 epoch_id TEXT NOT NULL,epoch_at INTEGER NOT NULL,approval_id TEXT NOT NULL,
 world_version INTEGER NOT NULL CHECK(world_version>0),world_ms INTEGER NOT NULL,
 geometry_digest TEXT NOT NULL CHECK(length(geometry_digest)=64),works_type TEXT,works_json TEXT,development_type TEXT,development_json TEXT,
 fronts_json TEXT NOT NULL CHECK(json_valid(fronts_json)),verified_at INTEGER NOT NULL,
 PRIMARY KEY(epoch_id,epoch_at,approval_id,world_version),
 FOREIGN KEY(epoch_id,epoch_at,approval_id) REFERENCES world63_address_inventory_approval_v1(epoch_id,epoch_at,approval_id)
);
CREATE TRIGGER world63_address_inventory_frame_immutable_u BEFORE UPDATE ON world63_address_inventory_frame_v1 BEGIN SELECT RAISE(ABORT,'address frame immutable'); END;
CREATE TRIGGER world63_address_inventory_frame_immutable_d BEFORE DELETE ON world63_address_inventory_frame_v1 BEGIN SELECT RAISE(ABORT,'address frame immutable'); END;
CREATE TRIGGER world63_address_inventory_frame_guard BEFORE INSERT ON world63_address_inventory_frame_v1 BEGIN
 SELECT RAISE(ABORT,'address_frame_scope_or_geometry_changed') WHERE NOT EXISTS(
 SELECT 1 FROM world63_address_inventory_approval_v1 a JOIN world63_address_inventory_current_geometry_v1 w
 ON w.epochId=NEW.epoch_id AND w.epochAt=NEW.epoch_at AND w.version=NEW.world_version AND w.processedMs=NEW.world_ms
 WHERE a.epoch_id=NEW.epoch_id AND a.epoch_at=NEW.epoch_at AND a.approval_id=NEW.approval_id
 AND json_extract(a.scope_json,'$.domain')='world63-address-only-inventory-approval-v2' AND json_extract(a.scope_json,'$.framePolicy')='same-epoch-geometry-monotone-v1' AND NEW.world_version>=a.world_version AND NEW.world_ms>=a.world_ms AND NEW.geometry_digest=a.geometry_digest
 AND NEW.verified_at>=a.issued_at AND NEW.verified_at<a.expires_at
 AND w.worksType IS NEW.works_type AND w.works IS NEW.works_json AND w.developmentType IS NEW.development_type AND w.development IS NEW.development_json AND w.fronts IS NEW.fronts_json
 AND NOT EXISTS(SELECT 1 FROM world63_address_inventory_revocation_v1 r WHERE r.epoch_id=a.epoch_id AND r.epoch_at=a.epoch_at AND r.approval_id=a.approval_id));
END;
-- Replace only the two fixed-world address-specific guards; original
-- registry, typed-right denial and no-assignment guards stay intact.
CREATE TRIGGER world63_address_inventory_group_guard BEFORE INSERT ON world63_address_inventory_group_v1 BEGIN
 SELECT RAISE(ABORT,'address_group_scope_or_head_changed') WHERE NOT EXISTS(
 SELECT 1 FROM world63_address_inventory_approval_v1 a JOIN world63_address_inventory_frame_v1 f ON f.epoch_id=a.epoch_id AND f.epoch_at=a.epoch_at AND f.approval_id=a.approval_id
 JOIN world63_address_inventory_current_geometry_v1 w ON w.version=f.world_version AND w.processedMs=f.world_ms AND w.epochId=f.epoch_id AND w.epochAt=f.epoch_at
 WHERE a.epoch_id=NEW.epoch_id AND a.epoch_at=NEW.epoch_at AND a.approval_id=NEW.approval_id
  AND json_extract(a.scope_json,'$.domain')='world63-address-only-inventory-approval-v2' AND json_extract(a.scope_json,'$.framePolicy')='same-epoch-geometry-monotone-v1' AND f.geometry_digest=a.geometry_digest AND w.worksType IS f.works_type AND w.works IS f.works_json AND w.developmentType IS f.development_type AND w.development IS f.development_json AND w.fronts IS f.fronts_json AND f.verified_at<=NEW.reviewed_at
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
 JOIN world63_address_inventory_frame_v1 f ON f.epoch_id=a.epoch_id AND f.epoch_at=a.epoch_at AND f.approval_id=a.approval_id
 JOIN world63_address_inventory_current_geometry_v1 w ON w.version=f.world_version AND w.processedMs=f.world_ms AND w.epochId=f.epoch_id AND w.epochAt=f.epoch_at
 JOIN json_each(g.entries_json) j
 WHERE a.epoch_id=NEW.epoch_id AND a.epoch_at=NEW.epoch_at AND a.approval_id=NEW.batch_approval_id
 AND json_extract(a.scope_json,'$.domain')='world63-address-only-inventory-approval-v2' AND json_extract(a.scope_json,'$.framePolicy')='same-epoch-geometry-monotone-v1' AND a.issuer_key_id=NEW.issuer_key_id AND f.world_version=NEW.world_version AND f.geometry_digest=a.geometry_digest AND w.worksType IS f.works_type AND w.works IS f.works_json AND w.developmentType IS f.development_type AND w.development IS f.development_json AND w.fronts IS f.fronts_json AND f.verified_at<=NEW.issued_at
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
