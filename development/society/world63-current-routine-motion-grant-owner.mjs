// Private source-only owner bridge. This is not a formal grant issuer endpoint
// and never creates a motion anchor. A compiled, separately approved signer and
// original operator/map/identity/motion/clearance owners must be provided.
import {readUnifiedGeneratedAdmission,unifiedGeneratedAdmissionAuthority} from './world63-pop-unified-generated-admission.mjs';
import {readFormalScenePosition,formalMotionEncounterAuthority} from './world63-formal-motion-encounter.mjs';
import {formalRoutineBehaviorAuthority} from './world63-formal-routine-behavior.mjs';
import {currentRoutineReceiptReadAuthority,readCurrentRoutineReceiptFence} from './world63-formal-routine-motion-current-candidate.mjs';
export const currentMotionGrantAuthority=Symbol('current routine motion grant owner');
export const currentMotionCommittedReadAuthority=Symbol('private committed routine motion proof read');
export const CURRENT_MOTION_GRANT_MODE='formal-current-routine-motion-grant-v1';
const fields=['mode','grantId','databaseHash','approvalReceipt','operatorUid','operatorCid','operatorGeneration','epochId','epochAt','ordinal','cid','generation','topologyHash','receiptId','stateId','scopeId','scopeDigest','initialMotionReceipt','initialMotionSeq','initialX','initialY','targetVenue','mapReceipt','startWorldMs','endWorldMs','issuedRealMs','expiresRealMs'];
const S=x=>typeof x==='string'&&/^[A-Za-z0-9:_./-]{1,200}$/.test(x),H=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x),C=x=>typeof x==='string'&&/^npc-cid-[a-f0-9]{64}$/.test(x),N=(x,m=0)=>Number.isSafeInteger(x)&&x>=m;
const eq=(a,b,ks)=>!!a&&!!b&&ks.every(k=>a[k]===b[k]),xy=(a,b)=>Array.isArray(a)&&a.length===2&&Array.isArray(b)&&b.length===2&&a.every((n,i)=>Number.isSafeInteger(n)&&n===b[i]);
const clearance=x=>typeof x==='string'&&x.length>0&&x.length<=200;
const strict=(x,ks)=>x&&Object.getPrototypeOf(x)===Object.prototype&&Object.keys(x).length===ks.length&&ks.every(k=>Object.hasOwn(x,k));
const no=code=>({ok:false,code,writes:0,actualMovementCommitted:false,formalPositionChanged:false,authorizesEmployment:false,authorizesProperty:false,authorizesPurchase:false});
const hex=a=>Array.from(new Uint8Array(a),b=>b.toString(16).padStart(2,'0')).join(''),unhex=s=>Uint8Array.from(s.match(/../g),x=>parseInt(x,16));
export const grantSigningBytes=s=>new TextEncoder().encode(JSON.stringify(fields.map(k=>s[k])));
export const currentMotionGrantDigest=async s=>hex(await crypto.subtle.digest('SHA-256',grantSigningBytes(s)));
const one=(db,sql,...args)=>db.prepare(sql).bind(...args).first();
const scopeKind='formal-population-current-segment-v1';
const binding='world63_formal_routine_motion_current_scope_v1';
const grantSQL=`SELECT g.*,
 EXISTS(SELECT 1 FROM world63_pop_current_activity_epoch_v1 a
  WHERE a.scope_id=b.scope_id AND a.scope_digest=b.scope_digest
   AND a.epoch_id=g.epoch_id AND a.epoch_at=g.epoch_at
   AND a.issued_real_ms<=a.opened_real_ms AND a.opened_real_ms<=CAST(unixepoch('subsec')*1000 AS INTEGER)
   AND a.issued_real_ms<=g.issued_real_ms AND g.expires_real_ms<=a.expires_real_ms
   AND CAST(unixepoch('subsec')*1000 AS INTEGER)<g.expires_real_ms
   AND NOT EXISTS(SELECT 1 FROM world63_pop_current_activity_revocation_v1 z WHERE z.scope_id=a.scope_id)) scope_active,
 EXISTS(SELECT 1 FROM world63_formal_routine_motion_revocation_v1 z WHERE z.grant_id=g.grant_id) revoked,b.scope_id,b.scope_digest,b.approval_receipt current_approval,b.state_id bound_state,b.activity_receipt bound_receipt FROM world63_formal_routine_motion_grant_v1 g LEFT JOIN ${binding} b ON b.grant_id=g.grant_id WHERE g.grant_id=?`;
const headSQL=`SELECT h.*,r.kind receipt_kind,r.payload_hash FROM world63_formal_motion_heads h JOIN world63_formal_motion_receipts r ON r.epoch_id=h.epoch_id AND r.epoch_at=h.epoch_at AND r.subject_kind=h.subject_kind AND r.subject_key=h.subject_key AND r.request_id=h.last_request AND r.expected_seq+1=h.seq AND r.cid=h.cid AND r.generation=h.generation AND r.x=h.x AND r.y=h.y AND r.topology_hash=h.topology_hash AND r.world_ms=h.world_ms AND r.world_version=h.world_version AND r.real_ms=h.real_ms WHERE h.epoch_id=? AND h.epoch_at=? AND h.subject_kind='generated-npc' AND h.subject_key=?`;
const activeTickSQL=`SELECT 1 ok FROM world63_pop_current_activity_tick_v1 t JOIN world63_pop_current_activity_epoch_v1 a ON a.scope_id=t.activity_approval_id AND a.scope_digest=t.approval_hash JOIN society_world w ON w.singleton=1 WHERE t.state_id=? AND t.receipt_id=? AND t.tick_hash=? AND a.scope_id=? AND a.scope_digest=? AND a.epoch_id=? AND a.epoch_at=? AND t.world_version=w.version AND t.processed_world_ms=json_extract(w.body,'$.now') AND t.through_world_ms=t.processed_world_ms AND w.version=? AND t.through_world_ms=? AND a.issued_real_ms<=? AND a.expires_real_ms>? AND NOT EXISTS(SELECT 1 FROM world63_pop_current_activity_revocation_v1 z WHERE z.scope_id=a.scope_id) AND NOT EXISTS(SELECT 1 FROM world63_pop_current_activity_tick_v1 z WHERE z.state_id=t.state_id AND z.sequence>t.sequence)`;
const matchesRow=(r,s)=>r&&r.scope_active===1&&r.revoked===0&&r.grant_id===s.grantId&&r.approval_receipt===s.packageDigest&&r.epoch_id===s.epochId&&r.epoch_at===s.epochAt&&r.ordinal===s.ordinal&&r.cid===s.cid&&r.generation===s.generation&&r.topology_hash===s.topologyHash&&r.activity_receipt===s.receiptId&&r.state_id===s.stateId&&r.start_world_ms===s.startWorldMs&&r.end_world_ms===s.endWorldMs&&r.issued_real_ms===s.issuedRealMs&&r.expires_real_ms===s.expiresRealMs&&r.scope_id===s.scopeId&&r.scope_digest===s.scopeDigest&&r.current_approval===s.packageDigest&&r.bound_state===s.stateId&&r.bound_receipt===s.receiptId;
const valid=(s,t)=>strict(s,[...fields,'packageDigest','signatureHex'])&&s.mode===CURRENT_MOTION_GRANT_MODE&&S(s.grantId)&&s.grantId.startsWith('current-motion-')&&H(s.databaseHash)&&S(s.approvalReceipt)&&S(s.operatorUid)&&S(s.operatorCid)&&N(s.operatorGeneration,1)&&S(s.epochId)&&N(s.epochAt,1)&&N(s.ordinal,1)&&s.ordinal<=25000000&&C(s.cid)&&s.generation===1&&[s.topologyHash,s.receiptId,s.stateId,s.scopeDigest,s.packageDigest].every(H)&&S(s.scopeId)&&S(s.initialMotionReceipt)&&N(s.initialMotionSeq)&&Number.isSafeInteger(s.initialX)&&Number.isSafeInteger(s.initialY)&&S(s.targetVenue)&&S(s.mapReceipt)&&N(s.startWorldMs,s.epochAt)&&N(s.endWorldMs,s.startWorldMs+1)&&s.endWorldMs-s.startWorldMs<=86400000&&N(s.issuedRealMs,1)&&N(s.expiresRealMs,s.issuedRealMs+1)&&s.expiresRealMs-s.issuedRealMs<=1800000&&s.issuedRealMs<=t&&t<s.expiresRealMs&&typeof s.signatureHex==='string'&&/^[a-f0-9]{128}$/.test(s.signatureHex);
const insertGrant=`INSERT INTO world63_formal_routine_motion_grant_v1(grant_id,approval_receipt,epoch_id,epoch_at,ordinal,cid,generation,topology_hash,activity_receipt,state_id,start_world_ms,end_world_ms,issued_real_ms,expires_real_ms)
 SELECT ?,?,?,?,?,?,?,?,?,?,?,?,?,?
 WHERE CAST(unixepoch('subsec')*1000 AS INTEGER)>=? AND CAST(unixepoch('subsec')*1000 AS INTEGER)<?
 AND EXISTS(SELECT 1 FROM world63_formal_motion_heads h JOIN world63_formal_motion_receipts r ON r.epoch_id=h.epoch_id AND r.epoch_at=h.epoch_at AND r.subject_kind=h.subject_kind AND r.subject_key=h.subject_key AND r.request_id=h.last_request AND r.expected_seq+1=h.seq AND r.cid=h.cid AND r.generation=h.generation AND r.x=h.x AND r.y=h.y AND r.topology_hash=h.topology_hash JOIN society_world w ON w.singleton=1 WHERE h.epoch_id=? AND h.epoch_at=? AND h.subject_kind='generated-npc' AND h.subject_key=? AND h.cid=? AND h.generation=? AND h.topology_hash=? AND h.last_request=? AND h.seq=? AND h.x=? AND h.y=? AND r.payload_hash=? AND w.version=? AND json_extract(w.body,'$.now')=? AND json_extract(w.body,'$.format')=2)
 AND EXISTS(SELECT 1 FROM world63_pop_current_activity_tick_v1 t JOIN world63_pop_current_activity_epoch_v1 a ON a.scope_id=t.activity_approval_id AND a.scope_digest=t.approval_hash WHERE t.state_id=? AND t.receipt_id=? AND t.tick_hash=? AND a.scope_id=? AND a.scope_digest=? AND t.world_version=? AND t.through_world_ms=? AND t.processed_world_ms=t.through_world_ms AND a.expires_real_ms>CAST(unixepoch('subsec')*1000 AS INTEGER) AND NOT EXISTS(SELECT 1 FROM world63_pop_current_activity_tick_v1 z WHERE z.state_id=t.state_id AND z.sequence>t.sequence) AND NOT EXISTS(SELECT 1 FROM world63_pop_current_activity_revocation_v1 z WHERE z.scope_id=a.scope_id))
 AND NOT EXISTS(SELECT 1 FROM society_pop_members z WHERE z.epoch_id=? AND z.epoch_at=? AND (z.ordinal=? OR z.cid=?))
 AND NOT EXISTS(SELECT 1 FROM society_entities z WHERE z.kind IN('people','npcs') AND json_type(z.body,'$.cid')='text' AND json_extract(z.body,'$.cid')=?)
 AND NOT EXISTS(SELECT 1 FROM society_pop_legacy_identity z WHERE z.cid=?)
 AND NOT EXISTS(SELECT 1 FROM world63_formal_routine_motion_revocation_v1 z WHERE z.grant_id=?)\n AND NOT EXISTS(SELECT 1 FROM world63_formal_routine_motion_grant_v1 g JOIN ${binding} b ON b.grant_id=g.grant_id WHERE g.epoch_id=? AND g.epoch_at=? AND g.ordinal=? AND b.scope_id=? AND g.expires_real_ms>CAST(unixepoch('subsec')*1000 AS INTEGER) AND NOT EXISTS(SELECT 1 FROM world63_formal_routine_motion_revocation_v1 z WHERE z.grant_id=g.grant_id))
 AND EXISTS(SELECT 1 FROM users u JOIN society_entities e ON e.kind='people' AND e.entity_id=u.id WHERE u.id=? AND json_extract(e.body,'$.cid')=? AND json_extract(e.body,'$.generation')=? AND COALESCE(json_extract(e.body,'$.deceased'),0)<>1 AND COALESCE(json_extract(e.body,'$.suspended'),0)<>1)`;
export function createCurrentMotionGrantOwner({deploymentApproval,readVerifiedDatabaseIdentity,readFormalOperatorApproval,readMotionContext,readTrustedScope,inspectActiveScope,behavior,getApprovedPackage,admission=readUnifiedGeneratedAdmission,position=readFormalScenePosition,now=()=>Date.now()}={}){
 // Only the verified production composition may supply formal owner callbacks.
 const ready=[readVerifiedDatabaseIdentity,readFormalOperatorApproval,readMotionContext,readTrustedScope,inspectActiveScope,getApprovedPackage,admission,position].every(f=>typeof f==='function')&&typeof behavior?.read==='function'&&typeof behavior?.nextStep==='function';
 async function verified(env,s){
  const t=now(),a=deploymentApproval;
  if(!ready||!valid(s,t)||a?.mode!==CURRENT_MOTION_GRANT_MODE||a.verifiedFormalDatabase!==true||a.packageDigest!==s.packageDigest||a.databaseHash!==s.databaseHash||typeof a.publicKeyHex!=='string'||!/^[a-f0-9]{64}$/.test(a.publicKeyHex)||await currentMotionGrantDigest(s)!==s.packageDigest)return false;
  const d=await readVerifiedDatabaseIdentity(env);if(d?.verified!==true||d.databaseHash!==s.databaseHash)return false;
  const key=await crypto.subtle.importKey('raw',unhex(a.publicKeyHex),'Ed25519',false,['verify']);
  if(!await crypto.subtle.verify('Ed25519',key,unhex(s.signatureHex),grantSigningBytes(s)))return false;
  const o=await readFormalOperatorApproval(env,s);if(o?.verified!==true||o.scope!=='current-motion-grant-issuer'||o.approvalReceipt!==s.approvalReceipt||o.uid!==s.operatorUid||o.cid!==s.operatorCid||o.generation!==s.operatorGeneration)return false;
  const scope=await readTrustedScope(env);if(scope?.mode!==scopeKind||scope.scopeId!==s.scopeId||scope.scopeDigest!==s.scopeDigest||!eq(scope,s,['epochId','epochAt'])||s.startWorldMs<scope.baselineWorldMs||s.endWorldMs>scope.endWorldMs||s.issuedRealMs<scope.issuedRealMs||s.expiresRealMs>scope.expiresRealMs)return false;
  const proof=await inspectActiveScope(env,scope);return proof?.ok===true&&proof.code==='verified-current-scope'&&proof.simulationOnly===true&&proof.formalPresence===false&&proof.rightsAuthority===false&&now()<s.expiresRealMs;
 }
 async function compactIdentity(db,s,worldVersion){
  const a=await admission(db,{epochId:s.epochId,epochAt:s.epochAt,ordinal:s.ordinal,generation:s.generation,worldVersion},unifiedGeneratedAdmissionAuthority);
  if(a?.formalRangeAdmitted!==true||a.registeredRangeAdmitted!==true||a.materializationOpen!==true||
     a.worldVersion!==worldVersion||a.materialized!==false||a.registeredCid!==s.cid||
     a.registeredGeneration!==s.generation||a.sourceKind!=='generated-npc'||!eq(a,s,['epochId','epochAt']))return null;
  return (a.admissionSource==='first-batch-range-v1'&&a.admissionStatus==='first-range-active')||
   (a.admissionSource==='append-only-tranche-v1'&&a.admissionStatus==='append-active')?a:null;
 }
 async function source(env,s){
  const db=env.XILE_DB,c=await readMotionContext(env,s.operatorUid);
  if(!c||c.uid!==s.operatorUid||c.actorCid!==s.operatorCid||c.actorGeneration!==s.operatorGeneration||!eq(c,s,['epochId','epochAt','topologyHash'])||c.clockRunning!==true||!N(c.worldVersion,1)||!N(c.processedMs,s.startWorldMs)||c.processedMs>s.endWorldMs||!N(c.worldMs,c.processedMs)||c.worldMs-c.processedMs>300000)return null;
  if(!await compactIdentity(db,s,c.worldVersion))return null;
  const h=await position(db,c,'generated-npc',String(s.ordinal),formalMotionEncounterAuthority);
  const row=await one(db,headSQL,s.epochId,s.epochAt,String(s.ordinal));
  if(h?.formalPresence!==true||h.positionAuthority!=='formal-motion-owner'||h.cid!==s.cid||h.generation!==s.generation||h.topologyHash!==s.topologyHash||!row||row.cid!==s.cid||row.generation!==s.generation||row.last_request!==h.lastRequest||row.seq!==h.seq||!xy(h.position,[row.x,row.y])||!H(row.payload_hash)||!['generated-scene-anchor','walk','hold'].includes(row.receipt_kind))return null;
  const scope=await readTrustedScope(env);if(scope?.scopeId!==s.scopeId||scope.scopeDigest!==s.scopeDigest||scope.mode!==scopeKind)return null;
  const q={...Object.fromEntries(['epochId','epochAt','manifestId','sourceIdentityRoot','allocationHash','baseRangePlanHash','appendTrancheId'].map(k=>[k,scope[k]])),ordinal:s.ordinal,receiptId:s.receiptId,worldVersion:c.worldVersion,worldMs:c.processedMs,topologyHash:s.topologyHash,map:c.map};
  const plan=await behavior.read(env,q,formalRoutineBehaviorAuthority);
  if(plan?.ok!==true||plan.source!=='formal-committed-routine-motion-plan-v1'||!eq(plan,s,['epochId','epochAt','ordinal','cid','generation','topologyHash','receiptId','stateId'])||plan.head?.receiptId!==row.last_request||plan.head?.seq!==row.seq||!xy(plan.actualPosition,[row.x,row.y])||plan.target?.venueId!==s.targetVenue||plan.target?.mapReceipt!==s.mapReceipt||!H(plan.tickHash))return null;
  const at=now(),tick=await one(db,activeTickSQL,s.stateId,s.receiptId,plan.tickHash,s.scopeId,s.scopeDigest,s.epochId,s.epochAt,c.worldVersion,c.processedMs,at,at);
  if(tick?.ok!==1)return null;
  const step=await behavior.nextStep(env,plan,formalRoutineBehaviorAuthority);
  if(step?.ok!==true||step.source!=='formal-routine-step-candidate-v1'||step.actualMovementCommitted!==false||!eq(step,s,['epochId','epochAt','ordinal','cid','generation','topologyHash','receiptId','stateId','targetVenue','mapReceipt'])||step.priorMotionReceipt!==row.last_request||step.expectedSeq!==row.seq||step.tickHash!==plan.tickHash||!xy(step.from,[row.x,row.y])||!clearance(step.clearanceReceipt)||!H(step.token)||step.worldMs!==c.processedMs||step.worldVersion!==c.worldVersion)return null;
  return {c,row,step};
 }
 async function issue(env,grantId,authority){
  let submitted=false;
  if(authority!==currentMotionGrantAuthority||!env?.XILE_DB?.batch||!S(grantId))return no('grant-owner-authority-required');
  try{
   const db=env.XILE_DB,s=structuredClone(await getApprovedPackage(env,grantId));if(s?.grantId!==grantId||!await verified(env,s))return no('separate-motion-approval-unverified');
   const existing=await one(db,grantSQL,grantId),revoked=await one(db,'SELECT 1 AS ok FROM world63_formal_routine_motion_revocation_v1 WHERE grant_id=?',grantId);
   if(revoked)return no('movement-grant-revoked');
   if(existing)return matchesRow(existing,s)?{...no('grant-already-durable'),ok:true,replayed:true}:{...no('grant-inactive-or-conflicting'),noResubmit:true};
   const proof=await source(env,s);
   if(!proof||proof.row.last_request!==s.initialMotionReceipt||proof.row.seq!==s.initialMotionSeq||proof.row.x!==s.initialX||proof.row.y!==s.initialY)return no('initial-motion-position-or-plan-unverified');
   if(!await verified(env,s))return no('grant-approval-changed');
   const {c,row,step}=proof;
   const statements=[db.prepare(insertGrant).bind(s.grantId,s.packageDigest,s.epochId,s.epochAt,s.ordinal,s.cid,s.generation,s.topologyHash,s.receiptId,s.stateId,s.startWorldMs,s.endWorldMs,s.issuedRealMs,s.expiresRealMs,
    s.issuedRealMs,s.expiresRealMs,s.epochId,s.epochAt,String(s.ordinal),s.cid,s.generation,s.topologyHash,row.last_request,row.seq,row.x,row.y,row.payload_hash,c.worldVersion,c.processedMs,
    s.stateId,s.receiptId,step.tickHash,s.scopeId,s.scopeDigest,c.worldVersion,c.processedMs,s.epochId,s.epochAt,s.ordinal,s.cid,s.cid,s.cid,s.grantId,s.epochId,s.epochAt,s.ordinal,s.scopeId,s.operatorUid,s.operatorCid,s.operatorGeneration),
    db.prepare('INSERT INTO '+binding+'(grant_id,scope_id,scope_digest,state_id,activity_receipt,approval_receipt) VALUES(?,?,?,?,?,?)').bind(s.grantId,s.scopeId,s.scopeDigest,s.stateId,s.receiptId,s.packageDigest)];
   let results;
   submitted=true;
   try{results=await db.batch(statements)}catch{ /* Read back before reporting an ambiguous commit. */ }
   const found=await one(db,grantSQL,grantId);
   if(!matchesRow(found,s))return {...no('grant-atomic-write-unconfirmed'),noResubmit:true,writes:null};
   if(!await verified(env,s)||await one(db,'SELECT 1 AS ok FROM world63_formal_routine_motion_revocation_v1 WHERE grant_id=?',grantId))
    return {...no('grant-no-longer-approved'),noResubmit:true,writes:null};
   if(!Array.isArray(results)||results.length!==statements.length||!results.every(x=>x?.success===true&&x.meta?.changes===1))return {...no('grant-durable-recovery-no-resubmit'),ok:true,replayed:true,noResubmit:true,writes:null};
   return {...no('grant-committed'),ok:true,replayed:false,writes:2};
  }catch{return submitted?{...no('grant-readback-unavailable'),noResubmit:true,writes:null}:no('grant-source-unavailable')}
 }
 // For the original movement owner's readApprovedGrant callback. Never signs,
 // never issues on demand, never grants a different route/identity or stale head.
 async function readApprovedGrant(env,grantId,step){
  try{
   const db=env.XILE_DB,s=structuredClone(await getApprovedPackage(env,grantId));
   if(s?.grantId!==grantId||!await verified(env,s)||!eq(s,step,['epochId','epochAt','ordinal','cid','generation','topologyHash','receiptId','stateId','targetVenue','mapReceipt'])||step.worldMs<s.startWorldMs||step.worldMs>s.endWorldMs)return null;
   const row=await one(db,grantSQL,grantId);
   if(!matchesRow(row,s)||!clearance(step.clearanceReceipt)||!N(step.realMs,s.issuedRealMs)||step.realMs>=s.expiresRealMs)return null;
   const c=await readMotionContext(env,s.operatorUid),h=await position(db,c,'generated-npc',String(s.ordinal),formalMotionEncounterAuthority);
   if(!c||c.uid!==s.operatorUid||c.actorCid!==s.operatorCid||c.actorGeneration!==s.operatorGeneration||!eq(c,s,['epochId','epochAt','topologyHash'])||c.clockRunning!==true||!N(c.worldMs,c.processedMs)||c.worldMs-c.processedMs>300000||h?.topologyHash!==s.topologyHash||c.processedMs!==step.worldMs||c.worldVersion!==step.worldVersion||h?.formalPresence!==true||h.positionAuthority!=='formal-motion-owner'||h.cid!==s.cid||h.generation!==s.generation||h.seq!==step.expectedSeq||h.lastRequest!==step.priorMotionReceipt||!xy(h.position,step.from))return null;
   const at=now(),tick=await one(db,activeTickSQL,s.stateId,s.receiptId,step.tickHash,s.scopeId,s.scopeDigest,s.epochId,s.epochAt,step.worldVersion,step.worldMs,at,at);
   if(tick?.ok!==1||!await verified(env,s)||now()<step.realMs||now()-step.realMs>2000)return null;
   // Both durable rows record the package digest. The operator approval
   // receipt identifies the issuer and cannot authorize an individual step.
   return {verified:true,approvalReceipt:row.approval_receipt,grantId:s.grantId,epochId:s.epochId,epochAt:s.epochAt,ordinal:s.ordinal,cid:s.cid,generation:s.generation,topologyHash:s.topologyHash,receiptId:s.receiptId,stateId:s.stateId,startWorldMs:s.startWorldMs,endWorldMs:s.endWorldMs,issuedRealMs:s.issuedRealMs,expiresRealMs:s.expiresRealMs,currentScopeId:s.scopeId,currentScopeDigest:s.scopeDigest,currentMotionApprovalReceipt:row.current_approval};
  }catch{return null}
 }
 // Separate, private source bridge: a durable grant alone never creates a
 // visible actor. Reverify the exact last committed motion against the
 // original signed approval/admission/identity/tick/revocation owner.
 // No geometry or room/venue authorization is issued by this function;
 // a public-view owner must separately verify current public space.
 async function readCommittedMotion(env,grantId,scope,authority){
  if(authority!==currentMotionCommittedReadAuthority||!env?.XILE_DB?.prepare||!S(grantId)||
    !strict(scope,['epochId','epochAt','worldVersion','worldMs','topologyHash']))return null;
  try{
   const db=env.XILE_DB,s=structuredClone(await getApprovedPackage(env,grantId));
   if(s?.grantId!==grantId||!eq(s,scope,['epochId','epochAt','topologyHash'])||!await verified(env,s))return null;
   const row=await one(db,grantSQL,grantId);if(!matchesRow(row,s))return null;
   const c=await readMotionContext(env,s.operatorUid);
   if(!c||!eq(c,s,['epochId','epochAt','topologyHash'])||c.uid!==s.operatorUid||c.actorCid!==s.operatorCid||c.actorGeneration!==s.operatorGeneration||
    c.clockRunning!==true||c.worldVersion!==scope.worldVersion||c.processedMs!==scope.worldMs||!N(c.worldMs,c.processedMs)||c.worldMs-c.processedMs>300000)return null;
   const a=await admission(db,{epochId:s.epochId,epochAt:s.epochAt,ordinal:s.ordinal},generatedAdmissionAuthority);
   if(a?.formalRangeAdmitted!==true||a.materialized!==false||a.registeredCid!==s.cid||a.registeredGeneration!==s.generation||a.sourceKind!=='generated-npc')return null;
   const proofScope={...scope,ordinal:s.ordinal,cid:s.cid,generation:s.generation,grantId};
   const r=await readCurrentRoutineReceiptFence(db,{...proofScope,realMs:now()},currentRoutineReceiptReadAuthority);
   if(!r||r.grant_id!==grantId||r.grant_approval!==s.packageDigest||r.map_receipt!==s.mapReceipt||!S(r.clearance_receipt)||!H(r.tick_hash)||!H(r.payload_hash))return null;
   const h=await position(db,c,'generated-npc',String(s.ordinal),formalMotionEncounterAuthority);
   if(h?.formalPresence!==true||h.positionAuthority!=='formal-motion-owner'||h.cid!==s.cid||h.generation!==s.generation||
    h.topologyHash!==s.topologyHash||h.seq!==r.head_seq||h.lastRequest!==r.request_id||!xy(h.position,[r.x,r.y]))return null;
   if(!await verified(env,s))return null;
   const latest=await readCurrentRoutineReceiptFence(db,{...proofScope,realMs:now()},currentRoutineReceiptReadAuthority);
   const checkedAt=now();
   if(!latest||!N(checkedAt,r.real_ms)||checkedAt-r.real_ms>2000||checkedAt>=s.expiresRealMs||!eq(latest,r,['grant_approval','grant_id','map_receipt','clearance_receipt','tick_hash','request_id','head_seq','payload_hash','cid','generation','x','y','real_ms','world_ms','world_version']))return null;
   // A compact identity can have a motion receipt without a life-state overlay.
   // Movement does not attest health or grant collision / injury authority.
   const lifeState=a.current?.lifeState??null;
   if(lifeState!==null&&!['active','injured','recovering','incapacitated'].includes(lifeState))return null;
   // Bounded original owner values only; no private target or operator in the
   // result. These are PRIVATE inputs, not a browser DTO or public location.
   const receipt=Object.fromEntries(['epoch_id','epoch_at','subject_kind','subject_key','cid','generation','request_id','expected_seq','kind','world_version','world_ms','real_ms','topology_hash','x0','y0','x','y','source_receipt','payload_hash'].map(k=>[k,r[k]]));
   const head={...Object.fromEntries(['epoch_id','epoch_at','subject_kind','subject_key','cid','generation','world_version','world_ms','real_ms','topology_hash','x','y'].map(k=>[k,r[k]])),seq:r.head_seq,last_request:r.request_id};
   return {source:'private-current-formal-motion-proof-v1',actualMotionReceiptVerified:true,publicPresenceAuthority:false,roomAuthority:false,writes:0,head,receipt,
    identity:{verified:true,source:'approved-compact-actual-motion',actualMotionGrant:true,lifeState,epochId:s.epochId,epochAt:s.epochAt,cid:s.cid,generation:s.generation}};
  }catch{return null}
 }
 return Object.freeze({issue,readApprovedGrant,readCommittedMotion});
}
