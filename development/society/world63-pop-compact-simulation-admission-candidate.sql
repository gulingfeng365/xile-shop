-- Prospective formal simulation eligibility only. Apply in isolated fixture
-- for testing. Requires separately approved migration; existing #891 exact
-- ledger is prerequisite. No identity/civil/asset/work rows are duplicated.
CREATE TABLE world63_pop_simulation_admission_approval_v1(
 approval_id TEXT NOT NULL,campaign_id TEXT NOT NULL,campaign_hash TEXT NOT NULL CHECK(length(campaign_hash)=64),origin_district TEXT NOT NULL,
 first_ordinal INTEGER NOT NULL CHECK(first_ordinal>=1),last_ordinal INTEGER NOT NULL CHECK(last_ordinal BETWEEN first_ordinal AND 25000000),approval_receipt TEXT NOT NULL CHECK(length(approval_receipt) BETWEEN 1 AND 128),
 epoch_id TEXT NOT NULL,epoch_at INTEGER NOT NULL,manifest_id TEXT NOT NULL CHECK(length(manifest_id)=64),source_identity_root TEXT NOT NULL CHECK(length(source_identity_root)=64),allocation_hash TEXT NOT NULL CHECK(length(allocation_hash)=64),base_range_plan_hash TEXT NOT NULL CHECK(length(base_range_plan_hash)=64),append_tranche_id TEXT NOT NULL CHECK(length(append_tranche_id)=64),
 approval_hash TEXT NOT NULL UNIQUE CHECK(length(approval_hash)=64),PRIMARY KEY(approval_id,origin_district),
 FOREIGN KEY(campaign_id,origin_district) REFERENCES world63_pop_compact_review_campaign_v1(campaign_id,origin_district)
);
CREATE TABLE world63_pop_simulation_admission_revocation_v1(approval_id TEXT PRIMARY KEY,revocation_receipt TEXT NOT NULL CHECK(length(revocation_receipt) BETWEEN 1 AND 128),revoked_at INTEGER NOT NULL CHECK(revoked_at>0));
CREATE TABLE world63_pop_simulation_admission_v1(
 receipt_id TEXT PRIMARY KEY REFERENCES world63_pop_compact_identity_review_v1(receipt_id),approval_id TEXT NOT NULL,approval_hash TEXT NOT NULL CHECK(length(approval_hash)=64),admitted_world_version INTEGER NOT NULL CHECK(admitted_world_version>=1),admitted_world_ms INTEGER NOT NULL CHECK(admitted_world_ms>=1)
);
CREATE TRIGGER world63_pop_sim_admission_approval_guard_v1 BEFORE INSERT ON world63_pop_simulation_admission_approval_v1 BEGIN
 SELECT RAISE(ABORT,'simulation_requires_review_scope') WHERE NOT EXISTS(SELECT 1 FROM world63_pop_compact_review_campaign_v1 c
 WHERE c.campaign_id=NEW.campaign_id AND c.origin_district=NEW.origin_district AND c.campaign_hash=NEW.campaign_hash AND c.first_ordinal<=NEW.first_ordinal AND c.last_ordinal>=NEW.last_ordinal AND c.epoch_id=NEW.epoch_id AND c.epoch_at=NEW.epoch_at AND c.manifest_id=NEW.manifest_id AND c.source_identity_root=NEW.source_identity_root AND c.allocation_hash=NEW.allocation_hash AND c.base_range_plan_hash=NEW.base_range_plan_hash AND c.append_tranche_id=NEW.append_tranche_id
 AND NOT EXISTS(SELECT 1 FROM world63_pop_compact_review_revocation_v1 z WHERE z.campaign_id=c.campaign_id) AND NOT EXISTS(SELECT 1 FROM world63_pop_simulation_admission_revocation_v1 z WHERE z.approval_id=NEW.approval_id));
END;
CREATE TRIGGER world63_pop_sim_admission_guard_v1 BEFORE INSERT ON world63_pop_simulation_admission_v1 BEGIN
 SELECT RAISE(ABORT,'simulation_admission_scope_conflict') WHERE NOT EXISTS(
 SELECT 1 FROM world63_pop_compact_identity_review_v1 r JOIN world63_pop_simulation_admission_approval_v1 a ON a.approval_id=NEW.approval_id AND a.approval_hash=NEW.approval_hash AND a.origin_district=r.origin_district AND a.campaign_id=r.campaign_id AND a.campaign_hash=r.campaign_hash AND a.first_ordinal<=r.first_ordinal AND a.last_ordinal>=r.last_ordinal AND a.epoch_id=r.epoch_id AND a.epoch_at=r.epoch_at AND a.manifest_id=r.manifest_id AND a.source_identity_root=r.source_identity_root AND a.allocation_hash=r.allocation_hash AND a.base_range_plan_hash=r.base_range_plan_hash AND a.append_tranche_id=r.append_tranche_id
 CROSS JOIN (SELECT request_id,world_ms FROM society_receipts WHERE actor='' AND command='initial-national-world' AND delta=0 AND ((request_id='national-initial-world.formal.v1' AND version=1) OR (request_id='national-initial-world.formal.v2' AND version=2)) ORDER BY version DESC LIMIT 1) e
 JOIN society_world w ON w.singleton=1 JOIN society_pop_generated_policy p ON p.epoch_id=e.request_id AND p.epoch_at=e.world_ms AND p.plan_hash=r.base_range_plan_hash
 JOIN world63_c38_allocation_manifest m ON m.manifest_id=r.manifest_id AND m.epoch_id=p.epoch_id AND m.epoch_at=p.epoch_at AND m.range_plan_hash=p.plan_hash AND m.allocation_hash=r.allocation_hash AND json_extract(m.manifest_json,'$.sourceIdentityRoot')=r.source_identity_root
 JOIN society_pop_append_tranche_scope t ON t.tranche_id=r.append_tranche_id AND t.epoch_id=p.epoch_id AND t.epoch_at=p.epoch_at AND t.c38_manifest_id=m.manifest_id AND t.old_range_plan_hash=p.plan_hash AND t.old_range_hash=m.district_ranges_hash AND t.old_allocation_hash=m.allocation_hash
 JOIN society_pop_append_tranche_activations v ON v.tranche_id=t.tranche_id AND v.epoch_id=p.epoch_id AND v.epoch_at=p.epoch_at
 JOIN society_pop_append_tranche_approvals k ON k.approval_id=v.approval_id AND k.tranche_id=t.tranche_id AND k.expected_world_version=v.world_version
 JOIN society_pop_append_tranche_shards s ON s.tranche_id=t.tranche_id AND s.origin_district=r.origin_district
 WHERE r.receipt_id=NEW.receipt_id AND e.request_id=r.epoch_id AND e.world_ms=r.epoch_at AND json_extract(w.body,'$.format')=2 AND w.version>=NEW.admitted_world_version AND NEW.admitted_world_version>=r.observed_world_version AND NEW.admitted_world_version>=p.world_version AND NEW.admitted_world_version>=v.world_version AND NEW.admitted_world_ms<=json_extract(w.body,'$.now') AND NEW.admitted_world_ms>=r.epoch_at
 AND p.generated_count=600000 AND p.linked_old_count=0 AND t.scope_kind='all-complement' AND t.selected_count=24400000 AND t.total_admitted=25000000 AND r.first_ordinal>=s.ordinal_first AND r.last_ordinal<=s.ordinal_last
 AND NOT EXISTS(SELECT 1 FROM world63_pop_compact_review_revocation_v1 z WHERE z.campaign_id=r.campaign_id)
 AND NOT EXISTS(SELECT 1 FROM world63_pop_simulation_admission_revocation_v1 z WHERE z.approval_id=a.approval_id)
 AND NOT EXISTS(SELECT 1 FROM world63_c38_allocation_revocations z WHERE z.manifest_id=m.manifest_id)
 AND NOT EXISTS(SELECT 1 FROM society_pop_append_tranche_revocations z WHERE z.approval_id=v.approval_id OR z.tranche_id=t.tranche_id));
END;
CREATE TRIGGER world63_pop_sim_approval_no_update_v1 BEFORE UPDATE ON world63_pop_simulation_admission_approval_v1 BEGIN SELECT RAISE(ABORT,'approval immutable'); END;
CREATE TRIGGER world63_pop_sim_approval_no_delete_v1 BEFORE DELETE ON world63_pop_simulation_admission_approval_v1 BEGIN SELECT RAISE(ABORT,'approval immutable'); END;
CREATE TRIGGER world63_pop_sim_revoke_no_update_v1 BEFORE UPDATE ON world63_pop_simulation_admission_revocation_v1 BEGIN SELECT RAISE(ABORT,'revocation immutable'); END;
CREATE TRIGGER world63_pop_sim_revoke_no_delete_v1 BEFORE DELETE ON world63_pop_simulation_admission_revocation_v1 BEGIN SELECT RAISE(ABORT,'revocation immutable'); END;
CREATE TRIGGER world63_pop_sim_admission_no_update_v1 BEFORE UPDATE ON world63_pop_simulation_admission_v1 BEGIN SELECT RAISE(ABORT,'admission immutable'); END;
CREATE TRIGGER world63_pop_sim_admission_no_delete_v1 BEFORE DELETE ON world63_pop_simulation_admission_v1 BEGIN SELECT RAISE(ABORT,'admission immutable'); END;
