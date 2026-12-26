-- Candidate first-batch range identity admission; apply only with separately
-- authorized migration and exact approval/collision preflight. No seed/writes
-- to existing player, NPC source, asset, world or payroll tables.
CREATE TABLE IF NOT EXISTS society_pop_generated_approvals(
 epoch_id TEXT NOT NULL,epoch_at INTEGER NOT NULL,approval_id TEXT NOT NULL,operator_uid TEXT NOT NULL,world_version INTEGER NOT NULL,
 plan_json TEXT NOT NULL CHECK(json_valid(plan_json)),plan_hash TEXT NOT NULL CHECK(length(plan_hash)=64),
 collision_sweep_sha TEXT NOT NULL CHECK(length(collision_sweep_sha)=64),consumed INTEGER NOT NULL DEFAULT 0 CHECK(consumed IN (0,1)),
 PRIMARY KEY(epoch_id,epoch_at,approval_id),FOREIGN KEY(epoch_id,epoch_at) REFERENCES society_pop_registry_meta(epoch_id,epoch_at)
);
CREATE TABLE IF NOT EXISTS society_pop_generated_policy(
 epoch_id TEXT NOT NULL,epoch_at INTEGER NOT NULL,approval_id TEXT NOT NULL,operator_uid TEXT NOT NULL,world_version INTEGER NOT NULL,
 plan_json TEXT NOT NULL CHECK(json_valid(plan_json)),plan_hash TEXT NOT NULL CHECK(length(plan_hash)=64),
 generated_count INTEGER NOT NULL CHECK(generated_count BETWEEN 0 AND 600000),
 linked_old_count INTEGER NOT NULL CHECK(linked_old_count+generated_count=600000),
 PRIMARY KEY(epoch_id,epoch_at),FOREIGN KEY(epoch_id,epoch_at,approval_id) REFERENCES society_pop_generated_approvals(epoch_id,epoch_at,approval_id)
);
CREATE TABLE IF NOT EXISTS society_pop_generated_ranges(
 epoch_id TEXT NOT NULL,epoch_at INTEGER NOT NULL,origin_district TEXT NOT NULL,ordinal_first INTEGER NOT NULL CHECK(ordinal_first BETWEEN 1 AND 25000000),ordinal_last INTEGER NOT NULL CHECK(ordinal_last BETWEEN ordinal_first AND 25000000),
 ranges_json TEXT NOT NULL CHECK(json_valid(ranges_json)),
 PRIMARY KEY(epoch_id,epoch_at,origin_district),UNIQUE(epoch_id,epoch_at,ordinal_first),FOREIGN KEY(epoch_id,epoch_at) REFERENCES society_pop_generated_policy(epoch_id,epoch_at)
) WITHOUT ROWID;
CREATE TRIGGER IF NOT EXISTS society_pop_generated_policy_guard BEFORE INSERT ON society_pop_generated_policy BEGIN
 SELECT RAISE(ABORT,'generated_admission_approval_conflict') WHERE
  NOT EXISTS(SELECT 1 FROM society_pop_generated_approvals a JOIN users u ON u.id=a.operator_uid WHERE a.epoch_id=NEW.epoch_id AND a.epoch_at=NEW.epoch_at AND a.approval_id=NEW.approval_id AND a.operator_uid=NEW.operator_uid AND a.world_version=NEW.world_version AND a.plan_hash=NEW.plan_hash AND a.plan_json=NEW.plan_json AND a.consumed=0)
  OR NOT EXISTS(SELECT 1 FROM society_pop_registry_meta m WHERE m.epoch_id=NEW.epoch_id AND m.epoch_at=NEW.epoch_at AND m.baseline_sha='44b6091f5789693b23c6cb6358d59ac4b2ae6cf23f225d2e548706f71130e7f6' AND m.baseline_population=25000000)
  OR NOT EXISTS(SELECT 1 FROM society_world w WHERE singleton=1 AND version>=NEW.world_version AND json_extract(body,'$.format')=2)
  OR NOT EXISTS(SELECT 1 FROM (SELECT request_id,world_ms FROM society_receipts WHERE actor='' AND command='initial-national-world' AND delta=0 AND ((request_id='national-initial-world.formal.v1' AND version=1) OR (request_id='national-initial-world.formal.v2' AND version=2)) ORDER BY version DESC LIMIT 1) e WHERE e.request_id=NEW.epoch_id AND e.world_ms=NEW.epoch_at)
  OR json_extract(NEW.plan_json,'$.epochId') IS NOT NEW.epoch_id OR json_extract(NEW.plan_json,'$.epochAt') IS NOT NEW.epoch_at
  OR json_extract(NEW.plan_json,'$.baselinePopulation') IS NOT 25000000 OR json_extract(NEW.plan_json,'$.target') IS NOT 600000
  OR json_extract(NEW.plan_json,'$.generated') IS NOT NEW.generated_count OR json_extract(NEW.plan_json,'$.verifiedLinkedOld') IS NOT NEW.linked_old_count
  OR json_type(NEW.plan_json,'$.districts') IS NOT 'array' OR json_array_length(NEW.plan_json,'$.districts')<>296 OR json_type(NEW.plan_json,'$.occupied') IS NOT 'array' OR json_type(NEW.plan_json,'$.knownCids') IS NOT 'array' OR json_type(NEW.plan_json,'$.sourceIdentitySnapshot') IS NOT 'array';
 SELECT RAISE(ABORT,'generated_admission_invalid_ranges') WHERE
  EXISTS(SELECT 1 FROM json_each(NEW.plan_json,'$.districts') d WHERE json_type(d.value,'$.ordinalFirst') IS NOT 'integer' OR json_type(d.value,'$.ordinalLast') IS NOT 'integer' OR json_type(d.value,'$.originDistrict') IS NOT 'text' OR json_type(d.value,'$.ranges') IS NOT 'array'
   OR json_extract(d.value,'$.ordinalFirst')<1 OR json_extract(d.value,'$.ordinalLast')>25000000 OR json_extract(d.value,'$.ordinalLast')<json_extract(d.value,'$.ordinalFirst'))
  OR EXISTS(SELECT 1 FROM (SELECT json_extract(value,'$.ordinalFirst') f,json_extract(value,'$.ordinalLast') l,LAG(json_extract(value,'$.ordinalLast'),1,0) OVER(ORDER BY CAST(key AS INTEGER)) prev FROM json_each(NEW.plan_json,'$.districts')) WHERE f<>prev+1)
  OR json_extract(NEW.plan_json,'$.districts[295].ordinalLast')<>25000000
  OR EXISTS(SELECT 1 FROM json_each(NEW.plan_json,'$.districts') d JOIN json_each(d.value,'$.ranges') r WHERE json_array_length(r.value)<>2 OR json_type(r.value,'$[0]') IS NOT 'integer' OR json_type(r.value,'$[1]') IS NOT 'integer'
   OR json_extract(r.value,'$[0]')<json_extract(d.value,'$.ordinalFirst') OR json_extract(r.value,'$[1]')>json_extract(d.value,'$.ordinalLast') OR json_extract(r.value,'$[1]')<json_extract(r.value,'$[0]'))
  OR (SELECT COALESCE(sum(json_extract(r.value,'$[1]')-json_extract(r.value,'$[0]')+1),0) FROM json_each(NEW.plan_json,'$.districts') d JOIN json_each(d.value,'$.ranges') r)<>NEW.generated_count
  OR EXISTS(SELECT 1 FROM (SELECT json_extract(r.value,'$[0]') f,LAG(json_extract(r.value,'$[1]')) OVER(PARTITION BY d.key ORDER BY CAST(r.key AS INTEGER)) prev FROM json_each(NEW.plan_json,'$.districts') d JOIN json_each(d.value,'$.ranges') r) WHERE f<=prev);
 SELECT RAISE(ABORT,'generated_admission_source_snapshot_changed') WHERE
  EXISTS(SELECT 1 FROM society_pop_members WHERE epoch_id=NEW.epoch_id AND epoch_at=NEW.epoch_at AND source_kind='generated-npc')
  OR EXISTS(SELECT ordinal,cid,generation,source_kind FROM society_pop_members WHERE epoch_id=NEW.epoch_id AND epoch_at=NEW.epoch_at EXCEPT
   SELECT json_extract(value,'$.ordinal'),json_extract(value,'$.cid'),json_extract(value,'$.generation'),json_extract(value,'$.sourceKind') FROM json_each(NEW.plan_json,'$.occupied'))
  OR EXISTS(SELECT json_extract(value,'$.ordinal'),json_extract(value,'$.cid'),json_extract(value,'$.generation'),json_extract(value,'$.sourceKind') FROM json_each(NEW.plan_json,'$.occupied') EXCEPT
   SELECT ordinal,cid,generation,source_kind FROM society_pop_members WHERE epoch_id=NEW.epoch_id AND epoch_at=NEW.epoch_at)
  OR (SELECT count(*) FROM society_pop_members m WHERE m.epoch_id=NEW.epoch_id AND m.epoch_at=NEW.epoch_at AND m.source_kind='legacy-npc'
     AND (EXISTS(SELECT 1 FROM society_pop_legacy_current l WHERE l.epoch_id=m.epoch_id AND l.epoch_at=m.epoch_at AND l.source_key=m.source_key AND l.cid=m.cid AND l.generation=m.generation)
     OR (EXISTS(SELECT 1 FROM society_entities s WHERE s.kind='npcs' AND s.entity_id=m.source_key AND json_type(s.body,'$.cid')='text' AND json_extract(s.body,'$.cid')=m.cid AND json_type(s.body,'$.generation')='integer' AND json_extract(s.body,'$.generation')=m.generation AND COALESCE(json_extract(s.body,'$.deceased'),0)<>1 AND COALESCE(json_extract(s.body,'$.lifeStatus'),'')<>'deceased') AND (SELECT count(*) FROM society_entities s WHERE s.kind IN ('people','npcs') AND json_type(s.body,'$.cid')='text' AND json_extract(s.body,'$.cid')=m.cid)=1))
     AND NOT EXISTS(SELECT 1 FROM society_pop_legacy_identity l WHERE l.epoch_id=m.epoch_id AND l.epoch_at=m.epoch_at AND (l.cid=m.cid AND l.source_key<>m.source_key OR l.source_key=m.source_key AND (l.cid<>m.cid OR l.generation<>m.generation))))<>NEW.linked_old_count
  OR EXISTS(SELECT cid FROM (SELECT json_extract(body,'$.cid') cid FROM society_entities WHERE kind IN ('people','npcs') AND json_type(body,'$.cid')='text' UNION SELECT cid FROM society_pop_legacy_identity WHERE epoch_id=NEW.epoch_id AND epoch_at=NEW.epoch_at UNION SELECT cid FROM society_pop_members WHERE epoch_id=NEW.epoch_id AND epoch_at=NEW.epoch_at)
    EXCEPT SELECT value FROM json_each(NEW.plan_json,'$.knownCids'))
  OR EXISTS(SELECT value FROM json_each(NEW.plan_json,'$.knownCids') EXCEPT SELECT cid FROM (SELECT json_extract(body,'$.cid') cid FROM society_entities WHERE kind IN ('people','npcs') AND json_type(body,'$.cid')='text' UNION SELECT cid FROM society_pop_legacy_identity WHERE epoch_id=NEW.epoch_id AND epoch_at=NEW.epoch_at UNION SELECT cid FROM society_pop_members WHERE epoch_id=NEW.epoch_id AND epoch_at=NEW.epoch_at))
  OR EXISTS(SELECT kind,source_key,cid,generation FROM (SELECT kind,entity_id source_key,json_extract(body,'$.cid') cid,json_extract(body,'$.generation') generation FROM society_entities WHERE kind IN ('people','npcs') UNION ALL SELECT 'legacy-registry',source_key,cid,generation FROM society_pop_legacy_identity WHERE epoch_id=NEW.epoch_id AND epoch_at=NEW.epoch_at)
    EXCEPT SELECT json_extract(value,'$[0]'),json_extract(value,'$[1]'),json_extract(value,'$[2]'),json_extract(value,'$[3]') FROM json_each(NEW.plan_json,'$.sourceIdentitySnapshot'))
  OR EXISTS(SELECT json_extract(value,'$[0]'),json_extract(value,'$[1]'),json_extract(value,'$[2]'),json_extract(value,'$[3]') FROM json_each(NEW.plan_json,'$.sourceIdentitySnapshot')
    EXCEPT SELECT kind,source_key,cid,generation FROM (SELECT kind,entity_id source_key,json_extract(body,'$.cid') cid,json_extract(body,'$.generation') generation FROM society_entities WHERE kind IN ('people','npcs') UNION ALL SELECT 'legacy-registry',source_key,cid,generation FROM society_pop_legacy_identity WHERE epoch_id=NEW.epoch_id AND epoch_at=NEW.epoch_at));
END;
CREATE TRIGGER IF NOT EXISTS society_pop_generated_policy_install AFTER INSERT ON society_pop_generated_policy BEGIN
 INSERT INTO society_pop_generated_ranges(epoch_id,epoch_at,origin_district,ordinal_first,ordinal_last,ranges_json)
 SELECT NEW.epoch_id,NEW.epoch_at,json_extract(value,'$.originDistrict'),json_extract(value,'$.ordinalFirst'),json_extract(value,'$.ordinalLast'),json_extract(value,'$.ranges') FROM json_each(NEW.plan_json,'$.districts');
 UPDATE society_pop_generated_approvals SET consumed=1 WHERE epoch_id=NEW.epoch_id AND epoch_at=NEW.epoch_at AND approval_id=NEW.approval_id AND consumed=0;
END;
CREATE TRIGGER IF NOT EXISTS society_pop_generated_range_guard BEFORE INSERT ON society_pop_generated_ranges BEGIN
 SELECT RAISE(ABORT,'generated_admission_occupied') WHERE EXISTS(SELECT 1 FROM json_each(NEW.ranges_json) r WHERE EXISTS(SELECT 1 FROM society_pop_members m WHERE m.epoch_id=NEW.epoch_id AND m.epoch_at=NEW.epoch_at AND m.ordinal BETWEEN json_extract(r.value,'$[0]') AND json_extract(r.value,'$[1]')))
 OR NOT EXISTS(SELECT 1 FROM society_pop_generated_policy p JOIN society_pop_generated_approvals a USING(epoch_id,epoch_at,approval_id) WHERE p.epoch_id=NEW.epoch_id AND p.epoch_at=NEW.epoch_at AND a.consumed=0);
END;
CREATE TRIGGER IF NOT EXISTS society_pop_generated_range_no_update BEFORE UPDATE ON society_pop_generated_ranges BEGIN
 SELECT RAISE(ABORT,'generated_admission_immutable');
END;
CREATE TRIGGER IF NOT EXISTS society_pop_generated_range_no_delete BEFORE DELETE ON society_pop_generated_ranges BEGIN
 SELECT RAISE(ABORT,'generated_admission_immutable');
END;
CREATE TRIGGER IF NOT EXISTS society_pop_generated_policy_no_update BEFORE UPDATE ON society_pop_generated_policy BEGIN
 SELECT RAISE(ABORT,'generated_admission_immutable');
END;
CREATE TRIGGER IF NOT EXISTS society_pop_generated_policy_no_delete BEFORE DELETE ON society_pop_generated_policy BEGIN
 SELECT RAISE(ABORT,'generated_admission_immutable');
END;
CREATE TRIGGER IF NOT EXISTS society_pop_generated_member_admit_guard BEFORE INSERT ON society_pop_members BEGIN
 SELECT RAISE(ABORT,'generated_admission_range_required') WHERE
 (NEW.source_kind='generated-npc') <> EXISTS(SELECT 1 FROM society_pop_generated_ranges r JOIN json_each(r.ranges_json) j WHERE r.epoch_id=NEW.epoch_id AND r.epoch_at=NEW.epoch_at AND NEW.ordinal BETWEEN r.ordinal_first AND r.ordinal_last AND NEW.ordinal BETWEEN json_extract(j.value,'$[0]') AND json_extract(j.value,'$[1]'));
END;
CREATE TRIGGER IF NOT EXISTS society_pop_generated_member_identity_immutable BEFORE UPDATE OF epoch_id,epoch_at,ordinal,population_ref,source_kind,source_key,cid,generation ON society_pop_members BEGIN
 SELECT RAISE(ABORT,'generated_admission_identity_immutable') WHERE OLD.epoch_id<>NEW.epoch_id OR OLD.epoch_at<>NEW.epoch_at OR OLD.ordinal<>NEW.ordinal OR OLD.population_ref<>NEW.population_ref OR OLD.source_kind<>NEW.source_kind OR OLD.source_key<>NEW.source_key OR OLD.cid<>NEW.cid OR OLD.generation<>NEW.generation;
END;
-- Unlinked old source CIDs known at the original collision sweep may map
-- afterward. A newly discovered CID must have an independently verified
-- exact non-collision clearance against the immutable admitted ranges.
CREATE TABLE IF NOT EXISTS society_pop_generated_cid_clearance(
 epoch_id TEXT NOT NULL,epoch_at INTEGER NOT NULL,policy_hash TEXT NOT NULL CHECK(length(policy_hash)=64),
 source_kind TEXT NOT NULL CHECK(source_kind IN ('legacy-npc','player')),source_key TEXT NOT NULL,cid TEXT NOT NULL,
 clearance_id TEXT NOT NULL,sweep_sha TEXT NOT NULL CHECK(length(sweep_sha)=64),additional_cids_sha TEXT NOT NULL CHECK(length(additional_cids_sha)=64),operator_uid TEXT NOT NULL,
 PRIMARY KEY(epoch_id,epoch_at,source_kind,source_key,cid),UNIQUE(epoch_id,epoch_at,clearance_id),
 FOREIGN KEY(epoch_id,epoch_at) REFERENCES society_pop_generated_policy(epoch_id,epoch_at)
);
CREATE TRIGGER IF NOT EXISTS society_pop_generated_clearance_guard BEFORE INSERT ON society_pop_generated_cid_clearance BEGIN
 SELECT RAISE(ABORT,'generated_clearance_policy_conflict') WHERE NOT EXISTS(
  SELECT 1 FROM society_pop_generated_policy p JOIN society_pop_generated_approvals a USING(epoch_id,epoch_at,approval_id) JOIN users u ON u.id=NEW.operator_uid
  WHERE p.epoch_id=NEW.epoch_id AND p.epoch_at=NEW.epoch_at AND p.plan_hash=NEW.policy_hash AND a.collision_sweep_sha=NEW.sweep_sha AND a.consumed=1);
END;
CREATE TRIGGER IF NOT EXISTS society_pop_generated_clearance_no_update BEFORE UPDATE ON society_pop_generated_cid_clearance BEGIN
 SELECT RAISE(ABORT,'generated_clearance_immutable');
END;
CREATE TRIGGER IF NOT EXISTS society_pop_generated_clearance_no_delete BEFORE DELETE ON society_pop_generated_cid_clearance BEGIN
 SELECT RAISE(ABORT,'generated_clearance_immutable');
END;
CREATE TRIGGER IF NOT EXISTS society_pop_generated_legacy_cid_guard BEFORE INSERT ON society_pop_legacy_identity BEGIN
 SELECT RAISE(ABORT,'generated_cid_clearance_required') WHERE EXISTS(
  SELECT 1 FROM society_pop_generated_policy p WHERE p.epoch_id=NEW.epoch_id AND p.epoch_at=NEW.epoch_at
  AND NOT EXISTS(SELECT 1 FROM json_each(p.plan_json,'$.knownCids') j WHERE j.value=NEW.cid)
  AND NOT EXISTS(SELECT 1 FROM society_pop_generated_cid_clearance c WHERE c.epoch_id=p.epoch_id AND c.epoch_at=p.epoch_at AND c.policy_hash=p.plan_hash AND c.source_kind='legacy-npc' AND c.source_key=NEW.source_key AND c.cid=NEW.cid));
END;
CREATE TRIGGER IF NOT EXISTS society_pop_generated_external_member_cid_guard BEFORE INSERT ON society_pop_members BEGIN
 SELECT RAISE(ABORT,'generated_cid_clearance_required') WHERE NEW.source_kind<>'generated-npc' AND substr(NEW.cid,1,8)='npc-cid-' AND EXISTS(
  SELECT 1 FROM society_pop_generated_policy p WHERE p.epoch_id=NEW.epoch_id AND p.epoch_at=NEW.epoch_at
  AND NOT EXISTS(SELECT 1 FROM json_each(p.plan_json,'$.knownCids') j WHERE j.value=NEW.cid)
  AND NOT EXISTS(SELECT 1 FROM society_pop_generated_cid_clearance c WHERE c.epoch_id=p.epoch_id AND c.epoch_at=p.epoch_at AND c.policy_hash=p.plan_hash AND c.source_kind=NEW.source_kind AND c.source_key=NEW.source_key AND c.cid=NEW.cid));
END;
