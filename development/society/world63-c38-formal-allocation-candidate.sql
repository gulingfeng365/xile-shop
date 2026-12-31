-- Candidate only: explicit new C38-to-World63 identity allocation domain.
-- Reuses already approved and activated 600k policy; no changes to political
-- D1, ballots, voter roster, existing formal entity JSON or new CID values.
CREATE TABLE world63_c38_allocation_manifest(
 manifest_id TEXT PRIMARY KEY CHECK(length(manifest_id)=64),
 epoch_id TEXT NOT NULL,epoch_at INTEGER NOT NULL CHECK(epoch_at>0),
 approval_id TEXT NOT NULL UNIQUE,operator_uid TEXT NOT NULL,
 approved_world_version INTEGER NOT NULL CHECK(approved_world_version>0),
 owner_key_id TEXT NOT NULL,public_key_raw_hex TEXT NOT NULL CHECK(length(public_key_raw_hex)=64),
 signature_hex TEXT NOT NULL CHECK(length(signature_hex)=128),
 range_plan_hash TEXT NOT NULL CHECK(length(range_plan_hash)=64),
 allocation_hash TEXT NOT NULL CHECK(length(allocation_hash)=64),
 district_ranges_hash TEXT NOT NULL CHECK(length(district_ranges_hash)=64),
 manifest_json TEXT NOT NULL CHECK(json_valid(manifest_json)),
 allocation_json TEXT NOT NULL CHECK(json_valid(allocation_json)),
 archive_receipt_json TEXT NOT NULL CHECK(json_valid(archive_receipt_json)),
 committed_at_ms INTEGER NOT NULL CHECK(committed_at_ms>0),
 UNIQUE(epoch_id,epoch_at)
);
CREATE TABLE world63_c38_allocation_revocations(
 manifest_id TEXT PRIMARY KEY,approval_id TEXT NOT NULL UNIQUE,operator_uid TEXT NOT NULL,
 reason TEXT NOT NULL CHECK(length(reason) BETWEEN 1 AND 160),revoked_at_ms INTEGER NOT NULL CHECK(revoked_at_ms>0),
 FOREIGN KEY(manifest_id) REFERENCES world63_c38_allocation_manifest(manifest_id)
);
-- Sparse alias only. No attempt to create 25M/600k individual wide rows.
CREATE TABLE world63_c38_alias_index(
 manifest_id TEXT NOT NULL,source_pn TEXT NOT NULL UNIQUE CHECK(length(source_pn)=11 AND substr(source_pn,1,2)='PN' AND substr(source_pn,3) NOT GLOB '*[^0-9]*' AND CAST(substr(source_pn,3) AS INTEGER) BETWEEN 1 AND 37881356),
 source_ordinal INTEGER NOT NULL UNIQUE CHECK(source_ordinal BETWEEN 1 AND 25000000),
 formal_cid TEXT PRIMARY KEY CHECK(length(formal_cid)=72 AND substr(formal_cid,1,8)='npc-cid-' AND substr(formal_cid,9) NOT GLOB '*[^0-9a-f]*'),
 formal_ordinal INTEGER NOT NULL UNIQUE CHECK(formal_ordinal BETWEEN 1 AND 25000000),
 generation INTEGER NOT NULL CHECK(generation=1),origin_district TEXT NOT NULL,
 FOREIGN KEY(manifest_id) REFERENCES world63_c38_allocation_manifest(manifest_id)
);
CREATE TRIGGER world63_c38_allocation_manifest_guard BEFORE INSERT ON world63_c38_allocation_manifest BEGIN
 SELECT RAISE(ABORT,'c38-formal-allocation-current-scope-conflict') WHERE
 NOT EXISTS(SELECT 1 FROM users WHERE id=NEW.operator_uid)
 OR NOT EXISTS(SELECT 1 FROM society_world w WHERE w.singleton=1 AND w.version>=NEW.approved_world_version AND json_extract(w.body,'$.format')=2)
 OR NOT EXISTS(SELECT 1 FROM (SELECT request_id,world_ms FROM society_receipts WHERE actor='' AND command='initial-national-world' AND delta=0 AND ((request_id='national-initial-world.formal.v1' AND version=1) OR (request_id='national-initial-world.formal.v2' AND version=2)) ORDER BY version DESC LIMIT 1) e WHERE e.request_id=NEW.epoch_id AND e.world_ms=NEW.epoch_at)
 OR NOT EXISTS(SELECT 1 FROM society_pop_registry_meta m WHERE m.epoch_id=NEW.epoch_id AND m.epoch_at=NEW.epoch_at AND m.baseline_population=25000000 AND m.materialized_count=0 AND m.generated_count=0 AND m.event_count=0)
 OR EXISTS(SELECT 1 FROM society_pop_members m WHERE m.epoch_id=NEW.epoch_id AND m.epoch_at=NEW.epoch_at)
 OR EXISTS(SELECT 1 FROM society_pop_events e WHERE e.epoch_id=NEW.epoch_id AND e.epoch_at=NEW.epoch_at)
 OR NOT EXISTS(SELECT 1 FROM society_pop_generated_policy p JOIN society_pop_generated_approvals a USING(epoch_id,epoch_at,approval_id) WHERE p.epoch_id=NEW.epoch_id AND p.epoch_at=NEW.epoch_at AND p.plan_hash=NEW.range_plan_hash AND p.generated_count=600000 AND p.linked_old_count=0 AND a.consumed=1)
 OR (SELECT count(*) FROM society_pop_generated_ranges r WHERE r.epoch_id=NEW.epoch_id AND r.epoch_at=NEW.epoch_at)<>296
 OR (SELECT sum(json_extract(j.value,'$[1]')-json_extract(j.value,'$[0]')+1) FROM society_pop_generated_ranges r,json_each(r.ranges_json) j WHERE r.epoch_id=NEW.epoch_id AND r.epoch_at=NEW.epoch_at)<>600000
 OR EXISTS(SELECT 1 FROM society_entities e WHERE e.kind IN ('npcs','people') AND json_type(e.body,'$.cid')='text' AND json_extract(e.body,'$.cid') GLOB 'PN[0-9][0-9][0-9][0-9][0-9][0-9][0-9][0-9][0-9]')
 OR EXISTS(SELECT 1 FROM society_pop_legacy_identity l WHERE l.epoch_id=NEW.epoch_id AND l.epoch_at=NEW.epoch_at AND l.cid GLOB 'PN[0-9][0-9][0-9][0-9][0-9][0-9][0-9][0-9][0-9]');
 SELECT RAISE(ABORT,'c38-formal-allocation-manifest-conflict') WHERE
 json_extract(NEW.manifest_json,'$.domain') IS NOT 'formal-c38-population-allocation-v1'
 OR json_extract(NEW.manifest_json,'$.scope') IS NOT 'identity-alias-only'
 OR json_extract(NEW.manifest_json,'$.epochId') IS NOT NEW.epoch_id OR json_extract(NEW.manifest_json,'$.epochAt') IS NOT NEW.epoch_at
 OR json_extract(NEW.manifest_json,'$.approvalId') IS NOT NEW.approval_id OR json_extract(NEW.manifest_json,'$.ownerKeyId') IS NOT NEW.owner_key_id
 OR json_extract(NEW.manifest_json,'$.rangePlanHash') IS NOT NEW.range_plan_hash OR json_extract(NEW.manifest_json,'$.allocationHash') IS NOT NEW.allocation_hash
 OR json_extract(NEW.manifest_json,'$.population') IS NOT 25000000 OR json_extract(NEW.manifest_json,'$.admitted') IS NOT 600000
 OR json_extract(NEW.manifest_json,'$.geography') IS NOT 'new-authorized-world63-assignment-not-historical-voting-geography'
 OR json_extract(NEW.allocation_json,'$.format') IS NOT 'c38-world63-approved-allocation-v1' OR json_extract(NEW.allocation_json,'$.population') IS NOT 25000000 OR json_extract(NEW.allocation_json,'$.admitted') IS NOT 600000
 OR json_type(NEW.allocation_json,'$.groups') IS NOT 'array' OR json_array_length(NEW.allocation_json,'$.groups')<>592
 OR json_extract(NEW.archive_receipt_json,'$.verified') IS NOT 1 OR json_extract(NEW.archive_receipt_json,'$.active') IS NOT 1 OR json_extract(NEW.archive_receipt_json,'$.permanent') IS NOT 1
 OR json_extract(NEW.archive_receipt_json,'$.scope') IS NOT 'nationwide-referendum-only' OR json_extract(NEW.archive_receipt_json,'$.namespace') IS NOT 'political-cid'
 OR json_extract(NEW.archive_receipt_json,'$.population') IS NOT 25000000 OR json_extract(NEW.archive_receipt_json,'$.registered') IS NOT 19176433
 OR json_extract(NEW.archive_receipt_json,'$.manifest') IS NOT json_extract(NEW.manifest_json,'$.sourceArchiveManifest')
 OR json_extract(NEW.archive_receipt_json,'$.identityRoot') IS NOT json_extract(NEW.manifest_json,'$.sourceIdentityRoot')
 OR json_extract(NEW.archive_receipt_json,'$.catalogManifest') IS NOT json_extract(NEW.manifest_json,'$.sourceCatalogManifest')
 OR json_extract(NEW.archive_receipt_json,'$.cutoffWorldMs') IS NOT json_extract(NEW.manifest_json,'$.sourceCutoffWorldMs');
END;
CREATE TRIGGER world63_c38_allocation_manifest_no_update BEFORE UPDATE ON world63_c38_allocation_manifest BEGIN SELECT RAISE(ABORT,'immutable C38 allocation manifest'); END;
CREATE TRIGGER world63_c38_allocation_manifest_no_delete BEFORE DELETE ON world63_c38_allocation_manifest BEGIN SELECT RAISE(ABORT,'immutable C38 allocation manifest'); END;
CREATE TRIGGER world63_c38_allocation_revocation_guard BEFORE INSERT ON world63_c38_allocation_revocations BEGIN
 SELECT RAISE(ABORT,'C38 allocation revocation source missing') WHERE NOT EXISTS(SELECT 1 FROM world63_c38_allocation_manifest WHERE manifest_id=NEW.manifest_id) OR NOT EXISTS(SELECT 1 FROM users WHERE id=NEW.operator_uid);
END;
CREATE TRIGGER world63_c38_allocation_revocation_no_update BEFORE UPDATE ON world63_c38_allocation_revocations BEGIN SELECT RAISE(ABORT,'immutable C38 revocation'); END;
CREATE TRIGGER world63_c38_allocation_revocation_no_delete BEFORE DELETE ON world63_c38_allocation_revocations BEGIN SELECT RAISE(ABORT,'immutable C38 revocation'); END;
CREATE TRIGGER world63_c38_alias_index_guard BEFORE INSERT ON world63_c38_alias_index BEGIN
 SELECT RAISE(ABORT,'C38 alias outside active approved formal range') WHERE NOT EXISTS(
 SELECT 1 FROM world63_c38_allocation_manifest m JOIN society_pop_generated_policy p USING(epoch_id,epoch_at)
 JOIN society_pop_generated_ranges r USING(epoch_id,epoch_at),json_each(r.ranges_json) j
 WHERE m.manifest_id=NEW.manifest_id AND m.range_plan_hash=p.plan_hash AND r.origin_district=NEW.origin_district
 AND NEW.formal_ordinal BETWEEN json_extract(j.value,'$[0]') AND json_extract(j.value,'$[1]')
 AND EXISTS(SELECT 1 FROM json_each(m.allocation_json,'$.groups') g,json_each(g.value,'$.sourceRanges') v
 WHERE json_extract(g.value,'$.originDistrict')=NEW.origin_district AND json_extract(g.value,'$.admitted')=1
 AND NEW.source_ordinal BETWEEN json_extract(v.value,'$[0]') AND json_extract(v.value,'$[1]')
 AND (SELECT COALESCE(sum(json_extract(old.value,'$[1]')-json_extract(old.value,'$[0]')+1),0) FROM json_each(g.value,'$.sourceRanges') old WHERE json_extract(old.value,'$[1]')<NEW.source_ordinal)+NEW.source_ordinal-json_extract(v.value,'$[0]')
 = (SELECT COALESCE(sum(json_extract(pr.value,'$[1]')-json_extract(pr.value,'$[0]')+1),0) FROM json_each(r.ranges_json) pr WHERE json_extract(pr.value,'$[1]')<NEW.formal_ordinal)+NEW.formal_ordinal-json_extract(j.value,'$[0]'))
 AND NOT EXISTS(SELECT 1 FROM world63_c38_allocation_revocations v WHERE v.manifest_id=m.manifest_id)
 AND EXISTS(SELECT 1 FROM (SELECT request_id,world_ms FROM society_receipts WHERE actor='' AND command='initial-national-world' AND delta=0 AND ((request_id='national-initial-world.formal.v1' AND version=1) OR (request_id='national-initial-world.formal.v2' AND version=2)) ORDER BY version DESC LIMIT 1) e WHERE e.request_id=m.epoch_id AND e.world_ms=m.epoch_at)
 AND NOT EXISTS(SELECT 1 FROM society_pop_members p WHERE p.epoch_id=m.epoch_id AND p.epoch_at=m.epoch_at AND (p.ordinal=NEW.formal_ordinal OR p.cid=NEW.formal_cid) AND (p.ordinal<>NEW.formal_ordinal OR p.cid<>NEW.formal_cid OR p.source_kind<>'generated-npc' OR p.generation<>NEW.generation))
 );
END;
CREATE TRIGGER world63_c38_alias_index_no_update BEFORE UPDATE ON world63_c38_alias_index BEGIN SELECT RAISE(ABORT,'immutable alias'); END;
CREATE TRIGGER world63_c38_alias_index_no_delete BEFORE DELETE ON world63_c38_alias_index BEGIN SELECT RAISE(ABORT,'immutable alias'); END;
-- Once an allocation is formally approved, no first generated materialization
-- may silently proceed without its verified immutable source-alias row.
CREATE TRIGGER world63_c38_member_first_materialization_guard BEFORE INSERT ON society_pop_members WHEN NEW.source_kind='generated-npc' AND EXISTS(SELECT 1 FROM world63_c38_allocation_manifest m WHERE m.epoch_id=NEW.epoch_id AND m.epoch_at=NEW.epoch_at) BEGIN
 SELECT RAISE(ABORT,'C38 verified identity alias required before generated materialization') WHERE NOT EXISTS(
 SELECT 1 FROM world63_c38_allocation_manifest m JOIN world63_c38_alias_index a USING(manifest_id)
 WHERE m.epoch_id=NEW.epoch_id AND m.epoch_at=NEW.epoch_at AND a.formal_ordinal=NEW.ordinal AND a.formal_cid=NEW.cid AND a.generation=NEW.generation
 AND NOT EXISTS(SELECT 1 FROM world63_c38_allocation_revocations v WHERE v.manifest_id=m.manifest_id));
END;
