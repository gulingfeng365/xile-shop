// XL-RT-01 private partitioned autonomous NPC motion queue.
// The existing #762 grant and motion journal remain the only movement writer.
// No presence, job, wallet, housing, identity or attendance is fabricated.
import {formalRoutineBehaviorAuthority} from '../../society/world63-formal-routine-behavior.mjs';
import {formalRoutineMotionAuthority} from '../../society/world63-formal-routine-motion-candidate.mjs';
import {npcModelIntentAuthority} from './npc-formal-model-intent.mjs';
export const npcLifeActionAuthority=Symbol('private formal NPC life action partition');
export const npcLifeMotionDueIndex='CREATE INDEX world63_formal_routine_motion_grant_due_v1 ON world63_formal_routine_motion_grant_v1(epoch_id,epoch_at,activity_receipt,ordinal,expires_real_ms,grant_id)';
const H=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x),K=x=>typeof x==='string'&&x.length>0&&x.length<=200,N=(x,min=0,max=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(x)&&x>=min&&x<=max,same=(a,b,k)=>k.every(v=>a?.[v]===b?.[v]),xy=x=>Array.isArray(x)&&x.length===2&&x.every(Number.isSafeInteger);
const flags={simulationOnly:false,authorizesIdentity:false,authorizesAttendance:false,authorizesEmployment:false,authorizesPurchase:false,authorizesProperty:false,worldClockWrites:0};
const fail=(code,more={})=>({ok:false,code,...flags,actualPosition:null,noResubmit:true,...more});
const pins=['epochId','epochAt','manifestId','sourceIdentityRoot','allocationHash','baseRangePlanHash','appendTrancheId'];
// Index-select only the original scoped grant roster with existing movement
// heads; do not scan 25M generated identities or create any anchor.
export const npcLifeDueSQL=`SELECT g.grant_id grantId,g.ordinal,g.cid,g.generation,g.topology_hash topologyHash,g.activity_receipt receiptId,g.state_id stateId,g.start_world_ms startWorldMs,g.end_world_ms endWorldMs,g.issued_real_ms issuedRealMs,g.expires_real_ms expiresRealMs,
 h.seq,h.x,h.y,h.last_request lastRequest,h.real_ms headRealMs,h.world_ms headWorldMs,h.world_version headWorldVersion
 FROM world63_formal_routine_motion_grant_v1 g INDEXED BY world63_formal_routine_motion_grant_due_v1
 JOIN world63_formal_motion_heads h ON h.epoch_id=g.epoch_id AND h.epoch_at=g.epoch_at AND h.subject_kind='generated-npc' AND h.subject_key=CAST(g.ordinal AS TEXT) AND h.cid=g.cid AND h.generation=g.generation AND h.topology_hash=g.topology_hash
 WHERE g.epoch_id=?1 AND g.epoch_at=?2 AND g.activity_receipt=?3 AND g.state_id=?4 AND g.ordinal BETWEEN ?5 AND ?6 AND g.ordinal>?7 AND g.topology_hash=?8 AND g.start_world_ms<=?9 AND g.end_world_ms>=?9 AND g.issued_real_ms<=?10 AND g.expires_real_ms>?10 AND h.real_ms<=?10-100 AND h.world_ms<=?9
 AND NOT EXISTS(SELECT 1 FROM world63_formal_routine_motion_revocation_v1 z WHERE z.grant_id=g.grant_id)
 AND NOT EXISTS(SELECT 1 FROM world63_rt_npc_life_attempt_v1 a LEFT JOIN world63_rt_npc_life_outcome_v1 o USING(action_id) WHERE a.epoch_id=g.epoch_id AND a.epoch_at=g.epoch_at AND a.ordinal=g.ordinal AND a.cid=g.cid AND a.generation=g.generation AND o.action_id IS NULL)
 AND NOT EXISTS(SELECT 1 FROM world63_formal_routine_motion_grant_v1 z INDEXED BY world63_formal_routine_motion_grant_due_v1 WHERE z.epoch_id=g.epoch_id AND z.epoch_at=g.epoch_at AND z.activity_receipt=g.activity_receipt AND z.ordinal=g.ordinal AND z.grant_id<>g.grant_id AND z.issued_real_ms<=?10 AND z.expires_real_ms>?10 AND NOT EXISTS(SELECT 1 FROM world63_formal_routine_motion_revocation_v1 rz WHERE rz.grant_id=z.grant_id))
 ORDER BY g.ordinal,g.grant_id LIMIT ?11`;
export const npcLifeMotionReceiptSQL=`SELECT h.seq,h.x,h.y,h.last_request lastRequest,h.real_ms realMs,h.world_ms worldMs,h.world_version worldVersion,r.expected_seq expectedSeq,r.kind,r.payload_hash payloadHash,k.prior_motion_receipt priorMotionReceipt,k.tick_hash tickHash,k.activity_receipt activityReceipt,k.state_id stateId,k.x0 x0,k.y0 y0,k.grant_id grantId
 FROM world63_formal_motion_heads h JOIN world63_formal_motion_receipts r ON r.epoch_id=h.epoch_id AND r.epoch_at=h.epoch_at AND r.subject_kind=h.subject_kind AND r.subject_key=h.subject_key AND r.request_id=h.last_request AND r.expected_seq+1=h.seq AND r.cid=h.cid AND r.generation=h.generation AND r.x=h.x AND r.y=h.y AND r.real_ms=h.real_ms AND r.world_ms=h.world_ms AND r.world_version=h.world_version AND r.topology_hash=h.topology_hash
 JOIN world63_formal_routine_step_intent_v1 k ON k.request_id=r.request_id AND k.payload_hash=r.payload_hash AND r.source_receipt='routine:'||r.request_id
 WHERE h.epoch_id=? AND h.epoch_at=? AND h.subject_kind='generated-npc' AND h.subject_key=? AND h.cid=? AND h.generation=? AND h.topology_hash=? AND h.last_request=?`;
function scopeOK(s,now){return s?.verified===true&&s.source==='approved-formal-npc-life-partition-v1'&&s.authorizesMovement===true&&s.authorizesAttendance===false&&K(s.scopeId)&&K(s.approvalReceipt)&&H(s.scopeDigest)&&K(s.epochId)&&N(s.epochAt,1)&&pins.slice(2).every(k=>H(s[k]))&&K(s.originDistrict)&&H(s.receiptId)&&H(s.stateId)&&N(s.firstOrdinal,1,25000000)&&N(s.lastOrdinal,s.firstOrdinal,25000000)&&s.lastOrdinal-s.firstOrdinal<512&&N(s.issuedRealMs)&&N(s.expiresRealMs,s.issuedRealMs+1)&&now>=s.issuedRealMs&&now<s.expiresRealMs&&N(s.startWorldMs,s.epochAt)&&N(s.endWorldMs,s.startWorldMs+1)}
function contextOK(c,s,now){return c?.verified===true&&c.source==='formal-npc-live-motion-context-v1'&&same(c,s,pins)&&same(c,s,['originDistrict'])&&N(c.worldVersion,1)&&N(c.worldMs,s.startWorldMs,s.endWorldMs)&&H(c.topologyHash)&&c.map?.at&&c.clock?.source==='formal-committed-processed-clock-v1'&&c.clock.ok===true&&c.clock.readyForActualActivities===true&&c.clock.paused===false&&same(c.clock,c,['epochId','epochAt','worldVersion'])&&c.clock.processedWorldMs===c.worldMs&&N(c.clock.authoritativeWorldMs,c.worldMs)&&c.clock.authoritativeWorldMs-c.worldMs<=300000&&c.clock.lagMs===c.clock.authoritativeWorldMs-c.worldMs&&N(c.clock.clockRevision)&&N(c.observedRealMs)&&now>=c.observedRealMs&&now-c.observedRealMs<=2000}
function dueOK(r,s,c,now,after){return K(r?.grantId)&&N(r.ordinal,Math.max(s.firstOrdinal,after+1),s.lastOrdinal)&&K(r.cid)&&N(r.generation,1)&&same(r,s,['receiptId','stateId'])&&r.topologyHash===c.topologyHash&&N(r.startWorldMs)&&N(r.endWorldMs,r.startWorldMs)&&r.startWorldMs<=c.worldMs&&r.endWorldMs>=c.worldMs&&N(r.issuedRealMs)&&N(r.expiresRealMs,r.issuedRealMs+1)&&r.issuedRealMs<=now&&now<r.expiresRealMs&&N(r.seq)&&xy([r.x,r.y])&&K(r.lastRequest)&&N(r.headRealMs)&&now-r.headRealMs>=100&&N(r.headWorldMs)&&r.headWorldMs<=c.worldMs&&N(r.headWorldVersion,1)&&r.headWorldVersion<=c.worldVersion}
const identityOK=(i,r,s)=>i?.verified===true&&i.source==='formal-generated-motion-identity-v1'&&i.active===true&&i.canonicalOverlay===false&&same(i,r,['cid','generation','ordinal'])&&same(i,s,['epochId','epochAt','originDistrict','receiptId','stateId']);
const headMatches=(p,r)=>p.head?.seq===r.seq&&p.head?.receiptId===r.lastRequest&&p.head?.realMs===r.headRealMs&&p.head?.position?.[0]===r.x&&p.head?.position?.[1]===r.y;
const isExactReceipt=(a,r,m,p)=>a&&a.lastRequest===m.receiptId&&a.seq===r.seq+1&&a.expectedSeq===r.seq&&a.x===m.position[0]&&a.y===m.position[1]&&a.priorMotionReceipt===r.lastRequest&&a.tickHash===p.tickHash&&a.activityReceipt===r.receiptId&&a.stateId===r.stateId&&a.grantId===r.grantId&&a.x0===r.x&&a.y0===r.y&&a.worldMs===p.worldMs&&a.worldVersion===p.worldVersion&&a.payloadHash===m.receiptId&&H(a.payloadHash)&&['walk','hold'].includes(a.kind)&&N(a.realMs,r.headRealMs+1)&&((a.kind==='walk'&&m.actualMovementCommitted===true&&a.realMs-r.headRealMs>=100&&a.realMs-r.headRealMs<=2000&&(a.x!==r.x||a.y!==r.y))||(a.kind==='hold'&&m.actualMovementCommitted===false&&a.x===r.x&&a.y===r.y));
const digest=async a=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(a)))),v=>v.toString(16).padStart(2,'0')).join('');
const one=(db,sql,...args)=>db.prepare(sql).bind(...args).first();
async function reserve(db,s,row,p,now){
 const a={scope_digest:s.scopeDigest,epoch_id:s.epochId,epoch_at:s.epochAt,ordinal:row.ordinal,cid:row.cid,generation:row.generation,grant_id:row.grantId,activity_receipt:row.receiptId,state_id:row.stateId,tick_hash:p.tickHash,topology_hash:row.topologyHash,expected_seq:row.seq,prior_motion_receipt:row.lastRequest,x0:row.x,y0:row.y,head_real_ms:row.headRealMs,started_real_ms:now,world_version:p.worldVersion,world_ms:p.worldMs};
 const id=await digest(['formal-npc-life-attempt-v1',Object.values(a),crypto.randomUUID()]);
 const keys=Object.keys(a);
 try{await db.prepare('INSERT INTO world63_rt_npc_life_attempt_v1(action_id,'+keys.join(',')+') VALUES('+Array(keys.length+1).fill('?').join(',')+')').bind(id,...Object.values(a)).run()}catch{}
 const saved=await one(db,'SELECT * FROM world63_rt_npc_life_attempt_v1 WHERE action_id=?',id);return saved&&same(saved,a,keys)&&saved.action_id===id?{id,...a}:null;
}
async function outcome(db,id,disposition,motionReceipt,code,at){
 try{await db.prepare('INSERT INTO world63_rt_npc_life_outcome_v1(action_id,disposition,motion_receipt,prewrite_code,confirmed_real_ms) VALUES(?,?,?,?,?)').bind(id,disposition,motionReceipt,code,at).run()}catch{}
 const o=await one(db,'SELECT * FROM world63_rt_npc_life_outcome_v1 WHERE action_id=?',id);return o?.disposition===disposition&&o.motion_receipt===motionReceipt&&o.prewrite_code===code&&o.confirmed_real_ms===at;
}
export function elapsedModelCursor(e,scope){
 // Only a verified monotonic elapsed simulation owner, never a displayed
 // calendar/year/Date label. Absence means no individual model preference.
 if(e?.source!=='formal-model-elapsed-cursor-v1'||e.verified!==true||e.epochId!==scope.epochId||e.epochAt!==scope.epochAt||!H(e.receiptHash)||!N(e.elapsedSimulationMs)||!N(e.modelOpeningElapsedMs)||e.elapsedSimulationMs<e.modelOpeningElapsedMs)return null;
 const ms=e.elapsedSimulationMs-e.modelOpeningElapsedMs;return {elapsedModelDay:Math.floor(ms/86400000)+1,minute:Math.floor(ms%86400000/60000)};
}

export function createNpcLifeActionQueue({readApprovedPartition,verifyApprovedPartition,readCurrentContext,readVerifiedIdentity,behavior,motionOwner,modelIntent,now=Date.now,maxWave=4}={}){
 const busy=new Set(),privateReceipts=new WeakSet();
 async function run(env,partitionId,cursor,authority){
  if(authority!==npcLifeActionAuthority||!env?.XILE_DB?.prepare||![readApprovedPartition,verifyApprovedPartition,readCurrentContext,readVerifiedIdentity,now].every(f=>typeof f==='function')||!behavior?.read||!motionOwner?.advance||!K(partitionId)||!N(maxWave,1,8)||busy.has(partitionId))return fail('life-action-owner-unavailable');
  busy.add(partitionId);const committed=[];let considered=0,blocked=0,atTarget=0,nextCursor=cursor??null,lastAttemptId=null;
  const stop=code=>fail(code,{considered,blocked,atTarget,confirmedActualSteps:committed.length,privateReceipts:committed,nextCursor,privateUnconfirmedAttemptId:lastAttemptId});
  try{
   const s=await readApprovedPartition(env,partitionId);if(!scopeOK(s,now())||s.scopeId!==partitionId||await verifyApprovedPartition(env,s)!==true)return stop('formal-action-partition-unverified');
   const after=cursor??s.firstOrdinal-1;if(!N(after,s.firstOrdinal-1,s.lastOrdinal))return stop('partition-cursor-invalid');
   const c=await readCurrentContext(env,s);if(!contextOK(c,s,now()))return stop('live-world-clock-or-map-not-ready');
   const at=now(),r=await env.XILE_DB.prepare(npcLifeDueSQL).bind(s.epochId,s.epochAt,s.receiptId,s.stateId,s.firstOrdinal,s.lastOrdinal,after,c.topologyHash,c.worldMs,at,maxWave+1).all();
   if(r?.success!==true||!Array.isArray(r.results)||r.results.length>maxWave+1||new Set(r.results.map(x=>x.ordinal)).size!==r.results.length)return stop('grant-due-window-unverified');
   for(const row of r.results.slice(0,maxWave)){
    if(!dueOK(row,s,c,at,nextCursor??after))return stop('grant-due-row-unverified');
    considered++;
    const fresh=await readCurrentContext(env,s);if(!contextOK(fresh,s,now())||!same(fresh,c,['worldVersion','worldMs','topologyHash'])||fresh.clock.clockRevision!==c.clock.clockRevision||!scopeOK(s,now())||await verifyApprovedPartition(env,s)!==true)return stop('partition-clock-or-approval-changed');
    const identity=await readVerifiedIdentity(env,{...Object.fromEntries(pins.map(k=>[k,s[k]])),originDistrict:s.originDistrict,ordinal:row.ordinal,receiptId:s.receiptId,stateId:s.stateId,worldVersion:fresh.worldVersion});
    if(!identityOK(identity,row,s)){blocked++;nextCursor=row.ordinal;continue}
    // Original model tick and owner map determine the current legal plan.
    // #1316 optional preference never supplies location/rights or overrides it.
    const p=await behavior.read(env,{...Object.fromEntries(pins.map(k=>[k,s[k]])),ordinal:row.ordinal,originDistrict:s.originDistrict,receiptId:s.receiptId,worldVersion:fresh.worldVersion,worldMs:fresh.worldMs,topologyHash:fresh.topologyHash,map:fresh.map},formalRoutineBehaviorAuthority);
    if(p?.ok!==true||p.source!=='formal-committed-routine-motion-plan-v1'||!same(p,row,['ordinal','cid','generation','receiptId','stateId','topologyHash'])||!headMatches(p,row)||!H(p.tickHash)){blocked++;nextCursor=row.ordinal;continue}
    // A verified original public approach can be the current point. Do not
    // reserve a motion attempt or walk to another venue just to keep moving.
    if(p.atVerifiedPublicEntrance===true&&p.route?.length===1&&xy(p.route[0])&&p.route[0][0]===row.x&&p.route[0][1]===row.y&&xy(p.target?.position)&&p.target.position[0]===row.x&&p.target.position[1]===row.y){atTarget++;nextCursor=row.ordinal;continue}
    let modelIntentAligned=null;const modelCursor=elapsedModelCursor(fresh.elapsedModelCursor,s);
    if(modelIntent?.read&&modelIntent?.isVerifiedIntent&&modelCursor){
     const advisory=await modelIntent.read(env,{epochId:s.epochId,epochAt:s.epochAt,originDistrict:s.originDistrict,ordinal:row.ordinal,...modelCursor},npcModelIntentAuthority);
     if(modelIntent.isVerifiedIntent(advisory))modelIntentAligned=advisory.activity===p.routine;
    }
    if(!scopeOK(s,now())||await verifyApprovedPartition(env,s)!==true)return stop('partition-approval-changed-before-motion');
    // Reserve one durable action journal row before original owner call.
    // Unknown outcomes survive isolate restart and block only that actor.
    const attempt=await reserve(env.XILE_DB,s,row,p,now());if(!attempt)return stop('action-reservation-unconfirmed');lastAttemptId=attempt.id;
    const m=await motionOwner.advance(env,{plan:p,grantId:row.grantId},formalRoutineMotionAuthority);
    if(m?.ok===false&&!m.noResubmit&&['routine-step-proof','motion-grant-unverified','motion-owner-required'].includes(m.code)){if(!await outcome(env.XILE_DB,attempt.id,'prewrite-aborted',null,m.code,now()))return stop('prewrite-abort-proof-unconfirmed');lastAttemptId=null;blocked++;nextCursor=row.ordinal;continue}
    if(m?.ok!==true||m.source!=='formal-routine-motion-owner-v1'||m.actualPositionCommitted!==true||!H(m.receiptId)||!xy(m.position)||m.seq!==row.seq+1)return stop('motion-owner-result-unconfirmed');
    const actual=await env.XILE_DB.prepare(npcLifeMotionReceiptSQL).bind(s.epochId,s.epochAt,String(row.ordinal),row.cid,row.generation,row.topologyHash,m.receiptId).first();
    if(!isExactReceipt(actual,row,m,p)||actual.realMs>now())return stop('new-durable-motion-receipt-unverified');
    if(!await outcome(env.XILE_DB,attempt.id,'durable',m.receiptId,null,now()))return stop('durable-action-outcome-unconfirmed');lastAttemptId=null;
    const proof=Object.freeze({source:'formal-life-new-durable-motion-v1',epochId:s.epochId,epochAt:s.epochAt,originDistrict:s.originDistrict,ordinal:row.ordinal,cid:row.cid,generation:row.generation,receiptId:m.receiptId,seq:actual.seq,position:Object.freeze([actual.x,actual.y]),realMs:actual.realMs,worldMs:actual.worldMs,worldVersion:actual.worldVersion,topologyHash:row.topologyHash,motion:actual.kind,modelIntentAligned});privateReceipts.add(proof);committed.push(proof);nextCursor=row.ordinal;
   }
   return {ok:true,code:'verified-bounded-life-action-wave',...flags,considered,blocked,atTarget,confirmedActualSteps:committed.length,privateReceipts:committed,nextCursor:r.results.length>maxWave?nextCursor:null,noResubmit:false};
  }catch{return stop('life-action-unconfirmed')}finally{busy.delete(partitionId)}
 }
 async function reconcile(env,partitionId,actionId,authority){
  if(authority!==npcLifeActionAuthority||!env?.XILE_DB?.prepare||!K(partitionId)||!H(actionId)||busy.has(partitionId))return fail('reconciliation-owner-required');
  busy.add(partitionId);
  try{
   const scope=await readApprovedPartition(env,partitionId);if(!scopeOK(scope,now())||scope.scopeId!==partitionId||await verifyApprovedPartition(env,scope)!==true)return fail('reconciliation-scope-unverified');
   const db=env.XILE_DB,a=await one(db,'SELECT * FROM world63_rt_npc_life_attempt_v1 WHERE action_id=?',actionId);
   if(!a||a.scope_digest!==scope.scopeDigest||a.epoch_id!==scope.epochId||a.epoch_at!==scope.epochAt||a.activity_receipt!==scope.receiptId||a.state_id!==scope.stateId||!N(a.ordinal,scope.firstOrdinal,scope.lastOrdinal))return fail('reconciliation-attempt-unverified');
   const old=await one(db,'SELECT disposition FROM world63_rt_npc_life_outcome_v1 WHERE action_id=?',actionId);
   if(old)return {ok:true,code:'action-outcome-already-recorded',...flags,disposition:old.disposition,additionalMotionWrites:0};
   const head=await one(db,"SELECT seq,last_request lastRequest FROM world63_formal_motion_heads WHERE epoch_id=? AND epoch_at=? AND subject_kind='generated-npc' AND subject_key=? AND cid=? AND generation=? AND topology_hash=?",a.epoch_id,a.epoch_at,String(a.ordinal),a.cid,a.generation,a.topology_hash);
   if(head?.seq!==a.expected_seq+1||!H(head.lastRequest))return fail('no-exact-new-durable-receipt-no-resubmit');
   const r=await one(db,npcLifeMotionReceiptSQL,a.epoch_id,a.epoch_at,String(a.ordinal),a.cid,a.generation,a.topology_hash,head.lastRequest);
   const prior={seq:a.expected_seq,lastRequest:a.prior_motion_receipt,receiptId:a.activity_receipt,stateId:a.state_id,grantId:a.grant_id,x:a.x0,y:a.y0,headRealMs:a.head_real_ms};
   const motion={receiptId:r?.lastRequest,position:[r?.x,r?.y],actualMovementCommitted:r?.kind==='walk'};
   if(!isExactReceipt(r,prior,motion,{tickHash:a.tick_hash,worldVersion:a.world_version,worldMs:a.world_ms})||r.realMs<a.started_real_ms||r.realMs>now()||await verifyApprovedPartition(env,scope)!==true)return fail('reconciliation-original-receipt-mismatch');
   if(!await outcome(db,actionId,'durable',r.lastRequest,null,now()))return fail('reconciliation-outcome-unconfirmed');
   return {ok:true,code:'reconciled-exact-existing-motion-only',...flags,additionalMotionWrites:0,confirmedActualSteps:1};
  }catch{return fail('reconciliation-unconfirmed-no-resubmit')}finally{busy.delete(partitionId)}
 }
 return Object.freeze({run,reconcile,isVerifiedMotionReceipt:p=>privateReceipts.has(p)});
}
