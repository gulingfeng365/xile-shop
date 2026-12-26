-- Candidate migration only. No INSERT into existing formal registry, no activation route.
-- Existing 600k policy, durable identities, C38 aliases and all gameplay receipts remain untouched.
CREATE TABLE society_pop_append_tranche_scope (
 tranche_id TEXT PRIMARY KEY CHECK(length(tranche_id)=64),
 epoch_id TEXT NOT NULL, epoch_at INTEGER NOT NULL,
 scope_kind TEXT NOT NULL CHECK(scope_kind IN ('all-complement','historical-selected-subset')),
 old_range_plan_hash TEXT NOT NULL CHECK(length(old_range_plan_hash)=64),
 old_range_hash TEXT NOT NULL CHECK(length(old_range_hash)=64),
 old_allocation_hash TEXT NOT NULL CHECK(length(old_allocation_hash)=64),
 c38_manifest_id TEXT NOT NULL CHECK(length(c38_manifest_id)=64),
 source_catalog_hash TEXT NOT NULL CHECK(length(source_catalog_hash)=64),
 source_bitmap_root TEXT NOT NULL CHECK(length(source_bitmap_root)=64),
 bitmap_root TEXT NOT NULL CHECK(length(bitmap_root)=64),
 selected_count INTEGER NOT NULL CHECK(selected_count BETWEEN 1 AND 24400000),
 total_admitted INTEGER NOT NULL CHECK(total_admitted=600000+selected_count),
 CHECK(scope_kind<>'all-complement' OR selected_count=24400000)
);
CREATE TABLE society_pop_append_tranche_shards (
 tranche_id TEXT NOT NULL REFERENCES society_pop_append_tranche_scope(tranche_id),
 origin_district TEXT NOT NULL,
 ordinal_first INTEGER NOT NULL, ordinal_last INTEGER NOT NULL,
 selected_count INTEGER NOT NULL,
 bitmap_blob BLOB NOT NULL,
 bitmap_sha TEXT NOT NULL CHECK(length(bitmap_sha)=64),
 CHECK(ordinal_first>=1 AND ordinal_last BETWEEN ordinal_first AND 25000000),
 CHECK(selected_count BETWEEN 0 AND ordinal_last-ordinal_first+1),
 CHECK(typeof(bitmap_blob)='blob' AND length(bitmap_blob)=(ordinal_last-ordinal_first+8)/8),
 PRIMARY KEY(tranche_id,origin_district),
 UNIQUE(tranche_id,ordinal_first)
);
CREATE INDEX society_pop_append_tranche_ordinal ON society_pop_append_tranche_shards(tranche_id,ordinal_first DESC);
CREATE TABLE society_pop_append_tranche_approvals (
 approval_id TEXT PRIMARY KEY,
 tranche_id TEXT NOT NULL REFERENCES society_pop_append_tranche_scope(tranche_id),
 owner_key_id TEXT NOT NULL,
 issued_at INTEGER NOT NULL, expires_at INTEGER NOT NULL CHECK(expires_at>issued_at),
 expected_world_version INTEGER NOT NULL CHECK(expected_world_version>0),
 collision_sweep_sha TEXT NOT NULL CHECK(length(collision_sweep_sha)=64),
 identity_snapshot_hash TEXT NOT NULL CHECK(length(identity_snapshot_hash)=64),
 identity_snapshot_json TEXT NOT NULL CHECK(json_valid(identity_snapshot_json) AND json_type(identity_snapshot_json)='array'),
 signature_hex TEXT NOT NULL CHECK(length(signature_hex)=128),
 approval_hash TEXT NOT NULL UNIQUE CHECK(length(approval_hash)=64)
);
CREATE TABLE society_pop_append_tranche_activations (
 activation_id TEXT PRIMARY KEY,
 tranche_id TEXT NOT NULL UNIQUE REFERENCES society_pop_append_tranche_scope(tranche_id),
 approval_id TEXT NOT NULL UNIQUE REFERENCES society_pop_append_tranche_approvals(approval_id),
 epoch_id TEXT NOT NULL, epoch_at INTEGER NOT NULL,
 world_version INTEGER NOT NULL,
 activated_at INTEGER NOT NULL,
 receipt_hash TEXT NOT NULL UNIQUE CHECK(length(receipt_hash)=64),
 UNIQUE(epoch_id,epoch_at)
);
CREATE TABLE society_pop_append_tranche_revocations (
 revocation_id TEXT PRIMARY KEY,
 approval_id TEXT NOT NULL UNIQUE REFERENCES society_pop_append_tranche_approvals(approval_id),
 tranche_id TEXT NOT NULL REFERENCES society_pop_append_tranche_scope(tranche_id),
 owner_key_id TEXT NOT NULL, revoked_at INTEGER NOT NULL,
 signature_hex TEXT NOT NULL CHECK(length(signature_hex)=128),
 revocation_hash TEXT NOT NULL UNIQUE CHECK(length(revocation_hash)=64)
);
CREATE VIEW society_pop_append_identity_snapshot_v1 AS
 SELECT 'entity' kind, kind||':'||entity_id row_key, json_extract(body,'$.cid') cid,
 COALESCE(json_extract(body,'$.generation'),0) generation,0 ordinal,'' epoch_id,0 epoch_at,kind source_kind,'' manifest_id,0 source_ordinal
 FROM society_entities WHERE kind IN ('people','npcs') AND json_type(body,'$.cid')='text' AND json_extract(body,'$.cid') GLOB 'npc-cid-*'
 UNION ALL SELECT 'legacy',epoch_id||':'||epoch_at||':'||source_key,cid,generation,0,epoch_id,epoch_at,'legacy-npc','',0
 FROM society_pop_legacy_identity WHERE cid GLOB 'npc-cid-*'
 UNION ALL SELECT 'member',epoch_id||':'||epoch_at||':'||ordinal,cid,generation,ordinal,epoch_id,epoch_at,source_kind,'',0
 FROM society_pop_members WHERE cid GLOB 'npc-cid-*'
 UNION ALL SELECT 'alias',manifest_id||':'||formal_ordinal,formal_cid,generation,formal_ordinal,'',0,'c38-alias',manifest_id,source_ordinal
 FROM world63_c38_alias_index WHERE formal_cid GLOB 'npc-cid-*';
CREATE TRIGGER society_pop_append_scope_insert BEFORE INSERT ON society_pop_append_tranche_scope BEGIN
 SELECT CASE WHEN NOT (EXISTS(SELECT 1 FROM society_receipts e WHERE e.actor='' AND e.command='initial-national-world' AND e.delta=0 AND e.request_id=NEW.epoch_id AND e.world_ms=NEW.epoch_at AND e.version=(SELECT max(version) FROM society_receipts WHERE actor='' AND command='initial-national-world' AND delta=0)) AND EXISTS(SELECT 1 FROM society_pop_generated_policy g JOIN society_world w ON w.singleton=1 WHERE g.epoch_id=NEW.epoch_id AND g.epoch_at=NEW.epoch_at AND g.plan_hash=NEW.old_range_plan_hash AND g.generated_count=600000 AND g.linked_old_count=0 AND w.version>=g.world_version AND json_extract(w.body,'$.format')=2)) THEN RAISE(ABORT,'append old epoch or policy mismatch') END;
END;
CREATE TRIGGER society_pop_append_shard_insert BEFORE INSERT ON society_pop_append_tranche_shards BEGIN
 SELECT CASE WHEN EXISTS(SELECT 1 FROM society_pop_append_tranche_approvals WHERE tranche_id=NEW.tranche_id) THEN RAISE(ABORT,'append scope sealed') END;
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM society_pop_append_tranche_scope s JOIN society_pop_generated_ranges r ON r.epoch_id=s.epoch_id AND r.epoch_at=s.epoch_at WHERE s.tranche_id=NEW.tranche_id AND r.origin_district=NEW.origin_district)
 THEN RAISE(ABORT,'append unknown district') END;
 SELECT CASE WHEN EXISTS(SELECT 1 FROM society_pop_append_tranche_shards t WHERE t.tranche_id=NEW.tranche_id AND t.ordinal_first<=NEW.ordinal_last AND t.ordinal_last>=NEW.ordinal_first) THEN RAISE(ABORT,'append shard overlap') END;
 SELECT CASE WHEN EXISTS(
   SELECT 1 FROM (SELECT json_extract(j.value,'$[0]')-NEW.ordinal_first a,json_extract(j.value,'$[1]')-NEW.ordinal_first b
    FROM society_pop_append_tranche_scope s JOIN society_pop_generated_ranges r ON r.epoch_id=s.epoch_id AND r.epoch_at=s.epoch_at JOIN json_each(r.ranges_json) j
    WHERE s.tranche_id=NEW.tranche_id AND r.origin_district=NEW.origin_district) o
   WHERE o.a<0 OR o.b<o.a OR o.b>NEW.ordinal_last-NEW.ordinal_first
    OR CASE WHEN CAST(o.a/8 AS INTEGER)=CAST(o.b/8 AS INTEGER) THEN (((instr('0123456789ABCDEF',substr(hex(substr(NEW.bitmap_blob,(CAST(o.a/8 AS INTEGER))+1,1)),1,1))-1)*16+(instr('0123456789ABCDEF',substr(hex(substr(NEW.bitmap_blob,(CAST(o.a/8 AS INTEGER))+1,1)),2,1))-1))&(((1<<((o.b%8)+1))-1)&~((1<<(o.a%8))-1)))<>0
    ELSE (((instr('0123456789ABCDEF',substr(hex(substr(NEW.bitmap_blob,(CAST(o.a/8 AS INTEGER))+1,1)),1,1))-1)*16+(instr('0123456789ABCDEF',substr(hex(substr(NEW.bitmap_blob,(CAST(o.a/8 AS INTEGER))+1,1)),2,1))-1))&(255&~((1<<(o.a%8))-1)))<>0 OR (((instr('0123456789ABCDEF',substr(hex(substr(NEW.bitmap_blob,(CAST(o.b/8 AS INTEGER))+1,1)),1,1))-1)*16+(instr('0123456789ABCDEF',substr(hex(substr(NEW.bitmap_blob,(CAST(o.b/8 AS INTEGER))+1,1)),2,1))-1))&((1<<((o.b%8)+1))-1))<>0
      OR trim(hex(substr(NEW.bitmap_blob,CAST(o.a/8 AS INTEGER)+2,CAST(o.b/8 AS INTEGER)-CAST(o.a/8 AS INTEGER)-1)),'0')<>'' END
 ) THEN RAISE(ABORT,'append overlaps old admission or district bounds') END;
 SELECT CASE WHEN (NEW.ordinal_last-NEW.ordinal_first+1)%8<>0 AND (((instr('0123456789ABCDEF',substr(hex(substr(NEW.bitmap_blob,(CAST((NEW.ordinal_last-NEW.ordinal_first)/8 AS INTEGER))+1,1)),1,1))-1)*16+(instr('0123456789ABCDEF',substr(hex(substr(NEW.bitmap_blob,(CAST((NEW.ordinal_last-NEW.ordinal_first)/8 AS INTEGER))+1,1)),2,1))-1))&(255&~((1<<((NEW.ordinal_last-NEW.ordinal_first+1)%8))-1)))<>0 THEN RAISE(ABORT,'append occupied tail padding') END;
 SELECT CASE WHEN NEW.selected_count<>(SELECT sum((length(h.v)-length(replace(h.v,json_extract(k.value,'$[0]'),'')))*json_extract(k.value,'$[1]')) FROM (SELECT hex(NEW.bitmap_blob) v) h CROSS JOIN json_each('[["1",1],["2",1],["3",2],["4",1],["5",2],["6",2],["7",3],["8",1],["9",2],["A",2],["B",3],["C",2],["D",3],["E",3],["F",4]]') k)
 THEN RAISE(ABORT,'append bitmap count mismatch') END;
END;
CREATE TRIGGER society_pop_append_approval_insert BEFORE INSERT ON society_pop_append_tranche_approvals BEGIN
 SELECT CASE WHEN EXISTS(SELECT 1 FROM society_pop_append_tranche_activations a JOIN society_pop_append_tranche_scope s ON a.epoch_id=s.epoch_id AND a.epoch_at=s.epoch_at WHERE s.tranche_id=NEW.tranche_id) THEN RAISE(ABORT,'append epoch activated') END;
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM society_pop_append_tranche_scope s JOIN society_world w ON w.singleton=1
  WHERE s.tranche_id=NEW.tranche_id AND w.version=NEW.expected_world_version AND EXISTS(SELECT 1 FROM society_pop_generated_policy g JOIN society_world w ON w.singleton=1 WHERE g.epoch_id=s.epoch_id AND g.epoch_at=s.epoch_at AND g.plan_hash=s.old_range_plan_hash AND g.generated_count=600000 AND g.linked_old_count=0 AND w.version>=g.world_version AND json_extract(w.body,'$.format')=2)
    AND (SELECT count(*) FROM society_pop_append_tranche_shards t WHERE t.tranche_id=s.tranche_id)=296
    AND (SELECT sum(selected_count) FROM society_pop_append_tranche_shards t WHERE t.tranche_id=s.tranche_id)=s.selected_count
    AND (SELECT min(ordinal_first) FROM society_pop_append_tranche_shards t WHERE t.tranche_id=s.tranche_id)=1
    AND (SELECT max(ordinal_last) FROM society_pop_append_tranche_shards t WHERE t.tranche_id=s.tranche_id)=25000000
    AND (SELECT sum(ordinal_last-ordinal_first+1) FROM society_pop_append_tranche_shards t WHERE t.tranche_id=s.tranche_id)=25000000
  ) THEN RAISE(ABORT,'append incomplete or stale scope') END;
END;
CREATE TRIGGER society_pop_append_activation_insert BEFORE INSERT ON society_pop_append_tranche_activations BEGIN
 SELECT CASE WHEN NOT (EXISTS(SELECT 1 FROM society_receipts e WHERE e.actor='' AND e.command='initial-national-world' AND e.delta=0 AND e.request_id=NEW.epoch_id AND e.world_ms=NEW.epoch_at AND e.version=(SELECT max(version) FROM society_receipts WHERE actor='' AND command='initial-national-world' AND delta=0))) THEN RAISE(ABORT,'append stale epoch') END;
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM society_pop_append_tranche_scope s JOIN society_pop_append_tranche_approvals a USING(tranche_id) JOIN society_world w ON w.singleton=1
  WHERE s.tranche_id=NEW.tranche_id AND s.epoch_id=NEW.epoch_id AND s.epoch_at=NEW.epoch_at AND a.approval_id=NEW.approval_id
    AND w.version=NEW.world_version AND a.expected_world_version=NEW.world_version
    AND NEW.activated_at>=a.issued_at AND NEW.activated_at<a.expires_at AND EXISTS(SELECT 1 FROM society_pop_generated_policy g JOIN society_world w ON w.singleton=1 WHERE g.epoch_id=s.epoch_id AND g.epoch_at=s.epoch_at AND g.plan_hash=s.old_range_plan_hash AND g.generated_count=600000 AND g.linked_old_count=0 AND w.version>=g.world_version AND json_extract(w.body,'$.format')=2)
    AND NOT EXISTS(SELECT 1 FROM society_pop_append_tranche_revocations r WHERE r.approval_id=a.approval_id)
    AND json_array_length(a.identity_snapshot_json)=(SELECT count(*) FROM society_pop_append_identity_snapshot_v1)
    AND NOT EXISTS(SELECT 1 FROM society_pop_append_identity_snapshot_v1 v WHERE NOT EXISTS(SELECT 1 FROM json_each(a.identity_snapshot_json) j WHERE json_extract(j.value,'$.kind') IS v.kind AND json_extract(j.value,'$.row_key') IS v.row_key AND json_extract(j.value,'$.cid') IS v.cid AND json_extract(j.value,'$.generation') IS v.generation AND json_extract(j.value,'$.ordinal') IS v.ordinal AND json_extract(j.value,'$.epoch_id') IS v.epoch_id AND json_extract(j.value,'$.epoch_at') IS v.epoch_at AND json_extract(j.value,'$.source_kind') IS v.source_kind AND json_extract(j.value,'$.manifest_id') IS v.manifest_id AND json_extract(j.value,'$.source_ordinal') IS v.source_ordinal))
  ) THEN RAISE(ABORT,'append activation CAS, approval, or identity clearance failed') END;
END;
CREATE TRIGGER society_pop_append_revocation_insert BEFORE INSERT ON society_pop_append_tranche_revocations BEGIN
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM society_pop_append_tranche_approvals a WHERE a.approval_id=NEW.approval_id AND a.tranche_id=NEW.tranche_id AND NEW.revoked_at>=a.issued_at) THEN RAISE(ABORT,'append revocation scope mismatch') END;
END;
CREATE TRIGGER society_pop_append_scope_immutable_update BEFORE UPDATE ON society_pop_append_tranche_scope BEGIN SELECT RAISE(ABORT,'append immutable history'); END;
CREATE TRIGGER society_pop_append_scope_immutable_delete BEFORE DELETE ON society_pop_append_tranche_scope BEGIN SELECT RAISE(ABORT,'append immutable history'); END;
CREATE TRIGGER society_pop_append_shards_immutable_update BEFORE UPDATE ON society_pop_append_tranche_shards BEGIN SELECT RAISE(ABORT,'append immutable history'); END;
CREATE TRIGGER society_pop_append_shards_immutable_delete BEFORE DELETE ON society_pop_append_tranche_shards BEGIN SELECT RAISE(ABORT,'append immutable history'); END;
CREATE TRIGGER society_pop_append_approvals_immutable_update BEFORE UPDATE ON society_pop_append_tranche_approvals BEGIN SELECT RAISE(ABORT,'append immutable history'); END;
CREATE TRIGGER society_pop_append_approvals_immutable_delete BEFORE DELETE ON society_pop_append_tranche_approvals BEGIN SELECT RAISE(ABORT,'append immutable history'); END;
CREATE TRIGGER society_pop_append_activations_immutable_update BEFORE UPDATE ON society_pop_append_tranche_activations BEGIN SELECT RAISE(ABORT,'append immutable history'); END;
CREATE TRIGGER society_pop_append_activations_immutable_delete BEFORE DELETE ON society_pop_append_tranche_activations BEGIN SELECT RAISE(ABORT,'append immutable history'); END;
CREATE TRIGGER society_pop_append_revocations_immutable_update BEFORE UPDATE ON society_pop_append_tranche_revocations BEGIN SELECT RAISE(ABORT,'append immutable history'); END;
CREATE TRIGGER society_pop_append_revocations_immutable_delete BEFORE DELETE ON society_pop_append_tranche_revocations BEGIN SELECT RAISE(ABORT,'append immutable history'); END;
