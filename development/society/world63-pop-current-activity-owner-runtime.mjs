// Source-only, existing national-continuous owner feed adapter. No public or
// alternate route, clock writer, queue trigger, identity or economy authority.
import {createFormalPopulationStateInitializer,formalPopulationStateAuthority} from './world63-pop-initial-simulation-state.mjs';
import {createActivityInitializationJobVerifier} from './world63-pop-national-activity-owner-runtime.mjs';
import {createCurrentModelSegmentOwner,currentSegmentAuthority,currentSegmentScopeDigest,CURRENT_SEGMENT_MODE} from './world63-pop-current-activity-epoch.mjs';
export const currentModelOwnerFeed='formal-national-pop-continuous-activity-national-owner-v1';
const host='https://xn--fjqs1p.shop',path='/api/world/world63/society';
const oldWriteScopes=['WORLD63_POP_COMPACT_ISOLATED_PILOT_SCOPE','WORLD63_NPC_ECONOMY_ZERO_OPEN','WORLD63_POP_FORMAL_SIMULATION_ADMISSION_PILOT_SCOPE','WORLD63_POP_FORMAL_BULK_SCHEDULER_PILOT_SCOPE','WORLD63_POP_FORMAL_NATIONAL_600K_SCOPE','WORLD63_POP_INITIAL_SIMULATION_SCOPE','WORLD63_POP_ACTIVITY_INCREMENTAL_SCOPE'];
const pins=['epochId','epochAt','manifestId','sourceIdentityRoot','allocationHash','baseRangePlanHash','appendTrancheId'];
const flags={simulationOnly:true,formalPresence:false,rightsAuthority:false,actualResidentsAdded:0,actualEmploymentAdded:0,actualAttendanceAdded:0,actualPurchasesAdded:0,actualAssetWrites:0,actualOccupancyWrites:0,worldClockWrites:0};
const response=(status,x)=>new Response(JSON.stringify({...x,...flags}),{status,headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Vary':'Cookie, Accept'}});
const fail=(status,code)=>response(status,{ok:false,code,noResubmit:true});
const H=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x),N=x=>Number.isSafeInteger(x)&&x>=0;
const exact=(a,b,ks)=>ks.every(k=>a?.[k]===b?.[k]);
const tickPlanSQL=`SELECT json_extract(x.value,'$.receiptId') receiptId,COALESCE(t.sequence,0) expectedSequence,
 COALESCE(t.through_world_ms,json_extract(x.value,'$.currentThroughWorldMs')) throughWorldMs
 FROM world63_pop_current_activity_epoch_v1 e JOIN json_each(e.scope_json,'$.entries') x
 LEFT JOIN world63_pop_current_activity_tick_v1 t ON t.state_id=json_extract(x.value,'$.stateId')
 AND t.sequence=(SELECT MAX(sequence) FROM world63_pop_current_activity_tick_v1 WHERE state_id=json_extract(x.value,'$.stateId'))
 WHERE e.scope_id=? AND e.scope_digest=? AND NOT EXISTS(SELECT 1 FROM world63_pop_current_activity_revocation_v1 z WHERE z.scope_id=e.scope_id)
 AND COALESCE(t.through_world_ms,json_extract(x.value,'$.currentThroughWorldMs'))<MIN(?,e.end_world_ms)
 ORDER BY throughWorldMs ASC,json_extract(x.value,'$.firstOrdinal') ASC LIMIT 12`;
const summarySQL=`SELECT a.scope_id,a.scope_digest,a.approved_partition_count,a.approved_initialized_count,
 COUNT(t.state_id) currentPartitionsWithReceipts,COALESCE(SUM(t.active_count),0) modelActorsAtLastReceipts,
 MIN(COALESCE(t.through_world_ms,json_extract(x.value,'$.currentThroughWorldMs'))) minCurrentThrough,
 MAX(COALESCE(t.through_world_ms,json_extract(x.value,'$.currentThroughWorldMs'))) maxCurrentThrough
 FROM world63_pop_current_activity_epoch_v1 a JOIN json_each(a.scope_json,'$.entries') x
 LEFT JOIN world63_pop_current_activity_tick_v1 t ON t.state_id=json_extract(x.value,'$.stateId')
 AND t.sequence=(SELECT MAX(sequence) FROM world63_pop_current_activity_tick_v1 WHERE state_id=json_extract(x.value,'$.stateId'))
 WHERE a.scope_id=? AND a.scope_digest=? AND NOT EXISTS(SELECT 1 FROM world63_pop_current_activity_revocation_v1 z WHERE z.scope_id=a.scope_id)
 GROUP BY a.scope_id`;
async function opBody(request){
 const reader=request.body?.getReader();if(!reader)return null;try{let n=0,parts=[];for(;;){const r=await reader.read();if(r.done)break;n+=r.value.length;if(n>64){await reader.cancel();return null};parts.push(r.value)}
 const b=new Uint8Array(n);let pos=0;for(const v of parts){b.set(v,pos);pos+=v.length}const q=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(b));return q&&Object.getPrototypeOf(q)===Object.prototype&&Object.keys(q).length===1&&['open','advance'].includes(q.op)?q.op:null}catch{return null}
}
export function createCurrentModelSegmentRuntime({authorize,c38,readClock,readProcessedClock,initializationDeploymentApproval,privateScopeJson=null,deploymentApproval=null,physicalBindingProof=null,now=Date.now}={}){
 // All three are compiled server-only artifacts from the verified release
 // operation. No scope or database proof is drawn from HTTP or mutable env text.
 if(typeof privateScopeJson!=='string'||privateScopeJson.length>1500000||!Object.isFrozen(deploymentApproval)||!Object.isFrozen(physicalBindingProof)||physicalBindingProof?.verified!==true||physicalBindingProof.bindingName!=='XILE_DB'||physicalBindingProof.databaseHash!==deploymentApproval?.databaseHash||initializationDeploymentApproval?.verifiedFormalDatabase!==true||initializationDeploymentApproval.formalDatabaseHash!==physicalBindingProof.databaseHash||deploymentApproval?.mode!==CURRENT_SEGMENT_MODE)return null;
 let s;try{s=JSON.parse(privateScopeJson)}catch{return null}
 if(!s||s.scopeDigest!==deploymentApproval.scopeDigest||!Array.isArray(s.entries)||!s.entries.length||s.entries.some(e=>e.initializationApprovalId!==initializationDeploymentApproval.jobId))return null;
 const stateInitializer=createFormalPopulationStateInitializer({c38,readApprovedInitializationScope:async()=>null});
 const verifyInit=createActivityInitializationJobVerifier({initializationDeploymentApproval});
 const verifyDatabase=async env=>{
  if(!env?.XILE_DB?.batch)return null;
  const p=await verifyInit(env,{jobId:initializationDeploymentApproval.jobId,initializationApprovalId:initializationDeploymentApproval.jobId,formalDatabaseHash:physicalBindingProof.databaseHash,...Object.fromEntries(pins.map(k=>[k,s[k]]))});
  if(p?.verified!==true||!exact(p,s,pins))return null;
  const slots=new Map(p.slotProofs.map(x=>[x.receiptId,x]));
  if(s.entries.some(e=>!exact(slots.get(e.receiptId),{receiptId:e.receiptId,originDistrict:e.originDistrict,firstOrdinal:e.firstOrdinal,lastOrdinal:e.lastOrdinal,approvalHash:e.initializationApprovalHash},['receiptId','originDistrict','firstOrdinal','lastOrdinal','approvalHash'])))return null;
  return {verified:true,databaseHash:physicalBindingProof.databaseHash};
 };
 const readPartition=(env,q)=>stateInitializer.readInitializedPartition(env,q,formalPopulationStateAuthority);
 const owner=createCurrentModelSegmentOwner({deploymentApproval,readVerifiedDatabaseIdentity:verifyDatabase,readInitializedPartition:readPartition,readClock,now});
 let busy=false;
 return async function handle(request,env){
  let u;try{u=new URL(request.url)}catch{return fail(404,'not-found')};
  if(u.origin!==host||u.pathname!==path||u.searchParams.get(currentModelOwnerFeed)!==null||u.searchParams.get('feed')!==currentModelOwnerFeed||u.searchParams.getAll('feed').length!==1||[...u.searchParams.keys()].length!==1)return fail(404,'not-found');
  if(env?.SOCIETY!=='enabled'||env.WORLD63_OWNER_ROLLOUT!=='owner-approved-v1'||env.WORLD63_DUAL_PHASE!=='cutover-v1'||typeof authorize!=='function'||typeof readClock!=='function'||typeof readProcessedClock!=='function'||typeof env.XILE_OWNER_UID!=='string'||!env.XILE_OWNER_UID||oldWriteScopes.some(k=>!!env[k]&&env[k]!=='disabled'))return fail(404,'not-open');
  let uid;try{uid=await authorize(request,env)}catch{}if(uid!==env.XILE_OWNER_UID)return fail(403,'owner-required');
  if(request.headers.get('Sec-Fetch-Site')==='cross-site')return fail(400,'same-origin-required');
  if(request.method!=='GET'&&request.method!=='POST')return fail(405,'method-not-allowed');
  let op='status';if(request.method==='POST'){if(request.headers.get('Origin')!==u.origin||request.headers.get('X-Xile-Map-Mode')!=='national-63')return fail(400,'same-origin-required');op=await opBody(request);if(!op)return fail(400,'invalid-op')}
  if(busy)return fail(409,'wave-in-flight');busy=true;
  try{
   if(await currentSegmentScopeDigest(s)!==s.scopeDigest||!H(s.scopeDigest)||now()<s.issuedRealMs||now()>=s.expiresRealMs||!await verifyDatabase(env))return fail(409,'signed-private-scope-or-initializer-unverified');
   const state=await owner.inspect(env,s,currentSegmentAuthority);if(!state.ok)return response(409,state);
   const c=await readProcessedClock(env);if(c?.ok!==true||c.source!=='formal-committed-processed-clock-v1'||!exact(c,s,['epochId','epochAt'])||!N(c.worldVersion)||!N(c.processedWorldMs)||!N(c.authoritativeWorldMs)||!N(c.clockRevision)||c.paused!==false||c.readyForActualActivities!==true||c.authoritativeWorldMs<c.processedWorldMs||c.authoritativeWorldMs-c.processedWorldMs>300000)return fail(409,'ordinary-committed-world-clock-catchup-needed');
   const db=env.XILE_DB;
   if(op==='status'){const summary=await db.prepare(summarySQL).bind(s.scopeId,s.scopeDigest).first();return response(200,{ok:true,code:'read-only-model-status',scopeOpened:!!summary,approvedPartitions:s.approvedPartitionCount,approvedInitializedCount:s.approvedInitializedCount,baselineWorldMs:s.baselineWorldMs,modelCurrentPartitionsWithReceipts:summary?.currentPartitionsWithReceipts??0,modelActorsAtLastReceipts:summary?.modelActorsAtLastReceipts??0,firstCurrentThrough:summary?.minCurrentThrough??null,lastCurrentThrough:summary?.maxCurrentThrough??null,committedWorldMs:c.processedWorldMs,worldVersion:c.worldVersion,historicalGapModeledPersonMs:0})}
   if(op==='open'){const out=await owner.open(env,s,currentSegmentAuthority);return response(out.ok?200:409,out)}
   const opened=await db.prepare('SELECT scope_id FROM world63_pop_current_activity_epoch_v1 WHERE scope_id=? AND scope_digest=? AND NOT EXISTS(SELECT 1 FROM world63_pop_current_activity_revocation_v1 z WHERE z.scope_id=?)').bind(s.scopeId,s.scopeDigest,s.scopeId).first();if(!opened)return fail(409,'baseline-missing-or-revoked');
   const due=(await db.prepare(tickPlanSQL).bind(s.scopeId,s.scopeDigest,c.processedWorldMs).all()).results;
   if(!Array.isArray(due))return fail(409,'due-plan-unverified');if(!due.length)return response(200,{ok:true,code:'no-positive-current-interval-due',confirmedNewTicks:0,noResubmit:true});
   const out=await owner.advanceWave(env,{scopeId:s.scopeId,partitions:due.map(({receiptId,expectedSequence})=>({receiptId,expectedSequence}))},currentSegmentAuthority);
   // Do not return per-actor state/receipt details on an HTTP surface.
   const {ticks,unchanged,...publicSummary}=out;return response(out.ok?200:409,publicSummary);
  }catch{return fail(503,'current-model-owner-result-unknown')}finally{busy=false}
 };
}
