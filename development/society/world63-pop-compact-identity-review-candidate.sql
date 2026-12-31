-- Compact actual identity review checkpoint candidate. Not migration approval.
-- No per-person rows, no changes to formal identity membership or any rights.
CREATE TABLE world63_pop_compact_review_campaign_v1 (
 campaign_id TEXT NOT NULL,epoch_id TEXT NOT NULL,epoch_at INTEGER NOT NULL,
 manifest_id TEXT NOT NULL CHECK(length(manifest_id)=64),source_identity_root TEXT NOT NULL CHECK(length(source_identity_root)=64),
 allocation_hash TEXT NOT NULL CHECK(length(allocation_hash)=64),base_range_plan_hash TEXT NOT NULL CHECK(length(base_range_plan_hash)=64),append_tranche_id TEXT NOT NULL CHECK(length(append_tranche_id)=64),
 origin_district TEXT NOT NULL,first_ordinal INTEGER NOT NULL CHECK(first_ordinal>=1),last_ordinal INTEGER NOT NULL CHECK(last_ordinal BETWEEN first_ordinal AND 25000000),
 approval_receipt TEXT NOT NULL CHECK(length(approval_receipt) BETWEEN 1 AND 128),campaign_hash TEXT NOT NULL UNIQUE CHECK(length(campaign_hash)=64),PRIMARY KEY(campaign_id,origin_district)
);
CREATE TABLE world63_pop_compact_review_revocation_v1 (
 campaign_id TEXT PRIMARY KEY,approval_receipt TEXT NOT NULL CHECK(length(approval_receipt) BETWEEN 1 AND 128),revoked_at INTEGER NOT NULL CHECK(revoked_at>0)
);
CREATE TABLE world63_pop_compact_identity_review_v1 (
 receipt_id TEXT PRIMARY KEY CHECK(length(receipt_id)=64),campaign_id TEXT NOT NULL,campaign_hash TEXT NOT NULL CHECK(length(campaign_hash)=64),
 identity_scope_hash TEXT NOT NULL CHECK(length(identity_scope_hash)=64),epoch_id TEXT NOT NULL,epoch_at INTEGER NOT NULL,manifest_id TEXT NOT NULL CHECK(length(manifest_id)=64),
 source_identity_root TEXT NOT NULL CHECK(length(source_identity_root)=64),allocation_hash TEXT NOT NULL CHECK(length(allocation_hash)=64),base_range_plan_hash TEXT NOT NULL CHECK(length(base_range_plan_hash)=64),append_tranche_id TEXT NOT NULL CHECK(length(append_tranche_id)=64),
 origin_district TEXT NOT NULL,first_ordinal INTEGER NOT NULL CHECK(first_ordinal>=1),last_ordinal INTEGER NOT NULL CHECK(last_ordinal BETWEEN first_ordinal AND 25000000),
 reviewed_count INTEGER NOT NULL CHECK(reviewed_count BETWEEN 1 AND 512 AND reviewed_count=last_ordinal-first_ordinal+1),
 reviewed_bitmap BLOB NOT NULL CHECK(typeof(reviewed_bitmap)='blob' AND length(reviewed_bitmap)=(reviewed_count+7)/8),
 observed_world_version INTEGER NOT NULL CHECK(observed_world_version>=1),observed_world_ms INTEGER NOT NULL CHECK(observed_world_ms>=epoch_at),
 source_batch_receipt TEXT NOT NULL CHECK(length(source_batch_receipt)=64),merkle_root TEXT NOT NULL CHECK(length(merkle_root)=64),
 UNIQUE(epoch_id,epoch_at,manifest_id,append_tranche_id,origin_district,first_ordinal),
 FOREIGN KEY(campaign_id,origin_district) REFERENCES world63_pop_compact_review_campaign_v1(campaign_id,origin_district)
);
CREATE INDEX world63_pop_compact_identity_review_lookup_v1 ON world63_pop_compact_identity_review_v1(epoch_id,epoch_at,manifest_id,append_tranche_id,origin_district,first_ordinal DESC,last_ordinal);
CREATE TRIGGER world63_pop_compact_campaign_insert_v1 BEFORE INSERT ON world63_pop_compact_review_campaign_v1 BEGIN
 SELECT RAISE(ABORT,'compact_review_scope_required') WHERE NOT EXISTS(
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
 AND NOT EXISTS(SELECT 1 FROM world63_pop_compact_review_revocation_v1 z WHERE z.campaign_id=NEW.campaign_id));
END;
CREATE TRIGGER world63_pop_compact_identity_review_guard_v1 BEFORE INSERT ON world63_pop_compact_identity_review_v1 BEGIN
 SELECT RAISE(ABORT,'compact_review_incomplete_bitmap') WHERE hex(NEW.reviewed_bitmap)<>replace(hex(zeroblob(NEW.reviewed_count/8)),'00','FF')||CASE NEW.reviewed_count%8 WHEN 0 THEN '' WHEN 1 THEN '01' WHEN 2 THEN '03' WHEN 3 THEN '07' WHEN 4 THEN '0F' WHEN 5 THEN '1F' WHEN 6 THEN '3F' WHEN 7 THEN '7F' END;
 SELECT RAISE(ABORT,'compact_review_scope_conflict') WHERE NOT EXISTS(
 SELECT 1 FROM world63_pop_compact_review_campaign_v1 c CROSS JOIN (SELECT request_id,world_ms FROM society_receipts WHERE actor='' AND command='initial-national-world' AND delta=0 AND ((request_id='national-initial-world.formal.v1' AND version=1) OR (request_id='national-initial-world.formal.v2' AND version=2)) ORDER BY version DESC LIMIT 1) e
 JOIN society_world w ON w.singleton=1 JOIN society_pop_generated_policy p ON p.epoch_id=e.request_id AND p.epoch_at=e.world_ms AND p.plan_hash=c.base_range_plan_hash
 JOIN world63_c38_allocation_manifest m ON m.manifest_id=c.manifest_id AND m.epoch_id=p.epoch_id AND m.epoch_at=p.epoch_at AND m.range_plan_hash=p.plan_hash AND m.allocation_hash=c.allocation_hash AND json_extract(m.manifest_json,'$.sourceIdentityRoot')=c.source_identity_root
 JOIN society_pop_append_tranche_scope t ON t.tranche_id=c.append_tranche_id AND t.epoch_id=p.epoch_id AND t.epoch_at=p.epoch_at AND t.c38_manifest_id=m.manifest_id AND t.old_range_plan_hash=p.plan_hash AND t.old_range_hash=m.district_ranges_hash AND t.old_allocation_hash=m.allocation_hash
 JOIN society_pop_append_tranche_activations v ON v.tranche_id=t.tranche_id AND v.epoch_id=p.epoch_id AND v.epoch_at=p.epoch_at
 JOIN society_pop_append_tranche_approvals a ON a.approval_id=v.approval_id AND a.tranche_id=t.tranche_id AND a.expected_world_version=v.world_version
 JOIN society_pop_append_tranche_shards s ON s.tranche_id=t.tranche_id AND s.origin_district=c.origin_district
 WHERE c.campaign_id=NEW.campaign_id AND c.origin_district=NEW.origin_district AND c.campaign_hash=NEW.campaign_hash AND c.epoch_id=NEW.epoch_id AND c.epoch_at=NEW.epoch_at AND c.manifest_id=NEW.manifest_id AND c.source_identity_root=NEW.source_identity_root AND c.allocation_hash=NEW.allocation_hash AND c.base_range_plan_hash=NEW.base_range_plan_hash AND c.append_tranche_id=NEW.append_tranche_id
 AND e.request_id=NEW.epoch_id AND e.world_ms=NEW.epoch_at AND w.version>=NEW.observed_world_version AND NEW.observed_world_version>=p.world_version AND NEW.observed_world_version>=v.world_version AND json_extract(w.body,'$.format')=2
 AND p.generated_count=600000 AND p.linked_old_count=0 AND t.scope_kind='all-complement' AND t.selected_count=24400000 AND t.total_admitted=25000000 AND NEW.first_ordinal>=c.first_ordinal AND NEW.last_ordinal<=c.last_ordinal AND NEW.first_ordinal>=s.ordinal_first AND NEW.last_ordinal<=s.ordinal_last
 AND NOT EXISTS(SELECT 1 FROM world63_pop_compact_review_revocation_v1 z WHERE z.campaign_id=c.campaign_id)
 AND NOT EXISTS(SELECT 1 FROM world63_c38_allocation_revocations z WHERE z.manifest_id=m.manifest_id)
 AND NOT EXISTS(SELECT 1 FROM society_pop_append_tranche_revocations z WHERE z.approval_id=v.approval_id OR z.tranche_id=t.tranche_id));
 -- No second campaign can count an already reviewed identity as new coverage.
 SELECT RAISE(ABORT,'compact_review_global_overlap') WHERE EXISTS(SELECT 1 FROM world63_pop_compact_identity_review_v1 p WHERE p.epoch_id=NEW.epoch_id AND p.epoch_at=NEW.epoch_at AND p.manifest_id=NEW.manifest_id AND p.append_tranche_id=NEW.append_tranche_id AND p.origin_district=NEW.origin_district AND p.first_ordinal<=NEW.last_ordinal AND p.last_ordinal>=NEW.first_ordinal);
END;
CREATE TRIGGER world63_pop_compact_campaign_immutable_update_v1 BEFORE UPDATE ON world63_pop_compact_review_campaign_v1 BEGIN SELECT RAISE(ABORT,'campaign immutable'); END;
CREATE TRIGGER world63_pop_compact_campaign_immutable_delete_v1 BEFORE DELETE ON world63_pop_compact_review_campaign_v1 BEGIN SELECT RAISE(ABORT,'campaign immutable'); END;
CREATE TRIGGER world63_pop_compact_revocation_immutable_update_v1 BEFORE UPDATE ON world63_pop_compact_review_revocation_v1 BEGIN SELECT RAISE(ABORT,'revocation immutable'); END;
CREATE TRIGGER world63_pop_compact_revocation_immutable_delete_v1 BEFORE DELETE ON world63_pop_compact_review_revocation_v1 BEGIN SELECT RAISE(ABORT,'revocation immutable'); END;
CREATE TRIGGER world63_pop_compact_identity_review_immutable_update_v1 BEFORE UPDATE ON world63_pop_compact_identity_review_v1 BEGIN SELECT RAISE(ABORT,'identity review immutable'); END;
CREATE TRIGGER world63_pop_compact_identity_review_immutable_delete_v1 BEFORE DELETE ON world63_pop_compact_identity_review_v1 BEGIN SELECT RAISE(ABORT,'identity review immutable'); END;
