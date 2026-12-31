import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {buildNationalPopulationSeed,approvedNationalPopulationSeed} from './world63-pop-national-seed.mjs';
import {occupationCapacityPlan,populationGroup} from './world63-occupation-roster.mjs';
import {planCareerTransition} from './world63-career-mobility.mjs';
import {approvedLifecycleEvidence,isolatedPopulationLifecycleStore} from './world63-occupation-lifecycle.mjs';
const approval=approvedNationalPopulationSeed,ms=Date.UTC(2026,11,26),year=365*86400000;
let seed;
const get=()=>seed??=buildNationalPopulationSeed({anchorWorldMs:ms},approval);
const total=(xs,k)=>xs.reduce((n,x)=>n+x[k],0);
test('national census and 296 independent lifecycle records conserve every head, sector and job exactly',()=>{
 const start=performance.now(),s=get(),plan=occupationCapacityPlan();assert.ok(s.ok,JSON.stringify(s.reason));
 const m=s.manifest;assert.deepEqual([m.population,m.cities,m.districts,m.industries],[25000000,63,296,12]);
 assert.equal(m.modeledWorkers,plan.modeledWorkers);assert.equal(m.modeledJobs,plan.modeledJobs);assert.equal(m.modelResidualUnknown,13208555);
 assert.equal(m.sourceCounts.unclassified,m.modelResidualUnknown);assert.equal(m.simulatedCounts.unclassified,0);assert.equal(m.formalIdentitiesCreated,0);assert.equal(m.formalWorkersChanged,0);
 assert.equal(s.shards.length,296);assert.equal(new Set(s.shards.map(x=>x.city)).size,63);
 let ids=new Set(),members=new Set();
 for(const sh of s.shards){
  const {career,metadata}=sh.state,g=career.groups[0],base=populationGroup(plan,sh.city,sh.districtId);
  assert.equal(sh.state.epoch,s.epoch);assert.equal(g.population,base.population);assert.deepEqual(g.jobs,base.jobs);assert.equal(total(career.cohorts,'count'),base.population);
  for(const [key,count] of Object.entries(g.counts)){
   assert.equal(total(career.cohorts.filter(c=>c.status===key),'count'),count);if(key.startsWith('employed:'))assert.equal(count,base.counts[key]);assert.equal(g.pinned[key],0);
  }
  assert.equal(metadata.length,career.cohorts.length);
  for(const c of career.cohorts){assert.ok(!ids.has(c.id));ids.add(c.id);}
  for(const m of metadata){assert.ok(!members.has(m.membershipKey));members.add(m.membershipKey);assert.equal(m.memberKeys,null);}
  for(const e of career.employers){
   assert.equal(total(Object.values(e.careerRoles),'capacity'),e.capacity);
   assert.equal(total(Object.values(e.careerRoles),'openings'),e.availableVacancies);
   assert.equal(total(career.cohorts.filter(c=>c.job?.employerId===e.id),'count'),e.capacity-e.availableVacancies);
   assert.equal(e.capacity,g.jobs[e.sector]);
  }
  assert.ok(new TextEncoder().encode(JSON.stringify(sh.state)).length<150000);
 }
 assert.equal(ids.size,m.cohortCount);assert.equal(ids.size,members.size);assert.equal(m.syntheticEmployers,3552);assert.ok(m.cohortCount<50000);
 console.log(JSON.stringify({census:m.simulatedCounts,cohorts:m.cohortCount,maxShardBytes:m.maxShardBytes,elapsedMillis:Math.round(performance.now()-start),heapMiB:Math.round(process.memoryUsage().heapUsed/1048576)}));
});
function ageParts(s,id,years,rev=1){
 const c=s.career.cohorts.find(c=>c.id===id),m=s.metadata.find(m=>m.cohortId===id);
 const action='age',eventId='age:'+id+':'+rev,worldMs=ms+years*year;
 return {intent:{eventId,epoch:s.epoch,expectedRevision:s.revision,cohortId:c.id,cohortRevision:c.revision,action},
  evidence:{scope:'isolated-world63-lifecycle-evidence-v1',approved:true,synthetic:true,formal:false,epoch:s.epoch,eventId,expectedRevision:s.revision,cohortId:c.id,cohortRevision:c.revision,membershipKey:m.membershipKey,membershipRevision:m.membershipRevision,count:c.count,worldMs,sourceRef:'clock:'+rev,complete:true,membershipVerified:true,source:'approved-isolated-authoritative-world-clock',clock:{epoch:s.epoch,revision:rev,worldMs,paused:false}}};
}
test('all 296 actual seeded districts can evolve through existing native SQLite lifecycle without changing census mass; replay is harmless',()=>{
 const start=performance.now(),s=get();let adultStudents=0;
 for(const sh of s.shards){
  const db=new DatabaseSync(':memory:');try{
   const p=isolatedPopulationLifecycleStore(db,sh.state,approvedLifecycleEvidence),a=sh.state.career.cohorts.find(c=>c.id.endsWith('children-senior')),q=ageParts(sh.state,a.id,1);
   const r=p.apply(q.intent,q.evidence,approvedLifecycleEvidence);assert.ok(r.ok,r.reason);assert.equal(r.receipt.to,'otherInactive');assert.equal(r.receipt.ageAfter,18);
   const replay=p.apply(q.intent,q.evidence,approvedLifecycleEvidence);assert.equal(replay.replay,true);
   const next=p.read();assert.equal(next.revision,1);assert.equal(next.career.groups[0].population,sh.state.career.groups[0].population);
   assert.equal(next.career.groups[0].counts.minor,sh.state.career.groups[0].counts.minor-a.count);adultStudents+=a.count;
  }finally{db.close()}
 }
 assert.equal(adultStudents,s.manifest.simulatedCounts.minor-s.shards.reduce((n,x)=>n+total(x.state.career.cohorts.filter(c=>c.status==='minor'&&!c.id.endsWith('children-senior')),'count'),0));
 console.log(JSON.stringify({districts:296,actualAgedStudents:adultStudents,replayedRows:296,elapsedMillis:Math.round(performance.now()-start)}));
});
test('role catalog extensibility is explicit and conserves employment, and incompatible input is rejected',()=>{
 const s=buildNationalPopulationSeed({anchorWorldMs:ms,roleConfiguration:{9:{extras:[{sector:9,key:'extra:facility-cleaner',title:'保洁员',duty:'清洁场地',proposed:true,weight:10,wagePerShift:16,minEducation:6,minExperience:0}]}}},approval);
 assert.ok(s.ok,s.reason);assert.equal(s.manifest.population,get().manifest.population);assert.equal(s.manifest.modeledWorkers,get().manifest.modeledWorkers);
 for(const {state} of s.shards){assert.ok(state.career.roleCatalog.some(r=>r.key==='extra:facility-cleaner'));assert.ok(state.career.cohorts.some(c=>c.job?.roleKey==='extra:facility-cleaner'));assert.equal(planCareerTransition(state.career,null).reason,'stale-world');}
 assert.equal(buildNationalPopulationSeed({},null).ok,false);
 assert.equal(buildNationalPopulationSeed({epoch:'formal-world'},approval).ok,false);
 assert.equal(buildNationalPopulationSeed({roleConfiguration:{0:{baseWeights:[-1,0,0,0,0]}}},approval).ok,false);
});
