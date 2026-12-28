// Source-only single expired historical model queue handover. No actual rights,
// world-clock changes, or rewriting old scope/slot/outcome. Root must authorize
// the exact new approval and atomic schema migration separately.
export const expectedR862HandoverGuards=Object.freeze({slot:"21ab3af08de6be98bf9360e16808ce18bef6e68bfc4d2a533800262b3d636e91",exclusive:"c3593da0e3121770090b53e170ac63e5e7a63f830c700f674e208667e4d99fae"});
const hash=async s=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s))),v=>v.toString(16).padStart(2,'0')).join('');
const actualNow="CAST(unixepoch('subsec')*1000 AS INTEGER)";
const table="world63_pop_activity_queue_expired_handover_v1";
export const expiredHandoverFields=['old_job_id','old_scope_digest','new_job_id','new_scope_digest','state_id','receipt_id','state_hash','sequence','cursor_hash','through_world_ms','prior_activity_approval_id','world_version','processed_world_ms','clock_revision','clock_world_ms','old_expires_real_ms','new_approval_receipt','observed_real_ms'];
const ddl=`CREATE TABLE ${table}(
 old_job_id TEXT NOT NULL,new_job_id TEXT NOT NULL,old_scope_digest TEXT NOT NULL CHECK(length(old_scope_digest)=64),new_scope_digest TEXT NOT NULL CHECK(length(new_scope_digest)=64),
 state_id TEXT NOT NULL,receipt_id TEXT NOT NULL,state_hash TEXT NOT NULL CHECK(length(state_hash)=64),sequence INTEGER NOT NULL CHECK(sequence>=1),cursor_hash TEXT NOT NULL CHECK(length(cursor_hash)=64),
 through_world_ms INTEGER NOT NULL,prior_activity_approval_id TEXT NOT NULL,world_version INTEGER NOT NULL,processed_world_ms INTEGER NOT NULL,clock_revision INTEGER NOT NULL,clock_world_ms INTEGER NOT NULL,
 old_expires_real_ms INTEGER NOT NULL,new_approval_receipt TEXT NOT NULL,observed_real_ms INTEGER NOT NULL,
 PRIMARY KEY(old_job_id,state_id),UNIQUE(new_job_id,state_id),CHECK(old_job_id<>new_job_id),CHECK(observed_real_ms>=old_expires_real_ms),
 FOREIGN KEY(old_job_id,state_id) REFERENCES world63_pop_activity_queue_slot_v1(job_id,state_id),FOREIGN KEY(new_job_id) REFERENCES world63_pop_activity_queue_job_v1(job_id)
)`;
const handoverGuard=`CREATE TRIGGER ${table}_guard BEFORE INSERT ON ${table} BEGIN
 SELECT RAISE(ABORT,'expired historical queue handover not proved') WHERE NOT EXISTS(
 SELECT 1 FROM world63_pop_activity_queue_job_v1 old JOIN world63_pop_activity_queue_slot_v1 s ON s.job_id=old.job_id
 JOIN world63_pop_activity_queue_job_v1 fresh ON fresh.job_id=NEW.new_job_id
 JOIN world63_pop_activity_approval_v1 oa ON oa.activity_approval_id=old.job_id AND oa.approval_hash=old.approval_hash
 JOIN world63_pop_activity_approval_v1 na ON na.activity_approval_id=fresh.job_id AND na.approval_hash=fresh.approval_hash
 JOIN world63_pop_initial_simulation_partition_v1 i ON i.state_id=s.state_id AND i.receipt_id=s.receipt_id AND i.state_hash=s.state_hash
 JOIN world63_pop_compact_identity_review_v1 r ON r.receipt_id=i.receipt_id
 JOIN world63_pop_simulation_admission_v1 ad ON ad.receipt_id=r.receipt_id
 JOIN society_pop_append_tranche_activations v ON v.tranche_id=r.append_tranche_id AND v.epoch_id=r.epoch_id AND v.epoch_at=r.epoch_at
 JOIN world63_pop_activity_tick_v1 t ON t.state_id=s.state_id AND t.sequence=(SELECT MAX(sequence) FROM world63_pop_activity_tick_v1 WHERE state_id=s.state_id)
 JOIN json_each(json_extract(fresh.manifest_json,'$.entries')) e ON json_extract(e.value,'$.receiptId')=s.receipt_id
 WHERE old.job_id=NEW.old_job_id AND old.scope_digest=NEW.old_scope_digest AND fresh.scope_digest=NEW.new_scope_digest
 AND old.job_id<>fresh.job_id AND old.expires_real_ms=NEW.old_expires_real_ms AND ${actualNow}>=old.expires_real_ms
 AND NEW.observed_real_ms>=old.expires_real_ms AND NEW.observed_real_ms>=fresh.issued_real_ms AND NEW.observed_real_ms<fresh.expires_real_ms AND NEW.observed_real_ms BETWEEN ${actualNow}-5000 AND ${actualNow}+1000
 AND fresh.issued_real_ms>=old.expires_real_ms AND fresh.expires_real_ms>${actualNow} AND fresh.expires_real_ms-fresh.issued_real_ms<=21600000
 AND fresh.end_world_ms=old.end_world_ms AND fresh.start_world_ms<=s.through_world_ms AND s.through_world_ms<old.end_world_ms
 AND fresh.initialization_approval_id=old.initialization_approval_id AND fresh.origin_district=old.origin_district AND fresh.max_claims_hour<=old.max_claims_hour
 AND na.approval_receipt=NEW.new_approval_receipt AND na.epoch_id=oa.epoch_id AND na.epoch_at=oa.epoch_at AND na.manifest_id=oa.manifest_id AND na.source_identity_root=oa.source_identity_root AND na.allocation_hash=oa.allocation_hash AND na.base_range_plan_hash=oa.base_range_plan_hash AND na.append_tranche_id=oa.append_tranche_id
 AND s.state_id=NEW.state_id AND s.receipt_id=NEW.receipt_id AND s.state_hash=NEW.state_hash AND s.status='ready' AND s.claim_id IS NULL
 AND s.sequence=NEW.sequence AND s.cursor_hash=NEW.cursor_hash AND s.through_world_ms=NEW.through_world_ms AND s.world_version=NEW.world_version AND s.processed_world_ms=NEW.processed_world_ms AND s.clock_revision=NEW.clock_revision AND s.clock_world_ms=NEW.clock_world_ms
 AND t.sequence=s.sequence AND t.tick_hash=s.cursor_hash AND t.through_world_ms=s.through_world_ms AND t.state_hash=s.state_hash AND t.receipt_id=s.receipt_id AND t.activity_approval_id=NEW.prior_activity_approval_id
 AND NEW.prior_activity_approval_id=json_extract(fresh.manifest_json,'$.priorActivityApprovalId') AND (t.activity_approval_id=old.job_id OR (t.activity_approval_id=json_extract(old.manifest_json,'$.priorActivityApprovalId') AND t.sequence=1 AND t.through_world_ms=i.initialization_world_ms+7200000))
 AND json_extract(e.value,'$.approvalHash')=i.initialization_approval_hash AND json_extract(e.value,'$.firstOrdinal')=s.first_ordinal AND json_extract(e.value,'$.lastOrdinal')=s.last_ordinal
 AND NOT EXISTS(SELECT 1 FROM world63_pop_activity_queue_claim_v1 c LEFT JOIN world63_pop_activity_queue_claim_outcome_v1 o ON o.claim_id=c.claim_id WHERE c.job_id=old.job_id AND o.claim_id IS NULL)
 AND NOT EXISTS(SELECT 1 FROM world63_pop_activity_queue_slot_v1 x WHERE x.job_id=old.job_id AND x.status='claimed')
 AND NOT EXISTS(SELECT 1 FROM ${table} x WHERE x.new_job_id=old.job_id)
 AND NOT EXISTS(SELECT 1 FROM world63_pop_activity_revocation_v1 z WHERE z.activity_approval_id IN(old.job_id,fresh.job_id,t.activity_approval_id))
 AND NOT EXISTS(SELECT 1 FROM world63_pop_initial_simulation_revocation_v1 z WHERE z.initialization_approval_id=i.initialization_approval_id)
 AND NOT EXISTS(SELECT 1 FROM world63_pop_compact_review_revocation_v1 z WHERE z.campaign_id=r.campaign_id)
 AND NOT EXISTS(SELECT 1 FROM world63_pop_simulation_admission_revocation_v1 z WHERE z.approval_id=ad.approval_id)
 AND NOT EXISTS(SELECT 1 FROM world63_c38_allocation_revocations z WHERE z.manifest_id=r.manifest_id)
 AND NOT EXISTS(SELECT 1 FROM society_pop_append_tranche_revocations z WHERE z.tranche_id=r.append_tranche_id OR z.approval_id=v.approval_id)
 );
END`;
const noCompetingSlot=`CREATE TRIGGER world63_pop_activity_queue_expired_handover_slot_fence_v1 BEFORE INSERT ON world63_pop_activity_queue_slot_v1 BEGIN
 SELECT RAISE(ABORT,'existing unfinished queue requires exact expired handover') WHERE EXISTS(SELECT 1 FROM world63_pop_activity_queue_slot_v1 s WHERE s.state_id=NEW.state_id AND s.status IN('ready','claimed') AND s.job_id<>NEW.job_id
 AND NOT EXISTS(SELECT 1 FROM ${table} x WHERE x.old_job_id=s.job_id AND x.new_job_id=NEW.job_id AND x.state_id=s.state_id AND x.receipt_id=s.receipt_id AND x.sequence=s.sequence AND x.cursor_hash=s.cursor_hash AND x.through_world_ms=s.through_world_ms));
END`;
// A successor may split by true prior tick approval. It must share the
// old job's per-hour budget with all its sibling successor jobs.
const lineageClaimFence=`CREATE TRIGGER world63_pop_activity_queue_expired_handover_claim_fence_v1 BEFORE INSERT ON world63_pop_activity_queue_claim_v1 BEGIN
 SELECT RAISE(ABORT,'expired queue relinquished') WHERE EXISTS(SELECT 1 FROM ${table} x WHERE x.old_job_id=NEW.job_id AND x.state_id=NEW.state_id);
 SELECT RAISE(ABORT,'expired handover lineage real-hour budget exhausted') WHERE EXISTS(
 SELECT 1 FROM ${table} x JOIN world63_pop_activity_queue_job_v1 j ON j.job_id=x.old_job_id
 WHERE x.new_job_id=NEW.job_id AND x.state_id=NEW.state_id AND (
  (SELECT COUNT(*) FROM world63_pop_activity_queue_claim_v1 c WHERE c.real_hour=NEW.real_hour AND c.job_id IN(SELECT x.old_job_id UNION SELECT z.new_job_id FROM ${table} z WHERE z.old_job_id=x.old_job_id))>=j.max_claims_hour
  OR EXISTS(SELECT 1 FROM world63_pop_activity_revocation_v1 r WHERE r.activity_approval_id=x.old_job_id)
  OR NEW.real_ms<j.expires_real_ms
  OR NOT EXISTS(SELECT 1 FROM world63_pop_activity_queue_job_v1 n WHERE n.job_id=NEW.job_id AND ${actualNow}>=n.issued_real_ms AND ${actualNow}<n.expires_real_ms AND NEW.real_ms BETWEEN ${actualNow}-5000 AND ${actualNow}+1000)));
END`;
export async function prepareExpiredActivityQueueHandoverMigration({slotGuard,exclusiveGuard}={}){
 if(await hash(slotGuard)!==expectedR862HandoverGuards.slot||await hash(exclusiveGuard)!==expectedR862HandoverGuards.exclusive)throw Error('current exact historical queue guards required');
 const slotAnchor="AND pj.end_world_ms=t.through_world_ms))";
 const slotNew="AND pj.end_world_ms=t.through_world_ms) OR EXISTS(SELECT 1 FROM "+table+" x WHERE x.new_job_id=NEW.job_id AND x.state_id=NEW.state_id AND x.receipt_id=NEW.receipt_id AND x.sequence=NEW.sequence AND x.cursor_hash=NEW.cursor_hash AND x.through_world_ms=NEW.through_world_ms AND x.prior_activity_approval_id=t.activity_approval_id))";
 const exAnchor="AND s.job_id<>NEW.activity_approval_id)";
 const exNew="AND s.job_id<>NEW.activity_approval_id AND NOT EXISTS(SELECT 1 FROM "+table+" x WHERE x.old_job_id=s.job_id AND x.new_job_id=NEW.activity_approval_id AND x.state_id=s.state_id AND x.sequence=s.sequence AND x.cursor_hash=s.cursor_hash))";
 if(slotGuard.split(slotAnchor).length!==2||exclusiveGuard.split(exAnchor).length!==2)throw Error('exact anchors required');
 const slot=slotGuard.replace(slotAnchor,slotNew),exclusive=exclusiveGuard.replace(exAnchor,exNew);
 if(slot.replace(slotNew,slotAnchor)!==slotGuard||exclusive.replace(exNew,exAnchor)!==exclusiveGuard)throw Error('inverse failed');
 const immutable=['UPDATE','DELETE'].map(op=>`CREATE TRIGGER ${table}_no_${op.toLowerCase()} BEFORE ${op} ON ${table} BEGIN SELECT RAISE(ABORT,'immutable expired handover'); END`);
 return Object.freeze({candidateOnly:true,productionMigrationRequired:true,oldScopeAndHistoryImmutable:true,statementCount:10,oldGuardHashes:expectedR862HandoverGuards,newGuardHashes:{slot:await hash(slot),exclusive:await hash(exclusive)},statements:[ddl,handoverGuard,...immutable,noCompetingSlot,lineageClaimFence,'DROP TRIGGER world63_pop_activity_queue_slot_guard_v1',slot,'DROP TRIGGER world63_pop_activity_queue_exclusive_writer_v1',exclusive],rollbackBeforeAnyHandoverOnly:['DROP TRIGGER world63_pop_activity_queue_slot_guard_v1',slotGuard,'DROP TRIGGER world63_pop_activity_queue_exclusive_writer_v1',exclusiveGuard,'DROP TRIGGER world63_pop_activity_queue_expired_handover_claim_fence_v1','DROP TRIGGER world63_pop_activity_queue_expired_handover_slot_fence_v1']});
}
