// Source-only internal scheduler. Compact behavioral state, not a residence,
// movement, education, attendance, economic or civil authority.
import {populationIndexInfo} from './world63-pop-generated-index.mjs';
import {admittedWorldClock} from './world-clock-contract.mjs';
export const formalPopulationActivityAuthority=Symbol('independently approved population daily activity');
export const ACTIVITY_POLICY='formal-population-daily-activity-v1';
export const ACTIVITY_STATE_POLICY='formal-initial-synthetic-activity-baseline-v1';
export const ACTIVITY_MAX_STEP_MS=2*3600000, ACTIVITY_MAX_WAVE=24, ACTIVITY_READ_CONCURRENCY=4;
const minute=60000,day=86400000,zone=8*3600000;
const pins=['epochId','epochAt','manifestId','sourceIdentityRoot','allocationHash','baseRangePlanHash','appendTrancheId'];
const districtMap=new Map(populationIndexInfo().districts.map(d=>[d.district,d]));
const names=['rest','self_care','learning','livelihood_planning','provisioning_planning','social','leisure'];
const labels={rest:'模拟休息',self_care:'模拟个人日常',learning:'模拟自主学习（非入学）',livelihood_planning:'模拟生计筹划（非就业）',provisioning_planning:'模拟物资需求（非购物交易）',social:'模拟社会活动（非实际到访）',leisure:'模拟休闲'};
const index=Object.fromEntries(names.map((n,i)=>[n,i]));
const arr0=()=>names.map(()=>0),N=(n,l=0,u=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(n)&&n>=l&&n<=u,H=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x),K=x=>typeof x==='string'&&/^[A-Za-z0-9:_./-]{1,128}$/.test(x);
const strict=(x,ks)=>x&&Object.getPrototypeOf(x)===Object.prototype&&Object.keys(x).length===ks.length&&ks.every(k=>Object.hasOwn(x,k));
const same=(a,b,ks)=>ks.every(k=>a?.[k]===b?.[k]);
const sha=async x=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(x)))),b=>b.toString(16).padStart(2,'0')).join('');
const deny=(code,more={})=>({ok:false,code,confirmedNewTicks:0,actualResidentsAdded:0,actualEmploymentAdded:0,actualAttendanceAdded:0,actualPurchasesAdded:0,rightsAuthority:false,...more});
const flags={simulationOnly:true,formalPresence:false,rightsAuthority:false,actualResidentsAdded:0,actualEmploymentAdded:0,actualAttendanceAdded:0,actualPurchasesAdded:0,actualEnrollmentAdded:0,actualOccupancyWrites:0,actualAssetWrites:0,worldClockWrites:0};
const bit=(b,i)=>(b[i>>3]&(1<<(i&7)))!==0;
const bitmap=x=>x instanceof Uint8Array;
const mod=(x,m)=>((x%m)+m)%m;
const allKeys=['activityApprovalId','initializationApprovalId','approvalReceipt','policyId',...pins,'originDistrict','firstOrdinal','lastOrdinal','startWorldMs','endWorldMs','issuedRealMs','expiresRealMs'];
export const formalPopulationActivityApprovalHash=a=>sha([ACTIVITY_POLICY,...allKeys.map(k=>a[k])]);
const validPins=s=>K(s?.epochId)&&N(s?.epochAt,1)&&pins.slice(2).every(k=>H(s[k]));
const validScope=a=>a&&strict(a,[...allKeys,'approvalHash','verified'])&&a.verified===true&&H(a.approvalHash)&&K(a.activityApprovalId)&&K(a.initializationApprovalId)&&K(a.approvalReceipt)&&a.policyId===ACTIVITY_POLICY&&validPins(a)&&districtMap.has(a.originDistrict)&&N(a.firstOrdinal,1)&&N(a.lastOrdinal,a.firstOrdinal,25000000)&&a.firstOrdinal>=districtMap.get(a.originDistrict).ordinalFirst&&a.lastOrdinal<=districtMap.get(a.originDistrict).ordinalLast&&N(a.startWorldMs,a.epochAt)&&N(a.endWorldMs,a.startWorldMs+1)&&N(a.issuedRealMs)&&N(a.expiresRealMs,a.issuedRealMs+1)&&a.expiresRealMs-a.issuedRealMs<=6*3600000;
const approvalSQL='SELECT activity_approval_id activityApprovalId,initialization_approval_id initializationApprovalId,approval_receipt approvalReceipt,policy_id policyId,epoch_id epochId,epoch_at epochAt,manifest_id manifestId,source_identity_root sourceIdentityRoot,allocation_hash allocationHash,base_range_plan_hash baseRangePlanHash,append_tranche_id appendTrancheId,origin_district originDistrict,first_ordinal firstOrdinal,last_ordinal lastOrdinal,start_world_ms startWorldMs,end_world_ms endWorldMs,issued_real_ms issuedRealMs,expires_real_ms expiresRealMs,approval_hash approvalHash FROM world63_pop_activity_approval_v1 a WHERE a.activity_approval_id=? AND a.origin_district=? AND a.first_ordinal<=? AND a.last_ordinal>=? AND NOT EXISTS(SELECT 1 FROM world63_pop_activity_revocation_v1 z WHERE z.activity_approval_id=a.activity_approval_id) ORDER BY first_ordinal';
const headSQL='SELECT * FROM world63_pop_activity_tick_v1 WHERE state_id=? ORDER BY sequence DESC LIMIT 1';
const insertSQL='INSERT INTO world63_pop_activity_tick_v1(state_id,receipt_id,state_hash,activity_approval_id,approval_hash,sequence,previous_hash,tick_hash,from_world_ms,through_world_ms,world_version,processed_world_ms,clock_world_ms,clock_revision,approved_real_ms,active_count,overlay_count,current_overlay_ordinals,overlay_digest,activity_ms_json,current_activity_json) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)';
function validPartition(p,q){
 const d=districtMap.get(p?.originDistrict);
 if(p?.ok!==true||!d||p.baselineCity!==d.city||!same(p,q,pins)||p.receiptId!==q.receiptId||!H(p.stateId)||!H(p.stateHash)||!H(p.sourceDigest)||!H(p.currentOverlayDigest)||p.policyId!==ACTIVITY_STATE_POLICY||!K(p.initializationApprovalId)||!H(p.initializationApprovalHash)||!N(p.firstOrdinal,d.ordinalFirst,d.ordinalLast)||!N(p.lastOrdinal,p.firstOrdinal,d.ordinalLast)||!N(p.count,1,512)||p.lastOrdinal-p.firstOrdinal+1!==p.count||!N(p.initializationWorldMs,p.epochAt)||!N(p.sourceObservedWorldMs,p.initializationWorldMs)||!N(p.worldVersion,1)||!N(p.processedWorldMs,p.initializationWorldMs)||p.rightsAuthority!==false)return false;
 const bs=[p.initializedBitmap,p.adultBitmap,p.reservedOverlayBitmap,p.currentOverlayBitmap],len=Math.ceil(p.count/8);
 if(bs.some(b=>!bitmap(b)||b.length!==len)||!Array.isArray(p.currentOverlayOrdinals))return false;
 let list=[];
 for(let i=0;i<len*8;i++){if(i>=p.count){if(bs.some(b=>bit(b,i)))return false;continue}if(bit(bs[0],i)&&bit(bs[2],i)||bit(bs[1],i)&&!bit(bs[0],i))return false;if(bit(bs[3],i))list.push(p.firstOrdinal+i)}
 return JSON.stringify(list)===JSON.stringify(p.currentOverlayOrdinals);
}
function checkedClock(raw){
 try{const c=admittedWorldClock(raw,{dual:true});if(c.paused||!N(c.revision)||!N(c.worldMs,1))return null;return c}catch{return null}
}
// Same +08 world day convention as the established npcSceneSample.
// Each cohort has a deterministic phase and a distinct weekday/weekend
// routine. These are authored behavioral policies, not actual appointments.
// Unknown/minor age never receives an adult-livelihood schedule.
const phases=[-25,-15,-5,5,15,25,35,45];
const weekdayAdult=[[0,'rest'],[390,'self_care'],[465,'livelihood_planning'],[690,'provisioning_planning'],[750,'livelihood_planning'],[930,'learning'],[1050,'self_care'],[1110,'social'],[1230,'leisure'],[1350,'rest']];
const weekdayGeneral=[[0,'rest'],[420,'self_care'],[480,'learning'],[690,'provisioning_planning'],[750,'learning'],[900,'leisure'],[1020,'self_care'],[1080,'social'],[1200,'leisure'],[1320,'rest']];
const weekend=[[0,'rest'],[480,'self_care'],[540,'leisure'],[660,'provisioning_planning'],[720,'social'],[900,'learning'],[1020,'self_care'],[1080,'social'],[1230,'leisure'],[1350,'rest']];
const weekday=d=>mod(d+4,7)!==0&&mod(d+4,7)!==6;
const phaseForOrdinal=ordinal=>phases[mod(ordinal,phases.length)];
function scheduleAt(ordinal,adult,worldMs,observedWorldMs){
 const offset=zone-phaseForOrdinal(ordinal)*minute,x=worldMs+offset,d=Math.floor(x/day),inDay=mod(x,day),adultKnown=adult&&worldMs>=observedWorldMs;
 const table=weekday(d)?adultKnown?weekdayAdult:weekdayGeneral:weekend;
 let i=table.length-1;while(table[i][0]*minute>inDay)i--;
 const start=d*day+table[i][0]*minute-offset,cut=i+1<table.length?d*day+table[i+1][0]*minute-offset:(d+1)*day-offset;
 const through=adult&&!adultKnown?Math.min(cut,observedWorldMs):cut;
 return {activity:table[i][1],sinceWorldMs:Math.max(0,start,adultKnown&&i>0&&start<observedWorldMs?observedWorldMs:0),untilWorldMs:Math.max(worldMs+1,through),adultSchedule:adultKnown};
}
export function modelDailyActivity(ordinal,adultAtObservation,observedWorldMs,worldMs){
 if(!N(ordinal,1,25000000)||typeof adultAtObservation!=='boolean'||!N(observedWorldMs,1)||!N(worldMs,1,Number.MAX_SAFE_INTEGER-day))return null;
 const s=scheduleAt(ordinal,adultAtObservation,worldMs,observedWorldMs);
 return {...s,label:labels[s.activity],...flags,modelIntent:s.activity,location:null,actualHome:null,actualEmployment:null,actualAttendance:null,actualEnrollment:null,actualPurchase:null,actualTravel:null};
}
// Exact cumulative duration of each modeled activity in a bounded window.
// Per-person moments are derived, never separate persistent NPC writes.
export function measureActivityWindow(ordinal,adult,observed,from,through){
 if(!N(from,1)||!N(through,from+1)||through-from>ACTIVITY_MAX_STEP_MS)throw Error('activity window bounds');
 const out=arr0();let t=from;
 while(t<through){const s=modelDailyActivity(ordinal,adult,observed,t);if(!s)throw Error('invalid activity');const n=Math.min(through,s.untilWorldMs);out[index[s.activity]]+=n-t;t=n}
 return out;
}
function participating(p,i){return bit(p.initializedBitmap,i)&&!bit(p.reservedOverlayBitmap,i)&&!bit(p.currentOverlayBitmap,i)}
// Cohorts are grouped by equal activity policy (phase and adult observation).
// One evaluation per cohort, not 512 full schedule traversals.
export function measurePopulationPartition(p,from,through){
 const cohort=new Map();let activeCount=0;
 for(let i=0;i<p.count;i++)if(participating(p,i)){activeCount++;const ordinal=p.firstOrdinal+i,adult=bit(p.adultBitmap,i),key=mod(ordinal,phases.length)+':'+Number(adult);const prev=cohort.get(key);if(prev)prev.n++;else cohort.set(key,{ordinal,adult,n:1});}
 const times=arr0(),current=arr0();
 for(const c of cohort.values()){const x=measureActivityWindow(c.ordinal,c.adult,p.sourceObservedWorldMs,from,through),s=modelDailyActivity(c.ordinal,c.adult,p.sourceObservedWorldMs,through);for(let i=0;i<times.length;i++)times[i]+=c.n*x[i];current[index[s.activity]]+=c.n}
 if(times.reduce((a,b)=>a+b,0)!==activeCount*(through-from)||current.reduce((a,b)=>a+b,0)!==activeCount)throw Error('activity conservation');
 return {activeCount,activityMs:times,currentActivityCounts:current,cohortCount:cohort.size};
}
export const activityNames=Object.freeze(names.slice());
function readHead(db,stateId){return db.prepare(headSQL).bind(stateId).first()}
const requestKeys=[...pins,'receiptId','activityApprovalId','expectedSequence'];
function validRequest(q){return strict(q,requestKeys)&&validPins(q)&&H(q.receiptId)&&K(q.activityApprovalId)&&N(q.expectedSequence)}
const rowHashFields=['state_id','receipt_id','state_hash','activity_approval_id','approval_hash','sequence','previous_hash','from_world_ms','through_world_ms','world_version','processed_world_ms','clock_world_ms','clock_revision','approved_real_ms','active_count','overlay_count','current_overlay_ordinals','overlay_digest','activity_ms_json','current_activity_json'];
const rowHash=t=>sha([ACTIVITY_POLICY,...rowHashFields.map(k=>t[k])]);
const frozenResult=t=>({sequence:t.sequence,tickHash:t.tick_hash,stateId:t.state_id,receiptId:t.receipt_id,fromWorldMs:t.from_world_ms,throughWorldMs:t.through_world_ms,worldVersion:t.world_version,activeCount:t.active_count,excludedCanonicalOverlays:t.overlay_count,activityMs:Object.fromEntries(names.map((n,i)=>[n,JSON.parse(t.activity_ms_json)[i]])),currentActivityCounts:Object.fromEntries(names.map((n,i)=>[n,JSON.parse(t.current_activity_json)[i]])),...flags});
async function parallelMap(q,fn){let out=Array(q.length);for(let i=0;i<q.length;i+=ACTIVITY_READ_CONCURRENCY){const a=await Promise.all(q.slice(i,i+ACTIVITY_READ_CONCURRENCY).map(fn));for(let j=0;j<a.length;j++)out[i+j]=a[j]}return out}
export function createFormalPopulationActivityScheduler({readInitializedPartition,readInitializedPartitions=null,batchReads=false,readPopulationState,readApprovedActivityScope,readClock,expectedProcessedHead=null,expectedHistoricalClock=null,firstCycleMaxMs=null,verifyHistoricalHeadBeforeCommit=null,now=()=>Date.now()}={}){
 const source=async(env,q)=>{if(typeof readInitializedPartition!=='function')return null;const v=await readInitializedPartition(env,Object.fromEntries([...pins,'receiptId'].map(k=>[k,q[k]])));return validPartition(v,q)?v:null};
 const approvalStatement=(db,p,q)=>db.prepare(approvalSQL).bind(q.activityApprovalId,p.originDistrict,p.firstOrdinal,p.lastOrdinal);
 async function approved(env,p,q,preloaded=null){
  if(typeof readApprovedActivityScope!=='function')return null;
  const raw=preloaded===null?await approvalStatement(env.XILE_DB,p,q).all():preloaded,rows=raw?.results;
  if(raw?.success===false||rows?.length!==1)return null;
  const row=rows[0],a=await readApprovedActivityScope(env,{...Object.fromEntries(pins.map(k=>[k,p[k]])),stateId:p.stateId,receiptId:p.receiptId,activityApprovalId:q.activityApprovalId,initializationApprovalId:p.initializationApprovalId,originDistrict:p.originDistrict,firstOrdinal:p.firstOrdinal,lastOrdinal:p.lastOrdinal});
  if(!validScope(a)||!same(row,a,[...allKeys,'approvalHash'])||!same(p,a,pins)||a.initializationApprovalId!==p.initializationApprovalId||a.originDistrict!==p.originDistrict||a.firstOrdinal>p.firstOrdinal||a.lastOrdinal<p.lastOrdinal||now()<a.issuedRealMs||now()>=a.expiresRealMs||await formalPopulationActivityApprovalHash(a)!==a.approvalHash)return null;
  return a;
 }
 async function prepare(env,q,c,at,preloaded=null){
  const p=preloaded?.p??await source(env,q);if(!p)return {error:'state-partition-unverified'};
  if(expectedProcessedHead&&(p.worldVersion!==expectedProcessedHead.worldVersion||p.processedWorldMs!==expectedProcessedHead.processedWorldMs))return {error:'approved-processed-head-changed'};
  if(!c||p.processedWorldMs>c.worldMs)return {error:'authoritative-clock-behind-world'};
  const a=await approved(env,p,q,preloaded?.approval??null);if(!a)return {error:'activity-scope-unverified'};
  const head=preloaded?preloaded.head:await readHead(env.XILE_DB,p.stateId),seq=head?.sequence??0;
  if(head&&(!same(head,{state_id:p.stateId,state_hash:p.stateHash,receipt_id:p.receiptId},['state_id','state_hash','receipt_id'])||head.tick_hash!==await rowHash(head)||head.world_version>p.worldVersion||head.clock_revision>c.revision||head.processed_world_ms>p.processedWorldMs||head.clock_world_ms>c.worldMs))return {error:'head-unverified-or-clock-regressed'};
  if(q.expectedSequence!==seq)return {error:'activity-cursor-conflict',sequence:seq};
  const from=head?.through_world_ms??p.initializationWorldMs;
  if(from<a.startWorldMs||from>=a.endWorldMs||from>p.processedWorldMs)return {error:'activity-window-unapproved'};
  const target=firstCycleMaxMs===null?Number.MAX_SAFE_INTEGER:p.initializationWorldMs+firstCycleMaxMs;
  if(!N(target,p.initializationWorldMs)||from>target)return {error:'first-cycle-bound-invalid-or-exhausted'};
  const through=Math.min(p.processedWorldMs,c.worldMs,a.endWorldMs,from+ACTIVITY_MAX_STEP_MS,target);
  if(through===from)return {noAdvance:true,p,sequence:seq,throughWorldMs:from};
  const m=measurePopulationPartition(p,from,through),r={state_id:p.stateId,receipt_id:p.receiptId,state_hash:p.stateHash,activity_approval_id:a.activityApprovalId,approval_hash:a.approvalHash,sequence:seq+1,previous_hash:head?.tick_hash??p.stateHash,from_world_ms:from,through_world_ms:through,world_version:p.worldVersion,processed_world_ms:p.processedWorldMs,clock_world_ms:c.worldMs,clock_revision:c.revision,approved_real_ms:at,active_count:m.activeCount,overlay_count:p.currentOverlayOrdinals.length,current_overlay_ordinals:JSON.stringify(p.currentOverlayOrdinals),overlay_digest:p.currentOverlayDigest,activity_ms_json:JSON.stringify(m.activityMs),current_activity_json:JSON.stringify(m.currentActivityCounts)};
  r.tick_hash=await rowHash(r);
  return {r,p,a};
 }
 const stmt=(db,r)=>db.prepare(insertSQL).bind(r.state_id,r.receipt_id,r.state_hash,r.activity_approval_id,r.approval_hash,r.sequence,r.previous_hash,r.tick_hash,r.from_world_ms,r.through_world_ms,r.world_version,r.processed_world_ms,r.clock_world_ms,r.clock_revision,r.approved_real_ms,r.active_count,r.overlay_count,r.current_overlay_ordinals,r.overlay_digest,r.activity_ms_json,r.current_activity_json);
 const receiptStatement=(db,r)=>db.prepare('SELECT * FROM world63_pop_activity_tick_v1 WHERE state_id=? AND sequence=?').bind(r.state_id,r.sequence);
 const validReadBatch=(r,n)=>Array.isArray(r)&&r.length===n&&r.every(v=>v?.success===true&&Array.isArray(v.results));
 const validateReceipt=async(x,r)=>x?.tick_hash===r.tick_hash&&await rowHash(x)===r.tick_hash?x:null;
 async function reconcile(db,rows){
  try{let found;
   if(batchReads){const r=await db.batch(rows.map(x=>receiptStatement(db,x)));if(!validReadBatch(r,rows.length)||r.some(x=>x.results.length!==1))return null;found=await Promise.all(rows.map((x,i)=>validateReceipt(r[i].results[0],x)))}
   else found=await parallelMap(rows,async r=>validateReceipt(await receiptStatement(db,r).first(),r));
   return found.every(Boolean)?found:null}catch{return null}
 }
 async function prepareWave(env,qs,c,at){
  if(!batchReads)return parallelMap(qs,q=>prepare(env,q,c,at));
  const requests=qs.map(q=>Object.fromEntries([...pins,'receiptId'].map(k=>[k,q[k]])));
  const states=typeof readInitializedPartitions==='function'?await readInitializedPartitions(env,requests):await parallelMap(qs,q=>source(env,q));
  if(!Array.isArray(states)||states.length!==qs.length||states.some((p,i)=>!validPartition(p,qs[i])))return [{error:'state-partition-unverified'}];
  const db=env.XILE_DB,reads=await db.batch(states.flatMap((p,i)=>[approvalStatement(db,p,qs[i]),db.prepare(headSQL).bind(p.stateId)]));
  if(!validReadBatch(reads,states.length*2)||states.some((_,i)=>reads[i*2+1].results.length>1))return [{error:'activity-wave-read-unconfirmed'}];
  return Promise.all(qs.map((q,i)=>prepare(env,q,c,at,{p:states[i],approval:reads[i*2],head:reads[i*2+1].results[0]??null})));
 }
 async function recheckApprovals(env,prepared){
  if(!batchReads)return parallelMap(prepared,x=>approved(env,x.p,{activityApprovalId:x.a.activityApprovalId}));
  const r=await env.XILE_DB.batch(prepared.map(x=>approvalStatement(env.XILE_DB,x.p,{activityApprovalId:x.a.activityApprovalId})));
  if(!validReadBatch(r,prepared.length))return null;
  return Promise.all(prepared.map((x,i)=>approved(env,x.p,{activityApprovalId:x.a.activityApprovalId},r[i])))
 }
 async function advanceWave(env,qs,authority){
  if(authority!==formalPopulationActivityAuthority||!env?.XILE_DB?.batch||!Array.isArray(qs)||!qs.length||qs.length>ACTIVITY_MAX_WAVE||qs.some(q=>!validRequest(q)||!same(q,qs[0],pins))||new Set(qs.map(q=>q.receiptId)).size!==qs.length||typeof readClock!=='function'||firstCycleMaxMs!==null&&!N(firstCycleMaxMs,1,ACTIVITY_MAX_STEP_MS)||expectedProcessedHead!==null&&(!N(expectedProcessedHead.worldVersion,1)||!N(expectedProcessedHead.processedWorldMs,1)))return deny('authority-or-wave-invalid');
  try{
   const at=now(),clock=checkedClock(await readClock(env));if(!clock)return deny('authoritative-clock-frozen-or-unverified');
   if(expectedHistoricalClock&&(clock.revision!==expectedHistoricalClock.revision||clock.worldMs<expectedHistoricalClock.worldMs))return deny('historical-authoritative-clock-rewound-or-changed');
   const prepared=await prepareWave(env,qs,clock,at);
   if(prepared.some(x=>x.error))return deny(prepared.find(x=>x.error).error,{noResubmit:true,sequence:prepared.find(x=>x.error).sequence??null});
   if(prepared.some(x=>x.p.worldVersion!==prepared[0].p.worldVersion||x.p.processedWorldMs!==prepared[0].p.processedWorldMs))return deny('wave-world-snapshot-changed');
   const rows=prepared.filter(x=>x.r).map(x=>x.r),upToDate=prepared.filter(x=>x.noAdvance).map(x=>({receiptId:x.p.receiptId,sequence:x.sequence,throughWorldMs:x.throughWorldMs}));
   if(!rows.length)return {ok:true,code:'up-to-date',confirmedNewTicks:0,confirmedDurableTicks:0,upToDate,ticks:[],...flags};
   // Reconfirm independently authorized approval before handing all writes to
   // D1. SQL then compares exact world and canonical overlay membership and
   // live revocations in the same atomic wave. No automatic resubmission.
   const again=await recheckApprovals(env,prepared.filter(x=>x.r));
   if(!again||again.some((x,i)=>!x||x.approvalHash!==rows[i].approval_hash))return deny('activity-scope-changed');
   const commitClock=checkedClock(await readClock(env));
   if(!commitClock||commitClock.revision!==clock.revision||commitClock.worldMs<clock.worldMs)return deny('authoritative-clock-changed-before-commit');
   if(verifyHistoricalHeadBeforeCommit!==null&&(typeof verifyHistoricalHeadBeforeCommit!=='function'||await verifyHistoricalHeadBeforeCommit(env,commitClock)!==true))return deny('historical-clock-or-signed-bound-changed-before-commit');
   let nominal=false;try{const results=await env.XILE_DB.batch(rows.map(r=>stmt(env.XILE_DB,r)));nominal=results?.length===rows.length&&results.every(v=>v?.success===true&&v.meta?.changes===1)}catch{}
   const found=await reconcile(env.XILE_DB,rows);if(!found)return deny('activity-wave-write-unconfirmed',{confirmedNewTicks:null,confirmedDurableTicks:null,noResubmit:true,attempted:rows.map(r=>({stateId:r.state_id,sequence:r.sequence,tickHash:r.tick_hash}))});
   return {ok:true,code:nominal?'activity-wave-committed':'activity-wave-durable-recovered-no-resubmit',confirmedNewTicks:nominal?rows.length:null,confirmedDurableTicks:found.length,activePeopleAtCommittedTicks:found.reduce((n,x)=>n+x.active_count,0),upToDate,ticks:found.map(frozenResult),...flags};
  }catch{return deny('activity-wave-unavailable',{noResubmit:true})}
 }
 async function readPartitionHead(env,q,authority){
  if(authority!==formalPopulationActivityAuthority||!env?.XILE_DB?.prepare||!strict(q,[...pins,'receiptId'])||!validPins(q)||!H(q.receiptId))return null;
  try{const p=await source(env,q),r=p&&await readHead(env.XILE_DB,p.stateId);if(!p||!r||r.tick_hash!==await rowHash(r)||r.state_hash!==p.stateHash||r.receipt_id!==p.receiptId||r.world_version>p.worldVersion||r.through_world_ms>p.processedWorldMs)return null;return {...frozenResult(r),currentWorldVersion:p.worldVersion,currentProcessedWorldMs:p.processedWorldMs,currentOverlayDigest:p.currentOverlayDigest,projectionCurrent:r.overlay_digest===p.currentOverlayDigest};}catch{return null}
 }
 async function readIndividualActivity(env,q,authority){
  if(authority!==formalPopulationActivityAuthority||typeof readPopulationState!=='function'||!env?.XILE_DB?.prepare||!strict(q,[...pins,'receiptId','ordinal','worldMs'])||!validPins(q)||!H(q.receiptId)||!N(q.ordinal,1,25000000)||!N(q.worldMs,1))return null;
  try{
   const p=await source(env,q);if(!p||q.ordinal<p.firstOrdinal||q.ordinal>p.lastOrdinal)return null;
   const offset=q.ordinal-p.firstOrdinal;if(!participating(p,offset))return {ok:false,code:'canonical-owner-or-not-initialized',ordinal:q.ordinal,...flags};
   const h=await readHead(env.XILE_DB,p.stateId);if(!h||h.tick_hash!==await rowHash(h)||h.state_hash!==p.stateHash||q.worldMs<p.initializationWorldMs||q.worldMs>h.through_world_ms||h.world_version>p.worldVersion)return {ok:false,code:'activity-not-committed-to-requested-time',ordinal:q.ordinal,...flags};
   const person=await readPopulationState(env,{...Object.fromEntries(pins.map(k=>[k,q[k]])),ordinal:q.ordinal});
   if(person?.ok!==true||person.stateId!==p.stateId||person.receiptId!==q.receiptId||person.sourceDigest!==p.sourceDigest||person.ordinal!==q.ordinal||person.generation!==1||!K(person.cid)||person.allowActivityPlanning!==true)return {ok:false,code:'canonical-identity-or-overlay-changed',ordinal:q.ordinal,...flags};
   const last=await source(env,q);if(!last||!participating(last,offset)||last.stateHash!==p.stateHash||last.currentOverlayDigest!==p.currentOverlayDigest||last.worldVersion!==p.worldVersion)return {ok:false,code:'canonical-overlay-changed-during-read',ordinal:q.ordinal,...flags};
   return {ok:true,contract:'formal-population-committed-daily-activity-v1',...Object.fromEntries(pins.map(k=>[k,q[k]])),stateId:p.stateId,receiptId:q.receiptId,tickHash:h.tick_hash,ordinal:q.ordinal,cid:person.cid,generation:person.generation,originDistrict:p.originDistrict,baselineCity:p.baselineCity,worldMs:q.worldMs,committedThroughWorldMs:h.through_world_ms,...modelDailyActivity(q.ordinal,bit(p.adultBitmap,offset),p.sourceObservedWorldMs,q.worldMs)};
  }catch{return null}
 }
 return Object.freeze({advanceWave,readPartitionHead,readIndividualActivity});
}
// Optional local scene annotation: only for an already verified exact model
// entity, same canonical identity and sample time. Do not overwrite physical
// coordinates, ownership, scene intent or authoritative avatar. A remote rest
// cohort is not a street visual candidate. No local cache or clock advances.
export function annotateScheduledModelEntity(entity,activity,scope){
 if(entity?.formalPresence===true)return entity;
 if(!entity||entity.formalPresence!==false||activity?.ok!==true||activity.contract!=='formal-population-committed-daily-activity-v1'||activity.rightsAuthority!==false||activity.formalPresence!==false||entity.ordinal!==activity.ordinal||entity.registeredCid!==activity.cid||entity.registeredGeneration!==activity.generation||entity.originDistrict!==activity.originDistrict||scope?.epochId!==activity.epochId||scope?.epochAt!==activity.epochAt||scope?.worldMs!==activity.worldMs||activity.worldMs>activity.committedThroughWorldMs)return null;
 if(activity.activity==='rest'||activity.activity==='self_care')return null;
 return {...entity,committedRoutine:{activity:activity.activity,label:activity.label,tickHash:activity.tickHash,worldMs:activity.worldMs,positionAuthority:false,actualPurchase:false,actualEmployment:false},interactable:false,solid:false};
}
