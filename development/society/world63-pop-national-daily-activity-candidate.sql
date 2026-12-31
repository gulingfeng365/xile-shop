-- Prospective additive internal state. No public routes or rights writer.
CREATE TABLE world63_pop_activity_approval_v1(
 activity_approval_id TEXT NOT NULL, initialization_approval_id TEXT NOT NULL, approval_receipt TEXT NOT NULL,
 policy_id TEXT NOT NULL CHECK(policy_id='formal-population-daily-activity-v1'),
 epoch_id TEXT NOT NULL, epoch_at INTEGER NOT NULL CHECK(epoch_at>0), manifest_id TEXT NOT NULL,
 source_identity_root TEXT NOT NULL, allocation_hash TEXT NOT NULL, base_range_plan_hash TEXT NOT NULL, append_tranche_id TEXT NOT NULL,
 origin_district TEXT NOT NULL, first_ordinal INTEGER NOT NULL CHECK(first_ordinal>=1), last_ordinal INTEGER NOT NULL CHECK(last_ordinal>=first_ordinal AND last_ordinal<=25000000),
 start_world_ms INTEGER NOT NULL CHECK(start_world_ms>=epoch_at), end_world_ms INTEGER NOT NULL CHECK(end_world_ms>start_world_ms),
 issued_real_ms INTEGER NOT NULL, expires_real_ms INTEGER NOT NULL CHECK(expires_real_ms>issued_real_ms AND expires_real_ms-issued_real_ms<=21600000),
 approval_hash TEXT NOT NULL UNIQUE CHECK(length(approval_hash)=64),
 PRIMARY KEY(activity_approval_id,origin_district,first_ordinal)
);
CREATE TABLE world63_pop_activity_revocation_v1(
 activity_approval_id TEXT PRIMARY KEY, revocation_receipt TEXT NOT NULL, revoked_at INTEGER NOT NULL CHECK(revoked_at>0)
);
CREATE TABLE world63_pop_activity_tick_v1(
 state_id TEXT NOT NULL REFERENCES world63_pop_initial_simulation_partition_v1(state_id), receipt_id TEXT NOT NULL REFERENCES world63_pop_simulation_admission_v1(receipt_id),
 state_hash TEXT NOT NULL CHECK(length(state_hash)=64),activity_approval_id TEXT NOT NULL, approval_hash TEXT NOT NULL REFERENCES world63_pop_activity_approval_v1(approval_hash),
 sequence INTEGER NOT NULL CHECK(sequence>=1), previous_hash TEXT NOT NULL CHECK(length(previous_hash)=64),tick_hash TEXT NOT NULL UNIQUE CHECK(length(tick_hash)=64),
 from_world_ms INTEGER NOT NULL,through_world_ms INTEGER NOT NULL CHECK(through_world_ms>from_world_ms AND through_world_ms-from_world_ms<=7200000),
 world_version INTEGER NOT NULL CHECK(world_version>=1),processed_world_ms INTEGER NOT NULL CHECK(processed_world_ms>=through_world_ms), clock_world_ms INTEGER NOT NULL CHECK(clock_world_ms>=processed_world_ms),clock_revision INTEGER NOT NULL CHECK(clock_revision>=0),approved_real_ms INTEGER NOT NULL,
 active_count INTEGER NOT NULL CHECK(active_count BETWEEN 0 AND 512),overlay_count INTEGER NOT NULL CHECK(overlay_count BETWEEN 0 AND 512),
 current_overlay_ordinals TEXT NOT NULL CHECK(json_valid(current_overlay_ordinals) AND json_type(current_overlay_ordinals)='array' AND json_array_length(current_overlay_ordinals)=overlay_count),
 overlay_digest TEXT NOT NULL CHECK(length(overlay_digest)=64),
 activity_ms_json TEXT NOT NULL CHECK(json_valid(activity_ms_json) AND json_type(activity_ms_json)='array' AND json_array_length(activity_ms_json)=7),
 current_activity_json TEXT NOT NULL CHECK(json_valid(current_activity_json) AND json_type(current_activity_json)='array' AND json_array_length(current_activity_json)=7),
 PRIMARY KEY(state_id,sequence)
);
CREATE TRIGGER world63_pop_activity_approval_guard_v1 BEFORE INSERT ON world63_pop_activity_approval_v1 BEGIN
 SELECT RAISE(ABORT,'overlapping or revoked activity approval') WHERE EXISTS(SELECT 1 FROM world63_pop_activity_revocation_v1 z WHERE z.activity_approval_id=NEW.activity_approval_id)
 OR EXISTS(SELECT 1 FROM world63_pop_activity_approval_v1 a WHERE a.activity_approval_id=NEW.activity_approval_id AND a.origin_district=NEW.origin_district AND a.first_ordinal<=NEW.last_ordinal AND a.last_ordinal>=NEW.first_ordinal);
END;
CREATE TRIGGER world63_pop_activity_guard_v1 BEFORE INSERT ON world63_pop_activity_tick_v1 BEGIN
 SELECT RAISE(ABORT,'activity authorization, world or source changed') WHERE NOT EXISTS(
 SELECT 1 FROM world63_pop_initial_simulation_partition_v1 i
 JOIN world63_pop_initial_simulation_approval_v1 ia ON ia.receipt_id=i.receipt_id AND ia.initialization_approval_id=i.initialization_approval_id AND ia.approval_hash=i.initialization_approval_hash
 JOIN world63_pop_simulation_admission_v1 ad ON ad.receipt_id=i.receipt_id
 JOIN world63_pop_compact_identity_review_v1 r ON r.receipt_id=i.receipt_id
 JOIN world63_pop_simulation_admission_approval_v1 sa ON sa.approval_id=ad.approval_id AND sa.approval_hash=ad.approval_hash AND sa.origin_district=r.origin_district AND sa.campaign_id=r.campaign_id AND sa.campaign_hash=r.campaign_hash
 JOIN world63_pop_activity_approval_v1 a ON a.activity_approval_id=NEW.activity_approval_id AND a.approval_hash=NEW.approval_hash AND a.initialization_approval_id=i.initialization_approval_id AND a.origin_district=r.origin_district AND a.epoch_id=r.epoch_id AND a.epoch_at=r.epoch_at AND a.manifest_id=r.manifest_id AND a.source_identity_root=r.source_identity_root AND a.allocation_hash=r.allocation_hash AND a.base_range_plan_hash=r.base_range_plan_hash AND a.append_tranche_id=r.append_tranche_id
 CROSS JOIN (SELECT request_id,world_ms FROM society_receipts WHERE actor='' AND command='initial-national-world' AND delta=0 AND ((request_id='national-initial-world.formal.v1' AND version=1) OR (request_id='national-initial-world.formal.v2' AND version=2)) ORDER BY version DESC LIMIT 1) e
 JOIN society_world w ON w.singleton=1
 JOIN society_pop_generated_policy p ON p.epoch_id=e.request_id AND p.epoch_at=e.world_ms AND p.plan_hash=r.base_range_plan_hash
 JOIN world63_c38_allocation_manifest m ON m.manifest_id=r.manifest_id AND m.epoch_id=p.epoch_id AND m.epoch_at=p.epoch_at AND m.range_plan_hash=p.plan_hash AND m.allocation_hash=r.allocation_hash AND json_extract(m.manifest_json,'$.sourceIdentityRoot')=r.source_identity_root
 JOIN society_pop_append_tranche_scope t ON t.tranche_id=r.append_tranche_id AND t.epoch_id=p.epoch_id AND t.epoch_at=p.epoch_at AND t.c38_manifest_id=m.manifest_id AND t.old_range_plan_hash=p.plan_hash AND t.old_range_hash=m.district_ranges_hash AND t.old_allocation_hash=m.allocation_hash
 JOIN society_pop_append_tranche_activations v ON v.tranche_id=t.tranche_id AND v.epoch_id=p.epoch_id AND v.epoch_at=p.epoch_at
 JOIN society_pop_append_tranche_approvals k ON k.approval_id=v.approval_id AND k.tranche_id=t.tranche_id AND k.expected_world_version=v.world_version
 JOIN society_pop_append_tranche_shards s ON s.tranche_id=t.tranche_id AND s.origin_district=r.origin_district
 WHERE i.state_id=NEW.state_id AND i.receipt_id=NEW.receipt_id AND i.state_hash=NEW.state_hash
 AND i.policy_id='formal-initial-synthetic-activity-baseline-v1' AND a.first_ordinal<=r.first_ordinal AND a.last_ordinal>=r.last_ordinal
 AND NEW.from_world_ms>=i.initialization_world_ms AND NEW.from_world_ms>=a.start_world_ms AND NEW.through_world_ms<=a.end_world_ms
 AND NEW.approved_real_ms>=a.issued_real_ms AND NEW.approved_real_ms<a.expires_real_ms
 AND CAST(strftime('%s','now') AS INTEGER)*1000<a.expires_real_ms
 AND e.request_id=r.epoch_id AND e.world_ms=r.epoch_at AND json_extract(w.body,'$.format')=2 AND w.version=NEW.world_version
 AND w.version>=i.initialization_world_version AND w.version>=ad.admitted_world_version AND w.version>=p.world_version AND w.version>=v.world_version
 AND json_extract(w.body,'$.now')=NEW.processed_world_ms
 AND p.generated_count=600000 AND p.linked_old_count=0 AND t.scope_kind='all-complement' AND t.selected_count=24400000 AND t.total_admitted=25000000 AND r.first_ordinal>=s.ordinal_first AND r.last_ordinal<=s.ordinal_last
 AND NOT EXISTS(SELECT 1 FROM world63_pop_initial_simulation_revocation_v1 z WHERE z.initialization_approval_id=i.initialization_approval_id)
 AND NOT EXISTS(SELECT 1 FROM world63_pop_compact_review_revocation_v1 z WHERE z.campaign_id=r.campaign_id)
 AND NOT EXISTS(SELECT 1 FROM world63_pop_simulation_admission_revocation_v1 z WHERE z.approval_id=ad.approval_id)
 AND NOT EXISTS(SELECT 1 FROM world63_c38_allocation_revocations z WHERE z.manifest_id=m.manifest_id)
 AND NOT EXISTS(SELECT 1 FROM society_pop_append_tranche_revocations z WHERE z.approval_id=v.approval_id OR z.tranche_id=t.tranche_id)
 AND NOT EXISTS(SELECT 1 FROM world63_pop_activity_revocation_v1 z WHERE z.activity_approval_id=a.activity_approval_id));
 SELECT RAISE(ABORT,'activity cursor changed') WHERE
 NEW.sequence<>COALESCE((SELECT sequence FROM world63_pop_activity_tick_v1 WHERE state_id=NEW.state_id ORDER BY sequence DESC LIMIT 1),0)+1
 OR NEW.from_world_ms<>COALESCE((SELECT through_world_ms FROM world63_pop_activity_tick_v1 WHERE state_id=NEW.state_id ORDER BY sequence DESC LIMIT 1),(SELECT initialization_world_ms FROM world63_pop_initial_simulation_partition_v1 WHERE state_id=NEW.state_id))
 OR NEW.previous_hash<>COALESCE((SELECT tick_hash FROM world63_pop_activity_tick_v1 WHERE state_id=NEW.state_id ORDER BY sequence DESC LIMIT 1),NEW.state_hash)
 OR EXISTS(SELECT 1 FROM world63_pop_activity_tick_v1 t WHERE t.state_id=NEW.state_id AND t.sequence=NEW.sequence-1 AND (t.world_version>NEW.world_version OR t.clock_revision>NEW.clock_revision));
 SELECT RAISE(ABORT,'activity canonical overlay changed') WHERE
 EXISTS(SELECT 1 FROM json_each(NEW.current_overlay_ordinals) j WHERE j.type<>'integer')
 OR NEW.overlay_count<>(SELECT COUNT(DISTINCT value) FROM json_each(NEW.current_overlay_ordinals))
 OR NEW.overlay_count<>(SELECT COUNT(*) FROM society_pop_members cm JOIN world63_pop_compact_identity_review_v1 r ON r.receipt_id=NEW.receipt_id WHERE cm.epoch_id=r.epoch_id AND cm.epoch_at=r.epoch_at AND cm.ordinal BETWEEN r.first_ordinal AND r.last_ordinal)
 OR EXISTS(SELECT 1 FROM society_pop_members cm JOIN world63_pop_compact_identity_review_v1 r ON r.receipt_id=NEW.receipt_id WHERE cm.epoch_id=r.epoch_id AND cm.epoch_at=r.epoch_at AND cm.ordinal BETWEEN r.first_ordinal AND r.last_ordinal AND cm.ordinal NOT IN(SELECT value FROM json_each(NEW.current_overlay_ordinals)));
 SELECT RAISE(ABORT,'activity population count changed') WHERE NEW.active_count<>(
 SELECT i.initialized_count-(SELECT COUNT(*) FROM society_pop_members cm WHERE cm.epoch_id=r.epoch_id AND cm.epoch_at=r.epoch_at AND cm.ordinal BETWEEN r.first_ordinal AND r.last_ordinal
 AND (((instr('0123456789abcdef',lower(substr(hex(i.initialized_bitmap),2*CAST((cm.ordinal-r.first_ordinal)/8 AS INTEGER)+CASE WHEN (cm.ordinal-r.first_ordinal)%8<4 THEN 2 ELSE 1 END,1)))-1) & (1<<((cm.ordinal-r.first_ordinal)%4)))<>0))
 FROM world63_pop_initial_simulation_partition_v1 i JOIN world63_pop_compact_identity_review_v1 r ON r.receipt_id=i.receipt_id WHERE i.state_id=NEW.state_id);
 SELECT RAISE(ABORT,'activity totals not conserved') WHERE EXISTS(SELECT 1 FROM json_each(NEW.activity_ms_json) j WHERE j.type<>'integer' OR j.value<0)
 OR EXISTS(SELECT 1 FROM json_each(NEW.current_activity_json) j WHERE j.type<>'integer' OR j.value<0)
 OR (SELECT SUM(value) FROM json_each(NEW.activity_ms_json))<>NEW.active_count*(NEW.through_world_ms-NEW.from_world_ms)
 OR (SELECT SUM(value) FROM json_each(NEW.current_activity_json))<>NEW.active_count;
END;
CREATE TRIGGER world63_pop_activity_approval_no_update_v1 BEFORE UPDATE ON world63_pop_activity_approval_v1 BEGIN SELECT RAISE(ABORT,'activity approval immutable'); END;
CREATE TRIGGER world63_pop_activity_approval_no_delete_v1 BEFORE DELETE ON world63_pop_activity_approval_v1 BEGIN SELECT RAISE(ABORT,'activity approval immutable'); END;
CREATE TRIGGER world63_pop_activity_revoke_no_update_v1 BEFORE UPDATE ON world63_pop_activity_revocation_v1 BEGIN SELECT RAISE(ABORT,'activity revocation immutable'); END;
CREATE TRIGGER world63_pop_activity_revoke_no_delete_v1 BEFORE DELETE ON world63_pop_activity_revocation_v1 BEGIN SELECT RAISE(ABORT,'activity revocation immutable'); END;
CREATE TRIGGER world63_pop_activity_tick_no_update_v1 BEFORE UPDATE ON world63_pop_activity_tick_v1 BEGIN SELECT RAISE(ABORT,'activity tick immutable'); END;
CREATE TRIGGER world63_pop_activity_tick_no_delete_v1 BEFORE DELETE ON world63_pop_activity_tick_v1 BEGIN SELECT RAISE(ABORT,'activity tick immutable'); END;
