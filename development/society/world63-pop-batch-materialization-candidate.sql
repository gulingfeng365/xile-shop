-- Additive candidate only: requires separate formal campaign approval, backup,
-- production storage budget and migration. No identity or event seed.
CREATE TABLE world63_pop_materialization_campaign_v1 (
 campaign_id TEXT NOT NULL, epoch_id TEXT NOT NULL, epoch_at INTEGER NOT NULL,
 manifest_id TEXT NOT NULL CHECK(length(manifest_id)=64),
 source_identity_root TEXT NOT NULL CHECK(length(source_identity_root)=64),
 allocation_hash TEXT NOT NULL CHECK(length(allocation_hash)=64),
 base_range_plan_hash TEXT NOT NULL CHECK(length(base_range_plan_hash)=64),
 append_tranche_id TEXT NOT NULL CHECK(length(append_tranche_id)=64),
 origin_district TEXT NOT NULL, first_ordinal INTEGER NOT NULL CHECK(first_ordinal>=1),
 last_ordinal INTEGER NOT NULL CHECK(last_ordinal BETWEEN first_ordinal AND 25000000),
 max_batch_count INTEGER NOT NULL CHECK(max_batch_count BETWEEN 1 AND 64),
 approval_receipt TEXT NOT NULL CHECK(length(approval_receipt) BETWEEN 1 AND 128),
 scope_hash TEXT NOT NULL UNIQUE CHECK(length(scope_hash)=64),
 PRIMARY KEY(campaign_id,origin_district)
);
CREATE TABLE world63_pop_materialization_campaign_revocation_v1 (
 campaign_id TEXT PRIMARY KEY, approval_receipt TEXT NOT NULL CHECK(length(approval_receipt) BETWEEN 1 AND 128), revoked_at INTEGER NOT NULL CHECK(revoked_at>=1)
);
CREATE TABLE world63_pop_materialization_checkpoint_v1 (
 slice_id TEXT PRIMARY KEY CHECK(length(slice_id)=64), campaign_id TEXT NOT NULL,
 scope_hash TEXT NOT NULL CHECK(length(scope_hash)=64), epoch_id TEXT NOT NULL, epoch_at INTEGER NOT NULL,manifest_id TEXT NOT NULL,
 origin_district TEXT NOT NULL, first_ordinal INTEGER NOT NULL CHECK(first_ordinal>=1),
 member_count INTEGER NOT NULL CHECK(member_count BETWEEN 1 AND 64),
 created_count INTEGER NOT NULL CHECK(created_count BETWEEN 0 AND member_count),
 existing_count INTEGER NOT NULL CHECK(existing_count=member_count-created_count),
 world_version INTEGER NOT NULL CHECK(world_version>=1),identity_digest TEXT NOT NULL CHECK(length(identity_digest)=64),
 UNIQUE(campaign_id,origin_district,first_ordinal,member_count),
 FOREIGN KEY(campaign_id,origin_district) REFERENCES world63_pop_materialization_campaign_v1(campaign_id,origin_district)
);
CREATE INDEX world63_pop_materialization_checkpoint_range_v1 ON world63_pop_materialization_checkpoint_v1(campaign_id,origin_district,first_ordinal);
CREATE TRIGGER world63_pop_materialization_campaign_insert_v1 BEFORE INSERT ON world63_pop_materialization_campaign_v1 BEGIN
 SELECT RAISE(ABORT,'materialization_campaign_scope_required') WHERE NOT EXISTS(
 SELECT 1 FROM society_world w CROSS JOIN (SELECT request_id,world_ms FROM society_receipts WHERE actor='' AND command='initial-national-world' AND delta=0 AND ((request_id='national-initial-world.formal.v1' AND version=1) OR (request_id='national-initial-world.formal.v2' AND version=2)) ORDER BY version DESC LIMIT 1) e
 JOIN society_pop_generated_policy p ON p.epoch_id=e.request_id AND p.epoch_at=e.world_ms AND p.plan_hash=NEW.base_range_plan_hash
 JOIN world63_c38_allocation_manifest m ON m.manifest_id=NEW.manifest_id AND m.epoch_id=p.epoch_id AND m.epoch_at=p.epoch_at AND m.range_plan_hash=p.plan_hash AND m.allocation_hash=NEW.allocation_hash AND json_extract(m.manifest_json,'$.sourceIdentityRoot')=NEW.source_identity_root
 JOIN society_pop_append_tranche_scope t ON t.tranche_id=NEW.append_tranche_id AND t.epoch_id=p.epoch_id AND t.epoch_at=p.epoch_at AND t.c38_manifest_id=m.manifest_id AND t.old_range_plan_hash=p.plan_hash AND t.old_range_hash=m.district_ranges_hash AND t.old_allocation_hash=m.allocation_hash
 JOIN society_pop_append_tranche_activations v ON v.tranche_id=t.tranche_id AND v.epoch_id=p.epoch_id AND v.epoch_at=p.epoch_at
 JOIN society_pop_append_tranche_approvals a ON a.approval_id=v.approval_id AND a.tranche_id=t.tranche_id AND a.expected_world_version=v.world_version
 JOIN society_pop_append_tranche_shards s ON s.tranche_id=t.tranche_id AND s.origin_district=NEW.origin_district
 WHERE w.singleton=1 AND json_extract(w.body,'$.format')=2 AND e.request_id=NEW.epoch_id AND e.world_ms=NEW.epoch_at AND w.version>=p.world_version AND w.version>=v.world_version AND p.generated_count=600000 AND p.linked_old_count=0 AND t.scope_kind='all-complement' AND t.selected_count=24400000 AND t.total_admitted=25000000
 AND NEW.first_ordinal>=s.ordinal_first AND NEW.last_ordinal<=s.ordinal_last
 AND NOT EXISTS(SELECT 1 FROM world63_c38_allocation_revocations z WHERE z.manifest_id=m.manifest_id)
 AND NOT EXISTS(SELECT 1 FROM society_pop_append_tranche_revocations z WHERE z.approval_id=v.approval_id OR z.tranche_id=t.tranche_id)
 AND NOT EXISTS(SELECT 1 FROM world63_pop_materialization_campaign_revocation_v1 r WHERE r.campaign_id=NEW.campaign_id));
END;
CREATE TRIGGER world63_pop_materialization_checkpoint_guard_v1 BEFORE INSERT ON world63_pop_materialization_checkpoint_v1 BEGIN
 SELECT RAISE(ABORT,'materialization_checkpoint_scope_conflict') WHERE NOT EXISTS(
 SELECT 1 FROM world63_pop_materialization_campaign_v1 c CROSS JOIN (SELECT request_id,world_ms FROM society_receipts WHERE actor='' AND command='initial-national-world' AND delta=0 AND ((request_id='national-initial-world.formal.v1' AND version=1) OR (request_id='national-initial-world.formal.v2' AND version=2)) ORDER BY version DESC LIMIT 1) e
 JOIN society_world w ON w.singleton=1 JOIN society_pop_generated_policy p ON p.epoch_id=e.request_id AND p.epoch_at=e.world_ms AND p.plan_hash=c.base_range_plan_hash
 JOIN world63_c38_allocation_manifest m ON m.manifest_id=c.manifest_id AND m.epoch_id=p.epoch_id AND m.epoch_at=p.epoch_at AND m.range_plan_hash=p.plan_hash AND m.allocation_hash=c.allocation_hash AND json_extract(m.manifest_json,'$.sourceIdentityRoot')=c.source_identity_root
 JOIN society_pop_append_tranche_scope t ON t.tranche_id=c.append_tranche_id AND t.epoch_id=p.epoch_id AND t.epoch_at=p.epoch_at AND t.c38_manifest_id=m.manifest_id AND t.old_range_plan_hash=p.plan_hash AND t.old_range_hash=m.district_ranges_hash AND t.old_allocation_hash=m.allocation_hash
 JOIN society_pop_append_tranche_activations v ON v.tranche_id=t.tranche_id AND v.epoch_id=p.epoch_id AND v.epoch_at=p.epoch_at
 JOIN society_pop_append_tranche_approvals a ON a.approval_id=v.approval_id AND a.tranche_id=t.tranche_id AND a.expected_world_version=v.world_version
 JOIN society_pop_append_tranche_shards s ON s.tranche_id=t.tranche_id AND s.origin_district=c.origin_district
 WHERE c.campaign_id=NEW.campaign_id AND c.origin_district=NEW.origin_district AND c.scope_hash=NEW.scope_hash AND c.epoch_id=NEW.epoch_id AND c.epoch_at=NEW.epoch_at AND c.manifest_id=NEW.manifest_id
 AND e.request_id=NEW.epoch_id AND e.world_ms=NEW.epoch_at AND w.version=NEW.world_version AND w.version>=p.world_version AND w.version>=v.world_version AND json_extract(w.body,'$.format')=2
 AND p.generated_count=600000 AND p.linked_old_count=0 AND t.scope_kind='all-complement' AND t.selected_count=24400000 AND t.total_admitted=25000000
 AND NEW.first_ordinal>=c.first_ordinal AND NEW.first_ordinal+NEW.member_count-1<=c.last_ordinal AND NEW.member_count<=c.max_batch_count
 AND NEW.first_ordinal>=s.ordinal_first AND NEW.first_ordinal+NEW.member_count-1<=s.ordinal_last
 AND NOT EXISTS(SELECT 1 FROM world63_pop_materialization_campaign_revocation_v1 r WHERE r.campaign_id=c.campaign_id)
 AND NOT EXISTS(SELECT 1 FROM world63_c38_allocation_revocations z WHERE z.manifest_id=m.manifest_id)
 AND NOT EXISTS(SELECT 1 FROM society_pop_append_tranche_revocations z WHERE z.approval_id=v.approval_id OR z.tranche_id=t.tranche_id));
 SELECT RAISE(ABORT,'materialization_checkpoint_overlap') WHERE EXISTS(SELECT 1 FROM world63_pop_materialization_checkpoint_v1 p WHERE p.campaign_id=NEW.campaign_id AND p.origin_district=NEW.origin_district AND p.first_ordinal<=NEW.first_ordinal+NEW.member_count-1 AND p.first_ordinal+p.member_count-1>=NEW.first_ordinal);
 SELECT RAISE(ABORT,'materialization_checkpoint_identity_missing') WHERE (
 SELECT count(*) FROM society_pop_members m JOIN world63_c38_alias_index a ON a.manifest_id=NEW.manifest_id AND a.formal_ordinal=m.ordinal AND a.formal_cid=m.cid AND a.generation=m.generation AND a.origin_district=NEW.origin_district
 WHERE m.epoch_id=NEW.epoch_id AND m.epoch_at=NEW.epoch_at AND m.ordinal BETWEEN NEW.first_ordinal AND NEW.first_ordinal+NEW.member_count-1 AND m.source_kind='generated-npc' AND m.source_revision=0 AND m.generation=1
 AND m.population_ref=('world63-pop-index-v1:'||m.epoch_id||':'||printf('%d',m.epoch_at)||':'||printf('%08d',m.ordinal)) AND m.source_key=m.population_ref
 AND NOT EXISTS(SELECT 1 FROM society_pop_legacy_identity l WHERE l.cid=m.cid)
 AND NOT EXISTS(SELECT 1 FROM society_entities e WHERE e.kind IN ('people','npcs') AND json_type(e.body,'$.cid')='text' AND json_extract(e.body,'$.cid')=m.cid))<>NEW.member_count;
 SELECT RAISE(ABORT,'materialization_checkpoint_new_count_mismatch') WHERE (
 SELECT count(*) FROM society_pop_members m JOIN society_pop_authority_proofs a ON a.epoch_id=m.epoch_id AND a.epoch_at=m.epoch_at AND a.proof_id=m.admission_proof AND a.payload_hash=m.registration_hash AND a.consumed_request=('admit:'||m.registration_request) AND a.kind='admit' AND a.ordinal=m.ordinal AND a.cid=m.cid AND a.authority_domain='formal-generated-admission'
 WHERE m.epoch_id=NEW.epoch_id AND m.epoch_at=NEW.epoch_at AND m.ordinal BETWEEN NEW.first_ordinal AND NEW.first_ordinal+NEW.member_count-1 AND m.registration_request=('batch-admit:'||NEW.slice_id||':'||printf('%d',m.ordinal)) AND m.world_version=NEW.world_version AND m.revision=1 AND m.last_request IS NULL
 AND COALESCE(json_type(m.current_json,'$.lifeState'),'null')='null' AND COALESCE(json_type(m.current_json,'$.occupation'),'null')='null' AND COALESCE(json_type(m.current_json,'$.household'),'null')='null' AND COALESCE(json_type(m.current_json,'$.homeId'),'null')='null' AND COALESCE(json_type(m.current_json,'$.attendance'),'null')='null')<>NEW.created_count;
END;
CREATE TRIGGER world63_pop_materialization_campaign_immutable_update_v1 BEFORE UPDATE ON world63_pop_materialization_campaign_v1 BEGIN SELECT RAISE(ABORT,'campaign immutable'); END;
CREATE TRIGGER world63_pop_materialization_campaign_immutable_delete_v1 BEFORE DELETE ON world63_pop_materialization_campaign_v1 BEGIN SELECT RAISE(ABORT,'campaign immutable'); END;
CREATE TRIGGER world63_pop_materialization_revocation_immutable_update_v1 BEFORE UPDATE ON world63_pop_materialization_campaign_revocation_v1 BEGIN SELECT RAISE(ABORT,'campaign revocation immutable'); END;
CREATE TRIGGER world63_pop_materialization_revocation_immutable_delete_v1 BEFORE DELETE ON world63_pop_materialization_campaign_revocation_v1 BEGIN SELECT RAISE(ABORT,'campaign revocation immutable'); END;
CREATE TRIGGER world63_pop_materialization_checkpoint_immutable_update_v1 BEFORE UPDATE ON world63_pop_materialization_checkpoint_v1 BEGIN SELECT RAISE(ABORT,'checkpoint immutable'); END;
CREATE TRIGGER world63_pop_materialization_checkpoint_immutable_delete_v1 BEFORE DELETE ON world63_pop_materialization_checkpoint_v1 BEGIN SELECT RAISE(ABORT,'checkpoint immutable'); END;
