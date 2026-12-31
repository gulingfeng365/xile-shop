import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {mkdtempSync,rmSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {performance} from 'node:perf_hooks';
import {buildNationalPopulationSeed,approvedNationalPopulationSeed} from './world63-pop-national-seed.mjs';
import {approvedNationalBatchOwner as owner,openNationalBatch} from './world63-pop-national-batch-engine.mjs';
import {populationBatchScope,populationBatchClockScope,eventFor} from './world63-occupation-lifecycle-batch-contract.mjs';
import {approvedLifecycleEvidence as permit,planPopulationLifecycleTransition as scalar,planPopulationAgeChunk as ageChunk} from './world63-occupation-lifecycle.mjs';
const epoch='synthetic.national.test',Y=365*86400000,seed=buildNationalPopulationSeed({epoch},approvedNationalPopulationSeed);
assert.equal(seed.ok,true);
const raw=(v=2,w=2*Y)=>({scope:populationBatchClockScope,epochId:epoch,formal:false,synthetic:true,paused:false,worldVersion:v,worldMs:w,motionMs:w});
const cmd=(id,revision,events)=>({scope:populationBatchScope,epoch,batchId:id,expectedRevision:revision,events});
const event=(id,action,proof={},ref=id+':'+action)=>({cohortId:id,action,sourceRef:ref,proof,dueWorldMs:0});
const age=(id)=>event(id,'age');
test('same raw clock and membership produce identical scalar and chunk states, guards and receipts',()=>{
 const state=seed.shards[0].state,steps=state.career.cohorts.slice(0,32).map(c=>age(c.id)),q=cmd('differential',0,steps);
 const es=steps.map((step,i)=>eventFor({...state,revision:i},q,step,i,raw()));
 let s=state;const receipts=[],evidenceRefs=[],start=performance.now();
 for(const e of es){const p=scalar(s,e.intent,e.evidence,permit);assert.ok(p.ok,p.reason);s=p.next;receipts.push(p.receipt);evidenceRefs.push(...p.evidenceRefs)}
 const elapsed=performance.now()-start,t2=performance.now(),p=ageChunk(state,es,permit);const chunkMs=performance.now()-t2;
 assert.ok(p.ok,p.reason);assert.deepEqual(p.next,s);assert.deepEqual(p.receipts,receipts);assert.deepEqual(p.evidenceRefs,evidenceRefs);
 assert.equal(ageChunk(state,es,null).ok,false);assert.equal(ageChunk(state,[es[0],es[0]],permit).ok,false);
 console.log(JSON.stringify({events:32,scalarMs:Math.round(elapsed),chunkMs:Math.round(chunkMs)}));
});
test('whole national age/labor/school run; durable restart and replay, per-district conservation, real retirement vacancy release',t=>{
 const dir=mkdtempSync(join(tmpdir(),'world63-national-run-'));let db;
 t.after(()=>{db?.close();rmSync(dir,{recursive:true,force:true})});
 let clock=raw();const open=()=>{db=new DatabaseSync(join(dir,'synthetic.sqlite'));return openNationalBatch({db,seed,readAuthoritativeClock:()=>clock},owner)};
 let run=open(),count=0,pass;
 const begin=performance.now();
 for(;;){
  pass=run.advanceAgePass('year:two',16,owner);assert.ok(pass.ok,pass.reason);
  count++;if(count===2){db.close();run=open()}
  if(pass.complete)break;assert.ok(count<200);
 }
 const ageMs=Math.round(performance.now()-begin);assert.equal(pass.completedCohorts,seed.manifest.cohortCount);
 assert.equal(pass.completedDistricts,296);assert.equal(run.advanceAgePass('year:two',16,owner).processedChunks,0);
 let n=0,nStudent=0,nRetired=0,actionCount=0,modeledHires=0,modeledTransfers=0,splits=0;const sectors=new Set();
 for(const d of seed.shards){
  let s=run.read(d.city,d.districtId,owner);assert.equal(s.revision,d.state.career.cohorts.length);
  assert.deepEqual(s.career.groups[0].pinned,d.state.career.groups[0].pinned);
  for(const [i,c] of s.career.cohorts.entries()){assert.equal(c.age,d.state.career.cohorts[i].age+2);n+=c.count}
  const child=s.career.cohorts.find(x=>x.id.endsWith('children-senior')),school=s.metadata.find(x=>x.cohortId===child.id).schooling;
  assert.equal(child.status,'otherInactive');nStudent+=child.count;
  const steps=[event(child.id,'graduate',{source:'approved-synthetic-diploma-register',schoolId:school.schoolId,diplomaVerified:true,educationLevel:12}),
   event(child.id,'enter',{source:'approved-synthetic-labor-eligibility-register',laborEntryConfirmed:true})];
  for(const c of s.career.cohorts.filter(c=>c.job&&c.age>=65)){steps.push(event(c.id,'retire',{source:'approved-synthetic-retirement-register',retirementConfirmed:true}));sectors.add(c.status);nRetired+=c.count}
  for(let i=0;i<steps.length;i+=32){
   const q=cmd('labor:'+d.districtId+':'+i,s.revision,steps.slice(i,i+32)),r=run.apply(d.city,d.districtId,q,owner);
   assert.ok(r.ok,r.reason);assert.equal(run.apply(d.city,d.districtId,q,owner).replay,true);
   assert.equal(run.apply(d.city,d.districtId,{...q,expectedRevision:1},owner).reason,'command-id-conflict');
   actionCount+=r.receipts.length;s=run.read(d.city,d.districtId,owner);
  }
  const a=s.career.groups[0],initial=d.state.career.groups[0];
  assert.equal(a.population,initial.population);assert.deepEqual(a.jobs,initial.jobs);assert.deepEqual(a.pinned,initial.pinned);
  assert.equal(a.counts.unclassified,initial.counts.unclassified);assert.equal(Object.values(a.counts).reduce((a,b)=>a+b,0),a.population);
  const reopened=s.career.employers.reduce((n,e,i)=>n+e.availableVacancies-d.state.career.employers[i].availableVacancies,0);
  assert.equal(reopened,a.counts.retired-initial.counts.retired);
  // Both are decisions in the synthetic, anonymous labor market only.
  for(const [ix,id] of [child.id,s.career.cohorts.find(c=>c.status==='employed:0'&&c.age<55).id].entries()){
   const c=s.career.cohorts.find(c=>c.id===id),q={id:'market:'+d.districtId+':'+ix,expectedRevision:s.revision,cohortId:c.id,cohortRevision:c.revision};
   const r=run.applyMarket(d.city,d.districtId,q,owner);
   if(!r.ok){assert.equal(r.reason,'no-eligible-improving-vacancy');continue}
   assert.ok(r.modeled&&!r.confirmedEmployment);assert.equal(r.paid,0);assert.equal(run.applyMarket(d.city,d.districtId,q,owner).replay,true);
   if(r.reason==='hire')modeledHires+=r.count;if(r.from.startsWith('employed:')&&r.to!==r.from)modeledTransfers+=r.count;
   if(r.sourceCohort!==r.resultCohort)splits++;
   s=run.read(d.city,d.districtId,owner);assert.equal(s.career.cohorts.reduce((n,c)=>n+c.count,0),a.population);
  }
 }
 // No sector wage premium is assumed in the baseline, so a zero transfer count is valid.
 assert.ok(modeledHires>0&&splits>0,JSON.stringify({modeledHires,modeledTransfers,splits}));assert.equal(n,25000000);assert.equal(sectors.size,12);assert.ok(nStudent>0);assert.ok(nRetired>0);
 const d=seed.shards[0],s=run.read(d.city,d.districtId,owner),c=s.career.cohorts[0],v=s.revision;
 const q=cmd('rollback',v,[age(c.id),event(c.id,'retire',{source:'approved-synthetic-retirement-register',retirementConfirmed:true})]);
 clock=raw(3,3*Y);assert.equal(run.apply(d.city,d.districtId,q,owner).ok,false);assert.equal(run.read(d.city,d.districtId,owner).revision,v);
 clock=raw(1,Y);assert.equal(run.apply(d.city,d.districtId,q,owner).reason,'protected-clock-unavailable-or-stale');
 assert.equal(run.apply(d.city,d.districtId,q,null).ok,false);
 assert.deepEqual(run.advanceAgePass('year:two',1,null).ok,false);
 clock=raw(3,3*Y);
 assert.equal(run.advanceAgePass('year:three',1,owner).processedChunks,1);
 assert.equal(run.advanceAgePass('year:overlap',1,owner).reason,'prior-pass-incomplete');
 assert.equal(run.cancelPass('year:three',owner).ok,true);assert.equal(run.advanceAgePass('year:three',1,owner).reason,'aborted-pass');
 db.exec('CREATE TABLE unrelated_live_accounts(id INTEGER)');
 assert.equal(run.apply(d.city,d.districtId,q,owner).reason,'not-isolated');
 console.log(JSON.stringify({population:n,districts:pass.completedDistricts,cohorts:pass.completedCohorts,ageMs,schoolToLabor:nStudent,modeledHires,modeledTransfers,splits,
   newRetirees:nRetired,retirementIndustries:sectors.size,schoolLaborRetirementCommands:actionCount,formalPlayersChanged:0}));
});

test('new separately labeled synthetic transport offer attracts workers across industries, consumes vacancies and never pays wages',t=>{
 const shock=buildNationalPopulationSeed({epoch,roleConfiguration:{8:{extras:[{key:'extra:regional-dispatch',title:'区域调度员',duty:'调度合成货运班次',
  sector:8,proposed:true,weight:5,wagePerShift:100,minEducation:9,minExperience:0}]}}},approvedNationalPopulationSeed);
 assert.ok(shock.ok,shock.reason);
 const db=new DatabaseSync(':memory:');t.after(()=>db.close());
 const r=openNationalBatch({db,seed:shock,readAuthoritativeClock:()=>raw(1,0)},owner);
 let people=0,districts=0,splits=0,donors=new Set();
 for(const d of shock.shards){
  // One eligible working cohort per district, rotate the source across the other 11 industries.
  const sector=[0,1,2,3,4,5,6,7,9,10,11][districts%11],s=r.read(d.city,d.districtId,owner),
   c=s.career.cohorts.find(x=>x.status==='employed:'+sector&&x.age<45),q={id:'market:'+d.districtId+':premium',expectedRevision:0,cohortId:c.id,cohortRevision:c.revision};
  const a=r.applyMarket(d.city,d.districtId,q,owner);districts++;
  if(!a.ok){assert.equal(a.reason,'no-eligible-improving-vacancy');continue}
  assert.equal(a.reason,'transfer');assert.equal(a.from,'employed:'+sector);assert.equal(a.to,'employed:8');assert.equal(a.roleKey,'extra:regional-dispatch');
  assert.equal(a.paid,0);assert.equal(a.confirmedEmployment,false);assert.ok(r.applyMarket(d.city,d.districtId,q,owner).replay);
  const n=r.read(d.city,d.districtId,owner),g=s.career.groups[0],g2=n.career.groups[0];
  assert.equal(g2.counts[a.to]-g.counts[a.to],a.count);assert.equal(g.counts[a.from]-g2.counts[a.from],a.count);assert.equal(g.population,g2.population);
  assert.deepEqual(g.pinned,g2.pinned);assert.equal(n.career.cohorts.reduce((sum,x)=>sum+x.count,0),g.population);
  if(a.resultCohort!==a.sourceCohort)splits++;people+=a.count;donors.add(a.from);
 }
 assert.ok(people>0&&splits>0);assert.equal(donors.size,11);
 console.log(JSON.stringify({what:'hypothetical premium offer, not measured national mobility',districts,fromIndustries:donors.size,toIndustry:8,modeledTransfers:people,splitCohorts:splits,formalAppointments:0}));
});
