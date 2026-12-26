-- Candidate only. Requires approval and backup before any formal migration.
-- Physical address registration is not a property title, tenancy, allocation,
-- market listing, birth address reservation or authority to open gameplay access.
CREATE TABLE world63_residential_unit_registration_v1 (
 epoch_id TEXT NOT NULL, epoch_at INTEGER NOT NULL CHECK(epoch_at>=0),
 home_id TEXT NOT NULL, door_id TEXT NOT NULL CHECK(door_id GLOB 'road-*'),
 floor INTEGER NOT NULL CHECK(floor BETWEEN 1 AND 999), room TEXT NOT NULL,
 floor_key TEXT NOT NULL, legacy_market_unit INTEGER NOT NULL CHECK(legacy_market_unit BETWEEN 0 AND 1889),
 legacy_market_floor INTEGER NOT NULL CHECK(legacy_market_floor BETWEEN 1 AND 999 AND legacy_market_floor<>floor),
 verified_sleeping_places INTEGER NOT NULL CHECK(verified_sleeping_places BETWEEN 1 AND 4),
 city INTEGER NOT NULL CHECK(city BETWEEN 0 AND 62), district TEXT NOT NULL,batch_approval_id TEXT NOT NULL,
 world_version INTEGER NOT NULL CHECK(world_version>0),
 catalogue_proof_sha TEXT NOT NULL CHECK(length(catalogue_proof_sha)=64),
 geometry_sha TEXT NOT NULL CHECK(length(geometry_sha)=64),
 issuer_key_id TEXT NOT NULL, decision_receipt TEXT NOT NULL, grant_id TEXT NOT NULL,
 issued_at INTEGER NOT NULL, expires_at INTEGER NOT NULL, registered_at INTEGER NOT NULL CHECK(registered_at>=0),
 signature_hex TEXT NOT NULL CHECK(length(signature_hex)=128), grant_hash TEXT NOT NULL CHECK(length(grant_hash)=64),
 CHECK(room=CAST(floor AS TEXT)||'01' AND home_id=door_id||'#'||room AND floor_key=door_id||':'||floor),
 CHECK(issued_at<=registered_at AND registered_at<expires_at AND expires_at-issued_at<=3600000),
 PRIMARY KEY(epoch_id,epoch_at,home_id), UNIQUE(epoch_id,epoch_at,floor_key),
 UNIQUE(epoch_id,epoch_at,grant_id), UNIQUE(epoch_id,epoch_at,decision_receipt), UNIQUE(grant_hash)
);
CREATE TRIGGER world63_residential_unit_registration_guard_v1 BEFORE INSERT ON world63_residential_unit_registration_v1 BEGIN
 SELECT RAISE(ABORT,'residential_world_or_epoch_changed') WHERE NOT EXISTS(
 SELECT 1 FROM society_world w WHERE w.singleton=1 AND w.version=NEW.world_version AND json_valid(w.body) AND json_extract(w.body,'$.format')=2
 AND NOT EXISTS(SELECT 1 FROM json_each(w.body,'$.development') d WHERE d.key=NEW.door_id)
 AND NOT EXISTS(SELECT 1 FROM json_each(w.body,'$.works') d WHERE d.key=NEW.door_id)
 AND EXISTS(SELECT 1 FROM (SELECT request_id,world_ms FROM society_receipts WHERE actor='' AND command='initial-national-world' AND delta=0 AND ((request_id='national-initial-world.formal.v1' AND version=1) OR (request_id='national-initial-world.formal.v2' AND version=2)) ORDER BY version DESC LIMIT 1) e WHERE e.request_id=NEW.epoch_id AND e.world_ms=NEW.epoch_at));
 -- Legacy leases/titles/birth references and current generated-pop home IDs.
 -- Reject an entire floor if any old record refers to that floor. Unknown room
 -- on this same door also blocks; never assume an old floor is vacant.
 SELECT RAISE(ABORT,'residential_existing_right_or_address') WHERE EXISTS(
 SELECT 1 FROM society_entities e JOIN json_each(json_array(json_extract(e.body,'$.birthHome'),json_extract(e.body,'$.lease'),json_extract(e.body,'$.homeTitle'))) j
 WHERE e.kind IN ('people','npcs') AND j.type='object' AND (
 (json_extract(j.value,'$.home')=NEW.door_id OR json_extract(j.value,'$.home')=NEW.floor_key OR json_extract(j.value,'$.home')=NEW.home_id)
 OR (substr(json_extract(j.value,'$.home'),1,length(NEW.door_id)+1)=NEW.door_id||'#' AND
  (CAST(substr(json_extract(j.value,'$.home'),length(NEW.door_id)+2) AS INTEGER)/100=NEW.floor OR (substr(json_extract(j.value,'$.home'),length(NEW.door_id)+2) NOT GLOB '[0-9]*' OR substr(json_extract(j.value,'$.home'),length(NEW.door_id)+2) GLOB '*[^0-9]*')))
 OR ((json_extract(j.value,'$.door')=NEW.door_id OR json_extract(j.value,'$.unit')=NEW.legacy_market_unit) AND
 (json_type(j.value,'$.floor') IS NOT 'integer' OR json_extract(j.value,'$.floor')=NEW.floor))
 )) OR EXISTS(SELECT 1 FROM society_pop_members p WHERE p.epoch_id=NEW.epoch_id AND p.epoch_at=NEW.epoch_at AND (
 json_extract(p.current_json,'$.homeId') IN (NEW.home_id,NEW.floor_key,NEW.door_id)
 OR (substr(json_extract(p.current_json,'$.homeId'),1,length(NEW.door_id)+1)=NEW.door_id||'#' AND
 (CAST(substr(json_extract(p.current_json,'$.homeId'),length(NEW.door_id)+2) AS INTEGER)/100=NEW.floor OR (substr(json_extract(p.current_json,'$.homeId'),length(NEW.door_id)+2) NOT GLOB '[0-9]*' OR substr(json_extract(p.current_json,'$.homeId'),length(NEW.door_id)+2) GLOB '*[^0-9]*')))));
END;
CREATE TRIGGER world63_residential_unit_registration_immutable_update_v1 BEFORE UPDATE ON world63_residential_unit_registration_v1 BEGIN SELECT RAISE(ABORT,'immutable physical registration'); END;
CREATE TRIGGER world63_residential_unit_registration_immutable_delete_v1 BEFORE DELETE ON world63_residential_unit_registration_v1 BEGIN SELECT RAISE(ABORT,'immutable physical registration'); END;
-- A signed, existing public-stock legal occupancy decision and a formally
-- confirmed current generated-NPC household are required. Not a title deed.
CREATE TABLE world63_residential_family_assignment_v1 (
 epoch_id TEXT NOT NULL,epoch_at INTEGER NOT NULL,assignment_id TEXT NOT NULL,home_id TEXT NOT NULL,
 household_id TEXT NOT NULL,member_count INTEGER NOT NULL CHECK(member_count BETWEEN 1 AND 4),
 members_json TEXT NOT NULL CHECK(json_valid(members_json) AND json_type(members_json)='array' AND json_array_length(members_json)=member_count),
 member_digest TEXT NOT NULL CHECK(length(member_digest)=64), public_availability_receipt TEXT NOT NULL,batch_approval_id TEXT NOT NULL,issuer_key_id TEXT NOT NULL,
 decision_receipt TEXT NOT NULL,grant_id TEXT NOT NULL,issued_at INTEGER NOT NULL,expires_at INTEGER NOT NULL,assigned_at INTEGER NOT NULL,
 world_version INTEGER NOT NULL,world_ms INTEGER NOT NULL,signature_hex TEXT NOT NULL CHECK(length(signature_hex)=128),grant_hash TEXT NOT NULL CHECK(length(grant_hash)=64),
 CHECK(issued_at<=assigned_at AND assigned_at<expires_at AND expires_at-issued_at<=3600000),
 PRIMARY KEY(epoch_id,epoch_at,assignment_id),UNIQUE(epoch_id,epoch_at,home_id),UNIQUE(epoch_id,epoch_at,household_id),
 UNIQUE(epoch_id,epoch_at,decision_receipt),UNIQUE(epoch_id,epoch_at,grant_id),UNIQUE(epoch_id,epoch_at,public_availability_receipt),UNIQUE(grant_hash),
 FOREIGN KEY(epoch_id,epoch_at,home_id) REFERENCES world63_residential_unit_registration_v1(epoch_id,epoch_at,home_id)
);
CREATE TRIGGER world63_residential_family_assignment_guard_v1 BEFORE INSERT ON world63_residential_family_assignment_v1 BEGIN
 SELECT RAISE(ABORT,'residential_assignment_stale_or_ineligible') WHERE NOT EXISTS (
 SELECT 1 FROM world63_residential_unit_registration_v1 r JOIN society_world w ON w.singleton=1
 WHERE r.epoch_id=NEW.epoch_id AND r.epoch_at=NEW.epoch_at AND r.home_id=NEW.home_id AND r.verified_sleeping_places>=NEW.member_count
 AND w.version=NEW.world_version AND json_extract(w.body,'$.format')=2 AND json_extract(w.body,'$.now')>=NEW.world_ms
 AND NOT EXISTS(SELECT 1 FROM json_each(w.body,'$.development') d WHERE d.key=r.door_id)
 AND NOT EXISTS(SELECT 1 FROM json_each(w.body,'$.works') d WHERE d.key=r.door_id)
 AND EXISTS(SELECT 1 FROM (SELECT request_id,world_ms FROM society_receipts WHERE actor='' AND command='initial-national-world' AND delta=0 AND ((request_id='national-initial-world.formal.v1' AND version=1) OR (request_id='national-initial-world.formal.v2' AND version=2)) ORDER BY version DESC LIMIT 1) e WHERE e.request_id=NEW.epoch_id AND e.world_ms=NEW.epoch_at)
 AND NOT EXISTS(SELECT 1 FROM society_entities e JOIN json_each(json_array(json_extract(e.body,'$.birthHome'),json_extract(e.body,'$.lease'),json_extract(e.body,'$.homeTitle'))) j WHERE e.kind IN ('people','npcs') AND j.type='object' AND (
 json_extract(j.value,'$.home') IN(r.door_id,r.floor_key,r.home_id)
 OR (substr(json_extract(j.value,'$.home'),1,length(r.door_id)+1)=r.door_id||'#' AND (CAST(substr(json_extract(j.value,'$.home'),length(r.door_id)+2) AS INTEGER)/100=r.floor OR (substr(json_extract(j.value,'$.home'),length(r.door_id)+2) NOT GLOB '[0-9]*' OR substr(json_extract(j.value,'$.home'),length(r.door_id)+2) GLOB '*[^0-9]*')))
 OR ((json_extract(j.value,'$.door')=r.door_id OR json_extract(j.value,'$.unit')=r.legacy_market_unit) AND (json_type(j.value,'$.floor') IS NOT 'integer' OR json_extract(j.value,'$.floor')=r.floor))))
 AND NOT EXISTS(SELECT 1 FROM society_pop_members p WHERE p.epoch_id=NEW.epoch_id AND p.epoch_at=NEW.epoch_at AND (
 json_extract(p.current_json,'$.homeId') IN(r.door_id,r.floor_key,r.home_id)
 OR (substr(json_extract(p.current_json,'$.homeId'),1,length(r.door_id)+1)=r.door_id||'#' AND (CAST(substr(json_extract(p.current_json,'$.homeId'),length(r.door_id)+2) AS INTEGER)/100=r.floor OR (substr(json_extract(p.current_json,'$.homeId'),length(r.door_id)+2) NOT GLOB '[0-9]*' OR substr(json_extract(p.current_json,'$.homeId'),length(r.door_id)+2) GLOB '*[^0-9]*')))))
 AND NEW.member_count=(SELECT count(*) FROM society_pop_members p WHERE p.epoch_id=NEW.epoch_id AND p.epoch_at=NEW.epoch_at AND json_extract(p.current_json,'$.household')=NEW.household_id)
 AND NEW.member_count=(SELECT count(DISTINCT json_extract(j.value,'$.ordinal')) FROM json_each(NEW.members_json) j)
 AND NOT EXISTS(SELECT 1 FROM json_each(NEW.members_json) j WHERE NOT EXISTS(
 SELECT 1 FROM society_pop_members p WHERE p.epoch_id=NEW.epoch_id AND p.epoch_at=NEW.epoch_at AND p.ordinal=json_extract(j.value,'$.ordinal') AND p.cid=json_extract(j.value,'$.cid') AND p.generation=json_extract(j.value,'$.generation') AND p.revision=json_extract(j.value,'$.revision') AND p.state_hash=json_extract(j.value,'$.stateHash')
 AND p.source_kind='generated-npc' AND json_extract(p.current_json,'$.household')=NEW.household_id AND json_extract(p.current_json,'$.homeId') IS NULL
 AND EXISTS(SELECT 1 FROM world63_c38_allocation_manifest m JOIN world63_c38_alias_index i USING(manifest_id) WHERE m.epoch_id=p.epoch_id AND m.epoch_at=p.epoch_at AND i.formal_ordinal=p.ordinal AND i.formal_cid=p.cid AND i.generation=p.generation AND NOT EXISTS(SELECT 1 FROM world63_c38_allocation_revocations v WHERE v.manifest_id=m.manifest_id)
 AND (EXISTS(SELECT 1 FROM society_pop_generated_ranges r,json_each(r.ranges_json) j WHERE r.epoch_id=p.epoch_id AND r.epoch_at=p.epoch_at AND p.ordinal BETWEEN json_extract(j.value,'$[0]') AND json_extract(j.value,'$[1]'))
 OR EXISTS(SELECT 1 FROM society_pop_append_tranche_scope t JOIN society_pop_append_tranche_activations v USING(tranche_id) JOIN society_pop_append_tranche_approvals z ON z.approval_id=v.approval_id AND z.tranche_id=t.tranche_id JOIN society_pop_append_tranche_shards s USING(tranche_id) WHERE t.c38_manifest_id=m.manifest_id AND t.epoch_id=p.epoch_id AND t.epoch_at=p.epoch_at AND v.epoch_id=t.epoch_id AND v.epoch_at=t.epoch_at AND p.ordinal BETWEEN s.ordinal_first AND s.ordinal_last AND ((instr('0123456789ABCDEF',substr(hex(substr(s.bitmap_blob,CAST((p.ordinal-s.ordinal_first)/8 AS INTEGER)+1,1)),CASE WHEN ((p.ordinal-s.ordinal_first)%8)<4 THEN 2 ELSE 1 END,1))-1)>>(((p.ordinal-s.ordinal_first)%8)%4))&1=1 AND NOT EXISTS(SELECT 1 FROM society_pop_append_tranche_revocations k WHERE k.approval_id=v.approval_id))))
 AND EXISTS(SELECT 1 FROM society_pop_events a WHERE a.epoch_id=p.epoch_id AND a.epoch_at=p.epoch_at AND a.ordinal=p.ordinal AND a.cid=p.cid AND a.generation=p.generation AND a.event_type='household' AND json_extract(a.payload_json,'$.data.householdId')=NEW.household_id))));
END;
CREATE TRIGGER world63_residential_family_assignment_immutable_update_v1 BEFORE UPDATE ON world63_residential_family_assignment_v1 BEGIN SELECT RAISE(ABORT,'immutable family assignment'); END;
CREATE TRIGGER world63_residential_family_assignment_immutable_delete_v1 BEFORE DELETE ON world63_residential_family_assignment_v1 BEGIN SELECT RAISE(ABORT,'immutable family assignment'); END;

-- Prevent later competing native player/NPC addresses and POP assignments.
-- Only an actual new assignment is reserved; registering geometry legally does
-- not reserve housing nor change existing birthday/lease/title semantics.
CREATE TRIGGER world63_residential_native_address_insert_guard_v1 BEFORE INSERT ON society_entities WHEN NEW.kind IN ('people','npcs') BEGIN SELECT RAISE(ABORT,'residential_assigned_floor_conflict') WHERE EXISTS(SELECT 1 FROM world63_residential_family_assignment_v1 a JOIN world63_residential_unit_registration_v1 r USING(epoch_id,epoch_at,home_id)
 JOIN (SELECT request_id,world_ms FROM society_receipts WHERE actor='' AND command='initial-national-world' AND delta=0 AND ((request_id='national-initial-world.formal.v1' AND version=1) OR (request_id='national-initial-world.formal.v2' AND version=2)) ORDER BY version DESC LIMIT 1) e ON e.request_id=a.epoch_id AND e.world_ms=a.epoch_at
 JOIN json_each(json_array(json_extract(NEW.body,'$.birthHome'),json_extract(NEW.body,'$.lease'),json_extract(NEW.body,'$.homeTitle'))) j
 WHERE j.type='object' AND ((json_extract(j.value,'$.home')= r.door_id OR json_extract(j.value,'$.home')= r.floor_key OR json_extract(j.value,'$.home')= r.home_id OR (substr(json_extract(j.value,'$.home'),1,length(r.door_id)+1)=r.door_id||'#' AND (CAST(substr(json_extract(j.value,'$.home'),length(r.door_id)+2) AS INTEGER)/100=r.floor OR (substr(json_extract(j.value,'$.home'),length(r.door_id)+2) NOT GLOB '[0-9]*' OR substr(json_extract(j.value,'$.home'),length(r.door_id)+2) GLOB '*[^0-9]*') OR substr(json_extract(j.value,'$.home'),length(r.door_id)+2) GLOB '*[^0-9]*'))) OR ((json_extract(j.value,'$.door')=r.door_id OR json_extract(j.value,'$.unit')=r.legacy_market_unit) AND (json_type(j.value,'$.floor') IS NOT 'integer' OR json_extract(j.value,'$.floor')=r.floor)))); END;
CREATE TRIGGER world63_residential_native_address_update_guard_v1 BEFORE UPDATE OF body ON society_entities WHEN NEW.kind IN ('people','npcs') AND (json_extract(NEW.body,'$.birthHome') IS NOT json_extract(OLD.body,'$.birthHome') OR json_extract(NEW.body,'$.lease') IS NOT json_extract(OLD.body,'$.lease') OR json_extract(NEW.body,'$.homeTitle') IS NOT json_extract(OLD.body,'$.homeTitle')) BEGIN SELECT RAISE(ABORT,'residential_assigned_floor_conflict') WHERE EXISTS(SELECT 1 FROM world63_residential_family_assignment_v1 a JOIN world63_residential_unit_registration_v1 r USING(epoch_id,epoch_at,home_id)
 JOIN (SELECT request_id,world_ms FROM society_receipts WHERE actor='' AND command='initial-national-world' AND delta=0 AND ((request_id='national-initial-world.formal.v1' AND version=1) OR (request_id='national-initial-world.formal.v2' AND version=2)) ORDER BY version DESC LIMIT 1) e ON e.request_id=a.epoch_id AND e.world_ms=a.epoch_at
 JOIN json_each(json_array(json_extract(NEW.body,'$.birthHome'),json_extract(NEW.body,'$.lease'),json_extract(NEW.body,'$.homeTitle'))) j
 WHERE j.type='object' AND ((json_extract(j.value,'$.home')= r.door_id OR json_extract(j.value,'$.home')= r.floor_key OR json_extract(j.value,'$.home')= r.home_id OR (substr(json_extract(j.value,'$.home'),1,length(r.door_id)+1)=r.door_id||'#' AND (CAST(substr(json_extract(j.value,'$.home'),length(r.door_id)+2) AS INTEGER)/100=r.floor OR (substr(json_extract(j.value,'$.home'),length(r.door_id)+2) NOT GLOB '[0-9]*' OR substr(json_extract(j.value,'$.home'),length(r.door_id)+2) GLOB '*[^0-9]*') OR substr(json_extract(j.value,'$.home'),length(r.door_id)+2) GLOB '*[^0-9]*'))) OR ((json_extract(j.value,'$.door')=r.door_id OR json_extract(j.value,'$.unit')=r.legacy_market_unit) AND (json_type(j.value,'$.floor') IS NOT 'integer' OR json_extract(j.value,'$.floor')=r.floor)))); END;
CREATE TRIGGER world63_residential_pop_address_insert_guard_v1 BEFORE INSERT ON society_pop_members BEGIN SELECT RAISE(ABORT,'residential_assigned_floor_conflict') WHERE EXISTS(SELECT 1 FROM world63_residential_family_assignment_v1 a JOIN world63_residential_unit_registration_v1 r USING(epoch_id,epoch_at,home_id)
 WHERE a.epoch_id=NEW.epoch_id AND a.epoch_at=NEW.epoch_at AND (json_extract(NEW.current_json,'$.homeId')= r.door_id OR json_extract(NEW.current_json,'$.homeId')= r.floor_key OR json_extract(NEW.current_json,'$.homeId')= r.home_id OR (substr(json_extract(NEW.current_json,'$.homeId'),1,length(r.door_id)+1)=r.door_id||'#' AND (CAST(substr(json_extract(NEW.current_json,'$.homeId'),length(r.door_id)+2) AS INTEGER)/100=r.floor OR substr(json_extract(NEW.current_json,'$.homeId'),length(r.door_id)+2) NOT GLOB '[0-9]*' OR substr(json_extract(NEW.current_json,'$.homeId'),length(r.door_id)+2) GLOB '*[^0-9]*')))
 AND (json_extract(NEW.current_json,'$.homeId') IS NOT a.home_id OR json_extract(NEW.current_json,'$.household') IS NOT a.household_id OR NEW.source_kind<>'generated-npc'
 OR NOT EXISTS(SELECT 1 FROM json_each(a.members_json) j WHERE json_extract(j.value,'$.ordinal')=NEW.ordinal AND json_extract(j.value,'$.cid')=NEW.cid AND json_extract(j.value,'$.generation')=NEW.generation))); END;
CREATE TRIGGER world63_residential_pop_address_update_guard_v1 BEFORE UPDATE OF current_json ON society_pop_members WHEN json_extract(NEW.current_json,'$.homeId') IS NOT json_extract(OLD.current_json,'$.homeId') OR json_extract(NEW.current_json,'$.household') IS NOT json_extract(OLD.current_json,'$.household') BEGIN SELECT RAISE(ABORT,'residential_assigned_floor_conflict') WHERE EXISTS(SELECT 1 FROM world63_residential_family_assignment_v1 a JOIN world63_residential_unit_registration_v1 r USING(epoch_id,epoch_at,home_id)
 WHERE a.epoch_id=NEW.epoch_id AND a.epoch_at=NEW.epoch_at AND (json_extract(NEW.current_json,'$.homeId')= r.door_id OR json_extract(NEW.current_json,'$.homeId')= r.floor_key OR json_extract(NEW.current_json,'$.homeId')= r.home_id OR (substr(json_extract(NEW.current_json,'$.homeId'),1,length(r.door_id)+1)=r.door_id||'#' AND (CAST(substr(json_extract(NEW.current_json,'$.homeId'),length(r.door_id)+2) AS INTEGER)/100=r.floor OR substr(json_extract(NEW.current_json,'$.homeId'),length(r.door_id)+2) NOT GLOB '[0-9]*' OR substr(json_extract(NEW.current_json,'$.homeId'),length(r.door_id)+2) GLOB '*[^0-9]*')))
 AND (json_extract(NEW.current_json,'$.homeId') IS NOT a.home_id OR json_extract(NEW.current_json,'$.household') IS NOT a.household_id OR NEW.source_kind<>'generated-npc'
 OR NOT EXISTS(SELECT 1 FROM json_each(a.members_json) j WHERE json_extract(j.value,'$.ordinal')=NEW.ordinal AND json_extract(j.value,'$.cid')=NEW.cid AND json_extract(j.value,'$.generation')=NEW.generation))); END;
