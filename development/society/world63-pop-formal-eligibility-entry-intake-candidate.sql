-- Source-only candidate. One sparse dispatch reservation per independently
-- approved canonical entry-intake operation, never per eligible population.
-- Existing compact admission and existing canonical gameplay receipts remain
-- the sole identity/qualification/business authorities.
CREATE TABLE world63_pop_eligibility_entry_dispatch_v1(
 dispatch_id TEXT PRIMARY KEY CHECK(length(dispatch_id)=64),
 epoch_id TEXT NOT NULL,epoch_at INTEGER NOT NULL,ordinal INTEGER NOT NULL CHECK(ordinal BETWEEN 1 AND 25000000),
 cid TEXT NOT NULL CHECK(length(cid)=72 AND substr(cid,1,8)='npc-cid-' AND substr(cid,9) NOT GLOB '*[^0-9a-f]*'),
 generation INTEGER NOT NULL CHECK(generation=1),origin_district TEXT NOT NULL,
 compact_receipt_id TEXT NOT NULL REFERENCES world63_pop_simulation_admission_v1(receipt_id),
 identity_scope_hash TEXT NOT NULL CHECK(length(identity_scope_hash)=64),
 business_scope_hash TEXT NOT NULL CHECK(length(business_scope_hash)=64),
 entry_scope_digest TEXT NOT NULL CHECK(length(entry_scope_digest)=64),
 dispatch_approval_receipt TEXT NOT NULL CHECK(length(dispatch_approval_receipt) BETWEEN 1 AND 128),
 checked_world_version INTEGER NOT NULL CHECK(checked_world_version>=1),
 issued_real_ms INTEGER NOT NULL,reserved_real_ms INTEGER NOT NULL,expires_real_ms INTEGER NOT NULL,
 CHECK(issued_real_ms<=reserved_real_ms AND reserved_real_ms<expires_real_ms AND expires_real_ms-issued_real_ms<=1800000),
 UNIQUE(epoch_id,epoch_at,ordinal,business_scope_hash),UNIQUE(entry_scope_digest,ordinal)
);
CREATE TRIGGER world63_pop_eligibility_entry_dispatch_guard_v1 BEFORE INSERT ON world63_pop_eligibility_entry_dispatch_v1 BEGIN
 SELECT RAISE(ABORT,'eligible_entry_scope_unavailable') WHERE NOT EXISTS(
 SELECT 1 FROM world63_pop_simulation_admission_v1 a
 JOIN world63_pop_compact_identity_review_v1 r ON r.receipt_id=a.receipt_id
 JOIN world63_pop_simulation_admission_approval_v1 s ON s.approval_id=a.approval_id AND s.approval_hash=a.approval_hash AND s.origin_district=r.origin_district AND s.campaign_id=r.campaign_id AND s.campaign_hash=r.campaign_hash AND s.first_ordinal<=r.first_ordinal AND s.last_ordinal>=r.last_ordinal
 JOIN world63_pop_compact_review_campaign_v1 c ON c.campaign_id=r.campaign_id AND c.campaign_hash=r.campaign_hash AND c.origin_district=r.origin_district
 CROSS JOIN (SELECT request_id,world_ms FROM society_receipts WHERE actor='' AND command='initial-national-world' AND delta=0 AND ((request_id='national-initial-world.formal.v1' AND version=1) OR (request_id='national-initial-world.formal.v2' AND version=2)) ORDER BY version DESC LIMIT 1) e
 JOIN society_world w ON w.singleton=1 AND json_extract(w.body,'$.format')=2
 JOIN society_pop_generated_policy p ON p.epoch_id=e.request_id AND p.epoch_at=e.world_ms AND p.plan_hash=r.base_range_plan_hash
 JOIN society_pop_generated_ranges g ON g.epoch_id=p.epoch_id AND g.epoch_at=p.epoch_at AND g.origin_district=r.origin_district
 JOIN world63_c38_allocation_manifest m ON m.manifest_id=r.manifest_id AND m.epoch_id=p.epoch_id AND m.epoch_at=p.epoch_at AND m.range_plan_hash=p.plan_hash AND m.allocation_hash=r.allocation_hash AND json_extract(m.manifest_json,'$.sourceIdentityRoot')=r.source_identity_root
 JOIN society_pop_append_tranche_scope t ON t.tranche_id=r.append_tranche_id AND t.epoch_id=p.epoch_id AND t.epoch_at=p.epoch_at AND t.c38_manifest_id=m.manifest_id AND t.old_range_plan_hash=p.plan_hash AND t.old_range_hash=m.district_ranges_hash AND t.old_allocation_hash=m.allocation_hash
 JOIN society_pop_append_tranche_activations v ON v.tranche_id=t.tranche_id AND v.epoch_id=p.epoch_id AND v.epoch_at=p.epoch_at
 JOIN society_pop_append_tranche_approvals k ON k.approval_id=v.approval_id AND k.tranche_id=t.tranche_id AND k.expected_world_version=v.world_version
 WHERE a.receipt_id=NEW.compact_receipt_id AND r.identity_scope_hash=NEW.identity_scope_hash AND r.epoch_id=NEW.epoch_id AND r.epoch_at=NEW.epoch_at AND r.origin_district=NEW.origin_district
 AND NEW.ordinal BETWEEN r.first_ordinal AND r.last_ordinal AND w.version>=NEW.checked_world_version AND NEW.checked_world_version>=a.admitted_world_version
 AND w.version>=p.world_version AND w.version>=v.world_version AND p.generated_count=600000 AND p.linked_old_count=0 AND t.scope_kind='all-complement' AND t.selected_count=24400000 AND t.total_admitted=25000000
 AND EXISTS(SELECT 1 FROM json_each(g.ranges_json) j WHERE json_type(j.value,'$[0]')='integer' AND json_type(j.value,'$[1]')='integer' AND NEW.ordinal BETWEEN json_extract(j.value,'$[0]') AND json_extract(j.value,'$[1]'))
 AND NOT EXISTS(SELECT 1 FROM world63_pop_compact_review_revocation_v1 z WHERE z.campaign_id=r.campaign_id)
 AND NOT EXISTS(SELECT 1 FROM world63_pop_simulation_admission_revocation_v1 z WHERE z.approval_id=a.approval_id)
 AND NOT EXISTS(SELECT 1 FROM world63_c38_allocation_revocations z WHERE z.manifest_id=m.manifest_id)
 AND NOT EXISTS(SELECT 1 FROM society_pop_append_tranche_revocations z WHERE z.approval_id=v.approval_id OR z.tranche_id=t.tranche_id));
END;
CREATE TRIGGER world63_pop_eligibility_entry_dispatch_immutable_update_v1 BEFORE UPDATE ON world63_pop_eligibility_entry_dispatch_v1 BEGIN SELECT RAISE(ABORT,'dispatch immutable'); END;
CREATE TRIGGER world63_pop_eligibility_entry_dispatch_immutable_delete_v1 BEFORE DELETE ON world63_pop_eligibility_entry_dispatch_v1 BEGIN SELECT RAISE(ABORT,'dispatch immutable'); END;
