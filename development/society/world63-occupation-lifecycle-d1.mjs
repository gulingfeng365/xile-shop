// Worker-safe native D1 adapter for one separately approved population
// lifecycle pilot. The existing planner and batch contract remain the single
// population authority. This adapter adds only durable D1 CAS, not a new
// economy, new formal identities, a browser endpoint or a formal writer.
import {occupationCapacityPlan,populationGroup} from './world63-occupation-roster.mjs';
import {careerScope} from './world63-career-mobility.mjs';
import {approvedLifecycleEvidence,createPopulationLifecycle,planPopulationLifecycleTransition} from './world63-occupation-lifecycle.mjs';
import {populationBatchScope,populationBatchClockScope,nat,name,bad,json,same,adoption,census,protectedClock,monotonic,validDefinition,eventFor} from './world63-occupation-lifecycle-batch-contract.mjs';
export {populationBatchScope,populationBatchClockScope};
export const populationLifecycleD1Mode='isolated-pop-lifecycle-v1';
export const populationLifecycleD1PilotId='trial-pop-lifecycle-national';
export const populationLifecycleD1Epoch='synthetic.pop.lifecycle.national.v1';
export const approvedPopulationLifecycleD1Bootstrap=Symbol('trusted-pop-lifecycle-d1-bootstrap');
export const approvedPopulationLifecycleD1Owner=Symbol('trusted-pop-lifecycle-d1-owner');
const pid=populationLifecycleD1PilotId,epoch=populationLifecycleD1Epoch,mode=populationLifecycleD1Mode;
const maxSteps=32,maxAdvance=4;
const bytes=s=>new TextEncoder().encode(s).length;
const hash=async v=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(json(v))))).map(n=>n.toString(16).padStart(2,'0')).join('');
const clean="NOT EXISTS(SELECT 1 FROM sqlite_master WHERE type IN ('table','view') AND lower(name) NOT GLOB 'sqlite_*' AND lower(name) NOT IN ('pop_lifecycle_meta','pop_lifecycle_head','pop_lifecycle_batches','pop_lifecycle_events','pop_lifecycle_sources','pop_lifecycle_assert','pop_lifecycle_clock_head','pop_lifecycle_clock_requests','pop_lifecycle_clock_assert','_cf_kv','_cf_metadata'))";
const seedGate="EXISTS(SELECT 1 FROM pop_lifecycle_meta WHERE (SELECT count(*) FROM pop_lifecycle_meta)=1 AND pilot_id=? AND epoch=? AND mode=? AND seed_hash=?) AND "+clean;
const exactConfig=o=>o?.enabled===mode&&o.pilotId===pid&&o.epoch===epoch;
const sql={
 meta:'INSERT INTO pop_lifecycle_meta VALUES(?,?,?,?)',
 head:'INSERT INTO pop_lifecycle_head VALUES(?,?,?,?,?,?,?,?)',
 assertion:'INSERT INTO pop_lifecycle_assert VALUES('+Array(14).fill('?').join(',')+')'
};
function statement(db,s,args=[]){return db.prepare(s).bind(...args)}
function assertion(kind,batch,idx,revision,digest,body,c,eventId='',receipt='',refs=[]){
 return {sql:sql.assertion,args:[pid,epoch,kind,batch,idx,revision,digest,body,c.worldVersion,c.worldMs,c.motionMs,eventId,receipt,json(refs)]};
}
function write(db,statements){return db.batch(statements.map(x=>statement(db,x.sql,x.args)))}
const floor=h=>({epochId:epoch,worldVersion:h.clock_version,worldMs:h.world_ms,motionMs:h.motion_ms});
// Fixed synthetic operator seed, not a claim about age or enrollment of a
// real D04 resident. The real immutable repository model provides only totals
// and modeled employment. Unknown residual remains unknown apart from these
// explicitly declared two anonymous synthetic members.
export async function prepareD1PopulationBatchSeed(authority){
 if(authority!==approvedPopulationLifecycleD1Bootstrap)return bad('bootstrap-not-authorized');
 try{
  const model=occupationCapacityPlan(),groups=[],cohorts=[],metadata=[],city=2,districtId='YD-XL-03-D04',anchor=0;
  for(const c of model.cities)for(const d of c.occupations[0].districts){
   const g=populationGroup(model,c.city,d.id);
   if(c.city===city&&d.id===districtId){
    if(g.counts.unclassified<2)return bad('model-residual-unavailable');
    g.counts.unclassified-=2;g.counts.minor++;g.counts.otherInactive++;
    const add=(id,status,age,schooling)=>{
     cohorts.push({id,revision:1,city,districtId,count:1,status,age,education:10,experience:0,minWage:0,certificates:[],preferences:Array(12).fill(0),job:null});
     metadata.push({source:'approved-synthetic-cohort-membership',verified:true,cohortId:id,cohortRevision:1,count:1,
      membershipKey:'synthetic:'+id,membershipRevision:1,memberKeys:null,ageAnchor:age,anchorWorldMs:anchor,lastWorldMs:anchor,clockRevision:0,schooling});
    };
    add('pilot-student','minor',17,{state:'enrolled',schoolId:29,mode:'full-time',level:10});
    add('pilot-older','otherInactive',64,null);
   }
   g.pinned={...g.counts};if(c.city===city&&d.id===districtId){g.pinned.minor--;g.pinned.otherInactive--}
   groups.push(g);
  }
  const q=createPopulationLifecycle({scope:careerScope,formal:false,epoch,revision:0,workingAge:18,retirementAge:65,
    groups,cohorts,employers:[]},metadata,approvedLifecycleEvidence);
  if(!q.ok||!adoption(q.state))return bad('national-cohort-seed-unavailable');
  const seed=q.state,body=json(seed),seedHash=await hash(seed);
  if(bytes(body)>1500000)return bad('seed-too-large');
  const c={worldVersion:0,worldMs:0,motionMs:0};
  const statements=[{sql:sql.meta,args:[pid,epoch,mode,seedHash]},
   {sql:sql.head,args:[pid,epoch,seed.revision,body,seedHash,0,0,0]},
   assertion('seed','',-1,0,seedHash,body,c)];
  return {ok:true,scope:populationBatchScope,formal:false,synthetic:true,pilotId:pid,epoch,mode,seed,seedHash,statements,summary:census(seed,seed)};
 }catch{return bad('seed-preparation-unavailable')}
}
export async function initializeD1PopulationBatchPilot(db,config,authority){
 if(authority!==approvedPopulationLifecycleD1Bootstrap||!exactConfig(config)||!db?.prepare||!db?.batch)return bad('bootstrap-not-authorized');
 const q=await prepareD1PopulationBatchSeed(authority);if(!q.ok)return q;
 try{await write(db,q.statements);
  const row=await statement(db,'SELECT state_hash FROM pop_lifecycle_head WHERE pilot_id=? AND epoch=? AND '+seedGate,
   [pid,epoch,pid,epoch,mode,q.seedHash]).first();
  return row?.state_hash===q.seedHash?{ok:true,scope:populationBatchScope,synthetic:true,formal:false,seedHash:q.seedHash,summary:q.summary}:bad('seed-unconfirmed');
 }catch{return bad('already-initialized-or-isolation-closed')}
}
// A protected clock reader returns the shared raw epoch/version/worldMs and
// motionMs contract. The caller must bind it to a server owner, never client
// fields. It may be async; no Node import reaches this module.
export async function openD1PopulationBatchOwner(db,config,authority){
 if(authority!==approvedPopulationLifecycleD1Owner||!exactConfig(config)||typeof config.readAuthoritativeClock!=='function'||!db?.prepare||!db?.batch)return null;
 const prepared=await prepareD1PopulationBatchSeed(approvedPopulationLifecycleD1Bootstrap);if(!prepared.ok)return null;
 const seed=prepared.seed,gate=[pid,epoch,mode,prepared.seedHash];
 const first=(s,a)=>statement(db,s,a).first(),all=async(s,a)=>(await statement(db,s,a).all()).results;
 const guard=' AND '+seedGate;
 const readHead=()=>first('SELECT * FROM pop_lifecycle_head WHERE pilot_id=? AND epoch=?'+guard,[pid,epoch,...gate]);
 const get=id=>first('SELECT * FROM pop_lifecycle_batches WHERE pilot_id=? AND epoch=? AND id=?'+guard,[pid,epoch,id,...gate]);
 const pending=()=>first("SELECT id FROM pop_lifecycle_batches WHERE pilot_id=? AND epoch=? AND status='queued'"+guard,[pid,epoch,...gate]);
 const readClock=async()=>protectedClock(await config.readAuthoritativeClock(),epoch);
 const checked=async h=>{
  if(!h)return null;
  const s=JSON.parse(h.body);
  if(s.epoch!==epoch||s.formal!==false||s.synthetic!==true||s.revision!==h.revision||await hash(s)!==h.state_hash)return null;
  census(s,seed);return s;
 };
 try{if(!await checked(await readHead()))return null;}catch{return null;}
 const permission=p=>p===authority;
 const progress=async b=>{
  if(!b)return bad('unknown-batch');
  const rows=await all('SELECT idx,result FROM pop_lifecycle_events WHERE pilot_id=? AND epoch=? AND batch_id=? ORDER BY idx',[pid,epoch,b.id]);
  if(rows.length!==b.cursor||rows.some((r,i)=>r.idx!==i))return bad('batch-receipt-mismatch');
  return {ok:true,scope:populationBatchScope,synthetic:true,formal:false,batchId:b.id,state:b.status,clock:JSON.parse(b.clock),
   planned:b.steps,applied:b.cursor,firstRevision:b.first_rev,lastRevision:b.last_rev,
   results:rows.map(r=>({step:r.idx,...JSON.parse(r.result)})),summary:b.summary?JSON.parse(b.summary):null};
 };
 const headUpdate=(h,revision,body,digest,c)=>({sql:'UPDATE pop_lifecycle_head SET revision=?,body=?,state_hash=?,clock_version=?,world_ms=?,motion_ms=? WHERE pilot_id=? AND epoch=? AND revision=? AND state_hash=? AND clock_version=? AND world_ms=? AND motion_ms=?'+guard,
  args:[revision,body,digest,c.worldVersion,c.worldMs,c.motionMs,pid,epoch,h.revision,h.state_hash,h.clock_version,h.world_ms,h.motion_ms,...gate]});
 async function inspect(batchId,permit){
  if(!permission(permit)||!name(batchId,72))return bad('isolated-authority-required');
  try{
   // A fresh guarded read both before and after the receipt list prevents
   // mixed-epoch or mid-advance state masquerading as a complete snapshot.
   const b=await get(batchId);if(!b)return bad('unknown-or-closed-batch');
   const result=await progress(b),again=await get(batchId);
   return again&&again.cursor===b.cursor&&again.status===b.status?result:bad('snapshot-changed');
  }catch{return bad('batch-read-unavailable')}
 }
 function projectCohorts(s){
  // Only these two explicitly declared anonymous pilot groups, never a
  // rendered person, player, model employment count or civil registration.
  const wanted=['pilot-student','pilot-older'];
  if(s.career.cohorts.length!==wanted.length||s.metadata.length!==wanted.length)return null;
  const rows=[];
  for(const id of wanted){
   const c=s.career.cohorts.find(x=>x.id===id),m=s.metadata.find(x=>x.cohortId===id);
   if(!c||!m||c.count!==1||m.count!==1||m.cohortRevision!==c.revision||m.memberKeys!==null||
     !nat(c.age,0,120)||!nat(c.education,0,20)||!nat(c.experience)||!['minor','otherInactive','unemployed','retired'].includes(c.status))return null;
   const e=m.schooling,schooling=e?.state??'not-registered';
   if(!['not-registered','enrolled','graduated'].includes(schooling)||e&&!['full-time','part-time'].includes(e.mode))return null;
   const eligibility=c.status==='retired'?'retired':c.status==='unemployed'?'registered-seeking':
    c.status==='minor'&&c.age<s.career.workingAge?'not-age-eligible':e?.state==='enrolled'&&e.mode==='full-time'?'in-full-time-education':
    c.age>=s.career.retirementAge?'retirement-review-pending':'labor-entry-not-registered';
   rows.push({id,count:1,synthetic:true,formal:false,age:c.age,educationLevel:c.education,experience:c.experience,
    status:c.status,schooling,schoolMode:e?.mode??null,employmentEligibility:eligibility});
  }
  return rows;
 }
 async function read(permit){
  if(!permission(permit))return bad('isolated-authority-required');
  try{
   const h=await readHead(),s=await checked(h);if(!s)return bad('batch-read-unavailable');
   const p=await pending(),again=await readHead();
   if(!again||again.state_hash!==h.state_hash||again.clock_version!==h.clock_version||again.world_ms!==h.world_ms||again.motion_ms!==h.motion_ms)return bad('snapshot-changed');
   const cohorts=projectCohorts(s);if(!cohorts)return bad('pilot-cohort-projection-unavailable');
   return {ok:true,scope:populationBatchScope,formal:false,synthetic:true,epoch,revision:s.revision,...census(s,seed),cohorts,pendingBatchId:p?.id??null};
  }catch{return bad('batch-read-unavailable')}
 }
 async function enqueue(definition,permit){
  if(!permission(permit))return bad('isolated-authority-required');
  try{
   if(!validDefinition(definition,epoch)||definition.events.length>maxSteps||bytes(json(definition))>192000)return bad('invalid-isolated-batch');
   const d=json(definition),prior=await get(definition.batchId);
   if(prior)return prior.definition===d?{...await inspect(prior.id,permit),replay:true}:bad('batch-id-conflict');
   const h=await readHead(),current=await checked(h);if(!current)return bad('isolation-closed');
   if(await pending())return bad('prior-batch-incomplete');
   if(current.revision!==definition.expectedRevision)return bad('ledger-revision-or-owner-changed');
   const observed=await readClock();
   if(!monotonic(observed,floor(h))||observed.worldVersion<1||observed.worldMs<definition.events.at(-1).dueWorldMs)return bad('clock-not-ready');
   const steps=[],refs=new Set();let next=current;
   for(const [i,step] of definition.events.entries()){
    const c=eventFor(next,definition,step,i,observed);
    if(!c)return {...bad('unknown-cohort'),failedStep:i};
    const planned=planPopulationLifecycleTransition(next,c.intent,c.evidence,approvedLifecycleEvidence);
    if(!planned.ok)return {...bad(planned.reason),failedStep:i};
    if(planned.evidenceRefs.some(r=>refs.has(r)))return {...bad('source-event-already-consumed'),failedStep:i};
    planned.evidenceRefs.forEach(r=>refs.add(r));
    steps.push({command:c,before:await hash(next),after:await hash(planned.next),receipt:planned.receipt,refs:planned.evidenceRefs});
    next=planned.next;
   }
   census(next,seed);
   const plan=json(steps),digest=await hash(next);
   if(bytes(plan)>750000||bytes(json(next))>1500000)return bad('batch-too-large');
   const consumed=await first('SELECT ref FROM pop_lifecycle_sources WHERE pilot_id=? AND epoch=? AND ref IN(SELECT value FROM json_each(?))'+guard+' LIMIT 1',[pid,epoch,json([...refs]),...gate]);
   if(consumed)return bad('source-event-already-consumed');
   if(!same(observed,await readClock()))return bad('clock-observation-changed');
   // No partial queue admission: native batch inserts immutable plan and
   // publishes current protected clock floor as one transaction.
   await write(db,[
    {sql:"INSERT INTO pop_lifecycle_batches VALUES(?,?,?,?,?,?,0,?,?,?,?,?,'queued',NULL)",args:[pid,epoch,definition.batchId,d,json(observed),plan,steps.length,current.revision,next.revision,h.state_hash,digest]},
    headUpdate(h,h.revision,h.body,h.state_hash,observed),
    assertion('enqueue',definition.batchId,-1,h.revision,h.state_hash,h.body,observed)
   ]);
   return inspect(definition.batchId,permit);
  }catch{
   // Lost HTTP/D1 response: exact persisted batch is authoritative.
   try{const b=await get(definition?.batchId);if(b?.definition===json(definition))return {...await inspect(b.id,permit),replay:true};}catch{}
   return bad('batch-enqueue-conflict');
  }
 }
 async function advance(batchId,expectedCursor,limit,permit){
  if(!permission(permit)||!name(batchId,72)||!nat(expectedCursor,0,maxSteps)||!nat(limit,1,maxAdvance))return bad('invalid-advance-permit');
  try{
   for(let n=0;n<limit;n++){
    const b=await get(batchId);
    if(!b)return bad('unknown-or-closed-batch');
    if(b.cursor>expectedCursor+n||b.status==='complete')return {...await inspect(batchId,permit),replay:true};
    if(b.cursor!==expectedCursor+n)return bad('cursor-stale');
    const h=await readHead(),current=await checked(h),step=JSON.parse(b.plan)[b.cursor];
    if(!current||!step||h.state_hash!==step.before||h.revision!==step.command.intent.expectedRevision)return bad('ledger-state-changed');
    const observed=await readClock();
    if(!monotonic(observed,floor(h))||!monotonic(observed,JSON.parse(b.clock)))return bad('clock-reversed-or-paused');
    const result=planPopulationLifecycleTransition(current,step.command.intent,step.command.evidence,approvedLifecycleEvidence);
    if(!result.ok||await hash(result.next)!==step.after||!same(result.receipt,step.receipt)||!same(result.evidenceRefs,step.refs))return bad('planned-event-changed');
    const body=json(result.next),digest=step.after,rec=json(result.receipt),eventId=step.command.intent.eventId,idx=b.cursor,complete=idx+1===b.steps;
    const summary=complete?json(census(result.next,seed)):null;
    if(complete&&(digest!==b.last_hash||result.next.revision!==b.last_rev))return bad('final-state-mismatch');
    if(!same(observed,await readClock()))return bad('clock-observation-changed');
    try{await write(db,[
     {sql:'INSERT INTO pop_lifecycle_events VALUES(?,?,?,?,?,?,?,?,?)',args:[pid,epoch,batchId,idx,eventId,h.revision,h.state_hash,digest,rec]},
     {sql:'INSERT INTO pop_lifecycle_sources SELECT ?,?,value,? FROM json_each(?)',args:[pid,epoch,eventId,json(step.refs)]},
     headUpdate(h,result.next.revision,body,digest,observed),
     {sql:'UPDATE pop_lifecycle_batches SET cursor=?,status=?,summary=? WHERE pilot_id=? AND epoch=? AND id=? AND cursor=? AND status=\'queued\''+guard,args:[idx+1,complete?'complete':'queued',summary,pid,epoch,batchId,idx,...gate]},
     assertion('event',batchId,idx,result.next.revision,digest,body,observed,eventId,rec,step.refs)
    ]);}
    catch{
     // Concurrent winner or lost response: inspect actual persisted cursor;
     // never consume an additional event on replay of the old request.
     const now=await get(batchId);
     if(now?.cursor>idx)return {...await inspect(batchId,permit),replay:true};
     return bad('event-transaction-conflict');
    }
    if(complete)return inspect(batchId,permit);
   }
   return inspect(batchId,permit);
  }catch{return bad('batch-advance-unavailable')}
 }
 return {read,inspect,enqueue,advance};
}


