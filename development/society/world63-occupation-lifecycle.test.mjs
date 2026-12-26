import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {occupationCapacityPlan,populationGroup,occupationScope} from './world63-occupation-roster.mjs';
import {careerScope} from './world63-career-mobility.mjs';
import {readDistrictPopulation} from './world63-occupation-identity.mjs';
import {readDistrictOccupationFlow} from './world63-occupation-district-flow.mjs';
import {recordSocietyReceipt} from '../freedom/shark/world-events.mjs';
import {populationLifecycleScope,approvedLifecycleEvidence,createPopulationLifecycle,planPopulationLifecycleTransition,
 assessFormalLifecycleAdmission,isolatedPopulationLifecycleStore} from './world63-occupation-lifecycle.mjs';
const plan=occupationCapacityPlan(),city=2,districtId='YD-XL-03-D04',epoch='synthetic.lifecycle.qa.v1',anchor=1000000,year=365*86400000;
const baseScope='isolated-world63-lifecycle-evidence-v1';
const idFor=(prefix,n)=>Array.from({length:n},(_,i)=>'synthetic:'+prefix+':'+i);
function base(){
 const g=populationGroup(plan,city,districtId),unclassified=g.counts.unclassified;
 g.counts.minor=2;g.counts.unemployed=2;g.counts.otherInactive=10000;g.counts.unclassified=unclassified-10004;
 g.pinned={...g.counts,minor:0,unemployed:0,otherInactive:0,'employed:5':g.counts['employed:5']-1};
 const cohort=(id,count,status,age,education,job=null)=>({id,revision:1,city,districtId,count,status,age,education,experience:5,minWage:10,
  certificates:[],preferences:Array(12).fill(0),job});
 const cohorts=[cohort('A',2,'minor',17,10),cohort('B',2,'unemployed',30,12),cohort('C',10000,'otherInactive',64,12),
  cohort('D',1,'employed:5',32,14,{employerId:'qa-school',roleKey:'base:0',wage:24})];
 const employer=(id,sector,wage,capacity,openings)=>({scope:occupationScope,kind:'employer',id,existing:true,open:true,city,districtId,sector,
  revision:1,currency:'联邦币',capacity,availableVacancies:openings,approvedRoles:['base:0'],wageOffers:{'base:0':wage},
  careerRoles:{'base:0':{minAge:18,minEducation:10,minExperience:0,rank:1,capacity,openings,certificates:[]}}});
 const market={scope:careerScope,formal:false,epoch,revision:0,workingAge:18,retirementAge:65,groups:[g],cohorts,
  employers:[employer('qa-school',5,24,3,2),employer('qa-depot',8,35,3,3)]};
 const metadata=cohorts.map(c=>({source:'approved-synthetic-cohort-membership',verified:true,cohortId:c.id,cohortRevision:c.revision,count:c.count,
  membershipKey:'isolated-members:'+c.id,membershipRevision:1,memberKeys:c.id==='C'?null:idFor(c.id,c.count),ageAnchor:c.age,
  anchorWorldMs:anchor,lastWorldMs:anchor,clockRevision:0,schooling:null}));
 const s=createPopulationLifecycle(market,metadata,approvedLifecycleEvidence);assert.equal(s.ok,true,JSON.stringify(s));return s.state;
}
const cm=(s,id)=>s.metadata.find(m=>m.cohortId===id);
const c=(s,id)=>s.career.cohorts.find(c=>c.id===id);
const group=s=>s.career.groups[0];
function input(s,id,action,eventId,e={}){
 const co=c(s,id),m=cm(s,id),i={eventId,action,epoch,expectedRevision:s.revision,cohortId:id,cohortRevision:co.revision};
 return {i,e:{scope:baseScope,approved:true,synthetic:true,formal:false,epoch,eventId,expectedRevision:s.revision,cohortId:id,cohortRevision:co.revision,
  membershipKey:m.membershipKey,membershipRevision:m.membershipRevision,count:co.count,worldMs:m.lastWorldMs,sourceRef:'proof:'+eventId,
  source:'approved-synthetic-labor-eligibility-register',complete:true,membershipVerified:true,...e}};
}
function go(s,id,action,eventId,extra={}){
 const {i,e}=input(s,id,action,eventId,extra);return planPopulationLifecycleTransition(s,i,e,approvedLifecycleEvidence);
}
function must(s,id,action,eventId,extra={}){
 const r=go(s,id,action,eventId,extra);assert.ok(r.ok,action+' '+JSON.stringify(r));return r;
}
const enroll=(schoolId,mode='full-time')=>({source:'approved-synthetic-school-register',enrollmentConfirmed:true,schoolId,mode});
const age=(revision,worldMs)=>({source:'approved-isolated-authoritative-world-clock',worldMs,clock:{epoch,revision,worldMs,paused:false}});
const enter={source:'approved-synthetic-labor-eligibility-register',laborEntryConfirmed:true};
const retire={source:'approved-synthetic-retirement-register',retirementConfirmed:true};
const relayState=()=>({people:{},firms:Array.from({length:40},()=>({staff:[]}))});
function events(s,id,state,kind,{school=42,firm=32,role=0,worldMs=cm(s,id).lastWorldMs,serial='x'}={}){
 const rows=[];
 for(const [idx,actor] of cm(s,id).memberKeys.entries()){
  let cmd,extra={};const request=serial+':'+idx;
  if(kind==='school.graduated'){
   state.people[actor]={students:{self:{diplomas:[{school}]}}};
   cmd={type:'school',op:'answer',person:'self',request};extra={previousDiplomas:0};
  }else if(kind==='job.started'){
   state.people[actor]={firm,role,work:null};cmd={type:'apply',firm,role,request};
  }else{
   state.people[actor]={firm:null,role:null,work:null};state.firms[firm].staff=[];
   cmd={type:'quit',request};extra={previousJob:{firm,role}};
  }
  const event=recordSocietyReceipt(state,{actor,command:cmd,delta:0,worldMs,...extra});
  assert.equal(event.kind,kind);rows.push(event);
 }
 return rows;
}
const worldRelay=events=>({source:'verified-isolated-world-event-relay',complete:true,membershipVerified:true,events});
const jobBinding=(s,id,firm,role=0)=>({verified:true,id,firmId:firm,role,roleKey:'base:'+role,revision:s.career.employers.find(e=>e.id===id).revision});
function assertConserved(before,after){
 assert.equal(before.population,after.population);assert.equal(Object.values(after.counts).reduce((a,b)=>a+b,0),after.population);
 assert.deepEqual(after.pinned,before.pinned);assert.equal(after.counts.unclassified,before.counts.unclassified);
 assert.deepEqual(after.jobs,before.jobs);
}
test('actual clock and diploma relay, continuous adult study then explicit labor entry, real matching hire/leave and retirement conserve cohort',()=>{
 let s=base();const before=group(s),original=structuredClone(s),relay=relayState();
 let r=must(s,'A','enroll','a-school',enroll(42));s=r.next;
 assert.equal(c(s,'A').status,'minor');assert.equal(group(s).counts.minor,2);
 r=must(s,'A','age','a-age',age(1,anchor+year));s=r.next;
 assert.equal(r.receipt.reason,'adult-education-continuation');assert.equal(c(s,'A').age,18);assert.equal(c(s,'A').status,'otherInactive');
 assert.equal(group(s).counts.minor,0);assert.equal(group(s).counts.otherInactive,10002);
 assert.equal(go(s,'A','enter','too-early',enter).reason,'labor-entry-not-confirmed');
 const diplomas=events(s,'A',relay,'school.graduated',{serial:'graduate'});
 r=must(s,'A','graduate','grad',{...worldRelay(diplomas),schoolId:42,diplomaVerified:true,educationLevel:12});s=r.next;
 assert.equal(c(s,'A').education,12);assert.equal(c(s,'A').status,'otherInactive');assert.equal(cm(s,'A').schooling.state,'graduated');
 r=must(s,'A','enter','entry',enter);s=r.next;assert.equal(c(s,'A').status,'unemployed');assert.equal(group(s).counts.unemployed,4);
 const start=events(s,'A',relay,'job.started',{serial:'hire',firm:32});
 r=must(s,'A','hire','hire',{...worldRelay(start),employer:jobBinding(s,'qa-depot',32)});s=r.next;
 assert.equal(c(s,'A').status,'employed:8');assert.equal(c(s,'A').job.employerId,'qa-depot');assert.equal(s.career.employers[1].availableVacancies,1);
 const left=events(s,'A',relay,'job.left',{serial:'leave',firm:32});
 r=must(s,'A','leave','leave',{...worldRelay(left),employer:jobBinding(s,'qa-depot',32)});s=r.next;
 assert.equal(c(s,'A').status,'unemployed');assert.equal(s.career.employers[1].availableVacancies,3);
 r=must(s,'A','age','a-age2',age(2,anchor+48*year));s=r.next;assert.equal(c(s,'A').age,65);
 r=must(s,'A','retire','retire',retire);s=r.next;assert.equal(c(s,'A').status,'retired');assert.equal(group(s).counts.retired,2);
 assert.equal(r.receipt.paid,0);assert.equal(r.receipt.formalWorkersChanged,0);
 assertConserved(before,group(s));assert.deepEqual(base(),original);
});
test('full-time study requires leaving work; part-time confirmed education never removes employee or vacancy',()=>{
 let s=base(),original=group(s);
 assert.equal(go(s,'D','enroll','full',enroll(42)).reason,'separate-before-full-time-study');
 const r=must(s,'D','enroll','part',enroll(42,'part-time'));s=r.next;
 assert.equal(c(s,'D').status,'employed:5');assert.deepEqual(group(s).counts,original.counts);
 assert.equal(s.career.employers[0].availableVacancies,2);
 const dp=events(s,'D',relayState(),'school.graduated',{serial:'diploma'});
 const done=must(s,'D','graduate','done',{...worldRelay(dp),schoolId:42,diplomaVerified:true,educationLevel:16}).next;
 assert.equal(c(done,'D').status,'employed:5');assert.equal(c(done,'D').education,16);
 assert.equal(done.career.employers[0].availableVacancies,2);assertConserved(original,group(done));
});
test('unverified age, clock rollback/relabel, eligibility, school and roster evidence never invent status or degree',()=>{
 const s=base();
 for(const extra of [age(0,anchor+year),age(1,anchor-1),{...age(1,anchor+year),clock:{epoch:'other',revision:1,worldMs:anchor+year,paused:false}},
  {source:'rendered-map-age',worldMs:anchor+year,age:18}]){
  assert.equal(go(s,'A','age','false-clock',extra).ok,false);
 }
 assert.equal(go(s,'A','enter','minor',enter).reason,'entry-ineligible');
 assert.equal(go(s,'A','retire','minor-retire',retire).reason,'retirement-not-confirmed');
 const aged=must(s,'A','age','real-clock',age(1,anchor+year)).next;
 // A display/calendar relabel or same raw time is not a second year.
 const relabeled=must(aged,'A','age','clock-observe',age(2,anchor+year)).next;
 assert.equal(c(relabeled,'A').age,18);assert.deepEqual(group(relabeled).counts,group(s).counts);
 assert.equal(go(relabeled,'A','age','too-old',age(1,anchor+2*year)).ok,false);
 assert.equal(go(aged,'A','graduate','unknown-diploma',{...worldRelay([]),schoolId:42,diplomaVerified:true,educationLevel:12}).ok,false);
 assert.equal(go(s,'B','hire','no-proof',{source:'visual-display',employer:jobBinding(s,'qa-depot',32)}).ok,false);
 const intent=input(s,'B','enroll','untrusted',enroll(42));
 assert.equal(planPopulationLifecycleTransition(s,intent.i,intent.e,null).reason,'isolated-authority-required');
 assert.equal(planPopulationLifecycleTransition(s,intent.i,{...intent.e,count:3},approvedLifecycleEvidence).reason,'unverified-event-or-membership');
 assert.equal(planPopulationLifecycleTransition(s,{...intent.i,expectedRevision:1},intent.e,approvedLifecycleEvidence).reason,'stale-or-invalid-intent');
});
test('one participant receipt cannot hire a group; duplicate actors, stale events, mismatched employer and partial appointment fail closed',()=>{
 const s=base(),relay=relayState();
 const rows=events(s,'B',relay,'job.started',{firm:32,serial:'a'});
 const e={...worldRelay(rows),employer:jobBinding(s,'qa-depot',32)};
 assert.equal(go(s,'B','hire','short',{...e,events:[rows[0]]}).reason,'incomplete-job-start-evidence');
 assert.equal(go(s,'B','hire','duplicate',{...e,events:[rows[0],rows[0]]}).reason,'incomplete-job-start-evidence');
 assert.equal(go(s,'B','hire','old',{...e,events:rows.map(x=>({...x,worldMs:anchor-1}))}).reason,'incomplete-job-start-evidence');
 const school=events(s,'B',relay,'job.started',{firm:29,serial:'school'});
 assert.equal(go(s,'B','hire','wrong-employer',{...worldRelay(school),employer:jobBinding(s,'qa-school',29)}).reason,'job-event-offer-mismatch');
 const limited=structuredClone(s);limited.career.employers[1].availableVacancies=1;limited.career.employers[1].careerRoles['base:0'].openings=1;
 assert.equal(go(limited,'B','hire','partial',e).reason,'membership-split-required');
 assert.equal(go(s,'B','hire','exact',e).ok,true);
});
test('large homogeneous cohort age/retirement without creating named residents or spending wages',()=>{
 const s=base(),r=must(s,'C','age','c-age',age(1,anchor+year));
 assert.equal(c(r.next,'C').age,65);assert.equal(cm(r.next,'C').memberKeys,null);
 const t=must(r.next,'C','retire','c-retire',retire);
 assert.equal(t.receipt.count,10000);assert.equal(group(t.next).counts.retired,10000);assert.equal(group(t.next).counts.otherInactive,0);
 assertConserved(group(s),group(t.next));assert.equal(t.receipt.populationDelta,0);assert.equal(t.receipt.paid,0);
});
test('same official modeled 25M across all 296 districts, actual read-only identity/flow gate refuses incomplete formal demographics',async t=>{
 assert.equal(plan.cities.length,63);assert.equal(plan.cities.flatMap(c=>c.occupations[0].districts).length,296);assert.equal(plan.totalPopulation,25000000);
 const d=new DatabaseSync(':memory:');t.after(()=>d.close());
 d.exec(`CREATE TABLE society_world(singleton INTEGER PRIMARY KEY,version INTEGER,body TEXT);
 CREATE TABLE society_receipts(actor TEXT,request_id TEXT,command TEXT,delta INTEGER,version INTEGER,world_ms INTEGER,PRIMARY KEY(actor,request_id));
 CREATE TABLE society_entities(kind TEXT,entity_id TEXT,revision INTEGER,body TEXT,PRIMARY KEY(kind,entity_id));
 INSERT INTO society_receipts VALUES('','national-initial-world.formal.v2','initial-national-world',0,2,500);
 INSERT INTO society_world VALUES(1,9,'{"format":2,"labour":{},"seeking":{}}');`);
 const api={prepare(sql){return {bind(...args){return {async all(){return {results:d.prepare(sql).all(Object.fromEntries(args.map((v,i)=>[String(i+1),v])))}}}}}}};
 const q={city,districtId,epochId:'national-initial-world.formal.v2',expectedVersion:9};
 const report=await readDistrictPopulation(api,{...q,indices:[]},plan),flow=await readDistrictOccupationFlow(api,q);
 assert.ok(report.ok,JSON.stringify(report));assert.ok(flow.ok,JSON.stringify(flow));
 assert.equal(report.coverage.complete,false);assert.equal(report.registeredEmployment,null);assert.equal(flow.completePinnedCounts,false);
 assert.deepEqual(flow.demographics,{minor:null,retired:null,otherInactive:null});
 const denied=assessFormalLifecycleAdmission(report,null,{epochId:q.epochId,worldVersion:q.expectedVersion});
 assert.equal(denied.mayApply,false);assert.equal(denied.reason,'registered-employment-unknown');assert.equal(denied.formalWorkersChanged,0);
 assert.equal(d.prepare('SELECT version FROM society_world').get().version,9);assert.equal(d.prepare('SELECT count(*) n FROM society_entities').get().n,0);
});
test('isolated SQLite commits source receipt uniqueness and cohort state together; replay conflict and mixed storage fail',t=>{
 const db=new DatabaseSync(':memory:');t.after(()=>db.close());const seed=base();
 const store=isolatedPopulationLifecycleStore(db,seed,approvedLifecycleEvidence);
 let {i,e}=input(seed,'A','enroll','a-enroll',enroll(42));
 assert.equal(store.apply(i,e,approvedLifecycleEvidence).ok,true);
 assert.equal(store.apply(i,e,approvedLifecycleEvidence).replay,true);
 assert.equal(store.apply(i,{...e,schoolId:43},approvedLifecycleEvidence).reason,'event-id-conflict');
 const next=store.read(),q=input(next,'B','enroll','b-enroll',{...enroll(42),sourceRef:e.sourceRef});
 assert.equal(store.apply(q.i,q.e,approvedLifecycleEvidence).reason,'source-event-already-consumed');
 assert.deepEqual(store.read(),next);assert.equal(db.prepare('SELECT count(*) n FROM isolated_pop_lifecycle_events').get().n,1);
 assert.equal(db.prepare('SELECT count(*) n FROM isolated_pop_lifecycle_sources').get().n,1);
 const another=input(next,'B','enroll','b-good',enroll(42));
 assert.equal(store.apply(another.i,another.e,approvedLifecycleEvidence).ok,true);
 assert.equal(store.read().career.groups[0].counts.unemployed,0);
 const updated=store.read(),pending=input(updated,'C','age','after-mix',age(1,anchor+year));
 db.exec('CREATE TABLE society_world(version INTEGER); INSERT INTO society_world VALUES(77)');
 assert.equal(store.apply(pending.i,pending.e,approvedLifecycleEvidence).reason,'not-a-dedicated-lifecycle-store');
 assert.equal(db.prepare('SELECT count(*) n FROM isolated_pop_lifecycle_events').get().n,2);
 assert.equal(db.prepare('SELECT version FROM society_world').get().version,77);
 assert.throws(()=>store.read(),/not a dedicated lifecycle store/);
 const mixed=new DatabaseSync(':memory:');t.after(()=>mixed.close());mixed.exec('CREATE TABLE society_world(version INTEGER)');
 assert.throws(()=>isolatedPopulationLifecycleStore(mixed,seed,approvedLifecycleEvidence),/not a dedicated lifecycle store/);
});

test('63-city / 296-district actual census envelope conserved through annual aggregate student continuations without per-person rendering',()=>{
 const groups=[],cohorts=[],metadata=[];
 for(const city of plan.cities){
  for(const [idx,b] of city.occupations[0].districts.entries()){
   const g=populationGroup(plan,city.city,b.id);
   if(idx===0){
    // Explicit synthetic rehearsal classification only, never infer real age.
    assert.ok(g.counts.unclassified>=1);g.counts.unclassified--;g.counts.minor++;
    const id='annual:'+city.city;
    cohorts.push({id,revision:1,city:city.city,districtId:b.id,count:1,status:'minor',job:null,age:17,education:10,experience:0,minWage:0,certificates:[],preferences:Array(12).fill(0)});
    metadata.push({source:'approved-synthetic-cohort-membership',verified:true,cohortId:id,cohortRevision:1,count:1,
     membershipKey:'synthetic:annual:'+city.city,membershipRevision:1,memberKeys:null,ageAnchor:17,anchorWorldMs:anchor,lastWorldMs:anchor,clockRevision:0,
     schooling:{state:'enrolled',schoolId:city.city,mode:'full-time',level:10}});
   }
   g.pinned={...g.counts};if(idx===0)g.pinned.minor--;groups.push(g);
  }
 }
 const seed={scope:careerScope,formal:false,epoch,revision:0,workingAge:18,retirementAge:65,groups,cohorts,employers:[]};
 const opened=createPopulationLifecycle(seed,metadata,approvedLifecycleEvidence);assert.ok(opened.ok);
 let s=opened.state;
 for(const c of cohorts)s=must(s,c.id,'age','annual-event:'+c.city,age(1,anchor+year)).next;
 assert.equal(s.career.groups.length,296);assert.equal(s.career.groups.reduce((n,g)=>n+g.population,0),25000000);
 assert.ok(s.career.cohorts.every(c=>c.age===18&&c.status==='otherInactive'));
 for(const [i,g] of s.career.groups.entries())assertConserved(groups[i],g);
 assert.equal(s.career.groups.reduce((n,g)=>n+g.counts.otherInactive,0),63);
 assert.equal(s.career.employers.length,0);
});
