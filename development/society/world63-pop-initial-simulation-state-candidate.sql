-- Additive prospective schema. No existing game facts or production writes.
CREATE TABLE world63_pop_initial_simulation_approval_v1(
 initialization_approval_id TEXT NOT NULL CHECK(length(initialization_approval_id) BETWEEN 1 AND 128),
 receipt_id TEXT NOT NULL REFERENCES world63_pop_simulation_admission_v1(receipt_id),
 approval_receipt TEXT NOT NULL CHECK(length(approval_receipt) BETWEEN 1 AND 128),
 policy_id TEXT NOT NULL CHECK(policy_id='formal-initial-synthetic-activity-baseline-v1'),
 target_kind TEXT NOT NULL CHECK(target_kind IN ('canonical-first-600k','explicit-approved-national-range')),
 selection_bitmap BLOB NOT NULL CHECK(typeof(selection_bitmap)='blob' AND length(selection_bitmap) BETWEEN 1 AND 64),
 selected_count INTEGER NOT NULL CHECK(selected_count BETWEEN 1 AND 512),
 approval_hash TEXT NOT NULL UNIQUE CHECK(length(approval_hash)=64),
 PRIMARY KEY(initialization_approval_id,receipt_id)
);
CREATE TABLE world63_pop_initial_simulation_revocation_v1(
 initialization_approval_id TEXT PRIMARY KEY,
 revocation_receipt TEXT NOT NULL CHECK(length(revocation_receipt) BETWEEN 1 AND 128),
 revoked_at INTEGER NOT NULL CHECK(revoked_at>0)
);
CREATE TABLE world63_pop_initial_simulation_partition_v1(
 state_id TEXT PRIMARY KEY CHECK(length(state_id)=64),
 receipt_id TEXT NOT NULL UNIQUE REFERENCES world63_pop_simulation_admission_v1(receipt_id),
 initialization_approval_id TEXT NOT NULL,
 initialization_approval_hash TEXT NOT NULL CHECK(length(initialization_approval_hash)=64),
 policy_id TEXT NOT NULL CHECK(policy_id='formal-initial-synthetic-activity-baseline-v1'),
 source_digest TEXT NOT NULL CHECK(length(source_digest)=64),
 state_hash TEXT NOT NULL UNIQUE CHECK(length(state_hash)=64),
 observed_world_version INTEGER NOT NULL CHECK(observed_world_version>=1),
 observed_world_ms INTEGER NOT NULL CHECK(observed_world_ms>=1),
 initialization_world_version INTEGER NOT NULL CHECK(initialization_world_version>=1),
 initialization_world_ms INTEGER NOT NULL CHECK(initialization_world_ms>=1),
 initialized_bitmap BLOB NOT NULL CHECK(typeof(initialized_bitmap)='blob' AND length(initialized_bitmap) BETWEEN 1 AND 64),
 adult_bitmap BLOB NOT NULL CHECK(typeof(adult_bitmap)='blob' AND length(adult_bitmap)=length(initialized_bitmap)),
 reserved_overlay_bitmap BLOB NOT NULL CHECK(typeof(reserved_overlay_bitmap)='blob' AND length(reserved_overlay_bitmap)=length(initialized_bitmap)),
 initialized_count INTEGER NOT NULL CHECK(initialized_count BETWEEN 0 AND 512),
 adult_count INTEGER NOT NULL CHECK(adult_count BETWEEN 0 AND initialized_count),
 reserved_count INTEGER NOT NULL CHECK(reserved_count BETWEEN 0 AND 512),
 FOREIGN KEY(initialization_approval_id,receipt_id) REFERENCES world63_pop_initial_simulation_approval_v1(initialization_approval_id,receipt_id)
);
CREATE TRIGGER world63_pop_initial_simulation_approval_guard_v1 BEFORE INSERT ON world63_pop_initial_simulation_approval_v1 BEGIN
 SELECT RAISE(ABORT,'initialization requires active formal admission') WHERE NOT EXISTS(
 SELECT 1 FROM world63_pop_simulation_admission_v1 a
 JOIN world63_pop_compact_identity_review_v1 r ON r.receipt_id=a.receipt_id
 JOIN world63_pop_simulation_admission_approval_v1 p ON p.approval_id=a.approval_id AND p.approval_hash=a.approval_hash AND p.origin_district=r.origin_district
 WHERE a.receipt_id=NEW.receipt_id AND NEW.selected_count<=r.reviewed_count AND length(NEW.selection_bitmap)=length(r.reviewed_bitmap)
 AND NOT EXISTS(SELECT 1 FROM world63_pop_compact_review_revocation_v1 z WHERE z.campaign_id=r.campaign_id)
 AND NOT EXISTS(SELECT 1 FROM world63_pop_simulation_admission_revocation_v1 z WHERE z.approval_id=a.approval_id)
 AND NOT EXISTS(SELECT 1 FROM world63_pop_initial_simulation_revocation_v1 z WHERE z.initialization_approval_id=NEW.initialization_approval_id));
END;
CREATE TRIGGER world63_pop_initial_simulation_partition_guard_v1 BEFORE INSERT ON world63_pop_initial_simulation_partition_v1 BEGIN
 SELECT RAISE(ABORT,'initialization scope or world changed') WHERE NOT EXISTS(
 SELECT 1 FROM world63_pop_initial_simulation_approval_v1 i
 JOIN world63_pop_simulation_admission_v1 a ON a.receipt_id=i.receipt_id
 JOIN world63_pop_compact_identity_review_v1 r ON r.receipt_id=i.receipt_id
 JOIN world63_pop_simulation_admission_approval_v1 sa ON sa.approval_id=a.approval_id AND sa.approval_hash=a.approval_hash AND sa.origin_district=r.origin_district
 CROSS JOIN (SELECT request_id,world_ms FROM society_receipts WHERE actor='' AND command='initial-national-world' AND delta=0 AND ((request_id='national-initial-world.formal.v1' AND version=1) OR (request_id='national-initial-world.formal.v2' AND version=2)) ORDER BY version DESC LIMIT 1) e
 JOIN society_world w ON w.singleton=1
 JOIN society_pop_generated_policy p ON p.epoch_id=e.request_id AND p.epoch_at=e.world_ms AND p.plan_hash=r.base_range_plan_hash
 JOIN world63_c38_allocation_manifest m ON m.manifest_id=r.manifest_id AND m.epoch_id=p.epoch_id AND m.epoch_at=p.epoch_at AND m.range_plan_hash=p.plan_hash AND m.allocation_hash=r.allocation_hash AND json_extract(m.manifest_json,'$.sourceIdentityRoot')=r.source_identity_root
 JOIN society_pop_append_tranche_scope t ON t.tranche_id=r.append_tranche_id AND t.epoch_id=p.epoch_id AND t.epoch_at=p.epoch_at AND t.c38_manifest_id=m.manifest_id AND t.old_range_plan_hash=p.plan_hash AND t.old_range_hash=m.district_ranges_hash AND t.old_allocation_hash=m.allocation_hash
 JOIN society_pop_append_tranche_activations v ON v.tranche_id=t.tranche_id AND v.epoch_id=p.epoch_id AND v.epoch_at=p.epoch_at
 JOIN society_pop_append_tranche_approvals k ON k.approval_id=v.approval_id AND k.tranche_id=t.tranche_id AND k.expected_world_version=v.world_version
 JOIN society_pop_append_tranche_shards s ON s.tranche_id=t.tranche_id AND s.origin_district=r.origin_district
 WHERE i.receipt_id=NEW.receipt_id AND i.initialization_approval_id=NEW.initialization_approval_id AND i.approval_hash=NEW.initialization_approval_hash AND i.policy_id=NEW.policy_id
 AND length(NEW.initialized_bitmap)=length(i.selection_bitmap) AND NEW.initialized_count+NEW.reserved_count=i.selected_count
 AND e.request_id=r.epoch_id AND e.world_ms=r.epoch_at AND json_extract(w.body,'$.format')=2
 AND w.version=NEW.initialization_world_version AND w.version>=NEW.observed_world_version AND w.version>=a.admitted_world_version AND w.version>=p.world_version AND w.version>=v.world_version
 AND json_extract(w.body,'$.now')=NEW.initialization_world_ms AND NEW.initialization_world_ms>=r.epoch_at AND NEW.observed_world_ms>=NEW.initialization_world_ms AND NEW.observed_world_ms>=r.observed_world_ms
 AND p.generated_count=600000 AND p.linked_old_count=0 AND t.scope_kind='all-complement' AND t.selected_count=24400000 AND t.total_admitted=25000000 AND r.first_ordinal>=s.ordinal_first AND r.last_ordinal<=s.ordinal_last
 AND NOT EXISTS(SELECT 1 FROM world63_pop_initial_simulation_revocation_v1 z WHERE z.initialization_approval_id=i.initialization_approval_id)
 AND NOT EXISTS(SELECT 1 FROM world63_pop_compact_review_revocation_v1 z WHERE z.campaign_id=r.campaign_id)
 AND NOT EXISTS(SELECT 1 FROM world63_pop_simulation_admission_revocation_v1 z WHERE z.approval_id=a.approval_id)
 AND NOT EXISTS(SELECT 1 FROM world63_c38_allocation_revocations z WHERE z.manifest_id=m.manifest_id)
 AND NOT EXISTS(SELECT 1 FROM society_pop_append_tranche_revocations z WHERE z.approval_id=v.approval_id OR z.tranche_id=t.tranche_id));
 -- Atomic materialization race: an initialized ordinal cannot already have
 -- a canonical member. It must instead appear in the reserved-overlay bitmap.
 -- Hex nibble decoding (little-endian byte bit indexing); all readers also
 -- validate complete bitmasks, counts, overlap and canonical digest.
 SELECT RAISE(ABORT,'canonical overlay changed') WHERE EXISTS(
 SELECT 1 FROM society_pop_members cm JOIN world63_pop_compact_identity_review_v1 r ON r.receipt_id=NEW.receipt_id
 WHERE cm.epoch_id=r.epoch_id AND cm.epoch_at=r.epoch_at AND cm.ordinal BETWEEN r.first_ordinal AND r.last_ordinal
 AND (((instr('0123456789abcdef',lower(substr(hex(NEW.initialized_bitmap),2*CAST((cm.ordinal-r.first_ordinal)/8 AS INTEGER)+CASE WHEN (cm.ordinal-r.first_ordinal)%8<4 THEN 2 ELSE 1 END,1)))-1) & (1<<((cm.ordinal-r.first_ordinal)%4)))<>0));
END;
CREATE TRIGGER world63_pop_initial_simulation_approval_no_update_v1 BEFORE UPDATE ON world63_pop_initial_simulation_approval_v1 BEGIN SELECT RAISE(ABORT,'initialization approval immutable'); END;
CREATE TRIGGER world63_pop_initial_simulation_approval_no_delete_v1 BEFORE DELETE ON world63_pop_initial_simulation_approval_v1 BEGIN SELECT RAISE(ABORT,'initialization approval immutable'); END;
CREATE TRIGGER world63_pop_initial_simulation_revoke_no_update_v1 BEFORE UPDATE ON world63_pop_initial_simulation_revocation_v1 BEGIN SELECT RAISE(ABORT,'initialization revocation immutable'); END;
CREATE TRIGGER world63_pop_initial_simulation_revoke_no_delete_v1 BEFORE DELETE ON world63_pop_initial_simulation_revocation_v1 BEGIN SELECT RAISE(ABORT,'initialization revocation immutable'); END;
CREATE TRIGGER world63_pop_initial_simulation_partition_no_update_v1 BEFORE UPDATE ON world63_pop_initial_simulation_partition_v1 BEGIN SELECT RAISE(ABORT,'simulation initialization immutable'); END;
CREATE TRIGGER world63_pop_initial_simulation_partition_no_delete_v1 BEFORE DELETE ON world63_pop_initial_simulation_partition_v1 BEGIN SELECT RAISE(ABORT,'simulation initialization immutable'); END;
