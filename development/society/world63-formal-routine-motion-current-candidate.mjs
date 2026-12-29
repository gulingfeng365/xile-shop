// Source-only additive candidate; never apply to a deployed DB from this module.
// Preserve original legacy owner core, add a different explicitly approved grant
// binding for current model activity. A signed model scope does NOT grant motion.
import {prepareFormalRoutineMotionMigration} from './world63-formal-routine-motion-candidate.mjs';
const binding='world63_formal_routine_motion_current_scope_v1';
const currentProof=`EXISTS(SELECT 1 FROM world63_formal_routine_step_intent_v1 k
 JOIN world63_formal_routine_motion_grant_v1 g ON g.grant_id=k.grant_id
 JOIN ${binding} b ON b.grant_id=g.grant_id AND b.state_id=g.state_id AND b.activity_receipt=g.activity_receipt
 JOIN world63_pop_current_activity_epoch_v1 ap ON ap.scope_id=b.scope_id AND ap.scope_digest=b.scope_digest
 JOIN world63_pop_current_activity_tick_v1 t ON t.state_id=k.state_id AND t.tick_hash=k.tick_hash AND t.receipt_id=k.activity_receipt AND t.activity_approval_id=ap.scope_id AND t.approval_hash=ap.scope_digest
 JOIN world63_pop_initial_simulation_partition_v1 i ON i.state_id=t.state_id AND i.receipt_id=t.receipt_id AND i.state_hash=t.state_hash
 JOIN world63_pop_compact_identity_review_v1 r ON r.receipt_id=i.receipt_id
 JOIN world63_pop_simulation_admission_v1 ad ON ad.receipt_id=r.receipt_id
 JOIN world63_c38_allocation_manifest m ON m.manifest_id=r.manifest_id AND m.epoch_id=r.epoch_id AND m.epoch_at=r.epoch_at
 JOIN society_pop_append_tranche_activations v ON v.tranche_id=r.append_tranche_id AND v.epoch_id=r.epoch_id AND v.epoch_at=r.epoch_at
 WHERE k.request_id=NEW.request_id AND g.ordinal BETWEEN r.first_ordinal AND r.last_ordinal AND (ap.epoch_id,ap.epoch_at)=(r.epoch_id,r.epoch_at)
 AND (r.epoch_id,r.epoch_at)=(g.epoch_id,g.epoch_at) AND ap.manifest_id=r.manifest_id AND ap.append_tranche_id=r.append_tranche_id
 AND ap.issued_real_ms<=NEW.real_ms AND NEW.real_ms<ap.expires_real_ms AND CAST(strftime('%s','now') AS INTEGER)*1000<ap.expires_real_ms
 AND ap.opened_real_ms>=ap.issued_real_ms AND ap.opened_real_ms<ap.expires_real_ms AND t.approved_real_ms>=ap.opened_real_ms AND t.approved_real_ms<ap.expires_real_ms
 AND t.world_version=NEW.world_version AND t.processed_world_ms=NEW.world_ms AND t.through_world_ms=NEW.world_ms AND NEW.world_ms BETWEEN ap.baseline_world_ms AND ap.end_world_ms
 AND t.sequence=(SELECT MAX(z.sequence) FROM world63_pop_current_activity_tick_v1 z WHERE z.state_id=t.state_id)
 AND EXISTS(SELECT 1 FROM json_each(ap.scope_json,'$.entries') x WHERE json_extract(x.value,'$.stateId')=i.state_id AND json_extract(x.value,'$.receiptId')=i.receipt_id AND json_extract(x.value,'$.stateHash')=i.state_hash AND json_extract(x.value,'$.initializationApprovalId')=i.initialization_approval_id AND json_extract(x.value,'$.originDistrict')=r.origin_district AND json_extract(x.value,'$.firstOrdinal')=r.first_ordinal AND json_extract(x.value,'$.lastOrdinal')=r.last_ordinal)
 AND ((instr('0123456789abcdef',lower(substr(hex(i.initialized_bitmap),2*CAST((g.ordinal-r.first_ordinal)/8 AS INTEGER)+CASE WHEN (g.ordinal-r.first_ordinal)%8<4 THEN 2 ELSE 1 END,1)))-1)&(1<<((g.ordinal-r.first_ordinal)%4)))<>0
 AND ((instr('0123456789abcdef',lower(substr(hex(i.reserved_overlay_bitmap),2*CAST((g.ordinal-r.first_ordinal)/8 AS INTEGER)+CASE WHEN (g.ordinal-r.first_ordinal)%8<4 THEN 2 ELSE 1 END,1)))-1)&(1<<((g.ordinal-r.first_ordinal)%4)))=0
 AND NOT EXISTS(SELECT 1 FROM json_each(t.current_overlay_ordinals) WHERE value=g.ordinal)
 AND NOT EXISTS(SELECT 1 FROM society_pop_members cm WHERE cm.epoch_id=g.epoch_id AND cm.epoch_at=g.epoch_at AND (cm.ordinal=g.ordinal OR cm.cid=g.cid))
 AND NOT EXISTS(SELECT 1 FROM society_entities z WHERE z.kind IN ('people','npcs') AND json_type(z.body,'$.cid')='text' AND json_extract(z.body,'$.cid')=g.cid)
 AND NOT EXISTS(SELECT 1 FROM society_pop_legacy_identity z WHERE z.cid=g.cid)
 AND NOT EXISTS(SELECT 1 FROM world63_c38_alias_index z WHERE (z.formal_cid=g.cid OR z.formal_ordinal=g.ordinal) AND (z.formal_cid<>g.cid OR z.formal_ordinal<>g.ordinal OR z.generation<>g.generation OR z.manifest_id<>r.manifest_id))
 AND NOT EXISTS(SELECT 1 FROM world63_pop_initial_simulation_revocation_v1 z WHERE z.initialization_approval_id=i.initialization_approval_id)
 AND NOT EXISTS(SELECT 1 FROM world63_pop_compact_review_revocation_v1 z WHERE z.campaign_id=r.campaign_id)
 AND NOT EXISTS(SELECT 1 FROM world63_pop_simulation_admission_revocation_v1 z WHERE z.approval_id=ad.approval_id)
 AND NOT EXISTS(SELECT 1 FROM world63_pop_current_activity_revocation_v1 z WHERE z.scope_id=ap.scope_id)
 AND NOT EXISTS(SELECT 1 FROM world63_c38_allocation_revocations z WHERE z.manifest_id=m.manifest_id)
 AND NOT EXISTS(SELECT 1 FROM society_pop_append_tranche_revocations z WHERE z.approval_id=v.approval_id OR z.tranche_id=v.tranche_id)
 AND NOT EXISTS(SELECT 1 FROM world63_formal_routine_motion_revocation_v1 z WHERE z.grant_id=g.grant_id))`;
const currentLink=`EXISTS(SELECT 1 FROM world63_formal_routine_step_intent_v1 k JOIN ${binding} b ON b.grant_id=k.grant_id WHERE k.request_id=NEW.request_id)`;
const coveredCurrent=`EXISTS(SELECT 1 FROM world63_formal_routine_step_intent_v1 k JOIN world63_pop_current_activity_epoch_v1 ap JOIN json_each(ap.scope_json,'$.entries') x ON json_extract(x.value,'$.receiptId')=k.activity_receipt WHERE k.request_id=NEW.request_id)`;
export async function prepareCurrentRoutineMotionMigration(existingGuard,options={}){
 const old=await prepareFormalRoutineMotionMigration(existingGuard,options);
 const trigger=old.statements.find(s=>s.startsWith('CREATE TRIGGER world63_formal_routine_motion_guard_v1 '));
 const a="SELECT RAISE(ABORT,'unverified routine activity actor') WHERE NOT ",b="; SELECT RAISE(ABORT,'routine owner proof revoked') WHERE NOT ";
 if(!trigger||trigger.split(a).length!==2||trigger.split(b).length!==2||!trigger.endsWith('; END'))throw Error('exact original routine guard required');
 const [before,tail]=trigger.split(a),[legacyPop,legacyApprovalsTail]=tail.split(b),legacyApprovals=legacyApprovalsTail.slice(0,-'; END'.length);
 if(!legacyPop.includes('world63_pop_activity_tick_v1')||!legacyApprovals.includes('world63_pop_activity_approval_v1'))throw Error('legacy proof clauses not exact');
 // A current-scope linked or covered grant is not an escape hatch back to old ticks.
 const combined=before+`SELECT RAISE(ABORT,'routine activity/owner proof unverified') WHERE NOT ((NOT ${currentLink} AND NOT ${coveredCurrent} AND ${legacyPop} AND ${legacyApprovals}) OR ${currentProof}); END`;
 const added=[
 `CREATE TABLE ${binding}(grant_id TEXT PRIMARY KEY REFERENCES world63_formal_routine_motion_grant_v1(grant_id),scope_id TEXT NOT NULL REFERENCES world63_pop_current_activity_epoch_v1(scope_id),scope_digest TEXT NOT NULL CHECK(length(scope_digest)=64),state_id TEXT NOT NULL,activity_receipt TEXT NOT NULL,approval_receipt TEXT NOT NULL CHECK(length(approval_receipt)>0))`,
 ...['UPDATE','DELETE'].map(op=>`CREATE TRIGGER ${binding}_no_${op.toLowerCase()} BEFORE ${op} ON ${binding} BEGIN SELECT RAISE(ABORT,'immutable current motion grant scope'); END`),
 `CREATE TRIGGER ${binding}_guard BEFORE INSERT ON ${binding} BEGIN SELECT RAISE(ABORT,'current motion grant link not exact') WHERE NOT EXISTS(SELECT 1 FROM world63_formal_routine_motion_grant_v1 g JOIN world63_pop_current_activity_epoch_v1 ap ON ap.scope_id=NEW.scope_id AND ap.scope_digest=NEW.scope_digest JOIN json_each(ap.scope_json,'$.entries') e ON json_extract(e.value,'$.stateId')=g.state_id AND json_extract(e.value,'$.receiptId')=g.activity_receipt WHERE g.grant_id=NEW.grant_id AND g.state_id=NEW.state_id AND g.activity_receipt=NEW.activity_receipt AND (g.epoch_id,g.epoch_at)=(ap.epoch_id,ap.epoch_at) AND g.ordinal BETWEEN json_extract(e.value,'$.firstOrdinal') AND json_extract(e.value,'$.lastOrdinal') AND g.start_world_ms>=ap.baseline_world_ms AND g.end_world_ms<=ap.end_world_ms AND g.issued_real_ms>=ap.issued_real_ms AND g.expires_real_ms<=ap.expires_real_ms AND NOT EXISTS(SELECT 1 FROM world63_pop_current_activity_revocation_v1 z WHERE z.scope_id=ap.scope_id) AND NOT EXISTS(SELECT 1 FROM world63_formal_routine_motion_revocation_v1 z WHERE z.grant_id=g.grant_id)); END`
 ];
 const statements=old.statements.flatMap(s=>s===trigger?[...added,combined]:[s]);
 return Object.freeze({...old,statements,requiresSeparateProductionMigration:true,requiresExplicitCurrentMotionGrant:true,rollbackStatements:[...old.rollbackStatements],preservesCommittedHistoryOnRollback:true});
}

// The grant signer/owner must explicitly attach the current motion approval
// fields. A database row alone or a model-scope signature is not an approval.
export function createCurrentRoutineGrantReader({readApprovedGrant,getTrustedScope,inspectActive,now=()=>Date.now()}={}){
 return async function readGrant(env,grantId,step){
  if(typeof readApprovedGrant!=='function'||typeof getTrustedScope!=='function'||typeof inspectActive!=='function'||!env?.XILE_DB?.prepare)return null;
  try{
   const g=await readApprovedGrant(env,grantId,step);if(g?.verified!==true||g.grantId!==grantId)return null;
   const db=env.XILE_DB,one=(s,...v)=>db.prepare(s).bind(...v).first();
   const b=await one('SELECT * FROM '+binding+' WHERE grant_id=?',grantId);
   const covered=await one("SELECT 1 AS ok FROM world63_pop_current_activity_epoch_v1 a JOIN json_each(a.scope_json,'$.entries') e WHERE json_extract(e.value,'$.receiptId')=? LIMIT 1",step.receiptId);
   if(!b)return covered?null:g;
   const s=await getTrustedScope(env);if(!s||g.currentScopeId!==b.scope_id||g.currentScopeDigest!==b.scope_digest||g.currentMotionApprovalReceipt!==b.approval_receipt||s.scopeId!==b.scope_id||s.scopeDigest!==b.scope_digest||g.stateId!==b.state_id||g.receiptId!==b.activity_receipt||step.stateId!==b.state_id||step.receiptId!==b.activity_receipt||now()>=s.expiresRealMs)return null;
   const a=await inspectActive(env,s);if(a?.ok!==true||a.code!=='verified-current-scope'||a.formalPresence!==false||a.rightsAuthority!==false)return null;
   const t=await one('SELECT 1 AS ok FROM world63_pop_current_activity_tick_v1 WHERE state_id=? AND receipt_id=? AND tick_hash=? AND activity_approval_id=? AND approval_hash=? AND world_version=? AND processed_world_ms=? AND through_world_ms=?',step.stateId,step.receiptId,step.tickHash,b.scope_id,b.scope_digest,step.worldVersion,step.worldMs,step.worldMs);
   return t?.ok===1?g:null;
  }catch{return null}
 };
}

// Internal read-only verification of an already committed current routine
// receipt. Reuse the ORIGINAL current scope/admission/revocation proof,
// replacing the trigger's NEW row with the immutable selected receipt.
// Never insert, sign, grant, initialize a head, or publish a room.
export const currentRoutineReceiptReadAuthority=Symbol('private current routine receipt proof');
const readProofSQL=`SELECT committed_motion.*,h.seq head_seq,k.grant_id,k.tick_hash,k.map_receipt,k.clearance_receipt
 FROM world63_formal_motion_heads h
 JOIN world63_formal_motion_receipts committed_motion ON
  committed_motion.epoch_id=h.epoch_id AND committed_motion.epoch_at=h.epoch_at
  AND committed_motion.subject_kind=h.subject_kind AND committed_motion.subject_key=h.subject_key
  AND committed_motion.request_id=h.last_request AND committed_motion.expected_seq+1=h.seq
  AND committed_motion.cid=h.cid AND committed_motion.generation=h.generation
  AND committed_motion.x=h.x AND committed_motion.y=h.y AND committed_motion.topology_hash=h.topology_hash
  AND committed_motion.real_ms=h.real_ms AND committed_motion.world_ms=h.world_ms AND committed_motion.world_version=h.world_version
 JOIN world63_formal_routine_step_intent_v1 k ON k.request_id=committed_motion.request_id
 JOIN world63_formal_routine_motion_grant_v1 g ON g.grant_id=k.grant_id
 JOIN society_world w ON w.singleton=1
 WHERE h.epoch_id=? AND h.epoch_at=? AND h.subject_kind='generated-npc' AND h.subject_key=? AND h.cid=? AND h.generation=?
 AND h.topology_hash=? AND g.grant_id=? AND (g.epoch_id,g.epoch_at,g.ordinal,g.cid,g.generation,g.topology_hash)=(h.epoch_id,h.epoch_at,CAST(h.subject_key AS INTEGER),h.cid,h.generation,h.topology_hash)
 AND committed_motion.source_receipt='routine:'||committed_motion.request_id AND committed_motion.kind IN ('walk','hold')
 AND k.kind=committed_motion.kind AND k.expected_seq=committed_motion.expected_seq AND k.world_version=committed_motion.world_version
 AND k.world_ms=committed_motion.world_ms AND k.real_ms=committed_motion.real_ms AND k.payload_hash=committed_motion.payload_hash
 AND (k.x0,k.y0,k.x,k.y)=(committed_motion.x0,committed_motion.y0,committed_motion.x,committed_motion.y)
 AND h.world_version=w.version AND h.world_ms=json_extract(w.body,'$.now') AND h.world_version=? AND h.world_ms=?
 AND h.real_ms BETWEEN ? AND ? AND g.expires_real_ms>? AND g.issued_real_ms<=?
 AND h.world_ms BETWEEN g.start_world_ms AND g.end_world_ms AND json_extract(w.body,'$.format')=2
 AND ${currentProof.replaceAll('NEW.','committed_motion.')}`;
export async function readCurrentRoutineReceiptFence(db,scope,authority){
 if(authority!==currentRoutineReceiptReadAuthority||!db?.prepare)return null;
 try{
  const {epochId,epochAt,ordinal,cid,generation,topologyHash,grantId,worldVersion,worldMs,realMs}=scope??{};
  if(![epochAt,ordinal,generation,worldVersion,worldMs,realMs].every(Number.isSafeInteger)||epochAt<=0||ordinal<=0||ordinal>25000000||generation!==1||
   worldVersion<=0||worldMs<epochAt||realMs<2000||![epochId,cid,grantId,topologyHash].every(v=>typeof v==='string'&&v.length>0&&v.length<=200)||
   !/^[a-f0-9]{64}$/.test(topologyHash))return null;
  return await db.prepare(readProofSQL).bind(epochId,epochAt,String(ordinal),cid,generation,topologyHash,grantId,worldVersion,worldMs,realMs-2000,realMs,realMs,realMs).first()??null;
 }catch{return null}
}
