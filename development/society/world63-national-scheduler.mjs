// The scheduler is read-only. A separately enabled activity owner can
// submit one prepared wave to the original, registered #1021 queue.
// Directory hints are never scope or appointment proofs.
import {readClock} from './worker.mjs';
import {readFormalProcessedClockContract} from './world63-formal-world-catchup.mjs';
import {createActivityInitializationJobVerifier} from './world63-pop-national-activity-owner-runtime.mjs';
import {createFormalPopulationStateInitializer,formalPopulationStateAuthority} from './world63-pop-initial-simulation-state.mjs';
import {createFormalPopulationActivityScheduler,formalPopulationActivityAuthority} from './world63-pop-national-daily-activity.mjs';
import {createNationalWorkIntents,nationalWorkIntentAuthority} from './world63-national-work-intents.mjs';

export const nationalSchedulerAuthority=Symbol('read approved district activity and verified daily plans');
const registered=new WeakMap(),submitters=new WeakMap();
export const nationalActivityAuthority=Symbol('server-only approved activity handoff');
export function createNationalActivityRunner(env,scheduler,options,authority){
 if(authority!==nationalActivityAuthority||options?.enabled!==true||!isNationalScheduler(scheduler,env?.XILE_DB))return null;
 const submit=submitters.get(scheduler);
 if(!submit||submit.env!==env)return null;
 return Object.freeze({advance:wave=>submit.advance(wave,options)});
}
export const isNationalScheduler=(scheduler,db)=>!!db&&registered.get(scheduler)===db;
const pins=['epochId','epochAt','manifestId','sourceIdentityRoot','allocationHash','baseRangePlanHash','appendTrancheId'];
const stamps=['epochId','epochAt','worldVersion','processedWorldMs','clockRevision'];
const same=(a,b,keys)=>keys.every(k=>a?.[k]===b?.[k]);
const pick=(obj,keys)=>Object.fromEntries(keys.map(k=>[k,obj[k]]));
const flags={writes:0,dispatchAllowed:false,authorizesPay:false,authorizesEmployment:false,authorizesAttendance:false};
const no=code=>({ok:false,code,...flags});
const first=(db,sql,...a)=>db.prepare(sql).bind(...a).first();
const off=env=>env.SOCIETY!=='enabled'||env.WORLD63_OWNER_ROLLOUT!=='owner-approved-v1'||env.WORLD63_DUAL_PHASE!=='cutover-v1';
const liveSQL=`SELECT j.approval_hash FROM world63_pop_activity_queue_job_v1 j JOIN world63_pop_activity_approval_v1 a
 ON a.activity_approval_id=j.job_id AND a.approval_hash=j.approval_hash AND a.origin_district=j.origin_district
 WHERE j.job_id=? AND j.scope_digest=? AND j.manifest_json=?
 AND NOT EXISTS(SELECT 1 FROM world63_pop_activity_revocation_v1 WHERE activity_approval_id IN (j.job_id,?))
 AND NOT EXISTS(SELECT 1 FROM world63_pop_initial_simulation_revocation_v1 WHERE initialization_approval_id=j.initialization_approval_id)
 AND NOT EXISTS(SELECT 1 FROM world63_c38_allocation_revocations WHERE manifest_id=a.manifest_id)
 AND EXISTS(SELECT 1 FROM society_pop_append_tranche_activations v WHERE v.tranche_id=a.append_tranche_id
  AND v.epoch_id=a.epoch_id AND v.epoch_at=a.epoch_at AND NOT EXISTS(SELECT 1 FROM society_pop_append_tranche_revocations z
   WHERE z.tranche_id=v.tranche_id OR z.approval_id=v.approval_id))`;
const committedSQL=`SELECT t.tick_hash,t.overlay_digest,t.current_overlay_ordinals,c.wave_id,s.due_world_ms
 FROM world63_pop_activity_queue_slot_v1 s
 JOIN world63_pop_activity_tick_v1 t ON t.state_id=s.state_id AND t.sequence=s.sequence AND t.activity_approval_id=s.job_id
  AND t.receipt_id=s.receipt_id AND t.tick_hash=s.cursor_hash AND t.through_world_ms=s.through_world_ms
 JOIN world63_pop_activity_queue_claim_v1 c ON c.job_id=s.job_id AND c.state_id=s.state_id AND c.receipt_id=s.receipt_id
  AND c.expected_sequence+1=t.sequence AND c.expected_hash=t.previous_hash AND c.expected_from=t.from_world_ms AND c.target_through=t.through_world_ms
 JOIN world63_pop_activity_queue_claim_outcome_v1 o ON o.claim_id=c.claim_id AND o.disposition='durable'
  AND o.resulting_sequence=t.sequence AND o.resulting_hash=t.tick_hash
 WHERE s.job_id=? AND s.state_id=? AND s.receipt_id=? AND s.status<>'claimed' AND s.claim_id IS NULL
  AND c.expected_sequence=? AND c.expected_hash=? AND c.target_through=? AND t.approval_hash=?
  AND t.world_version=? AND t.processed_world_ms=? AND t.clock_revision=?
  AND EXISTS(SELECT 1 FROM world63_pop_simulation_admission_v1 a
   JOIN world63_pop_compact_identity_review_v1 r ON r.receipt_id=a.receipt_id
   WHERE a.receipt_id=s.receipt_id AND r.first_ordinal=s.first_ordinal AND r.last_ordinal=s.last_ordinal
    AND NOT EXISTS(SELECT 1 FROM world63_pop_simulation_admission_revocation_v1 z WHERE z.approval_id=a.approval_id)
    AND NOT EXISTS(SELECT 1 FROM world63_pop_compact_review_revocation_v1 z WHERE z.campaign_id=r.campaign_id))`;

// A check-in legitimately changes the compact tick's excluded member
// digest. Reconstruct its exact predecessor only for proven, one-revision
// on-duty events committed under this same head. No other edit is tolerated.
const overlayHash=async(id,rows)=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',
 new TextEncoder().encode(JSON.stringify(['formal-initial-simulation-overlay-v1',id,rows])))),v=>v.toString(16).padStart(2,'0')).join('');
async function attendanceOnly(db,p,head,digest,proofs){
 const changes=proofs.filter(x=>x.receiptId===p.receiptId);
 if(!changes.length)return false;
 const response=await db.prepare(`SELECT m.ordinal,m.cid,m.generation,m.revision,m.state_hash,e.prior_state_hash,e.proof_id,
  json_extract(m.current_json,'$.attendance.siteId') site_id,json_extract(m.current_json,'$.attendance.assignmentId') assignment_id
  FROM society_pop_members m LEFT JOIN society_pop_events e ON e.epoch_id=m.epoch_id AND e.epoch_at=m.epoch_at AND e.ordinal=m.ordinal
  AND e.request_id=m.last_request AND e.revision=m.revision AND e.next_state_hash=m.state_hash AND e.event_type='attendance'
  AND e.world_version=? AND e.world_ms=? AND e.cid=m.cid AND e.generation=m.generation
  AND json_extract(m.current_json,'$.attendance.duty')='on-duty' AND json_extract(m.current_json,'$.attendance.proofReceipt')=e.proof_id
  AND EXISTS(SELECT 1 FROM society_pop_authority_proofs z WHERE z.epoch_id=e.epoch_id AND z.epoch_at=e.epoch_at
   AND z.proof_id=e.proof_id AND z.authority_domain='formal-attendance' AND z.consumed_request='event:'||e.request_id)
  WHERE m.epoch_id=? AND m.epoch_at=? AND m.ordinal BETWEEN ? AND ? ORDER BY m.ordinal LIMIT 513`)
  .bind(head.worldVersion,head.processedWorldMs,head.epochId,head.epochAt,p.firstOrdinal,p.lastOrdinal).all();
 if(!response?.success||response.results.length!==p.currentOverlayOrdinals.length)return false;
 const before=[],after=[];let matched=0;
 for(const r of response.results){
  const c=changes.find(x=>x.ordinal===r.ordinal),id=[r.ordinal,r.cid,r.generation];
  after.push([...id,r.revision,r.state_hash]);
  if(!c){before.push(after.at(-1));continue}
  if(!r.proof_id||r.proof_id!==c.proofReceipt||r.revision!==c.memberRevision+1||r.site_id!==c.siteId||r.assignment_id!==c.assignmentId)return false;
  matched++;before.push([...id,r.revision-1,r.prior_state_hash]);
 }
 return matched===changes.length&&await overlayHash(p.receiptId,before)===digest&&await overlayHash(p.receiptId,after)===p.currentOverlayDigest;
}

export const readSchedulerClock=env=>readFormalProcessedClockContract(env,{readClock});

export function createNationalScheduler(env,modules,options={},authority){
 const db=env?.XILE_DB,{directory,queue}=modules??{};
 if(authority!==nationalSchedulerAuthority||options.enabled!==true||!db?.batch||!directory?.createIncrementalDueDirectory||
  !queue?.createIncrementalActivityQueue||typeof options.readApprovedDistrict!=='function')return null;
 const now=options.now??Date.now;
 const initializer=createFormalPopulationStateInitializer({c38:options.c38,readApprovedInitializationScope:async()=>null});
 const readInitializedPartition=options.readInitializedPartition??((e,q)=>initializer.readInitializedPartition(e,q,formalPopulationStateAuthority));
 const readApprovedInitializationJob=options.readApprovedInitializationJob??createActivityInitializationJobVerifier(options);
 const activity=createFormalPopulationActivityScheduler({readInitializedPartition});
 const work=createNationalWorkIntents(env,modules,options.workOwners,nationalWorkIntentAuthority);
 const lookup=directory.createIncrementalDueDirectory({readProcessedClock:readSchedulerClock,now});

 async function readDue(cursor=null){
  if(off(env)||options.enabled!==true||env.XILE_DB!==db)return no('scheduler-disabled');
  const r=await lookup(env,cursor,directory.formalActivityDueDirectoryAuthority);
  if(!r?.ok)return no(r?.code??'directory-unavailable');
  return {...r,hints:r.hints.map(x=>({...x,head:r.head})),...flags};
 }
 async function check(hint){
  if(off(env)||env.XILE_DB!==db||options.enabled!==true)return null;
  const grant=await options.readApprovedDistrict({...hint}),s=await queue.parseIncrementalActivityScope(grant?.rawScope,now());
  if(!s||env.WORLD63_POP_ACTIVITY_INCREMENTAL_SCOPE&&env.WORLD63_POP_ACTIVITY_INCREMENTAL_SCOPE!==grant.rawScope||!same(hint,s,['jobId','scopeDigest','originDistrict']))return null;
  const e={...env,WORLD63_POP_ACTIVITY_INCREMENTAL_SCOPE:grant.rawScope};
  const controller=queue.createIncrementalActivityQueue({readClock,readProcessedClock:readSchedulerClock,now,
   readApprovedInitializationJob,readInitializedPartition,deploymentApproval:grant.deploymentApproval});
  const status=await controller.status(e,queue.formalIncrementalActivityQueueAuthority);
  if(!status?.ok||status.registered!==true||status.unresolved!==0||status.n!==s.entries.length)return null;
  const init=await readApprovedInitializationJob(e,{...pick(s,pins),jobId:s.initializationJobId,
   initializationApprovalId:s.initializationApprovalId,formalDatabaseHash:s.formalDatabaseHash});
  if(init?.verified!==true||!same(init,s,[...pins,'initializationApprovalId','sourcePlanDigest'])||init.jobId!==s.initializationJobId||
   !s.entries.every(x=>init.slotProofs.some(y=>y.originDistrict===s.originDistrict&&same(x,y,['receiptId','approvalHash','firstOrdinal','lastOrdinal']))))return null;
  const live=await first(db,liveSQL,s.jobId,s.scopeDigest,JSON.stringify(s),s.priorActivityApprovalId);
  const head=await readSchedulerClock(env);
  if(!live||!head?.readyForActualActivities||!same(head,hint.head,stamps)||!same(head,s,['epochId','epochAt'])||
   head.processedWorldMs<s.startWorldMs||head.processedWorldMs>s.endWorldMs||now()>=s.expiresRealMs)return null;
  return {s,head,approvalHash:live.approval_hash,controller,rawScope:grant.rawScope};
 }
 async function prepare(hint,accept){
  try{
   const grant=await check(hint);if(!grant)return no('job-or-clock-unverified');
   const {s,head}=grant;
   const used=await first(db,'SELECT COUNT(*) n FROM world63_pop_activity_queue_claim_v1 WHERE job_id=? AND real_hour=?',s.jobId,Math.floor(now()/3600000));
   if(!Number.isSafeInteger(used?.n)||used.n>=s.maxClaimsHour)return no('hour-budget-exhausted');
   const r=await db.prepare(queue.incrementalActivityDueSQL).bind(s.jobId,head.processedWorldMs,Math.min(3,s.maxClaimsHour-used.n)).all();
   if(r?.success!==true||!r.results?.length||r.results.length>3)return no('no-confirmed-due-slots');
   const slots=r.results.map(x=>({receiptId:x.receipt_id,stateId:x.state_id,sequence:x.sequence,hash:x.cursor_hash,target:x.due_world_ms}));
   const wave={...pick(s,['jobId','scopeDigest','originDistrict']),head:pick(head,stamps),slots};
   if(accept)return accept(wave,grant);
   return {ok:true,wave,...flags};
  }catch{return no('wave-read-unavailable')}
 }
 const prepareWave=hint=>prepare(hint);
 // Serialize a given scheduler. Independent instances are serialized by
 // #1021's durable claim CAS. We never release a claim or authorize a job.
 let running=false;
 async function advance(input,activityOptions){
  const enabled=()=>!off(env)&&env.XILE_DB===db&&options.enabled===true&&activityOptions.enabled===true;
  if(!enabled()||running)return no('activity-disabled-or-busy');
  running=true;
  let submitted=false;
  const unconfirmed=reason=>({ok:false,code:'queue-advance-unconfirmed',reason,
   submitted:true,confirmedDurableTicks:null,dispatchAllowed:false,authorizesPay:false,
   authorizesEmployment:false,authorizesAttendance:false});
  try{
   const wave=structuredClone(input);
   // Retry a lost response against durable tick and claim outcomes first.
   // Unresolved claims, changed clocks or a different next wave fail closed.
   const replay=await reviewWave(wave,[]);
   if(!enabled())return no('activity-disabled-or-busy');
   if(replay.ok)return {...replay,replayed:true,submitted:false,confirmedNewTicks:0,
    confirmedDurableTicks:wave.slots.length};
   return await prepare(wave,async(ready,{controller,rawScope})=>{
    if(!enabled()||JSON.stringify(ready)!==JSON.stringify(wave)||
     env.WORLD63_POP_ACTIVITY_INCREMENTAL_SCOPE&&env.WORLD63_POP_ACTIVITY_INCREMENTAL_SCOPE!==rawScope)
     return no('stale-or-unconfirmed-wave');
    submitted=true;
    const result=await controller.runDue({...env,WORLD63_POP_ACTIVITY_INCREMENTAL_SCOPE:rawScope},
     queue.formalIncrementalActivityQueueAuthority);
    if(!result?.ok||result.confirmedDurableTicks!==wave.slots.length||result.claimed!==wave.slots.length)
     return unconfirmed(result?.code);
    // A committed activity tick is not a job, a check-in, or a wage.
    const {writes,...review}=await reviewWave(wave,[]);
    if(!enabled())return unconfirmed('activity-disabled-after-submit');
    return {...review,replayed:false,submitted:true,confirmedDurableTicks:result.confirmedDurableTicks,
     confirmedNewTicks:result.confirmedNewTicks};
   });
  }catch{return submitted?unconfirmed('queue-result-unknown'):no('wave-read-unavailable')}
  finally{running=false}
 }
 // One keyset page for a host with multiple independently registered
 // districts. Persist the selected waves before handing them to owners.
 // The cursor never claims a slot, and blocked jobs remain visible.
 async function preparePage(cursor=null){
  try{
   const page=await readDue(cursor);
   if(!page.ok)return page;
   if(!Array.isArray(page.hints)||page.hints.length>8||
    new Set(page.hints.map(h=>h.jobId)).size!==page.hints.length||
    page.mayHaveMore&&(!page.cursor||!same(page.cursor.head,page.head,stamps)||
     !page.reset&&same(page.cursor,cursor,['jobId','dueWorldMs','stateId'])))return no('unverified-directory-page');
   const waves=[],blocked=[];
   for(const hint of page.hints){
    const next=await prepareWave(hint);
    if(!next.ok)blocked.push({...pick(hint,['jobId','originDistrict']),code:next.code});
    else waves.push(next.wave);
   }
   const end=await readSchedulerClock(env);
   if(off(env)||options.enabled!==true||env.XILE_DB!==db||!end?.readyForActualActivities||
    !same(end,page.head,stamps))return no('directory-head-changed');
   return {ok:true,code:'prepared-page-only',head:page.head,reset:page.reset,consumed:page.consumed,
    cursor:page.cursor,mayHaveMore:page.mayHaveMore,waves,blocked,...flags};
  }catch{return no('directory-page-unavailable')}
 }
 async function inspect(grant,x,proofs){
  const {s,head,approvalHash}=grant,entry=s.entries.find(y=>y.receiptId===x.receiptId);
  if(!entry)return null;
  const row=await first(db,committedSQL,s.jobId,x.stateId,x.receiptId,x.sequence,x.hash,x.target,approvalHash,
   head.worldVersion,head.processedWorldMs,head.clockRevision);
  if(!row||row.due_world_ms!==null&&row.due_world_ms<=head.processedWorldMs)return null;
  const q={...pick(s,pins),receiptId:x.receiptId};
  const part=await readInitializedPartition(env,q);
  if(!part?.ok||part.initializationApprovalHash!==entry.approvalHash||part.initializationApprovalId!==s.initializationApprovalId||
   part.originDistrict!==s.originDistrict||!same(part,entry,['firstOrdinal','lastOrdinal'])||!same(part,head,['worldVersion','processedWorldMs'])||
   part.stateId!==x.stateId||JSON.stringify(part.currentOverlayOrdinals)!==row.current_overlay_ordinals)return null;
  const tick=await activity.readPartitionHead(env,q,formalPopulationActivityAuthority);
  const changed=proofs.some(x=>x.receiptId===part.receiptId);
  if(!tick||tick.projectionCurrent!==!changed||changed&&!await attendanceOnly(db,part,head,row.overlay_digest,proofs)||tick.currentOverlayDigest!==part.currentOverlayDigest||tick.tickHash!==row.tick_hash||
   tick.sequence!==x.sequence+1||tick.throughWorldMs!==x.target||tick.currentWorldVersion!==head.worldVersion||
   tick.currentProcessedWorldMs!==head.processedWorldMs||tick.stateId!==x.stateId)return null;
  return {part,tick,waveId:row.wave_id};
 }
 async function reviewWave(input,proofs){
  try{
   const wave=structuredClone(input);
   if(!Array.isArray(wave?.slots)||!wave.slots.length||wave.slots.length>3||new Set(wave.slots.map(x=>x.stateId)).size!==wave.slots.length)return no('invalid-wave');
   if(proofs.some(p=>!wave.slots.some(x=>x.receiptId===p.receiptId))||new Set(proofs.map(p=>p.ordinal)).size!==proofs.length)
    return no('invalid-attendance-receipts');
   const grant=await check(wave);if(!grant)return no('job-or-clock-unverified');
   const {s,head}=grant,partitions=[],dueWork=[];
   let waveId;
   for(const slot of wave.slots){
    const proof=await inspect(grant,slot,proofs);
    if(!proof||waveId&&waveId!==proof.waveId)return no('wave-not-current-or-unconfirmed');
    waveId=proof.waveId;
    const {part,tick}=proof;
    // Canonical overlays are excluded from the compact simulation. Their
    // own formal receipts are the only possible source of shifts and plans.
    const review=await work.readPartition({...pick(s,pins),worldVersion:head.worldVersion,worldMs:head.processedWorldMs,
     originDistrict:s.originDistrict,city:part.baselineCity,firstOrdinal:part.firstOrdinal,count:part.count,
     campaignId:s.jobId,partitionId:part.receiptId});
    if(!review.ok||review.scope.worldVersion!==head.worldVersion||review.scope.worldMs>head.processedWorldMs+300000||
     JSON.stringify(review.plans.map(p=>p.ordinal))!==JSON.stringify(part.currentOverlayOrdinals))return no('work-snapshot-unverified');
    for(const p of review.plans)for(const t of p.daily?.tasks??[]){
     if(t.kind==='work-check-in'&&t.from<=head.processedWorldMs&&head.processedWorldMs<t.to&&p.assignment)
      dueWork.push({ordinal:p.ordinal,memberRevision:p.memberRevision,assignmentId:p.assignment.assignmentId,planId:p.daily.planId,
       receiptId:part.receiptId,siteId:t.target,shiftReceipt:t.sourceReceipt,from:t.from,to:t.to});
    }
    partitions.push({receiptId:part.receiptId,tickHash:tick.tickHash,throughWorldMs:tick.throughWorldMs,
     simulationOnlyCount:tick.activeCount,plans:review.plans,reviewDigest:review.digest});
   }
   const total=await first(db,'SELECT COUNT(*) n FROM world63_pop_activity_queue_claim_v1 WHERE wave_id=?',waveId);
   if(total?.n!==wave.slots.length)return no('partial-wave');
   for(const slot of wave.slots)if(!await inspect(grant,slot,proofs))return no('partition-changed');
   const end=await check(wave);
   if(!end||end.head.authoritativeWorldMs<head.authoritativeWorldMs||dueWork.some(x=>x.to<=end.head.authoritativeWorldMs))return no('job-or-clock-changed');
   return {ok:true,code:'confirmed-review-only',jobId:s.jobId,originDistrict:s.originDistrict,head:wave.head,waveId,partitions,dueWork,...flags};
  }catch{return no('wave-read-unavailable')}
 }
 const scheduler=Object.freeze({readDue,prepareWave,preparePage,readCommitted:input=>reviewWave(input,[]),
  readAfterAttendance:(input,proofs)=>Array.isArray(proofs)&&proofs.length<=3*512?reviewWave(input,structuredClone(proofs)):no('invalid-attendance-receipts')});
 registered.set(scheduler,db);
 submitters.set(scheduler,{env,advance});
 return scheduler;
}
