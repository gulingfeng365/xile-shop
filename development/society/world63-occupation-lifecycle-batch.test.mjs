import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {occupationCapacityPlan,populationGroup,occupationScope} from './world63-occupation-roster.mjs';
import {careerScope} from './world63-career-mobility.mjs';
import {approvedLifecycleEvidence,createPopulationLifecycle,isolatedPopulationLifecycleStore} from './world63-occupation-lifecycle.mjs';
import {recordSocietyReceipt} from '../freedom/shark/world-events.mjs';
import {openPopulationBatchRunner,approvedPopulationBatchOwner,populationBatchScope,populationBatchClockScope} from './world63-occupation-lifecycle-batch.mjs';
const p=approvedPopulationBatchOwner,epoch='synthetic.batch.qa.v1',anchor=1000000,year=365*86400000;
const plan=occupationCapacityPlan(),city=2,district='YD-XL-03-D04';
const members=n=>['synthetic:member:'+n];
function seed(){
 const groups=[],cohorts=[],metadata=[];
 const c=(g,id,status,age,schooling=null,job=null,education=10)=>{
  const co={id,revision:1,city:g.city,districtId:g.districtId,count:1,status,age,education,experience:8,minWage:10,certificates:[],preferences:Array(12).fill(0),job};
  cohorts.push(co);
  metadata.push({source:'approved-synthetic-cohort-membership',verified:true,cohortId:id,cohortRevision:1,count:1,
   membershipKey:'synthetic:cohort:'+id,membershipRevision:1,memberKeys:members(id),ageAnchor:age,anchorWorldMs:anchor,lastWorldMs:anchor,clockRevision:0,schooling});
  if(!status.startsWith('employed:')){assert.ok(g.counts.unclassified>0);g.counts.unclassified--;g.counts[status]++}
  g.pinned={...g.counts};
 };
 for(const x of plan.cities)for(const [idx,b] of x.occupations[0].districts.entries()){
  const g=populationGroup(plan,x.city,b.id);
  if(idx===0)c(g,'annual:'+x.city,'minor',17,{state:'enrolled',schoolId:x.city,mode:'full-time',level:10});
  if(x.city===city&&b.id===district){
   c(g,'A','minor',17);c(g,'B','unemployed',30);c(g,'C','otherInactive',64);
   c(g,'D','employed:5',32,null,{employerId:'qa-school',roleKey:'base:0',wage:24},14);
  }
  g.pinned={...g.counts};
  for(const c of cohorts.filter(c=>c.city===g.city&&c.districtId===g.districtId))g.pinned[c.status]--;
  groups.push(g);
 }
 const emp=(id,sector,wage,capacity,openings)=>({scope:occupationScope,kind:'employer',id,existing:true,open:true,city,districtId:district,sector,
  revision:1,currency:'联邦币',capacity,availableVacancies:openings,approvedRoles:['base:0'],wageOffers:{'base:0':wage},
  careerRoles:{'base:0':{minAge:18,minEducation:10,minExperience:0,rank:1,capacity,openings,certificates:[]}}});
 const market={scope:careerScope,formal:false,epoch,revision:0,workingAge:18,retirementAge:65,
  groups,cohorts,employers:[emp('qa-school',5,24,3,2),emp('qa-depot',8,35,3,3)]};
 const s=createPopulationLifecycle(market,metadata,approvedLifecycleEvidence);assert.ok(s.ok);return s.state;
}
const raw=(revision,worldMs,more={})=>({scope:populationBatchClockScope,epochId:epoch,synthetic:true,formal:false,worldVersion:revision,worldMs,motionMs:worldMs,paused:false,...more});
const evt=(cohortId,action,proof={},dueWorldMs=anchor,sourceRef=cohortId+':'+action)=>({cohortId,action,proof,dueWorldMs,sourceRef});
const batch=(id,expectedRevision,events)=>({scope:populationBatchScope,epoch,batchId:id,expectedRevision,events});
const enroll=(schoolId,mode='full-time')=>({source:'approved-synthetic-school-register',schoolId,mode,enrollmentConfirmed:true});
const grad=schoolId=>({source:'approved-synthetic-diploma-register',schoolId,diplomaVerified:true,educationLevel:12});
const enter={source:'approved-synthetic-labor-eligibility-register',laborEntryConfirmed:true};
const retire={source:'approved-synthetic-retirement-register',retirementConfirmed:true};
function rel(kind,serial,worldMs,employer,firm,cohort='B'){
 const actor=members(cohort)[0],state={people:{[actor]:{firm,role:0,work:null}},firms:Array.from({length:40},()=>({staff:[]}))};
 let command,extra={};
 if(kind==='job.started')command={type:'apply',firm,role:0,request:serial};
 else if(kind==='job.left'){command={type:'quit',request:serial};extra.previousJob={firm,role:0};state.people[actor].firm=null;state.people[actor].role=null;}
 else throw Error('test event unsupported');
 const e=recordSocietyReceipt(state,{actor,command,delta:0,worldMs,...extra});assert.equal(e.kind,kind);
 // The actual producer assigns sequence in its own persisted world state.
 // For the second distinct event emulate the same authority's prior relay.
 return {source:'verified-isolated-world-event-relay',events:[e],employer:{verified:true,id:employer,firmId:firm,role:0,roleKey:'base:0',revision:1}};
}
function runner(t,state=seed(),initial=raw(1,anchor)){
 const l=new DatabaseSync(':memory:'),q=new DatabaseSync(':memory:');t.after(()=>{l.close();q.close()});
 let clock=initial;
 const r=openPopulationBatchRunner({ledgerDb:l,queueDb:q,seed:state,readAuthoritativeClock:()=>clock},p);
 return {r,l,q,state,setClock:c=>clock=c};
}
function must(r,code=''){assert.ok(r.ok,code+' '+JSON.stringify(r));return r;}
test('actual national census batch is preflighted, applied once and read progressively without materializing individual population',t=>{
 const {r,setClock}=runner(t),b=batch('annual-63',0,plan.cities.map(c=>evt('annual:'+c.city,'age',{},anchor+year)));
 assert.equal(r.enqueue(b,p).reason,'clock-not-ready');setClock(raw(2,anchor+year));
 assert.equal(must(r.enqueue(b,p)).applied,0);
 assert.equal(must(r.read(p)).counts.minor,64);
 const part=must(r.advance(b.batchId,32,p));assert.equal(part.applied,32);assert.equal(part.state,'queued');
 assert.deepEqual(must(r.read(p)).pendingBatchIds,[b.batchId]);
 assert.equal(r.enqueue(batch('other',32,[evt('C','age')]),p).reason,'prior-batch-incomplete');
 const done=must(r.advance(b.batchId,32,p));
 assert.equal(done.state,'complete');assert.equal(done.applied,63);assert.equal(done.summary.population,25000000);
 assert.equal(done.summary.cities,63);assert.equal(done.summary.districts,296);
 assert.equal(done.summary.counts.minor,1);assert.equal(done.summary.counts.otherInactive,64);assert.equal(done.summary.formalWorkersChanged,0);
 assert.equal(done.summary.unknownChanged,0);assert.equal(done.summary.pinnedChanged,0);assert.equal(done.lastRevision,63);
 assert.equal(must(r.enqueue(b,p)).replay,true);assert.equal(must(r.advance(b.batchId,32,p)).replay,true);assert.equal(r.read(p).revision,63);
});
test('protected synthetic registrations advance school, adult eligibility, graduation and retirement; no automatic job',t=>{
 const {r,setClock}=runner(t);
 const school=batch('school-entry',0,[evt('A','enroll',enroll(42))]);
 must(r.enqueue(school,p));must(r.advance(school.batchId,1,p));
 setClock(raw(2,anchor+year));
 const life=batch('life',1,[evt('A','age'),evt('A','graduate',grad(42)),evt('A','enter',enter),evt('C','age'),evt('C','retire',retire)]);
 must(r.enqueue(life,p));const result=must(r.advance(life.batchId,8,p));
 assert.deepEqual(result.results.map(x=>x.reason),['adult-education-continuation','school-graduation','labor-entry','age-clock-observed','retirement']);
 assert.equal(result.results[2].to,'unemployed');assert.equal(result.results[4].to,'retired');
 assert.equal(result.summary.counts.unemployed,2);assert.equal(result.summary.counts.retired,1);assert.equal(result.summary.formalWorkersChanged,0);
});
test('confirmed actual relay can hire/leave but spoofed, stale, missing sources and revised cohorts cannot be silently advanced',t=>{
 const {r,l}=runner(t);
 const s=rel('job.started','start',anchor,'qa-depot',32);
 const badBatch=batch('bad-two',0,[evt('B','hire',s),evt('A','retire',retire)]);
 assert.equal(r.enqueue(badBatch,p).failedStep,1);assert.equal(r.read(p).revision,0);
 assert.equal(r.inspect('bad-two',p).reason,'unknown-batch');
 const good=batch('hire',0,[evt('B','hire',s)]);must(r.enqueue(good,p));must(r.advance(good.batchId,1,p));
 assert.equal(r.inspect('hire',p).results[0].to,'employed:8');
 assert.equal(r.enqueue(batch('hire',0,[evt('C','age')]),p).reason,'batch-id-conflict');
 const q=rel('job.left','leave',anchor,'qa-depot',32);
 q.employer.revision=2; // existing actual career engine increment
 // receipt stream contains sequence 1 from the first job event; replaying
 // unrelated generated stream would be a duplicate, and is rejected.
 assert.equal(r.enqueue(batch('duplicated-relay',1,[evt('B','leave',q)]),p).reason,'source-event-already-consumed');
 assert.equal(l.prepare('SELECT count(*) n FROM isolated_pop_lifecycle_events').get().n,1);
 // Use the genuine producer with a persistent relay state and previous job
 // event to generate a different valid sequence in the same synthetic world.
 const actor=members('B')[0],world={people:{[actor]:{firm:32,role:0}},firms:Array.from({length:40},()=>({staff:[]}))};
 recordSocietyReceipt(world,{actor,command:{type:'apply',firm:32,role:0,request:'start'},delta:0,worldMs:anchor});
 world.people[actor]={firm:null,role:null,work:null};
 const left=recordSocietyReceipt(world,{actor,command:{type:'quit',request:'leave'},delta:0,worldMs:anchor,previousJob:{firm:32,role:0}});
 q.events=[left];assert.equal(left.sequence,2);
 const leaving=batch('leave',1,[evt('B','leave',q)]);must(r.enqueue(leaving,p));
 const finished=must(r.advance(leaving.batchId,1,p));assert.equal(finished.results[0].to,'unemployed');
 assert.equal(finished.summary.counts.unemployed,1);
});
test('file-backed recovery after real ledger commit but before queue acknowledgement, exact state/receipt replay',t=>{
 const dir=mkdtempSync(join(tmpdir(),'pop-batch-'));t.after(()=>rmSync(dir,{recursive:true,force:true}));
 const queuePath=join(dir,'queue.sqlite'),ledgerPath=join(dir,'ledger.sqlite'),s=seed();
 let q=new DatabaseSync(queuePath),l=new DatabaseSync(ledgerPath),clock=raw(1,anchor);
 let r=openPopulationBatchRunner({queueDb:q,ledgerDb:l,seed:s,readAuthoritativeClock:()=>clock},p);
 const b=batch('recover',0,[evt('A','enroll',enroll(42)),evt('B','enroll',enroll(8))]);
 must(r.enqueue(b,p));
 const real=isolatedPopulationLifecycleStore(l,s,approvedLifecycleEvidence);
 const rawCommand=JSON.parse(q.prepare('SELECT command FROM isolated_pop_batch_steps WHERE batch_id=? AND idx=0').get(b.batchId).command);
 assert.equal(real.apply(rawCommand.intent,rawCommand.evidence,approvedLifecycleEvidence).ok,true);
 // Simulated process interruption: only the authoritative event commit exists.
 assert.equal(r.inspect(b.batchId,p).applied,0);assert.equal(r.read(p).revision,1);
 q.close();l.close();
 q=new DatabaseSync(queuePath);l=new DatabaseSync(ledgerPath);t.after(()=>{q.close();l.close()});
 r=openPopulationBatchRunner({queueDb:q,ledgerDb:l,seed:s,readAuthoritativeClock:()=>clock},p);
 assert.equal(must(r.advance(b.batchId,1,p)).applied,1);
 assert.equal(l.prepare('SELECT count(*) n FROM isolated_pop_lifecycle_events').get().n,1);
 const done=must(r.advance(b.batchId,1,p));assert.equal(done.applied,2);assert.equal(done.state,'complete');
 assert.equal(l.prepare('SELECT count(*) n FROM isolated_pop_lifecycle_events').get().n,2);
 assert.equal(done.summary.counts.otherInactive,2);assert.equal(done.summary.formalWorkersChanged,0);
});
test('clock hold/rollback, approval, mixed databases, census fabrication and ledger owner changes fail closed',t=>{
 const {r,q,l,state,setClock}=runner(t);
 const b=batch('guard',0,[evt('A','enroll',enroll(42)),evt('C','enroll',enroll(9,'part-time'))]);
 assert.equal(r.enqueue(b,null).reason,'isolated-authority-required');
 setClock(raw(1,anchor,{formal:true}));assert.equal(r.enqueue(b,p).reason,'clock-not-ready');
 setClock(raw(1,anchor));must(r.enqueue(b,p));
 setClock(raw(1,anchor,{paused:true}));assert.equal(r.advance(b.batchId,1,p).reason,'clock-reversed-or-paused');
 setClock(raw(1,anchor-1));assert.equal(r.advance(b.batchId,1,p).reason,'clock-reversed-or-paused');
 assert.equal(r.read(p).revision,0);
 setClock(raw(2,anchor+year));must(r.advance(b.batchId,1,p));
 setClock(raw(1,anchor));assert.equal(r.advance(b.batchId,1,p).reason,'clock-reversed-or-paused');
 setClock(raw(2,anchor+year));
 // external authority mutation not in this queued command is fenced.
 const real=isolatedPopulationLifecycleStore(l,state,approvedLifecycleEvidence),current=real.read(),c=current.career.cohorts.find(c=>c.id==='B'),m=current.metadata.find(m=>m.cohortId==='B');
 const i={eventId:'unrelated',epoch,expectedRevision:1,cohortId:'B',cohortRevision:c.revision,action:'enroll'};
 const e={scope:'isolated-world63-lifecycle-evidence-v1',approved:true,synthetic:true,formal:false,epoch,eventId:i.eventId,expectedRevision:1,cohortId:'B',cohortRevision:c.revision,membershipKey:m.membershipKey,membershipRevision:m.membershipRevision,count:1,worldMs:anchor,sourceRef:'other',complete:true,membershipVerified:true,...enroll(99)};
 assert.ok(real.apply(i,e,approvedLifecycleEvidence).ok);
 assert.equal(r.advance(b.batchId,1,p).reason,'ledger-state-changed');
 q.exec('CREATE TABLE users(uid INTEGER); INSERT INTO users VALUES(99)');
 assert.equal(r.advance(b.batchId,1,p).reason,'not-a-dedicated-queue');assert.equal(q.prepare('SELECT uid FROM users').get().uid,99);
 const a=new DatabaseSync(':memory:'),z=new DatabaseSync(':memory:');t.after(()=>{a.close();z.close()});
 z.exec('CREATE TABLE society_world(version INTEGER)');
 assert.throws(()=>openPopulationBatchRunner({queueDb:z,ledgerDb:a,seed:state,readAuthoritativeClock:()=>raw(2,anchor)},p),/dedicated batch queue/);
 const wrong=structuredClone(state);wrong.career.groups.pop();
 assert.throws(()=>openPopulationBatchRunner({queueDb:a,ledgerDb:z,seed:wrong,readAuthoritativeClock:()=>raw(2,anchor)},p),/complete approved national/);
});

