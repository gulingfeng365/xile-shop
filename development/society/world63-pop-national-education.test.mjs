import test from 'node:test';import assert from 'node:assert/strict';
import {prepareNationalD1Seed,bootstrapPermit,processNationalDistrict} from './world63-pop-national-d1.mjs';
import {nationalEducationPolicy,planNationalEducationYear,approvedNationalEducationOwner} from './world63-pop-national-education.mjs';
import {approvedLifecycleEvidence,planPopulationAgeChunk} from './world63-occupation-lifecycle.mjs';
import {populationBatchClockScope,eventFor} from './world63-occupation-lifecycle-batch-contract.mjs';
import {buildNationalPopulationSeed,approvedNationalPopulationSeed} from './world63-pop-national-seed.mjs';
import {planAnonymousNationalMarket} from './world63-pop-national-market.mjs';
const seed=prepareNationalD1Seed(bootstrapPermit),Y=365*86400000;
function age(s,y,idx){
 const clock={scope:populationBatchClockScope,epochId:s.epoch,synthetic:true,formal:false,paused:false,worldVersion:y,worldMs:y*Y,motionMs:y*Y},ids=s.career.cohorts.map(c=>c.id);
 for(let i=0;i<ids.length;i+=32){
  const es=ids.slice(i,i+32).map((cohortId,j)=>eventFor({...s,revision:s.revision+j},{batchId:'education-test:'+idx+':'+y+':'+i},{cohortId,action:'age',proof:{},sourceRef:'clock'},j,clock));
  const p=planPopulationAgeChunk(s,es,approvedLifecycleEvidence);assert.ok(p.ok,p.reason);s=p.next;
 }
 return {s,clock};
}
test('all 296 model districts progress four years, school age and degree milestones, job experience and population guards',()=>{
 const started=performance.now();let states=seed.shards.map(x=>x.state);const stats=[];
 for(let year=1;year<=4;year++){
  let sum={population:0,schoolEnrolled:0,schoolCredits:0,graduates:0,laborEntry:0,retirees:0,trainingEnrolled:0,trainingCompleted:0,experienceCredits:0},census={school:0,postsecondary:0,vocational:0};
  states=states.map((s,i)=>{
   const before=s,old=s.career.groups[0],r=processNationalDistrict(s,year,i,nationalEducationPolicy);assert.equal(r.receipt.paid,0);assert.equal(r.receipt.formalWorkersChanged,0);
   const n=r.state,g=n.career.groups[0],c=n.career.cohorts.find(c=>c.id.endsWith('children-young')),m=n.metadata.find(m=>m.cohortId===c.id);
   assert.equal(g.population,old.population);assert.deepEqual(g.pinned,old.pinned);assert.deepEqual(g.jobs,old.jobs);assert.equal(n.career.cohorts.reduce((v,c)=>v+c.count,0),g.population);
   assert.equal(c.age,year+4);assert.equal(c.education,Math.max(0,year-2));if(year>=2)assert.equal(m.schooling.state,'enrolled');
   const senior=n.career.cohorts.find(c=>c.id.endsWith('children-senior')),adult=n.career.cohorts.find(c=>c.id.endsWith('students-adult'));
   assert.ok(senior.education>=Math.min(12,10+year)&&senior.education<=10+year);assert.equal(adult.education,Math.min(16,12+year));
   if(year===1)assert.equal(senior.status,'otherInactive');if(year===3)assert.equal(adult.status,'otherInactive');
   for(const c of n.career.cohorts){assert.ok(c.age<65||!c.job);const oldC=before.career.cohorts.find(q=>q.id===c.id);
    if(oldC){assert.ok(c.education>=oldC.education&&c.education<=oldC.education+1);assert.equal(c.experience,oldC.experience+(oldC.job?1:0));assert.deepEqual(c.certificates,oldC.certificates)}}
   for(const k of Object.keys(census))census[k]+=r.project.education.counts[k];
   sum.population+=g.population;for(const k of Object.keys(r.receipt.learning))if(Object.hasOwn(sum,k))sum[k]+=r.receipt.learning[k];
   return n;
  });
  assert.equal(sum.population,25000000);assert.ok(sum.experienceCredits>0);assert.ok(sum.trainingEnrolled>0);
  if(year===1)assert.equal(sum.schoolEnrolled,0);if(year===2)assert.ok(sum.schoolEnrolled>2000000&&sum.graduates>1000000&&sum.retirees>0);
  if(year===4)assert.ok(sum.graduates>1300000);
  stats.push({year,...sum,...census});
 }
 console.log(JSON.stringify({elapsedMs:Math.round(performance.now()-started),districts:296,stats,formalCredentials:0}));
});
test('only one trusted age tick can grant education or experience; replay and forged clock fail; legacy partial pass unchanged',()=>{
 const initial=seed.shards[0].state,{s,clock}=age(initial,1,0);
 const result=planNationalEducationYear(s,clock,0,approvedNationalEducationOwner);assert.ok(result.ok,result.reason);
 assert.equal(planNationalEducationYear(result.next,clock,0,approvedNationalEducationOwner).reason,'age-pass-or-membership-replay');
 assert.equal(planNationalEducationYear(s,{...clock,worldMs:2*Y},0,approvedNationalEducationOwner).ok,false);
 assert.equal(planNationalEducationYear(s,clock,0,null).ok,false);
 const legacy=processNationalDistrict(initial,1,0,'legacy-v1');assert.equal(legacy.receipt.educationPolicy,'legacy-v1');assert.equal(legacy.project.education,undefined);
 assert.equal(initial.revision,0);assert.equal(legacy.state.metadata.some(m=>m.annualLearning),false);
});
test('actual new modeled education qualifies for a new higher-threshold synthetic role, not a formal credential',()=>{
 const scenario=buildNationalPopulationSeed({roleConfiguration:{8:{extras:[{key:'extra:course-gated',title:'培训进阶调度员',duty:'合成调度',proposed:true,sector:8,weight:5,wagePerShift:100,minEducation:13,minExperience:0}]}}},approvedNationalPopulationSeed);
 assert.ok(scenario.ok);let proof=null;
 for(const [idx,x] of scenario.shards.entries()){
  let s=x.state;
  for(let year=1;year<=5&&!proof;year++){
   const aged=age(s,year,idx),before=aged.s,result=planNationalEducationYear(before,aged.clock,idx,approvedNationalEducationOwner);assert.ok(result.ok,result.reason);
   s=result.next;
   for(const c of s.career.cohorts.filter(c=>c.education===13&&c.status==='unemployed')){
    const b=before.career.cohorts.find(x=>x.id===c.id);if(b?.education!==12||b.status!=='unemployed')continue;
    const old=planAnonymousNationalMarket(before,b.id,b.revision,aged.clock.worldMs),newer=planAnonymousNationalMarket(s,c.id,c.revision,aged.clock.worldMs);
    if(newer.ok&&newer.receipt.roleKey==='extra:course-gated'){
     assert.notEqual(old.receipt?.roleKey,'extra:course-gated');assert.equal(newer.receipt.confirmedEmployment,false);assert.equal(newer.receipt.paid,0);
     proof={district:x.districtId,year,previousEducation:b.education,newEducation:c.education,modeledHired:newer.receipt.count};break;
    }
   }
  }
  if(proof)break;
 }
 assert.ok(proof);console.log(JSON.stringify(proof));
});
