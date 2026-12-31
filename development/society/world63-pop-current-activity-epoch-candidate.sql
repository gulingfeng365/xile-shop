-- Source-only independent current segment. Old rows, triggers and world clock are retained.
-- New DDL and a verified scoped deployment are NOT authorized by this file.
CREATE TABLE world63_pop_current_activity_epoch_v1(
 scope_id TEXT PRIMARY KEY,scope_digest TEXT NOT NULL UNIQUE CHECK(length(scope_digest)=64),scope_json TEXT NOT NULL CHECK(json_valid(scope_json)),
 signature_hex TEXT NOT NULL CHECK(length(signature_hex)=128),
 epoch_id TEXT NOT NULL,epoch_at INTEGER NOT NULL CHECK(epoch_at>0),manifest_id TEXT NOT NULL,source_identity_root TEXT NOT NULL,
 allocation_hash TEXT NOT NULL,base_range_plan_hash TEXT NOT NULL,append_tranche_id TEXT NOT NULL,
 baseline_world_version INTEGER NOT NULL CHECK(baseline_world_version>=1),baseline_world_ms INTEGER NOT NULL CHECK(baseline_world_ms>=epoch_at),
 baseline_clock_revision INTEGER NOT NULL CHECK(baseline_clock_revision>=0),baseline_clock_world_ms INTEGER NOT NULL CHECK(baseline_clock_world_ms>=baseline_world_ms AND baseline_clock_world_ms-baseline_world_ms<=300000),
 end_world_ms INTEGER NOT NULL CHECK(end_world_ms>baseline_world_ms AND end_world_ms-baseline_world_ms<=86400000),
 issued_real_ms INTEGER NOT NULL,expires_real_ms INTEGER NOT NULL CHECK(expires_real_ms>issued_real_ms AND expires_real_ms-issued_real_ms<=21600000),
 opened_real_ms INTEGER NOT NULL CHECK(opened_real_ms>=issued_real_ms AND opened_real_ms<expires_real_ms),
 approved_partition_count INTEGER NOT NULL CHECK(approved_partition_count BETWEEN 1 AND 1322),
 approved_initialized_count INTEGER NOT NULL CHECK(approved_initialized_count BETWEEN 1 AND 599999)
);
CREATE TABLE world63_pop_current_activity_revocation_v1(
 scope_id TEXT PRIMARY KEY REFERENCES world63_pop_current_activity_epoch_v1(scope_id),revocation_receipt TEXT NOT NULL,revoked_real_ms INTEGER NOT NULL CHECK(revoked_real_ms>0)
);
CREATE TRIGGER world63_pop_current_epoch_guard_v1 BEFORE INSERT ON world63_pop_current_activity_epoch_v1 BEGIN
 SELECT RAISE(ABORT,'current segment scope shape mismatch 1') WHERE COALESCE(json_extract(NEW.scope_json,'$.mode')='formal-population-current-segment-v1'
 AND json_extract(NEW.scope_json,'$.simulationOnly')=1 AND json_extract(NEW.scope_json,'$.authorizesActualActivity')=0
 AND json_extract(NEW.scope_json,'$.historicalGapPolicy')='not-simulated',0)=0;
 SELECT RAISE(ABORT,'current segment scope shape mismatch 2') WHERE COALESCE(json_extract(NEW.scope_json,'$.scopeId')=NEW.scope_id AND json_extract(NEW.scope_json,'$.scopeDigest')=NEW.scope_digest AND json_extract(NEW.scope_json,'$.signatureHex')=NEW.signature_hex
 AND json_extract(NEW.scope_json,'$.epochId')=NEW.epoch_id AND json_extract(NEW.scope_json,'$.epochAt')=NEW.epoch_at
 AND json_extract(NEW.scope_json,'$.manifestId')=NEW.manifest_id AND json_extract(NEW.scope_json,'$.sourceIdentityRoot')=NEW.source_identity_root,0)=0;
 SELECT RAISE(ABORT,'current segment scope shape mismatch 3') WHERE COALESCE(json_extract(NEW.scope_json,'$.allocationHash')=NEW.allocation_hash AND json_extract(NEW.scope_json,'$.baseRangePlanHash')=NEW.base_range_plan_hash AND json_extract(NEW.scope_json,'$.appendTrancheId')=NEW.append_tranche_id
 AND json_extract(NEW.scope_json,'$.baselineWorldVersion')=NEW.baseline_world_version AND json_extract(NEW.scope_json,'$.baselineWorldMs')=NEW.baseline_world_ms
 AND json_extract(NEW.scope_json,'$.baselineClockRevision')=NEW.baseline_clock_revision AND json_extract(NEW.scope_json,'$.baselineClockWorldMs')=NEW.baseline_clock_world_ms,0)=0;
 SELECT RAISE(ABORT,'current segment scope shape mismatch 4') WHERE COALESCE(json_extract(NEW.scope_json,'$.endWorldMs')=NEW.end_world_ms AND json_extract(NEW.scope_json,'$.issuedRealMs')=NEW.issued_real_ms AND json_extract(NEW.scope_json,'$.expiresRealMs')=NEW.expires_real_ms
 AND json_extract(NEW.scope_json,'$.approvedPartitionCount')=NEW.approved_partition_count AND json_extract(NEW.scope_json,'$.approvedInitializedCount')=NEW.approved_initialized_count
 AND json_type(NEW.scope_json,'$.entries')='array' AND json_array_length(NEW.scope_json,'$.entries')=NEW.approved_partition_count,0)=0;
 SELECT RAISE(ABORT,'current segment scope shape mismatch 5') WHERE COALESCE((SELECT SUM(json_extract(x.value,'$.initializedCount')) FROM json_each(NEW.scope_json,'$.entries') x)=NEW.approved_initialized_count
 AND (SELECT COUNT(DISTINCT json_extract(x.value,'$.stateId')) FROM json_each(NEW.scope_json,'$.entries') x)=NEW.approved_partition_count
 AND (SELECT COUNT(DISTINCT json_extract(x.value,'$.receiptId')) FROM json_each(NEW.scope_json,'$.entries') x)=NEW.approved_partition_count,0)=0;
 SELECT RAISE(ABORT,'current segment exact committed world or expiry changed') WHERE
 CAST(strftime('%s','now') AS INTEGER)*1000>=NEW.expires_real_ms OR NOT EXISTS(
 SELECT 1 FROM society_world w CROSS JOIN (SELECT request_id,world_ms FROM society_receipts WHERE actor='' AND command='initial-national-world' AND delta=0 AND ((request_id='national-initial-world.formal.v1' AND version=1) OR (request_id='national-initial-world.formal.v2' AND version=2)) ORDER BY version DESC LIMIT 1) e
 WHERE w.singleton=1 AND w.version=NEW.baseline_world_version AND json_extract(w.body,'$.format')=2 AND json_extract(w.body,'$.now')=NEW.baseline_world_ms AND e.request_id=NEW.epoch_id AND e.world_ms=NEW.epoch_at);
 -- Ordered disjoint ranges; strict JSON membership is rechecked against immutable actual initialized rows below.
 SELECT RAISE(ABORT,'current segment entries overlap or not sorted') WHERE EXISTS(
 SELECT 1 FROM (SELECT CAST(key AS INTEGER) position,json_extract(value,'$.firstOrdinal') first_ordinal,LAG(json_extract(value,'$.lastOrdinal')) OVER(ORDER BY CAST(key AS INTEGER)) previous_last FROM json_each(NEW.scope_json,'$.entries')) WHERE position>0 AND COALESCE(previous_last<first_ordinal,0)=0);
 -- An existing partition may renew only from its latest durable segment, without
 -- re-basing its cursor. Expired/revoked scopes cannot be reactivated.
 SELECT RAISE(ABORT,'overlapping active segment') WHERE EXISTS(
 SELECT 1 FROM json_each(NEW.scope_json,'$.entries') x WHERE
 EXISTS(SELECT 1 FROM world63_pop_current_activity_epoch_v1 a JOIN json_each(a.scope_json,'$.entries') y
 WHERE a.epoch_id=NEW.epoch_id AND a.epoch_at=NEW.epoch_at AND json_extract(y.value,'$.firstOrdinal')<=json_extract(x.value,'$.lastOrdinal') AND json_extract(y.value,'$.lastOrdinal')>=json_extract(x.value,'$.firstOrdinal')
 AND a.expires_real_ms>CAST(strftime('%s','now') AS INTEGER)*1000 AND NOT EXISTS(SELECT 1 FROM world63_pop_current_activity_revocation_v1 z WHERE z.scope_id=a.scope_id)));
 SELECT RAISE(ABORT,'existing segment cannot rebase') WHERE EXISTS(
 SELECT 1 FROM json_each(NEW.scope_json,'$.entries') x WHERE
(json_extract(x.value,'$.previousScopeId') IS NULL AND (
 json_extract(x.value,'$.currentSequence')<>0 OR json_extract(x.value,'$.currentHash') IS NOT NULL OR json_extract(x.value,'$.currentThroughWorldMs')<>NEW.baseline_world_ms 
 OR EXISTS(SELECT 1 FROM world63_pop_current_activity_epoch_v1 a JOIN json_each(a.scope_json,'$.entries') y WHERE json_extract(y.value,'$.stateId')=json_extract(x.value,'$.stateId')))));
 SELECT RAISE(ABORT,'renewal predecessor is not latest durable scope') WHERE EXISTS(
 SELECT 1 FROM json_each(NEW.scope_json,'$.entries') x WHERE
(json_extract(x.value,'$.previousScopeId') IS NOT NULL AND NOT EXISTS(
 SELECT 1 FROM world63_pop_current_activity_epoch_v1 a JOIN json_each(a.scope_json,'$.entries') y ON json_extract(y.value,'$.stateId')=json_extract(x.value,'$.stateId')
 WHERE a.scope_id=json_extract(x.value,'$.previousScopeId') AND a.epoch_id=NEW.epoch_id AND a.epoch_at=NEW.epoch_at 
 AND a.rowid=(SELECT MAX(b.rowid) FROM world63_pop_current_activity_epoch_v1 b JOIN json_each(b.scope_json,'$.entries') z WHERE json_extract(z.value,'$.stateId')=json_extract(x.value,'$.stateId')))));
 SELECT RAISE(ABORT,'renewal cursor is not exact durable head') WHERE EXISTS(
 SELECT 1 FROM json_each(NEW.scope_json,'$.entries') x WHERE
(json_extract(x.value,'$.previousScopeId') IS NOT NULL AND NOT EXISTS(
 SELECT 1 FROM world63_pop_current_activity_epoch_v1 a JOIN json_each(a.scope_json,'$.entries') y ON json_extract(y.value,'$.stateId')=json_extract(x.value,'$.stateId')
 WHERE a.scope_id=json_extract(x.value,'$.previousScopeId') AND a.epoch_id=NEW.epoch_id AND a.epoch_at=NEW.epoch_at 
 AND json_extract(x.value,'$.currentSequence')=COALESCE((SELECT sequence FROM world63_pop_current_activity_tick_v1 WHERE state_id=json_extract(x.value,'$.stateId') ORDER BY sequence DESC LIMIT 1),0)
 AND json_extract(x.value,'$.currentHash')=COALESCE((SELECT tick_hash FROM world63_pop_current_activity_tick_v1 WHERE state_id=json_extract(x.value,'$.stateId') ORDER BY sequence DESC LIMIT 1),json_extract(y.value,'$.currentHash'),a.scope_digest)
 AND json_extract(x.value,'$.currentThroughWorldMs')=COALESCE((SELECT through_world_ms FROM world63_pop_current_activity_tick_v1 WHERE state_id=json_extract(x.value,'$.stateId') ORDER BY sequence DESC LIMIT 1),json_extract(y.value,'$.currentThroughWorldMs'))
 )));
 SELECT RAISE(ABORT,'current segment original initialized state or review changed') WHERE EXISTS(
 SELECT 1 FROM json_each(NEW.scope_json,'$.entries') x WHERE NOT EXISTS(
 SELECT 1 FROM world63_pop_initial_simulation_partition_v1 i
 JOIN world63_pop_initial_simulation_approval_v1 ia ON ia.receipt_id=i.receipt_id AND ia.initialization_approval_id=i.initialization_approval_id AND ia.approval_hash=i.initialization_approval_hash
 JOIN world63_pop_compact_identity_review_v1 r ON r.receipt_id=i.receipt_id
 WHERE i.state_id=json_extract(x.value,'$.stateId') AND i.receipt_id=json_extract(x.value,'$.receiptId') AND i.state_hash=json_extract(x.value,'$.stateHash') AND i.initialization_approval_id=json_extract(x.value,'$.initializationApprovalId') AND i.initialization_approval_hash=json_extract(x.value,'$.initializationApprovalHash')
 AND i.policy_id='formal-initial-synthetic-activity-baseline-v1' AND i.initialized_count=json_extract(x.value,'$.initializedCount')
 AND r.origin_district=json_extract(x.value,'$.originDistrict') AND r.first_ordinal=json_extract(x.value,'$.firstOrdinal') AND r.last_ordinal=json_extract(x.value,'$.lastOrdinal') AND r.epoch_id=NEW.epoch_id AND r.epoch_at=NEW.epoch_at
 AND i.initialization_world_ms<=NEW.baseline_world_ms AND NEW.baseline_world_version>=i.initialization_world_version
 AND NOT EXISTS(SELECT 1 FROM world63_pop_initial_simulation_revocation_v1 z WHERE z.initialization_approval_id=i.initialization_approval_id)
 AND NOT EXISTS(SELECT 1 FROM world63_pop_compact_review_revocation_v1 z WHERE z.campaign_id=r.campaign_id)));
 SELECT RAISE(ABORT,'current segment original admitted receipt changed') WHERE EXISTS(
 SELECT 1 FROM json_each(NEW.scope_json,'$.entries') x WHERE NOT EXISTS(
 SELECT 1 FROM world63_pop_initial_simulation_partition_v1 i
 JOIN world63_pop_simulation_admission_v1 ad ON ad.receipt_id=i.receipt_id
 JOIN world63_pop_compact_identity_review_v1 r ON r.receipt_id=i.receipt_id
 JOIN world63_pop_simulation_admission_approval_v1 sa ON sa.approval_id=ad.approval_id AND sa.approval_hash=ad.approval_hash AND sa.origin_district=r.origin_district AND sa.campaign_id=r.campaign_id AND sa.campaign_hash=r.campaign_hash
 WHERE i.state_id=json_extract(x.value,'$.stateId') AND i.receipt_id=json_extract(x.value,'$.receiptId')
 AND NEW.baseline_world_version>=ad.admitted_world_version
 AND NOT EXISTS(SELECT 1 FROM world63_pop_simulation_admission_revocation_v1 z WHERE z.approval_id=ad.approval_id)));
 SELECT RAISE(ABORT,'current segment exact old history head changed') WHERE EXISTS(
 SELECT 1 FROM json_each(NEW.scope_json,'$.entries') x WHERE NOT EXISTS(
 SELECT 1 FROM world63_pop_initial_simulation_partition_v1 i
 JOIN world63_pop_activity_tick_v1 h ON h.state_id=i.state_id AND h.receipt_id=i.receipt_id AND h.state_hash=i.state_hash
 WHERE i.state_id=json_extract(x.value,'$.stateId') AND i.receipt_id=json_extract(x.value,'$.receiptId')
 AND h.sequence=(SELECT MAX(sequence) FROM world63_pop_activity_tick_v1 WHERE state_id=i.state_id) AND h.sequence=json_extract(x.value,'$.oldSequence') AND h.tick_hash=json_extract(x.value,'$.oldHash') AND h.through_world_ms=json_extract(x.value,'$.oldThroughWorldMs') AND h.through_world_ms<=NEW.baseline_world_ms
 AND h.world_version<=NEW.baseline_world_version AND h.processed_world_ms<=NEW.baseline_world_ms AND h.clock_revision<=NEW.baseline_clock_revision AND h.clock_world_ms<=NEW.baseline_clock_world_ms));
 SELECT RAISE(ABORT,'current segment C38/tranche owner changed') WHERE EXISTS(
 SELECT 1 FROM json_each(NEW.scope_json,'$.entries') x WHERE NOT EXISTS(
 SELECT 1 FROM world63_pop_initial_simulation_partition_v1 i
 JOIN world63_pop_compact_identity_review_v1 r ON r.receipt_id=i.receipt_id
 JOIN society_pop_generated_policy p ON p.epoch_id=NEW.epoch_id AND p.epoch_at=NEW.epoch_at AND p.plan_hash=NEW.base_range_plan_hash AND p.plan_hash=r.base_range_plan_hash
 JOIN world63_c38_allocation_manifest m ON m.manifest_id=NEW.manifest_id AND m.manifest_id=r.manifest_id AND m.epoch_id=p.epoch_id AND m.epoch_at=p.epoch_at AND m.range_plan_hash=p.plan_hash AND m.allocation_hash=NEW.allocation_hash AND m.allocation_hash=r.allocation_hash AND json_extract(m.manifest_json,'$.sourceIdentityRoot')=NEW.source_identity_root AND r.source_identity_root=NEW.source_identity_root
 JOIN society_pop_append_tranche_scope t ON t.tranche_id=NEW.append_tranche_id AND t.tranche_id=r.append_tranche_id AND t.epoch_id=p.epoch_id AND t.epoch_at=p.epoch_at AND t.c38_manifest_id=m.manifest_id AND t.old_range_plan_hash=p.plan_hash AND t.old_range_hash=m.district_ranges_hash AND t.old_allocation_hash=m.allocation_hash
 JOIN society_pop_append_tranche_activations v ON v.tranche_id=t.tranche_id AND v.epoch_id=p.epoch_id AND v.epoch_at=p.epoch_at
 JOIN society_pop_append_tranche_approvals k ON k.approval_id=v.approval_id AND k.tranche_id=t.tranche_id AND k.expected_world_version=v.world_version
 JOIN society_pop_append_tranche_shards s ON s.tranche_id=t.tranche_id AND s.origin_district=r.origin_district
 WHERE i.state_id=json_extract(x.value,'$.stateId') AND i.receipt_id=json_extract(x.value,'$.receiptId')
 AND NEW.baseline_world_version>=p.world_version AND NEW.baseline_world_version>=v.world_version
 AND p.generated_count=600000 AND p.linked_old_count=0 AND t.scope_kind='all-complement' AND t.selected_count=24400000 AND t.total_admitted=25000000 AND r.first_ordinal>=s.ordinal_first AND r.last_ordinal<=s.ordinal_last
 AND NOT EXISTS(SELECT 1 FROM world63_c38_allocation_revocations z WHERE z.manifest_id=m.manifest_id)
 AND NOT EXISTS(SELECT 1 FROM society_pop_append_tranche_revocations z WHERE z.approval_id=v.approval_id OR z.tranche_id=t.tranche_id)));
 SELECT RAISE(ABORT,'current segment old queue or authority changed') WHERE EXISTS(
 SELECT 1 FROM json_each(NEW.scope_json,'$.entries') x WHERE NOT EXISTS(
 SELECT 1 FROM world63_pop_initial_simulation_partition_v1 i
 JOIN world63_pop_compact_identity_review_v1 r ON r.receipt_id=i.receipt_id
 WHERE i.state_id=json_extract(x.value,'$.stateId') AND i.receipt_id=json_extract(x.value,'$.receiptId')
 AND NOT EXISTS(SELECT 1 FROM world63_pop_activity_queue_slot_v1 z WHERE z.state_id=i.state_id AND z.status='claimed')
 AND NOT EXISTS(SELECT 1 FROM world63_pop_activity_queue_slot_v1 z JOIN world63_pop_activity_queue_job_v1 j ON j.job_id=z.job_id WHERE z.state_id=i.state_id AND j.expires_real_ms>CAST(strftime('%s','now') AS INTEGER)*1000)
 AND NOT EXISTS(SELECT 1 FROM world63_pop_activity_approval_v1 z WHERE z.epoch_id=r.epoch_id AND z.epoch_at=r.epoch_at AND z.origin_district=r.origin_district AND z.first_ordinal<=r.last_ordinal AND z.last_ordinal>=r.first_ordinal AND z.expires_real_ms>CAST(strftime('%s','now') AS INTEGER)*1000 AND NOT EXISTS(SELECT 1 FROM world63_pop_activity_revocation_v1 q WHERE q.activity_approval_id=z.activity_approval_id))));
END;
-- Old writer retains every original guard; prevent later overlap with a new durable segment.
-- Even scope expiry/revocation does not reopen the old gap.
CREATE TRIGGER world63_pop_current_epoch_old_tick_fence_v1 BEFORE INSERT ON world63_pop_activity_tick_v1 BEGIN
 SELECT RAISE(ABORT,'historical writer cannot advance current segment state') WHERE EXISTS(
 SELECT 1 FROM world63_pop_current_activity_epoch_v1 a JOIN json_each(a.scope_json,'$.entries') x WHERE json_extract(x.value,'$.stateId')=NEW.state_id);
END;
CREATE TABLE world63_pop_current_activity_tick_v1(
 state_id TEXT NOT NULL REFERENCES world63_pop_initial_simulation_partition_v1(state_id), receipt_id TEXT NOT NULL REFERENCES world63_pop_simulation_admission_v1(receipt_id),
 state_hash TEXT NOT NULL CHECK(length(state_hash)=64),activity_approval_id TEXT NOT NULL, approval_hash TEXT NOT NULL REFERENCES world63_pop_current_activity_epoch_v1(scope_digest),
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
CREATE TRIGGER world63_pop_current_activity_tick_guard_v1 BEFORE INSERT ON world63_pop_current_activity_tick_v1 BEGIN
 SELECT RAISE(ABORT,'activity original identity or admission revoked') WHERE NOT EXISTS(
 SELECT 1 FROM world63_pop_initial_simulation_partition_v1 i
 JOIN world63_pop_initial_simulation_approval_v1 ia ON ia.receipt_id=i.receipt_id AND ia.initialization_approval_id=i.initialization_approval_id AND ia.approval_hash=i.initialization_approval_hash
 JOIN world63_pop_simulation_admission_v1 ad ON ad.receipt_id=i.receipt_id
 JOIN world63_pop_compact_identity_review_v1 r ON r.receipt_id=i.receipt_id
 JOIN world63_pop_simulation_admission_approval_v1 sa ON sa.approval_id=ad.approval_id AND sa.approval_hash=ad.approval_hash AND sa.origin_district=r.origin_district AND sa.campaign_id=r.campaign_id AND sa.campaign_hash=r.campaign_hash
 WHERE i.state_id=NEW.state_id AND i.receipt_id=NEW.receipt_id AND i.state_hash=NEW.state_hash
 AND i.policy_id='formal-initial-synthetic-activity-baseline-v1' 
 AND NOT EXISTS(SELECT 1 FROM world63_pop_initial_simulation_revocation_v1 z WHERE z.initialization_approval_id=i.initialization_approval_id)
 AND NOT EXISTS(SELECT 1 FROM world63_pop_compact_review_revocation_v1 z WHERE z.campaign_id=r.campaign_id)
 AND NOT EXISTS(SELECT 1 FROM world63_pop_simulation_admission_revocation_v1 z WHERE z.approval_id=ad.approval_id));
 SELECT RAISE(ABORT,'activity current signed scope or old head changed') WHERE NOT EXISTS(
 SELECT 1 FROM world63_pop_initial_simulation_partition_v1 i
 JOIN world63_pop_compact_identity_review_v1 r ON r.receipt_id=i.receipt_id
 JOIN world63_pop_current_activity_epoch_v1 a ON a.scope_id=NEW.activity_approval_id AND a.scope_digest=NEW.approval_hash AND a.epoch_id=r.epoch_id AND a.epoch_at=r.epoch_at AND a.manifest_id=r.manifest_id AND a.source_identity_root=r.source_identity_root AND a.allocation_hash=r.allocation_hash AND a.base_range_plan_hash=r.base_range_plan_hash AND a.append_tranche_id=r.append_tranche_id
 JOIN json_each(a.scope_json,'$.entries') x ON json_extract(x.value,'$.stateId')=i.state_id AND json_extract(x.value,'$.receiptId')=i.receipt_id AND json_extract(x.value,'$.stateHash')=i.state_hash AND json_extract(x.value,'$.initializationApprovalId')=i.initialization_approval_id AND json_extract(x.value,'$.initializationApprovalHash')=i.initialization_approval_hash AND json_extract(x.value,'$.originDistrict')=r.origin_district AND json_extract(x.value,'$.firstOrdinal')=r.first_ordinal AND json_extract(x.value,'$.lastOrdinal')=r.last_ordinal AND json_extract(x.value,'$.initializedCount')=i.initialized_count
 WHERE i.state_id=NEW.state_id AND i.receipt_id=NEW.receipt_id AND i.state_hash=NEW.state_hash
 AND NEW.from_world_ms>=i.initialization_world_ms AND NEW.from_world_ms>=json_extract(x.value,'$.currentThroughWorldMs') AND NEW.through_world_ms<=a.end_world_ms
 AND NEW.approved_real_ms>=a.issued_real_ms AND NEW.approved_real_ms<a.expires_real_ms
 AND CAST(strftime('%s','now') AS INTEGER)*1000<a.expires_real_ms
 AND NOT EXISTS(SELECT 1 FROM world63_pop_current_activity_revocation_v1 z WHERE z.scope_id=a.scope_id)
 AND NEW.world_version>=a.baseline_world_version AND NEW.clock_revision>=a.baseline_clock_revision AND NEW.clock_world_ms>=a.baseline_clock_world_ms AND NEW.clock_world_ms-NEW.processed_world_ms<=300000
 AND EXISTS(SELECT 1 FROM world63_pop_activity_tick_v1 h WHERE h.state_id=i.state_id AND h.receipt_id=i.receipt_id AND h.state_hash=i.state_hash AND h.sequence=(SELECT MAX(sequence) FROM world63_pop_activity_tick_v1 WHERE state_id=i.state_id) AND h.sequence=json_extract(x.value,'$.oldSequence') AND h.tick_hash=json_extract(x.value,'$.oldHash') AND h.through_world_ms=json_extract(x.value,'$.oldThroughWorldMs') AND h.through_world_ms<=a.baseline_world_ms));
 SELECT RAISE(ABORT,'activity actual world head changed') WHERE NOT EXISTS(
 SELECT 1 FROM world63_pop_initial_simulation_partition_v1 i
 JOIN world63_pop_simulation_admission_v1 ad ON ad.receipt_id=i.receipt_id
 JOIN world63_pop_compact_identity_review_v1 r ON r.receipt_id=i.receipt_id
 CROSS JOIN (SELECT request_id,world_ms FROM society_receipts WHERE actor='' AND command='initial-national-world' AND delta=0 AND ((request_id='national-initial-world.formal.v1' AND version=1) OR (request_id='national-initial-world.formal.v2' AND version=2)) ORDER BY version DESC LIMIT 1) e
 JOIN society_world w ON w.singleton=1
 WHERE i.state_id=NEW.state_id AND i.receipt_id=NEW.receipt_id AND i.state_hash=NEW.state_hash
 AND e.request_id=r.epoch_id AND e.world_ms=r.epoch_at AND json_extract(w.body,'$.format')=2 AND w.version=NEW.world_version
 AND w.version>=i.initialization_world_version AND w.version>=ad.admitted_world_version
 AND json_extract(w.body,'$.now')=NEW.processed_world_ms);
 SELECT RAISE(ABORT,'activity C38/tranche owner changed') WHERE NOT EXISTS(
 SELECT 1 FROM world63_pop_initial_simulation_partition_v1 i
 JOIN world63_pop_compact_identity_review_v1 r ON r.receipt_id=i.receipt_id
 JOIN society_pop_generated_policy p ON p.epoch_id=r.epoch_id AND p.epoch_at=r.epoch_at AND p.plan_hash=r.base_range_plan_hash
 JOIN world63_c38_allocation_manifest m ON m.manifest_id=r.manifest_id AND m.epoch_id=p.epoch_id AND m.epoch_at=p.epoch_at AND m.range_plan_hash=p.plan_hash AND m.allocation_hash=r.allocation_hash AND json_extract(m.manifest_json,'$.sourceIdentityRoot')=r.source_identity_root
 JOIN society_pop_append_tranche_scope t ON t.tranche_id=r.append_tranche_id AND t.epoch_id=p.epoch_id AND t.epoch_at=p.epoch_at AND t.c38_manifest_id=m.manifest_id AND t.old_range_plan_hash=p.plan_hash AND t.old_range_hash=m.district_ranges_hash AND t.old_allocation_hash=m.allocation_hash
 JOIN society_pop_append_tranche_activations v ON v.tranche_id=t.tranche_id AND v.epoch_id=p.epoch_id AND v.epoch_at=p.epoch_at
 JOIN society_pop_append_tranche_approvals k ON k.approval_id=v.approval_id AND k.tranche_id=t.tranche_id AND k.expected_world_version=v.world_version
 JOIN society_pop_append_tranche_shards s ON s.tranche_id=t.tranche_id AND s.origin_district=r.origin_district
 WHERE i.state_id=NEW.state_id AND i.receipt_id=NEW.receipt_id AND i.state_hash=NEW.state_hash
 AND NEW.world_version>=p.world_version AND NEW.world_version>=v.world_version
 AND p.generated_count=600000 AND p.linked_old_count=0 AND t.scope_kind='all-complement' AND t.selected_count=24400000 AND t.total_admitted=25000000 AND r.first_ordinal>=s.ordinal_first AND r.last_ordinal<=s.ordinal_last
 AND NOT EXISTS(SELECT 1 FROM world63_c38_allocation_revocations z WHERE z.manifest_id=m.manifest_id)
 AND NOT EXISTS(SELECT 1 FROM society_pop_append_tranche_revocations z WHERE z.approval_id=v.approval_id OR z.tranche_id=t.tranche_id));
 SELECT RAISE(ABORT,'activity old queue or authority changed') WHERE NOT EXISTS(
 SELECT 1 FROM world63_pop_initial_simulation_partition_v1 i
 JOIN world63_pop_compact_identity_review_v1 r ON r.receipt_id=i.receipt_id
 WHERE i.state_id=NEW.state_id AND i.receipt_id=NEW.receipt_id AND i.state_hash=NEW.state_hash
 AND NOT EXISTS(SELECT 1 FROM world63_pop_activity_queue_slot_v1 z WHERE z.state_id=i.state_id AND z.status='claimed')
 AND NOT EXISTS(SELECT 1 FROM world63_pop_activity_queue_slot_v1 z JOIN world63_pop_activity_queue_job_v1 j ON j.job_id=z.job_id WHERE z.state_id=i.state_id AND j.expires_real_ms>CAST(strftime('%s','now') AS INTEGER)*1000)
 AND NOT EXISTS(SELECT 1 FROM world63_pop_activity_approval_v1 z WHERE z.epoch_id=r.epoch_id AND z.epoch_at=r.epoch_at AND z.origin_district=r.origin_district AND z.first_ordinal<=r.last_ordinal AND z.last_ordinal>=r.first_ordinal AND z.expires_real_ms>CAST(strftime('%s','now') AS INTEGER)*1000 AND NOT EXISTS(SELECT 1 FROM world63_pop_activity_revocation_v1 q WHERE q.activity_approval_id=z.activity_approval_id)));
 SELECT RAISE(ABORT,'activity cursor changed') WHERE
 NEW.sequence<>COALESCE((SELECT sequence FROM world63_pop_current_activity_tick_v1 WHERE state_id=NEW.state_id ORDER BY sequence DESC LIMIT 1),0)+1
 OR NEW.from_world_ms<>COALESCE((SELECT through_world_ms FROM world63_pop_current_activity_tick_v1 WHERE state_id=NEW.state_id ORDER BY sequence DESC LIMIT 1),(SELECT json_extract(x.value,'$.currentThroughWorldMs') FROM world63_pop_current_activity_epoch_v1 a JOIN json_each(a.scope_json,'$.entries') x WHERE a.scope_id=NEW.activity_approval_id AND json_extract(x.value,'$.stateId')=NEW.state_id))
 OR NEW.previous_hash<>COALESCE((SELECT tick_hash FROM world63_pop_current_activity_tick_v1 WHERE state_id=NEW.state_id ORDER BY sequence DESC LIMIT 1),(SELECT COALESCE(json_extract(x.value,'$.currentHash'),NEW.approval_hash) FROM world63_pop_current_activity_epoch_v1 a JOIN json_each(a.scope_json,'$.entries') x WHERE a.scope_id=NEW.activity_approval_id AND json_extract(x.value,'$.stateId')=NEW.state_id))
 OR EXISTS(SELECT 1 FROM world63_pop_current_activity_tick_v1 t WHERE t.state_id=NEW.state_id AND t.sequence=NEW.sequence-1 AND (t.world_version>NEW.world_version OR t.clock_revision>NEW.clock_revision OR t.processed_world_ms>NEW.processed_world_ms OR t.clock_world_ms>NEW.clock_world_ms));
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
CREATE TRIGGER world63_pop_current_epoch_no_update_v1 BEFORE UPDATE ON world63_pop_current_activity_epoch_v1 BEGIN SELECT RAISE(ABORT,'current segment baseline immutable'); END;
CREATE TRIGGER world63_pop_current_epoch_no_delete_v1 BEFORE DELETE ON world63_pop_current_activity_epoch_v1 BEGIN SELECT RAISE(ABORT,'current segment baseline immutable'); END;
CREATE TRIGGER world63_pop_current_activity_revoke_no_update_v1 BEFORE UPDATE ON world63_pop_current_activity_revocation_v1 BEGIN SELECT RAISE(ABORT,'current segment revocation immutable'); END;
CREATE TRIGGER world63_pop_current_activity_revoke_no_delete_v1 BEFORE DELETE ON world63_pop_current_activity_revocation_v1 BEGIN SELECT RAISE(ABORT,'current segment revocation immutable'); END;
CREATE TRIGGER world63_pop_current_activity_tick_no_update_v1 BEFORE UPDATE ON world63_pop_current_activity_tick_v1 BEGIN SELECT RAISE(ABORT,'current segment tick immutable'); END;
CREATE TRIGGER world63_pop_current_activity_tick_no_delete_v1 BEFORE DELETE ON world63_pop_current_activity_tick_v1 BEGIN SELECT RAISE(ABORT,'current segment tick immutable'); END;
