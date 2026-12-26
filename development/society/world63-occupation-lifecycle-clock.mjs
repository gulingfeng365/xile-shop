// Dedicated server-owned finite discrete clock for the synthetic national
// lifecycle rehearsal. No formal world clock or browser-supplied timestamp.
import {populationLifecycleD1Mode as lifeMode,populationLifecycleD1PilotId as pilotId,populationLifecycleD1Epoch as epoch,
 approvedPopulationLifecycleD1Bootstrap,approvedPopulationLifecycleD1Owner,prepareD1PopulationBatchSeed,openD1PopulationBatchOwner,
 populationBatchScope,populationBatchClockScope} from './world63-occupation-lifecycle-d1.mjs';
import {json,nat,bad} from './world63-occupation-lifecycle-batch-contract.mjs';
export const populationLifecycleClockMode='isolated-pop-lifecycle-clock-v1';
export const populationLifecycleClockScope='private-pop-lifecycle-clock-owner-v1';
export const approvedPopulationLifecycleClockBootstrap=Symbol('trusted-pop-lifecycle-clock-bootstrap');
export const approvedPopulationLifecycleClockOwner=Symbol('trusted-pop-lifecycle-clock-owner');
const mode=populationLifecycleClockMode,year=365*86400000,limit=2;
const id=x=>typeof x==='string'&&/^[A-Za-z0-9_.:-]{1,72}$/.test(x);
const manifestId='national-cohort-rehearsal-3-step-v1';
const evt=(cohortId,action,yearNumber,proof={})=>({cohortId,action,proof,dueWorldMs:yearNumber*year,
 sourceRef:'fixed:'+manifestId+':'+yearNumber+':'+cohortId+':'+action});
const definitions=[
 {label:'第一虚拟年：成年与退休年龄观测',year:1,events:[evt('pilot-student','age',1),evt('pilot-older','age',1)]},
 {label:'第一虚拟年：毕业、劳动资格与退休登记',year:1,events:[
  evt('pilot-student','graduate',1,{source:'approved-synthetic-diploma-register',schoolId:29,diplomaVerified:true,educationLevel:12}),
  evt('pilot-student','enter',1,{source:'approved-synthetic-labor-eligibility-register',laborEntryConfirmed:true}),
  evt('pilot-older','retire',1,{source:'approved-synthetic-retirement-register',retirementConfirmed:true})]},
 {label:'第二虚拟年：再次观测年龄',year:2,events:[evt('pilot-student','age',2),evt('pilot-older','age',2)]}
];
function schedule(){
 let rev=0;
 return definitions.map((d,n)=>{
  const firstRev=rev;rev+=d.events.length;return {step:n,clockVersion:n+1,worldMs:d.year*year,motionMs:0,label:d.label,
   firstRev,lastRev:rev,batch:{scope:populationBatchScope,epoch,batchId:'protected-clock-step-'+n,expectedRevision:firstRev,events:structuredClone(d.events)}};
 });
}
const manifest=()=>({id:manifestId,scope:populationLifecycleClockScope,epoch,pilotId,synthetic:true,formal:false,clock:'private-explicit-step-only',steps:schedule()});
const hash=async v=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(json(v))))).map(n=>n.toString(16).padStart(2,'0')).join('');
const clean="NOT EXISTS(SELECT 1 FROM sqlite_master WHERE type IN ('table','view') AND lower(name) NOT GLOB 'sqlite_*' AND lower(name) NOT IN ('pop_lifecycle_meta','pop_lifecycle_head','pop_lifecycle_batches','pop_lifecycle_events','pop_lifecycle_sources','pop_lifecycle_assert','pop_lifecycle_clock_head','pop_lifecycle_clock_requests','pop_lifecycle_clock_assert','_cf_kv','_cf_metadata'))";
const gate="EXISTS(SELECT 1 FROM pop_lifecycle_meta WHERE (SELECT count(*) FROM pop_lifecycle_meta)=1 AND pilot_id=? AND epoch=? AND mode=? AND seed_hash=?) AND "+clean;
const exactConfig=c=>c?.enabled===mode&&c.pilotId===pilotId&&c.epoch===epoch;
const tag={scope:populationLifecycleClockScope,synthetic:true,formal:false};
const no=reason=>({ok:false,...tag,reason});
const stat=(db,s,args=[])=>db.prepare(s).bind(...args);
const write=(db,rows)=>db.batch(rows.map(r=>stat(db,r.sql,r.args)));
const exact=(a,b)=>!!a&&!!b&&['epoch','schedule_hash','revision','clock_version','world_ms','motion_ms','pending_request'].every(k=>a[k]===b[k]);
const assertion=(kind,requestId,revision,clockVersion,worldMs,scheduleHash,batchId,ledgerRev,result='')=>({
 sql:'INSERT INTO pop_lifecycle_clock_assert VALUES(?,?,?,?,?,?,?,?,?,?,?)',
 args:[pilotId,epoch,kind,requestId,revision,clockVersion,worldMs,scheduleHash,batchId,ledgerRev,result]
});
export async function preparePopulationLifecycleClockSeed(authority){
 if(authority!==approvedPopulationLifecycleClockBootstrap)return no('bootstrap-not-authorized');
 try{
  const m=manifest(),scheduleHash=await hash(m),life=await prepareD1PopulationBatchSeed(approvedPopulationLifecycleD1Bootstrap);
  if(!life.ok)return no('lifecycle-seed-unavailable');
  return {ok:true,...tag,mode,pilotId,epoch,scheduleHash,manifest:m,lifecycleSeedHash:life.seedHash,
    statements:[{sql:'INSERT INTO pop_lifecycle_clock_head VALUES(?,?,?,?,?,?,?,NULL)',args:[pilotId,epoch,scheduleHash,0,0,0,0]},
     assertion('seed','',0,0,0,scheduleHash,'',0)]};
 }catch{return no('clock-seed-unavailable')}
}
export async function initializePopulationLifecycleClock(db,config,authority){
 if(authority!==approvedPopulationLifecycleClockBootstrap||!exactConfig(config)||!db?.prepare||!db?.batch)return no('bootstrap-not-authorized');
 const c=await preparePopulationLifecycleClockSeed(authority);if(!c.ok)return c;
 try{await write(db,c.statements);
  const r=await stat(db,'SELECT revision FROM pop_lifecycle_clock_head WHERE pilot_id=? AND epoch=? AND schedule_hash=? AND '+gate,
   [pilotId,epoch,c.scheduleHash,pilotId,epoch,lifeMode,c.lifecycleSeedHash]).first();
  return r?.revision===0?{ok:true,...tag,scheduleHash:c.scheduleHash,revision:0}:no('clock-seed-unconfirmed');
 }catch{return no('already-initialized-or-isolation-closed')}
}
export async function openPopulationLifecycleClock(db,config,authority){
 if(authority!==approvedPopulationLifecycleClockOwner||!exactConfig(config)||!db?.prepare||!db?.batch)return null;
 const c=await preparePopulationLifecycleClockSeed(approvedPopulationLifecycleClockBootstrap);if(!c.ok)return null;
 const S=c.manifest.steps,g=[pilotId,epoch,lifeMode,c.lifecycleSeedHash],scope=' AND '+gate;
 const first=(sql,args)=>stat(db,sql,args).first();
 const readHead=()=>first('SELECT * FROM pop_lifecycle_clock_head WHERE pilot_id=? AND epoch=? AND schedule_hash=?'+scope,[pilotId,epoch,c.scheduleHash,...g]);
 const readReq=(rid)=>first('SELECT * FROM pop_lifecycle_clock_requests WHERE pilot_id=? AND epoch=? AND request_id=?'+scope,[pilotId,epoch,rid,...g]);
 const stageOf=h=>S[h?.revision];
 const validRequest=(r,s)=>!!r&&!!s&&r.expected_revision===s.step&&r.clock_version===s.clockVersion&&r.world_ms===s.worldMs&&r.batch_id===s.batch.batchId&&r.first_rev===s.firstRev&&r.last_rev===s.lastRev;
 function validHead(h){
  if(!h||h.pilot_id!==pilotId||h.epoch!==epoch||h.schedule_hash!==c.scheduleHash||!nat(h.revision,0,S.length)||h.motion_ms!==0)return false;
  const s=stageOf(h);
  if(h.pending_request!=null)return id(h.pending_request)&&!!s&&h.clock_version===s.clockVersion&&h.world_ms===s.worldMs;
  const previous=S[h.revision-1];return h.clock_version===h.revision&&h.world_ms===(previous?.worldMs??0);
 }
 async function readAuthoritativeClock(){
  const h=await readHead();if(!validHead(h)||!h.pending_request)return null;
  const s=stageOf(h),r=await readReq(h.pending_request),again=await readHead();
  if(!validRequest(r,s)||r.status!=='pending'||!exact(h,again))return null;
  return {scope:populationBatchClockScope,synthetic:true,formal:false,epochId:epoch,worldVersion:h.clock_version,worldMs:h.world_ms,motionMs:0,paused:false};
 }
 let life;
 try{
  if(!validHead(await readHead()))return null;
  life=await openD1PopulationBatchOwner(db,{enabled:lifeMode,pilotId,epoch,readAuthoritativeClock},approvedPopulationLifecycleD1Owner);
 }catch{return null}
 if(!life)return null;
 const p=approvedPopulationLifecycleD1Owner,allowed=x=>x===authority;
 const completed=async r=>{
  if(r?.status!=='complete'||!validRequest(r,S[r.expected_revision]))return no('clock-receipt-unavailable');
  try{const result=JSON.parse(r.result);return result?.ok===true&&result.requestId===r.request_id&&result.revision===r.expected_revision+1?{...result,replay:true}:no('clock-receipt-unavailable')}catch{return no('clock-receipt-unavailable')}
 };
 function pendingResponse(h,r,actual){return {ok:true,...tag,state:'pending',requestId:r.request_id,revision:h.revision,
   batchId:r.batch_id,ledgerRevision:actual,worldMs:h.world_ms,clockVersion:h.clock_version,
   applied:actual-r.first_rev,planned:r.last_rev-r.first_rev,remaining:r.last_rev-actual};}
 async function read(permit){
  if(!allowed(permit))return no('operator-authorization-required');
  try{
   const h=await readHead();if(!validHead(h))return no('clock-unavailable');
   const progress=await life.read(p),s=stageOf(h),r=h.pending_request?await readReq(h.pending_request):null,again=await readHead();
   if(!progress.ok||!exact(h,again))return no('clock-snapshot-changed');
   const expected=S[h.revision-1]?.lastRev??0;
   if(h.pending_request){
    if(!validRequest(r,s)||r.status!=='pending'||progress.revision<r.first_rev||progress.revision>r.last_rev||
      progress.pendingBatchId!==null&&progress.pendingBatchId!==r.batch_id)return no('clock-ledger-mismatch');
   }else if(progress.revision!==expected||progress.pendingBatchId!==null)return no('clock-ledger-mismatch');
   return {ok:true,...tag,state:h.pending_request?'pending':h.revision===S.length?'finished':'ready',revision:h.revision,ledgerRevision:progress.revision,
    worldMs:h.world_ms,clockVersion:h.clock_version,clock:'private-explicit-step-only',totalSteps:S.length,
    nextStep:s?{label:s.label,step:s.step}:null,pending:r?pendingResponse(h,r,progress.revision):null,
    cohorts:progress.cohorts,
    summary:{population:progress.population,cities:progress.cities,districts:progress.districts,counts:progress.counts,
     declaredMembers:progress.declaredMembers,formalWorkersChanged:0,populationDelta:0,unknownChanged:0,pinnedChanged:0}};
  }catch{return no('clock-read-unavailable')}
 }
 // Claim is a durable internal operation, not a public route. A stopped
 // request can be recovered on a different worker instance after this commit.
 async function claim(requestId,expectedRevision,permit){
  if(!allowed(permit)||!id(requestId)||!nat(expectedRevision,0,S.length))return no('invalid-operator-request');
  try{
   const h=await readHead();if(!validHead(h))return no('clock-unavailable');
   const old=await readReq(requestId);
   if(old){
    if(old.expected_revision!==expectedRevision)return no('request-id-conflict');
    if(old.status==='complete')return completed(old);
    if(h.pending_request!==requestId||!validRequest(old,stageOf(h)))return no('clock-request-mismatch');
    const progress=await life.read(p);
    return progress.ok&&progress.revision>=old.first_rev&&progress.revision<=old.last_rev?pendingResponse(h,old,progress.revision):no('clock-ledger-mismatch');
   }
   if(h.pending_request)return no('another-request-pending');
   if(h.revision!==expectedRevision)return no('clock-revision-stale');
   if(h.revision===S.length)return no('approved-schedule-complete');
   const s=stageOf(h),progress=await life.read(p);
   if(!progress.ok||progress.revision!==s.firstRev||progress.pendingBatchId!==null)return no('clock-ledger-mismatch');
   await write(db,[
    {sql:"INSERT INTO pop_lifecycle_clock_requests VALUES(?,?,?,?,?,?,?,?,?,'pending',NULL)",
     args:[pilotId,epoch,requestId,expectedRevision,s.clockVersion,s.worldMs,s.batch.batchId,s.firstRev,s.lastRev]},
    {sql:'UPDATE pop_lifecycle_clock_head SET pending_request=?,clock_version=?,world_ms=? WHERE pilot_id=? AND epoch=? AND schedule_hash=? AND revision=? AND clock_version=? AND world_ms=? AND pending_request IS NULL'+scope,
     args:[requestId,s.clockVersion,s.worldMs,pilotId,epoch,c.scheduleHash,h.revision,h.clock_version,h.world_ms,...g]},
    assertion('claim',requestId,h.revision,s.clockVersion,s.worldMs,c.scheduleHash,s.batch.batchId,s.firstRev)
   ]);
   return pendingResponse({...h,world_ms:s.worldMs,clock_version:s.clockVersion},{request_id:requestId,batch_id:s.batch.batchId,first_rev:s.firstRev,last_rev:s.lastRev},s.firstRev);
  }catch{
   try{const r=await readReq(requestId),h=await readHead();if(r?.expected_revision===expectedRevision){
    if(r.status==='complete')return completed(r);
    if(validHead(h)&&h.pending_request===requestId&&validRequest(r,stageOf(h))){const v=await life.read(p);if(v.ok)return pendingResponse(h,r,v.revision);}
   }}catch{}
   return no('clock-claim-conflict');
  }
 }
 async function advance(requestId,expectedRevision,permit){
  const claimed=await claim(requestId,expectedRevision,permit);
  if(!claimed.ok||claimed.state==='complete')return claimed;
  try{
   const h=await readHead(),r=await readReq(requestId),s=stageOf(h);
   if(r?.status==='complete')return completed(r);
   if(!validHead(h)||h.pending_request!==requestId||!validRequest(r,s)||r.status!=='pending')return no('clock-request-mismatch');
   // The same deterministic approved batch id/definition is safe on every
   // restart. The lower-level owner checks actual existing event receipts.
   let batch=await life.enqueue(s.batch,p);if(!batch.ok)return {...no(batch.reason),pending:true,requestId};
   if(batch.state!=='complete'){
    batch=await life.advance(s.batch.batchId,batch.applied,limit,p);
    if(!batch.ok)return {...no(batch.reason),pending:true,requestId};
   }
   if(batch.state!=='complete')return pendingResponse(h,r,s.firstRev+batch.applied);
   if(batch.lastRevision!==s.lastRev||batch.applied!==s.lastRev-s.firstRev||!batch.summary||batch.summary.population!==25000000)return no('clock-batch-unconfirmed');
   const result={ok:true,...tag,state:'complete',requestId,batchId:r.batch_id,revision:h.revision+1,ledgerRevision:s.lastRev,
    worldMs:h.world_ms,clockVersion:h.clock_version,applied:batch.applied,planned:batch.planned,
    summary:batch.summary,replay:false};
   const body=json(result);
   await write(db,[
    {sql:"UPDATE pop_lifecycle_clock_requests SET status='complete',result=? WHERE pilot_id=? AND epoch=? AND request_id=? AND status='pending' AND expected_revision=?"+scope,
     args:[body,pilotId,epoch,requestId,h.revision,...g]},
    {sql:'UPDATE pop_lifecycle_clock_head SET revision=revision+1,pending_request=NULL WHERE pilot_id=? AND epoch=? AND schedule_hash=? AND revision=? AND pending_request=?'+scope,
     args:[pilotId,epoch,c.scheduleHash,h.revision,requestId,...g]},
    assertion('complete',requestId,h.revision+1,h.clock_version,h.world_ms,c.scheduleHash,r.batch_id,s.lastRev,body)
   ]);
   return result;
  }catch{
   try{const r=await readReq(requestId);if(r?.status==='complete'&&r.expected_revision===expectedRevision)return completed(r);}catch{}
   return {...no('clock-step-unavailable'),pending:true,requestId};
  }
 }
 return {read,claim,advance};
}

