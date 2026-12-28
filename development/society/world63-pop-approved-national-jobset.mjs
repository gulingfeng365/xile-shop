// Source-only verifier for a separately approved immutable job set after
// actual first-pilot completion. No D1 manifest is authority. Every job still
// passes the original #1021 scope parser, independent approval hash, queue
// owner and claim/receipt SQL guards. No HTTP or production route.
import {isActualVerifiedRemainingPlan} from './world63-pop-post-pilot-remaining-plan.mjs';
import {isVerifiedFirstPilotCompletion} from './world63-pop-first-pilot-completion-read.mjs';
export const nationalJobSetAuthority=Symbol('private verified national activity job set');
const pins=['epochId','epochAt','manifestId','sourceIdentityRoot','allocationHash','baseRangePlanHash','appendTrancheId'];
const mode='approved-national-historical-model-jobset-v1',pinKeys=['mode','verified','verifiedFormalDatabase','simulationOnly','authorizesActualActivity','planDigest','jobSetDigest','pilotScopeDigest','formalDatabaseHash','sourcePlanDigest',...pins,'worldVersion','processedWorldMs','committedCutoff','clockRevision','totalApprovedCount','remainingCount','migrationApprovalReceipt','activityApprovalReceipt','historicalApprovalReceipt','issuedRealMs','expiresRealMs'];
const N=(v,min=0)=>Number.isSafeInteger(v)&&v>=min,H=v=>typeof v==='string'&&/^[a-f0-9]{64}$/.test(v),K=v=>typeof v==='string'&&/^[A-Za-z0-9:_./-]{1,128}$/.test(v),same=(a,b,ks)=>ks.every(k=>a?.[k]===b?.[k]);
const strict=(o,ks)=>o&&Object.getPrototypeOf(o)===Object.prototype&&Object.keys(o).length===ks.length&&ks.every(k=>Object.hasOwn(o,k));
const sha=async x=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(x)))),v=>v.toString(16).padStart(2,'0')).join('');
const flags={simulationOnly:true,formalPresence:false,rightsAuthority:false,authorizesActualActivity:false,writes:0};
const fail=code=>({ok:false,code,...flags});
const brands=new WeakMap(),jobPinBrands=new WeakSet(),nationalPinBrands=new WeakSet();
export const isVerifiedNationalJobSetPin=pin=>nationalPinBrands.has(pin);
export const isVerifiedNationalHistoricalJobPin=pin=>jobPinBrands.has(pin);
export const nationalJobSetDigest=(plan,items)=>sha([mode,plan.manifestDigest,plan.pilotScopeDigest,items.map(x=>[x.planDigest,x.scopeRaw])]);
// Signed snapshot is a lower bound for authentic current committed heads,
// not a live lock. The immutable scope cutoff remains separately exact.
// A version cannot keep its number while changing its committed cursor.
export const nationalCommittedHeadAtOrAfter=(head,pin)=>same(head,pin,['epochId','epochAt','clockRevision'])&&N(pin?.worldVersion,2)&&N(pin?.processedWorldMs,1)&&N(head?.worldVersion,pin.worldVersion)&&N(head?.processedWorldMs,pin.processedWorldMs)&&(head.worldVersion>pin.worldVersion||head.processedWorldMs===pin.processedWorldMs);


function pinOK(pin,plan,now){
 return Object.isFrozen(pin)&&strict(pin,pinKeys)&&pin.mode===mode&&pin.verified===true&&pin.verifiedFormalDatabase===true&&pin.simulationOnly===true&&pin.authorizesActualActivity===false&&
 [pin.planDigest,pin.jobSetDigest,pin.pilotScopeDigest,pin.formalDatabaseHash,pin.sourcePlanDigest].every(H)&&pins.slice(2).every(k=>H(pin[k]))&&
 [pin.epochId,pin.migrationApprovalReceipt,pin.activityApprovalReceipt,pin.historicalApprovalReceipt].every(K)&&new Set([pin.migrationApprovalReceipt,pin.activityApprovalReceipt,pin.historicalApprovalReceipt]).size===3&&
 N(pin.epochAt,1)&&N(pin.worldVersion,2)&&N(pin.processedWorldMs,pin.epochAt)&&N(pin.committedCutoff,pin.epochAt)&&pin.committedCutoff<=pin.processedWorldMs&&N(pin.clockRevision)&&
 N(pin.issuedRealMs)&&N(pin.expiresRealMs,pin.issuedRealMs+1)&&N(now)&&pin.issuedRealMs<=now&&now<pin.expiresRealMs&&pin.expiresRealMs-pin.issuedRealMs<=21600000&&
 pin.totalApprovedCount===600000&&pin.remainingCount===598464&&pin.planDigest===plan.manifestDigest&&pin.worldVersion===plan.observedWorldVersion&&pin.processedWorldMs===plan.observedProcessedWorldMs&&pin.committedCutoff===plan.targetWorldMs&&same(pin,plan,['pilotScopeDigest','formalDatabaseHash','sourcePlanDigest',...pins]);
}
export async function verifyApprovedNationalJobSet(plan,items,pin,opts={},authority){
 if(authority!==nationalJobSetAuthority||!isActualVerifiedRemainingPlan(plan))return fail('national-jobset-authority-unavailable');
 return admitNationalJobSet(plan,items,pin,opts);
}
async function admitNationalJobSet(plan,items,pin,{parseScope,now=Date.now}={}){
 if(!Array.isArray(items)||items.length!==plan.jobCount||items.length>1322||typeof parseScope!=='function'||!pinOK(pin,plan,now()))return fail('national-jobset-authority-unavailable');
 try{
  if(!items.every(x=>strict(x,['planDigest','scopeRaw'])&&H(x.planDigest)&&typeof x.scopeRaw==='string'&&x.scopeRaw.length<=32768))return fail('national-jobset-digest-mismatch');
  const immutableItems=Object.freeze(items.map(x=>Object.freeze({planDigest:x.planDigest,scopeRaw:x.scopeRaw})));
  if(await nationalJobSetDigest(plan,immutableItems)!==pin.jobSetDigest)return fail('national-jobset-digest-mismatch');
  const expected=new Map(plan.privateJobs.map(j=>[j.planDigest,j])),jobs=new Map(),receipts=new Set();let count=0;
  for(const item of immutableItems){
   const job=expected.get(item.planDigest),s=await parseScope(item.scopeRaw,now());
   if(!job||!s||jobs.has(s.jobId)||!K(s.jobId)||s.initializationApprovalId!==plan.initializationApprovalId||s.initializationJobId!==plan.initializationApprovalId||s.priorActivityApprovalId!==plan.priorActivityApprovalId||
    !same(s,pin,['formalDatabaseHash','sourcePlanDigest','migrationApprovalReceipt','activityApprovalReceipt','issuedRealMs','expiresRealMs',...pins])||s.originDistrict!==job.originDistrict||s.approvedCount!==job.approvedCount||s.startWorldMs!==job.startWorldMs||s.endWorldMs!==pin.committedCutoff||s.entries.length!==job.entryCount||
    JSON.stringify(s.entries)!==JSON.stringify(job.entries))return fail('national-job-scope-mismatch');
   for(const e of s.entries){if(receipts.has(e.receiptId))return fail('duplicate-national-receipt');receipts.add(e.receiptId)}
   expected.delete(item.planDigest);count+=s.approvedCount;
   // Root's verified immutable whole manifest, not a row read, binds each
   // original per-job deployment pin. Original queue still re-verifies.
   const deploymentApproval=Object.freeze({verified:true,verifiedFormalDatabase:true,...Object.fromEntries(['scopeDigest','jobId','formalDatabaseHash','migrationApprovalReceipt','activityApprovalReceipt','issuedRealMs','expiresRealMs'].map(k=>[k,s[k]]))});
   const historicalPin=Object.freeze({mode,verified:true,simulationOnly:true,authorizesActualActivity:false,scopeDigest:s.scopeDigest,jobId:s.jobId,historicalApprovalReceipt:pin.historicalApprovalReceipt,epochId:s.epochId,epochAt:s.epochAt,worldVersion:pin.worldVersion,processedWorldMs:pin.processedWorldMs,committedCutoff:pin.committedCutoff,clockRevision:pin.clockRevision,approvedCount:s.approvedCount,issuedRealMs:pin.issuedRealMs,expiresRealMs:pin.expiresRealMs});
   jobPinBrands.add(historicalPin);jobs.set(s.jobId,Object.freeze({scopeRaw:item.scopeRaw,scopeDigest:s.scopeDigest,originDistrict:s.originDistrict,approvedCount:s.approvedCount,deploymentApproval,historicalPin,planDigest:item.planDigest}));
  }
  if(expected.size!==0||count!==598464||receipts.size!==1319||now()>=pin.expiresRealMs)return fail('national-job-set-not-conserving');
  const result=Object.freeze({ok:true,code:'approved-immutable-national-jobset',...flags,jobCount:jobs.size,partitionCount:receipts.size,remainingPeople:count,totalApprovedPeople:600000,jobSetDigest:pin.jobSetDigest});
  brands.set(result,Object.freeze({jobs,pin}));nationalPinBrands.add(pin);return result;
 }catch{return fail('national-jobset-unavailable')}
}

// Restart after any number of committed waves. A later runtime cannot
// re-read the old 1319 frozen heads because the approved jobs advance them.
// Reconstruct authority only from a root-pinned immutable private artifact,
// plus new exact original pilot completion read. Never from a D1 job row.
export const nationalJobSetRestoreAuthority=Symbol('sealed national deployment + actual completed pilot');
export function createNationalJobSetRestorer({deploymentPin,approvedItems,parseScope,now=Date.now}={}){
 const items=Array.isArray(approvedItems)?Object.freeze(approvedItems.map(x=>Object.freeze({...x}))):null;let verifiedSet=null,verifiedPilotKey=null;
 return async function restore(pilot,authority){
  const p=deploymentPin;
  if(authority!==nationalJobSetRestoreAuthority||!isVerifiedFirstPilotCompletion(pilot)||!Object.isFrozen(p)||!items||!items.length||items.length>1319||typeof parseScope!=='function'||pilot.scopeDigest!==p.pilotScopeDigest||pilot.formalDatabaseHash!==p.formalDatabaseHash||pilot.sourcePlanDigest!==p.sourcePlanDigest||pilot.completedThroughWorldMs!==p.committedCutoff||pilot.approvedCount!==1536||pilot.partitions!==3||!same(p,pilot,pins))return fail('sealed-national-pilot-proof-required');
  try{
   const plan={manifestDigest:p.planDigest,pilotScopeDigest:p.pilotScopeDigest,formalDatabaseHash:p.formalDatabaseHash,sourcePlanDigest:p.sourcePlanDigest,initializationApprovalId:pilot.initializationApprovalId,priorActivityApprovalId:pilot.priorActivityApprovalId,...Object.fromEntries(pins.map(k=>[k,p[k]])),observedWorldVersion:p.worldVersion,observedProcessedWorldMs:p.processedWorldMs,targetWorldMs:p.committedCutoff,jobCount:items.length,privateJobs:[]};
   if(!pinOK(p,plan,now()))return fail('sealed-national-artifact-unverified');
   // readApprovedSet still independently reads the actual first pilot on EVERY request.
   // Cache only static signed artifact parsing after a fresh same exact proof.
   const pilotKey=JSON.stringify([pilot.scopeDigest,pilot.approvalHash,pilot.privateEntries.map(e=>[e.receiptId,e.stateId,e.sequence,e.tickHash,e.throughWorldMs])]);
   if(verifiedSet&&verifiedPilotKey===pilotKey&&brands.has(verifiedSet)&&now()>=p.issuedRealMs&&now()<p.expiresRealMs)return verifiedSet;
   if(await nationalJobSetDigest(plan,items)!==p.jobSetDigest)return fail('sealed-national-artifact-unverified');
   const spans=pilot.privateEntries.map(e=>[e.firstOrdinal,e.lastOrdinal]),receiptIds=new Set(pilot.privateEntries.map(e=>e.receiptId));
   for(const x of items){
    const s=await parseScope(x.scopeRaw,now());if(!s||!Array.isArray(s.entries)||!s.entries.length||s.entries.length>24||!H(x.planDigest))return fail('sealed-national-scope-invalid');
    for(const e of s.entries){if(receiptIds.has(e.receiptId)||!N(e.firstOrdinal,1)||!N(e.lastOrdinal,e.firstOrdinal))return fail('sealed-national-overlap');receiptIds.add(e.receiptId);spans.push([e.firstOrdinal,e.lastOrdinal])}
    plan.privateJobs.push({planDigest:x.planDigest,originDistrict:s.originDistrict,approvedCount:s.approvedCount,startWorldMs:s.startWorldMs,endWorldMs:s.endWorldMs,entryCount:s.entries.length,entries:s.entries});
   }
   spans.sort((a,b)=>a[0]-b[0]);if(receiptIds.size!==1322||spans.some((x,i)=>i>0&&x[0]<=spans[i-1][1])||spans.reduce((n,[a,b])=>n+b-a+1,0)!==600000)return fail('sealed-national-conservation-unverified');
   const admitted=await admitNationalJobSet(plan,items,p,{parseScope,now});if(admitted.ok){verifiedSet=admitted;verifiedPilotKey=pilotKey}return admitted;
  }catch{return fail('sealed-national-restore-unavailable')}
 };
}

// Runtime only: no scope can be selected from an unbranded caller object
// or a directory hint whose exact scope digest/district is not in the manifest.
export function pickApprovedNationalJob(set,hint,now=Date.now()){
 const b=brands.get(set);if(!b||!hint||now<b.pin.issuedRealMs||now>=b.pin.expiresRealMs||!K(hint.jobId)||!H(hint.scopeDigest))return null;
 const j=b.jobs.get(hint.jobId);return j&&same(j,hint,['scopeDigest','originDistrict'])?j:null;
}
export const nationalBoundedDispatchAuthority=Symbol('internal approved due directory dispatch');
export function createBoundedNationalDispatch({readDueHints,runOriginalQueue,now=Date.now}={}){
 return async function run(env,set,cursor,authority){
  const b=brands.get(set);
  if(authority!==nationalBoundedDispatchAuthority||!b||!env||env.WORLD63_POP_ACTIVITY_INCREMENTAL_SCOPE||typeof readDueHints!=='function'||typeof runOriginalQueue!=='function'||now()>=b.pin.expiresRealMs)return fail('national-dispatch-unavailable');
  try{
   const h=await readDueHints(env,cursor,b.pin);
   if(!h?.ok||h.hintsOnly!==true||h.rightsAuthority!==false||h.activityWrites!==0||!Array.isArray(h.hints)||h.hints.length>8||!nationalCommittedHeadAtOrAfter(h.head,b.pin))return fail('due-hints-unverified');
   const hint=h.hints.find(v=>N(v.earliestSelectedDueWorldMs)&&v.earliestSelectedDueWorldMs<=b.pin.committedCutoff&&pickApprovedNationalJob(set,v,now()));
   if(!hint)return {...fail('no-approved-due-job'),nextCursor:h.cursor??null};
   const job=pickApprovedNationalJob(set,hint,now());if(!job)return fail('due-scope-revoked-or-expired');
   // Separate scoped env view: no global binding mutation and never run
   // simultaneously with a separately active first-pilot singleton scope.
   const scoped=Object.create(env);Object.defineProperty(scoped,'WORLD63_POP_ACTIVITY_INCREMENTAL_SCOPE',{value:job.scopeRaw,writable:false,enumerable:true,configurable:false});
   const r=await runOriginalQueue(scoped,job);
   if(!r?.ok)return {...fail(r?.code??'queue-result-unconfirmed'),noResubmit:true};
   return {ok:true,code:r.code,...flags,confirmedNewTicks:r.confirmedNewTicks??null,confirmedDurableTicks:r.confirmedDurableTicks??null,activePeopleAtCommittedTicks:r.activePeopleAtCommittedTicks??null,noResubmit:r.confirmedNewTicks==null,nextCursor:h.cursor??null};
  }catch{return {...fail('national-dispatch-unconfirmed'),noResubmit:true}}
 };
}

// Bounded parallel waves of independent approved districts. No timers or
// production trigger. An invocation never retries an uncertain scheduler call.
export const nationalParallelDispatchAuthority=Symbol('approved independent national activity wave dispatch');
export function createParallelNationalDispatch({readDueHints,runOriginalQueue,now=Date.now,maxJobs=4,maxRounds=3,maxWallMs=45000}={}){
 const inFlight=new Set(),runtimeFlags={simulationOnly:true,formalPresence:false,rightsAuthority:false,authorizesActualActivity:false,actualActivityAdded:0};let batchBusy=false;
 return async function run(env,set,cursor,authority){
  const b=brands.get(set),start=now();
  if(authority!==nationalParallelDispatchAuthority||!b||!env||env.WORLD63_POP_ACTIVITY_INCREMENTAL_SCOPE||typeof readDueHints!=='function'||typeof runOriginalQueue!=='function'||!N(maxJobs,1)||maxJobs>4||!N(maxRounds,1)||maxRounds>3||!N(maxWallMs,1)||maxWallMs>45000||start>=b.pin.expiresRealMs||batchBusy)return fail('national-parallel-dispatch-unavailable');
  batchBusy=true;let rounds=0,attempted=0,verifiedNew=0,durable=0,activeTickPeople=0,scans=0, next=cursor??null;
  const results=[];
  const stop=(code,extra={})=>({ok:false,code,...runtimeFlags,rounds,attempted,verifiedNew,durable,activeTickPeople,results,nextCursor:next,noResubmit:true,...extra});
  try{
   while(rounds<maxRounds&&scans<24&&now()-start<maxWallMs&&now()<b.pin.expiresRealMs){
    const previous=next;scans++;
    const h=await readDueHints(env,next,b.pin);if(!h?.ok||h.hintsOnly!==true||h.rightsAuthority!==false||h.activityWrites!==0||!Array.isArray(h.hints)||h.hints.length>8||!nationalCommittedHeadAtOrAfter(h.head,b.pin))return stop('national-due-window-unverified');
    next=h.cursor??null;
    const selected=[],districts=new Set(),ids=new Set();
    for(const hint of h.hints){if(selected.length>=maxJobs)break;
     if(!N(hint.earliestSelectedDueWorldMs)||hint.earliestSelectedDueWorldMs>b.pin.committedCutoff)continue;
     const job=pickApprovedNationalJob(set,hint,now());if(!job||ids.has(hint.jobId)||districts.has(job.originDistrict)||inFlight.has(hint.jobId))continue;
     ids.add(hint.jobId);districts.add(job.originDistrict);selected.push([hint.jobId,job]);}
    if(!selected.length){
     // Under original hourly cap, an early due window can contain only
     // exhausted or unrelated jobs. Advance a bounded actual directory page
     // rather than treating it as whole-national completion.
     if(h.mayHaveMore===true&&next&&JSON.stringify(next)!==JSON.stringify(previous))continue;
     next=null;break;
    }
    rounds++;attempted+=selected.length;
    const settled=await Promise.all(selected.map(async([id,job])=>{
     if(now()>=b.pin.expiresRealMs||!pickApprovedNationalJob(set,{jobId:id,scopeDigest:job.scopeDigest,originDistrict:job.originDistrict},now()))return [id,null];
     inFlight.add(id);
     try{const scoped=Object.create(env);Object.defineProperty(scoped,'WORLD63_POP_ACTIVITY_INCREMENTAL_SCOPE',{value:job.scopeRaw,writable:false,enumerable:true,configurable:false});return [id,await runOriginalQueue(scoped,job)]}catch{return [id,null]}finally{inFlight.delete(id)}
    }));
    let blocked=false;
    for(const [id,r] of settled){
     const n=r?.confirmedNewTicks,d=r?.confirmedDurableTicks,a=r?.activePeopleAtCommittedTicks;
     const positivelyVerified=r?.ok===true&&r.newClaimsVerified===true&&N(n,1)&&n<=3&&d===n&&N(r.claimed,1)&&r.claimed===n&&N(a)&&a<=n*512&&r.noResubmit!==true;
     const safelyEmpty=r?.ok===true&&['no-due-partitions','real-hour-budget-exhausted'].includes(r.code)&&r.claimed===0;
     if(positivelyVerified){verifiedNew+=n;durable+=d;activeTickPeople+=a}
     else if(!safelyEmpty)blocked=true;
     results.push({jobId:id,code:r?.code??'queue-result-missing',confirmedNewTicks:positivelyVerified?n:null,confirmedDurableTicks:positivelyVerified?d:null,verified:positivelyVerified,empty:safelyEmpty});
    }
    if(blocked)return stop('national-parallel-wave-stopped-unconfirmed');
    if(!settled.some(([,r])=>r?.newClaimsVerified===true)){
     if(h.mayHaveMore===true&&next&&JSON.stringify(next)!==JSON.stringify(previous))continue;
     next=null;break;
    }
    // Fresh completed wave may expose another due state before old cursor.
    // Start at the earliest actual due key rather than skip remaining jobs.
    next=null;
    // Each new round obtains fresh due hints and original independent queue
    // authority. No unknown result is retried, even for a different sequence.
   }
   return {ok:true,code:verifiedNew?'verified-new-national-waves':'no-verified-new-national-waves',...runtimeFlags,rounds,attempted,verifiedNew,durable,activeTickPeople,results,nextCursor:next,noResubmit:false,moreRequiresFreshProof:true,maxConcurrentJobs:maxJobs,maxRoundsPerRequest:maxRounds,directoryPagesScanned:scans,scanContinuation:verifiedNew===0&&next!==null};
  }catch{return stop('national-parallel-dispatch-unconfirmed')}finally{batchBusy=false}
 };
}

// Internal registration enumerator: only branded immutable manifest jobs.
// No client-supplied scope; never run overlapping districts concurrently.
export function nextNationalRegistrationJobs(set,index=0,now=Date.now(),limit=4){
 const b=brands.get(set);if(!b||!N(index)||!N(limit,1)||limit>4||index>b.jobs.size||now<b.pin.issuedRealMs||now>=b.pin.expiresRealMs)return null;
 const all=[...b.jobs.entries()],selected=[],districts=new Set();let next=index,partitions=0;
 while(next<all.length&&selected.length<limit){const [id,j]=all[next],p=JSON.parse(j.scopeRaw).entries.length;if(!N(p,1)||p>24||partitions+p>24||districts.has(j.originDistrict))break;districts.add(j.originDistrict);partitions+=p;selected.push(Object.freeze({jobId:id,...j}));next++;}
 return Object.freeze({jobs:Object.freeze(selected),nextIndex:next,jobCount:all.length,exhausted:next===all.length});
}

// Internal actual progress read. Counts only persisted matching registered
// slots; not a simulation head inferred from the approved manifest.
export async function readNationalRegisteredProgress(env,set,now=Date.now()){
 const b=brands.get(set);if(!b||!env?.XILE_DB?.batch||now<b.pin.issuedRealMs||now>=b.pin.expiresRealMs)return fail('national-progress-unavailable');
 try{const entries=[...b.jobs.entries()],db=env.XILE_DB,queries=[];
  for(let i=0;i<entries.length;i+=64){const ids=entries.slice(i,i+64).map(x=>x[0]);queries.push(db.prepare('SELECT j.job_id,j.scope_digest,j.approved_slots,j.approved_people,j.manifest_json,COUNT(s.state_id) slots,JSON_GROUP_ARRAY(JSON_OBJECT(\'receiptId\',s.receipt_id,\'approvalHash\',i.initialization_approval_hash,\'firstOrdinal\',s.first_ordinal,\'lastOrdinal\',s.last_ordinal)) slot_entries,SUM(s.last_ordinal-s.first_ordinal+1) approved_span,SUM(CASE WHEN s.status=\'complete\' THEN 1 ELSE 0 END) complete,SUM(CASE WHEN s.status=\'complete\' THEN s.last_ordinal-s.first_ordinal+1 ELSE 0 END) completed_span,SUM(CASE WHEN s.status=\'claimed\' THEN 1 ELSE 0 END) unresolved,MIN(s.through_world_ms) oldest,MAX(s.through_world_ms) newest FROM world63_pop_activity_queue_job_v1 j LEFT JOIN world63_pop_activity_queue_slot_v1 s ON s.job_id=j.job_id LEFT JOIN world63_pop_initial_simulation_partition_v1 i ON i.state_id=s.state_id AND i.receipt_id=s.receipt_id AND i.state_hash=s.state_hash WHERE j.job_id IN ('+ids.map(()=>'?').join(',')+') GROUP BY j.job_id').bind(...ids))}
  const r=await db.batch(queries);if(r.length!==queries.length||r.some(x=>x?.success!==true||!Array.isArray(x.results)))return fail('national-progress-unconfirmed');
  let jobs=0,registeredPartitions=0,registeredSpan=0,completePartitions=0,completedSpan=0,unresolved=0,oldest=null,newest=null;const seen=new Set();
  for(const x of r.flatMap(y=>y.results)){const j=b.jobs.get(x.job_id),scope=j&&JSON.parse(j.scopeRaw),slotEntries=typeof x.slot_entries==='string'?JSON.parse(x.slot_entries):null;if(!j||seen.has(x.job_id)||x.scope_digest!==j.scopeDigest||x.manifest_json!==j.scopeRaw||!Array.isArray(slotEntries)||slotEntries.length!==scope.entries.length||JSON.stringify(slotEntries.sort((a,b)=>a.firstOrdinal-b.firstOrdinal))!==JSON.stringify(scope.entries)||x.approved_slots!==scope.entries.length||x.slots!==x.approved_slots||x.approved_people!==j.approvedCount||x.approved_span!==x.approved_people||!N(x.complete)||x.complete>x.slots||!N(x.completed_span)||x.completed_span>x.approved_span||!N(x.unresolved)||x.unresolved>x.slots||!N(x.oldest)||!N(x.newest,x.oldest)||x.newest>scope.endWorldMs)return fail('national-progress-job-mismatch');
   seen.add(x.job_id);jobs++;registeredPartitions+=x.slots;registeredSpan+=x.approved_span;completePartitions+=x.complete;completedSpan+=x.completed_span;unresolved+=x.unresolved;oldest=oldest===null?x.oldest:Math.min(oldest,x.oldest);newest=newest===null?x.newest:Math.max(newest,x.newest);
  }let registrationResumeIndex=0;while(registrationResumeIndex<entries.length&&seen.has(entries[registrationResumeIndex][0]))registrationResumeIndex++;
  return {ok:true,code:'national-actual-registered-progress',simulationOnly:true,formalPresence:false,rightsAuthority:false,authorizesActualActivity:false,registeredJobs:jobs,registrationResumeIndex,registeredJobsBeyondPrefix:jobs-registrationResumeIndex,approvedJobs:entries.length,registeredPartitions,registeredOrdinalSpan:registeredSpan,completePartitions,completedOrdinalSpan:completedSpan,unresolved,oldest,newest,pilotCompletedOrdinalSpan:1536,targetOrdinalSpan:600000,allComplete:completePartitions===1319&&completedSpan===598464&&unresolved===0,writes:0};
 }catch{return fail('national-progress-unavailable')}
}
