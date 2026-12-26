import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {occupationCapacityPlan,populationGroup,occupationScope} from './world63-occupation-roster.mjs';
import {careerScope,planCareerTransition as plan,isolatedCareerMarket,employerFromCareerQuotes,admitCareerDistrict} from './world63-career-mobility.mjs';
const national=occupationCapacityPlan();
function fixture(){
 const [a,b]=national.cities[0].occupations[0].districts;
 const groups=[a,b].map(d=>{
   const g=populationGroup(national,0,d.id);g.pinned=Object.fromEntries(Object.keys(g.counts).map(k=>[k,0]));
   // Only this fictional fixture classifies previously unknown people; no inferred age / formal person is persisted.
   g.counts.unclassified-=12;g.counts.unemployed=8;g.counts.minor=4;g.housingVacancies=18;return g;
 });
 const cohort=(id,count=2)=>({id,revision:1,city:0,districtId:a.id,count,status:'unemployed',job:null,age:28,
   education:3,experience:8,minWage:20,certificates:['driver-license'],preferences:Array(12).fill(0)});
 const emp=(id,sector,wage)=>({id,scope:occupationScope,kind:'employer',existing:true,open:true,city:0,districtId:a.id,
   sector,revision:1,capacity:2,availableVacancies:2,currency:'联邦币',approvedRoles:['base:0'],
   wageOffers:{'base:0':wage},careerRoles:{'base:0':{minAge:18,minEducation:1,minExperience:0,
     rank:1,openings:2,capacity:2,certificates:sector===8?['driver-license']:[]}}});
 return {scope:careerScope,formal:false,epoch:'qa-world-1',revision:0,workingAge:18,retirementAge:65,
   groups,cohorts:[cohort('A'),cohort('B')],employers:[emp('school',5,24),emp('depot',8,35)]};
}
function cmd(s,id='A',action='seek',eventId='one'){
 return {epoch:s.epoch,expectedRevision:s.revision,cohortId:id,cohortRevision:s.cohorts.find(x=>x.id===id).revision,eventId,action};
}
const total=s=>s.groups.reduce((n,g)=>n+g.population,0);
test('real national model supplies ceilings only; trusted wage, qualification and vacancy select one job',()=>{
 const s=fixture(), original=structuredClone(s),p=plan(s,cmd(s));assert.ok(p.ok,p.reason);assert.deepEqual(s,original);
 assert.equal(p.receipt.reason,'hire');assert.equal(p.receipt.employerId,'depot');assert.equal(p.receipt.wageOffer,35);
 assert.equal(p.receipt.paid,0);assert.equal(p.receipt.formal,false);
 assert.equal(p.next.groups[0].counts.unemployed,6);assert.equal(p.next.groups[0].counts['employed:8'],s.groups[0].counts['employed:8']+2);
 assert.equal(total(p.next),total(s));assert.equal(p.next.employers[1].availableVacancies,0);
 const q=plan(p.next,cmd(p.next,'B'));assert.equal(q.receipt.employerId,'school');
});
test('age, minimum wage, experience, education, certificate and preferences affect eligibility; ties deterministic',()=>{
 for(const mutate of [s=>s.cohorts[0].age=12,s=>s.cohorts[0].minWage=100,s=>s.cohorts[0].education=0,
     s=>s.employers.forEach(e=>e.careerRoles['base:0'].minExperience=10)]){
   const s=fixture();mutate(s);assert.equal(plan(s,cmd(s)).reason,'no-eligible-improving-vacancy');
 }
 let s=fixture();s.cohorts[0].certificates=[];assert.equal(plan(s,cmd(s)).receipt.employerId,'school');
 s=fixture();s.cohorts[0].preferences[5]=12;assert.equal(plan(s,cmd(s)).receipt.employerId,'school');
 s.employers[0].wageOffers['base:0']=35;s.cohorts[0].preferences[5]=0;
 assert.equal(plan(s,cmd(s)).receipt.employerId,'depot');s.employers.reverse();assert.equal(plan(s,cmd(s)).receipt.employerId,'depot');
});
test('same-firm promotion at full headcount and subsequent cross-sector transfer release old vacancies',()=>{
 const s=plan(fixture(),cmd(fixture())).next,e=s.employers[1];
 e.approvedRoles.push('base:3');e.careerRoles['base:3']={...e.careerRoles['base:0'],openings:2,capacity:2,rank:4,minExperience:6};
 e.wageOffers['base:3']=41;e.revision++;s.revision++;
 const p=plan(s,cmd(s));assert.equal(p.receipt.reason,'promotion');assert.equal(p.receipt.roleKey,'base:3');
 assert.equal(p.next.employers[1].availableVacancies,0);assert.deepEqual(p.next.groups[0].counts,s.groups[0].counts);
 assert.equal(p.next.employers[1].careerRoles['base:0'].openings,2);assert.equal(p.next.employers[1].careerRoles['base:3'].openings,0);
 const next=p.next;next.employers[0].wageOffers['base:0']=45;next.employers[0].revision++;next.revision++;
 const t=plan(next,cmd(next));assert.equal(t.receipt.reason,'transfer');assert.equal(t.next.employers[1].availableVacancies,2);
 assert.equal(t.next.groups[0].counts['employed:8'],s.groups[0].counts['employed:8']-2);assert.equal(total(t.next),total(s));
});
test('entry, separation, retirement: no forced dismissal or duplicate released seats',()=>{
 const seed=fixture(); Object.assign(seed.cohorts[0],{status:'minor',age:17});assert.equal(plan(seed,cmd(seed,'A','enter')).reason,'entry-ineligible');
 seed.cohorts[0].age=18;let p=plan(seed,cmd(seed,'A','enter'));assert.equal(p.receipt.reason,'adult-eligibility');
 const s=plan(p.next,cmd(p.next)).next;assert.equal(plan(s,cmd(s,'A','separate')).reason,'no-confirmed-separation');
 s.employers[1].open=false;p=plan(s,cmd(s,'A','separate'));assert.equal(p.receipt.reason,'separation');assert.equal(p.next.employers[1].availableVacancies,2);
 assert.equal(plan(p.next,cmd(p.next,'A','separate')).reason,'no-confirmed-separation');
 assert.equal(plan(p.next,cmd(p.next,'A','retire')).reason,'retirement-ineligible');p.next.cohorts[0].age=66;
 const t=plan(p.next,cmd(p.next,'A','retire'));assert.equal(t.receipt.to,'retired');assert.equal(plan(t.next,cmd(t.next)).reason,'not-in-labor-market');
});
test('permitted household relocation changes district totals once; no forced changes to named residents',()=>{
 const s=fixture(),d=s.groups[1],move=cmd(s,'A','relocate');Object.assign(move,{city:d.city,districtId:d.districtId});
 assert.equal(plan(s,move).reason,'relocation-not-authorized');
 s.cohorts[0].relocation={city:d.city,districtId:d.districtId,approved:true,revision:1};d.housingVacancies=1;
 assert.equal(plan(s,move).reason,'relocation-not-authorized');d.housingVacancies=3;
 const q=plan(s,move);assert.equal(q.receipt.reason,'relocation');assert.equal(total(q.next),total(s));assert.equal(q.next.groups[1].population,d.population+2);
 assert.equal(q.next.groups[0].counts.unemployed,6);assert.equal(q.next.groups[1].housingVacancies,1);
 assert.equal(plan(q.next,move).reason,'stale-world');
 s.groups[0].pinned.unemployed=6;assert.equal(plan(s,move).reason,'invalid-authority-snapshot');
});
test('invalid and invented employer/role data, stale evidence, production bindings fail closed',()=>{
 let s=fixture();s.employers[0].existing=false;assert.equal(plan(s,cmd(s)).reason,'invalid-authority-snapshot');
 s=fixture();delete s.employers[1].wageOffers;assert.equal(plan(s,cmd(s)).reason,'invalid-authority-snapshot');
 s=fixture();s.employers[0].approvedRoles=['invented'];assert.equal(plan(s,cmd(s)).reason,'invalid-authority-snapshot');
 s=fixture();const c=cmd(s);c.cohortRevision--;assert.equal(plan(s,c).reason,'stale-cohort');c.epoch='different';assert.equal(plan(s,c).reason,'stale-world');
 s.revision=Number.MAX_SAFE_INTEGER;assert.equal(plan(s,cmd(s)).reason,'invariant-violation');
 const db=new DatabaseSync(':memory:');db.exec('CREATE TABLE wallets(id)');assert.throws(()=>isolatedCareerMarket(db,fixture()),/dedicated/);db.close();
});
test('independent SQL connections serialize conflicting vacancies, repeat requests exactly once and restore checkpoint',()=>{
 const uri='file:career-market-'+process.pid+'?mode=memory&cache=shared',a=new DatabaseSync(uri),b=new DatabaseSync(uri),s=fixture();
 try{
   const aa=isolatedCareerMarket(a,s),bb=isolatedCareerMarket(b,s),one=cmd(s),two=cmd(s,'B','seek','two');
   a.exec('BEGIN IMMEDIATE');assert.throws(()=>bb.apply(two),/locked|busy/i);a.exec('ROLLBACK');
   const first=aa.apply(one);assert.equal(first.receipt.employerId,'depot');
   const again=bb.apply({...one});assert.equal(again.replay,true);assert.deepEqual(again.receipt,first.receipt);
   assert.equal(bb.apply({...one,cohortId:'B'}).reason,'event-id-conflict');
   assert.equal(bb.apply(two).reason,'stale-world');assert.equal(bb.apply({...two,expectedRevision:1}).receipt.employerId,'school');
   assert.equal(aa.read().revision,2);assert.equal(aa.read().groups[0].counts.unemployed,4);
   assert.equal(bb.apply({...one,wage:1000}).reason,'unexpected-command-shape');
   const reconnect=isolatedCareerMarket(a,s);assert.equal(reconnect.apply(one).replay,true);assert.deepEqual(reconnect.read(),bb.read());
   assert.equal(a.prepare('SELECT count(*) n FROM isolated_career_receipts').get().n,2);
 }finally{b.close();a.close()}
});

test('economic quotations may constrain offers but never replace role authority, change wages or bypass revisions',()=>{
  const s=fixture(),e=s.employers[1],r='base:0',q={employerRevision:1,formal:false,vacancies:2,affordableShifts:1,
    evidence:{scope:occupationScope,kind:'cohort-transition',employerId:e.id,employerRevision:1,sector:e.sector,city:e.city,
    districtId:e.districtId,roleKey:r,wagePerShift:35,currency:'联邦币',openings:2,employerVerified:true}};
  const employer=employerFromCareerQuotes(e,e.careerRoles,[q]);assert.equal(employer.careerRoles[r].openings,1);
  s.employers[1]=employer;assert.equal(plan(s,cmd(s)).receipt.count,1);assert.equal(plan(s,cmd(s)).receipt.employerId,'depot');
  assert.equal(employerFromCareerQuotes(e,e.careerRoles,[{...q,employerRevision:2}]),null);
  assert.equal(employerFromCareerQuotes(e,e.careerRoles,[{...q,evidence:{...q.evidence,wagePerShift:500}}]),null);
  assert.equal(employerFromCareerQuotes(e,e.careerRoles,[]),null);
});

test('partial hiring splits anonymous cohort exactly once; same-industry moves do not double count either job',()=>{
 const s=fixture();s.employers[1].careerRoles['base:0'].openings=1;const db=new DatabaseSync(':memory:');
 try{
  const m=isolatedCareerMarket(db,s),event=cmd(s),hire=m.apply(event);assert.equal(hire.receipt.count,1);assert.equal(hire.receipt.remainingSource,1);
  assert.notEqual(hire.receipt.cohortId,'A');assert.equal(m.apply(event).receipt.cohortId,hire.receipt.cohortId);
  const t=m.read();assert.equal(t.cohorts.length,3);assert.equal(t.cohorts.find(x=>x.id==='A').job,null);
  assert.equal(t.cohorts.find(x=>x.id==='A').revision,2);assert.equal(t.cohorts.reduce((n,c)=>n+c.count,0),4);
  assert.equal(total(t),total(s));assert.equal(t.groups[0].counts.unemployed,7);
  assert.equal(m.apply(cmd(t,'A','seek','second')).receipt.employerId,'school');assert.equal(m.read().groups[0].counts.unemployed,6);
 }finally{db.close()}
});

test('commit manifest guards both employers and source cohort/population revisions',()=>{
 const s=fixture(),p=plan(s,cmd(s));assert.equal(p.receipt.guard.sourceCohortRevision,1);assert.equal(p.receipt.guard.groups.length,1);
 assert.deepEqual(p.receipt.guard.employers,[{id:'depot',expectedRevision:1,nextRevision:2}]);
 const v=p.next;v.employers[0].wageOffers['base:0']=50;v.employers[0].revision++;v.revision++;
 const t=plan(v,cmd(v));assert.deepEqual(t.receipt.guard.employers,[{id:'school',expectedRevision:2,nextRevision:3},{id:'depot',expectedRevision:2,nextRevision:3}]);
 assert.equal(t.receipt.guard.groups[0].expectedRevision,1);assert.equal(t.receipt.transfer.from.employerId,'depot');
 assert.equal(t.receipt.transfer.to.employerId,'school');assert.equal(t.receipt.transfer.people,2);assert.equal(t.receipt.paid,0);
});

test('an extra industry role, e.g. cleaner, requires explicit catalog and actual funded employer offer',()=>{
 const s=fixture(),e=s.employers[1],rk='extra:cleaner';e.sector=9;e.approvedRoles=[rk];
 e.careerRoles={[rk]:{...e.careerRoles['base:0'],certificates:[]}};e.wageOffers={[rk]:40};
 assert.equal(plan(s,cmd(s)).reason,'invalid-authority-snapshot');
 s.roleCatalog=[{sector:9,key:rk,title:'保洁员',duty:'清洁公共区域',proposed:true}];
 assert.equal(plan(s,cmd(s)).receipt.roleKey,rk);e.availableVacancies=0;assert.equal(plan(s,cmd(s)).receipt.employerId,'school');
});

test('actual #434 partial coverage contract cannot infer zero employed, materialize unknown age, or admit a stale full census',()=>{
 const s=fixture(),g=s.groups[0],meta={epochId:s.epoch,worldVersion:13};
 const existing={ok:true,scope:'world63-occupation-identity-v1',...meta,city:g.city,districtId:g.districtId,
    model:{population:g.population,counts:g.counts,jobs:g.jobs,formal:false},coverage:{complete:false},registeredEmployment:null};
 const certified={...g,...meta,authority:'complete-district-labor-census'};
 assert.equal(admitCareerDistrict(existing,certified,meta).reason,'registered-employment-unknown');
 assert.equal(admitCareerDistrict(existing,certified,{...meta,worldVersion:14}).reason,'identity-snapshot-mismatch');
 const complete={...existing,coverage:{complete:true},registeredEmployment:Object.fromEntries(Array.from({length:12},(_,i)=>['employed:'+i,0]))};
 assert.equal(admitCareerDistrict(complete,certified,meta).ok,true); // hypothetical fully accounted isolated source only
 assert.equal(admitCareerDistrict(complete,{...certified,pinned:{...certified.pinned,'employed:0':1}},meta).reason,'materialized-count-mismatch');
 assert.equal(admitCareerDistrict(complete,{...certified,authority:'candidate'},meta).reason,'full-census-required');
});

test('direct planning cannot bypass an explicitly zero role cap or admit a single role above employer-wide capacity',()=>{
 const s=fixture(),e=s.employers[1],k='base:0';e.roleLimits={[k]:0};assert.equal(plan(s,cmd(s)).reason,'invalid-authority-snapshot');
 e.careerRoles[k].capacity=0;e.careerRoles[k].openings=0;assert.equal(plan(s,cmd(s)).receipt.employerId,'school');
 delete e.roleLimits;e.careerRoles[k].capacity=e.capacity+1;assert.equal(plan(s,cmd(s)).reason,'invalid-authority-snapshot');
});
