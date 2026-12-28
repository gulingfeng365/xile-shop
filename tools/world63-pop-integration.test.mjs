import assert from 'node:assert/strict';
import test from 'node:test';
import {DatabaseSync} from 'node:sqlite';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {isMainThread,parentPort,Worker,workerData} from 'node:worker_threads';
import {performance} from 'node:perf_hooks';
import {
 occupationScope as scope,occupationCapacityPlan,populationGroup,movePopulationGroup,isolatedOccupationRoster
} from '../development/society/world63-occupation-roster.mjs';
import {scope as policeScope,policeCapacityPlan,isolatedPoliceRoster} from '../development/society/world63-police-roster-plan.mjs';
import {create} from '../development/society/model.mjs';
import {identity} from '../site/city2d-routine.js';
import {wards} from '../site/city2d-atlas.js';
import {resident} from '../site/city2d-jobs.js';
import {territories} from '../site/city2d-territories.js';

assert.equal(process.env.CITY_NATIONAL,'1','run with CITY_NATIONAL=1');
const started=performance.now(),plan=occupationCapacityPlan(),planMs=performance.now()-started;
const city=0,districtId=plan.cities[city].occupations[0].districts[0].id;
const currency='联邦币',roleKey='base:0',sector=4,employed='employed:4',employerId='isolated-integration-clinic';
const inMemory=()=>new DatabaseSync(':memory:');

function adults(n,city=0){
 const found=[];
 for(const w of wards.filter(w=>w.city===city)){
  for(let slot=0;slot<200;slot++){
   const id='local-'+w.i+'-'+w.j+'-'+slot,p=identity(id);
   if(p&&!p.student)found.push(id);
   if(found.length===n)return found;
  }
 }
 throw Error('insufficient existing model adult identities');
}
function qualified(id,extra={}){
 return {scope,kind:'npc',id,existing:true,city,districtId,sector,roleKey,employerId,
  generation:2,revision:1,employerRevision:1,approved:true,assignment:'occupation',group:'employed',
  workingEligible:true,qualificationVerified:true,...extra};
}
function employer(extra={}){
 return {scope,kind:'employer',id:employerId,existing:true,open:true,city,districtId,sector,
  revision:1,capacity:5,availableVacancies:4,approvedRoles:[roleKey,'base:1'],
  wageOffers:{[roleKey]:20,'base:1':22},roleLimits:{[roleKey]:1,'base:1':3},currency,
  shifts:[{startMinute:0,durationMinutes:480},{startMinute:480,durationMinutes:480},
   {startMinute:960,durationMinutes:480}],...extra};
}
function cohort(){
 const raw=populationGroup(plan,city,districtId);
 return populationGroup(plan,city,districtId,{minor:1,retired:1,unemployed:20,
  otherInactive:1,unclassified:raw.counts.unclassified-23});
}
const fixture=(extra={})=>({plan,requestedScope:scope,readIdentity:()=>null,
 readEmployer:()=>null,readPopulationGroup:()=>cohort(),...extra});
const request=(count=1)=>({from:'unemployed',to:employed,count,expectedRevision:0});
const quote=(openings=1,extra={})=>({scope,kind:'cohort-transition',approved:true,
 eligibilityVerified:true,qualificationVerified:true,employerVerified:true,
 city,districtId,sector,employerId,employerRevision:1,roleKey,wagePerShift:20,currency,openings,...extra});
const table='isolated_occupation_roster';

if(!isMainThread){
 const db=new DatabaseSync(workerData.path,{timeout:5000});
 try{
  const a=qualified(workerData.id),e=employer({capacity:1,availableVacancies:1});
  const r=isolatedOccupationRoster(db,fixture({readIdentity:id=>a.id===id?a:null,readEmployer:id=>e.id===id?e:null}));
  const gate=new Int32Array(workerData.gate);
  parentPort.postMessage({ready:true});
  if(Atomics.wait(gate,0,0,10000)==='timed-out')throw Error('enrollment start gate was not released');
  parentPort.postMessage({id:a.id,enrolled:r.enroll(a)?.id===a.id});
 }finally{db.close()}
}else{
 test('national model conserves the 25M population across 12 states, 63 cities and 296 districts, without realizing people',t=>{
  const states=territories.filter(r=>r.tier==='state'),cities=territories.filter(r=>r.tier==='city');
  const districts=territories.filter(r=>r.tier==='district');
  assert.deepEqual([states.length,cities.length,districts.length],[12,63,296]);
  const statePopulation=new Map(states.map(q=>[q.id,0]));
  let population=0,jobs=0,employment=0,groups=0;const visited=new Set();
  for(const c of plan.cities){
   const cityEntry=cities[c.city],first=c.occupations[0].districts;
   assert.equal(cityEntry.name,c.name);assert.ok(statePopulation.has(cityEntry.parentId));
   assert.equal(c.occupations.length,12);
   assert.equal(first.reduce((n,d)=>n+d.modelPopulation,0),c.population);
   statePopulation.set(cityEntry.parentId,statePopulation.get(cityEntry.parentId)+c.population);
   for(const {id} of first){
    assert.ok(!visited.has(id),id);visited.add(id);
    assert.equal(districts.find(d=>d.id===id)?.parentId,cityEntry.id);
    const g=populationGroup(plan,c.city,id);
    assert.equal(Object.values(g.counts).reduce((n,k)=>n+k,0),g.population);
    assert.equal(g.formal,false);assert.equal(g.counts.unemployed,0);assert.equal(g.counts.minor,0);
    population+=g.population;
    for(let i=0;i<12;i++){
     const workers=g.counts['employed:'+i];
     assert.ok(workers>=0&&workers<=g.jobs[i]);jobs+=g.jobs[i];employment+=workers;groups++;
    }
   }
  }
  assert.equal(visited.size,296);assert.equal(groups,3552);
  assert.equal(population,25000000);assert.equal(plan.totalPopulation,population);
  assert.equal(jobs,plan.modeledJobs);assert.equal(employment,plan.modeledWorkers);
  assert.ok([...statePopulation.values()].every(n=>n>0));
  assert.equal([...statePopulation.values()].reduce((a,b)=>a+b,0),population);
  assert.equal(plan.newRosterRecords,0);assert.equal(plan.formal,false);
  t.diagnostic('25,000,000 modeled population; '+groups+' cohort-sector cells; plan '+planMs.toFixed(1)+'ms (warm Node import, not production)');
 });

 test('all 315 fixed legacy police resolve by original IDs; reserve does not enroll them or imply dispatch',t=>{
  const police=policeCapacityPlan(),base=create(0),fixed=new Set(),db=inMemory();
  t.after(()=>db.close());
  const authorities=new Map(),companies=new Map();
  const r=isolatedOccupationRoster(db,fixture({readIdentity:id=>authorities.get(id),readEmployer:id=>companies.get(id),
   readPopulationGroup:(c,d)=>populationGroup(plan,c,d)}));
  for(const c of police.cities){
   const firm=c.city*12+1;
   assert.equal(base.firms[firm].sector,1);assert.equal(base.firms[firm].city,c.city);
   assert.equal(c.reservedExistingFixed,5);
   const e=employer({id:'compat-fixture-'+firm,sector:1,city:c.city,districtId:c.districts[0].id});
   companies.set(e.id,e);
   for(let slot=0;slot<5;slot++){
    const {id}=resident(firm,slot),p=identity(id);
    assert.ok(p&&p.city===c.city&&p.firm===firm&&p.slot===slot&&base.npcs[p.index]);
    const a=qualified(id,{city:e.city,districtId:e.districtId,sector:1,employerId:e.id});authorities.set(id,a);
    assert.ok(!fixed.has(id));fixed.add(id);assert.equal(r.enroll(a),null);
   }
  }
  assert.equal(fixed.size,315);assert.equal(police.target,50159);assert.equal(police.newRosterRecords,0);
  assert.equal(db.prepare('SELECT count(*) n FROM '+table).get().n,0);
 });

 test('police adapter remains scoped to public safety even on a shared occupation database',t=>{
  const db=inMemory();t.after(()=>db.close());
  const [id]=adults(1),a=qualified(id),e=employer();
  const r=isolatedOccupationRoster(db,fixture({readIdentity:()=>a,readEmployer:()=>e}));
  assert.ok(r.enroll(a));assert.ok(r.get(id));
  const p=isolatedPoliceRoster(db,{requestedScope:policeScope,readIdentity:()=>null,readEmployer:()=>null});
  assert.deepEqual(p.district(districtId,0,{sector:4}),[],'pagination cannot override police filter');
  assert.equal(p.get(id),undefined,'cannot disclose another sector through police lookup');
 });

 test('enrollment is isolated and denies non-existing, unqualified, out-of-scope and unauthorized records',t=>{
  const db=inMemory();t.after(()=>db.close());
  assert.throws(()=>isolatedOccupationRoster(db,fixture({requestedScope:'official'})),/explicit isolated/);
  assert.equal(db.prepare("SELECT count(*) n FROM sqlite_master WHERE type='table'").get().n,0);
  const [id]=adults(1),auth=new Map(),e=employer();
  const r=isolatedOccupationRoster(db,fixture({readIdentity:id=>auth.get(id),readEmployer:()=>e}));
  assert.equal(r.enroll(qualified(id)),null,'a deterministic model identity alone is not enrollment authority');
  for(const extra of [
   {existing:false},{kind:'player'},{approved:false},{workingEligible:false},{qualificationVerified:false},
   {group:'unclassified'},{assignmentEnded:true},{generation:0},{employerRevision:2},{sector:8}
  ]){
   const a=qualified(id,extra);auth.set(id,a);assert.equal(r.enroll(a),null,JSON.stringify(extra));
  }
  const madeUp='local-99999-99999-999';
  auth.set(madeUp,qualified(madeUp));assert.equal(r.enroll(auth.get(madeUp)),null);
  const a=qualified(id);auth.set(id,a);const row=r.enroll(a);assert.equal(row.id,id);assert.equal(row.generation,2);
  auth.set(id,qualified(id,{revision:2,assignmentEnded:true,generation:1}));
  assert.equal(r.endAssignment(id),false,'old generation may not end current assignment');
  auth.set(id,qualified(id,{revision:2,assignmentEnded:true}));
  assert.equal(r.endAssignment(id),true);
  auth.set(id,a);assert.equal(r.enroll(a),null,'stale generation/revision cannot resurrect the slot');
 });

 test('cohort preview rejects exhausted per-role capacity, forged openings/wages and malformed employer authority',t=>{
  const db=inMemory();t.after(()=>db.close());
  const [id]=adults(1),a=qualified(id),e=employer(),g=cohort();
  const r=isolatedOccupationRoster(db,fixture({readIdentity:()=>a,readEmployer:()=>e}));
  assert.ok(r.transition(g,request(),quote()));
  assert.equal(r.transition(g,request(2),quote(2)),null,'false role openings exceed individual role cap');
  assert.equal(r.transition(g,request(),quote(1,{wagePerShift:21})),null);
  assert.equal(r.transition(g,request(),quote(1,{approved:false})),null);
  assert.equal(r.transition(g,request(),quote(1,{employerRevision:0})),null);
  assert.equal(r.transition(g,{...request(),from:'minor'},quote()),null);
  assert.equal(r.transition(g,{...request(),from:'retired'},quote()),null);
  assert.equal(r.transition(g,{...request(),from:'unclassified'},quote()),null);
  assert.equal(movePopulationGroup(g,{...request(),expectedRevision:5},quote(),0),null);
  for(const approvedRoles of [60,roleKey,{},null]){
   e.approvedRoles=approvedRoles;
   assert.equal(r.transition(g,request(),quote()),null,'invalid role catalog is denied without throwing');
  }
  e.approvedRoles=[roleKey,'base:1'];
  e.revision=undefined;
  assert.equal(r.transition(g,request(),quote(1,{employerRevision:undefined})),null,'no unversioned vacancy quote');
  e.revision=1;
  assert.ok(r.enroll(a));
  assert.equal(r.transition(g,request(),quote()),null,'filled role rejected while other roles still have room');
  assert.ok(r.transition(g,request(),quote(1,{roleKey:'base:1',wagePerShift:22})));
  e.availableVacancies=1;
  assert.equal(r.transition(g,request(),quote(1,{roleKey:'base:1',wagePerShift:22})),null);
  assert.equal(r.population(city,districtId).group.revision,0,'preview never writes cohort');
  assert.deepEqual(db.prepare("SELECT name FROM sqlite_master WHERE type='table'").all().map(r=>r.name),[table]);
 });

 test('district and sector projections seek by key on bounded indexes with at most 48 verified rows',t=>{
  const db=inMemory();t.after(()=>db.close());
  const authorities=new Map(),companies=new Map();let idReads=0,employerReads=0;
  const sql=[];
  const wrapper={exec:db.exec.bind(db),prepare(query){sql.push(query);return db.prepare(query)}};
  const r=isolatedOccupationRoster(wrapper,fixture({readIdentity:id=>{idReads++;return authorities.get(id)},
   readEmployer:id=>{employerReads++;return companies.get(id)}}));
  for(const s of [4,5]){
   const e=employer({id:'isolated-employer-'+s,sector:s,capacity:120,availableVacancies:120,roleLimits:{}});
   companies.set(e.id,e);
  }
  for(const [i,id] of adults(120).entries()){
   const s=i%2+4,a=qualified(id,{sector:s,employerId:'isolated-employer-'+s});authorities.set(id,a);assert.ok(r.enroll(a));
  }
  // Foreign-index load fixture only. These rows are not identity authority
  // and neither local query is permitted to touch them.
  db.exec("WITH RECURSIVE fixture(n) AS (VALUES(1) UNION ALL SELECT n+1 FROM fixture WHERE n<25000) "+
   "INSERT INTO isolated_occupation_roster SELECT 'foreign-index-fixture-'||n,62,'other-district',4,'base:0','foreign',1,1,1,0,1 FROM fixture");
  function checkPaging(filter,expect){
   sql.length=idReads=employerReads=0;
   const query={city,districtId,worldMs:0,limit:48,...filter};
   const page1=r.district(query),page2=r.district({...query,afterId:page1.at(-1).id});
   const all=page1.concat(page2, r.district({...query,afterId:page2.at(-1)?.id}));
   assert.equal(page1.length,48);
   assert.deepEqual(all.map(q=>q.id),expect);
   assert.ok(all.every(q=>q.role&&q.shift&&q.formal===false&&q.shift.dispatchEligible===false));
   assert.equal(idReads,expect.length);assert.equal(employerReads,expect.length);
   const scans=[...new Set(sql)];
   assert.equal(scans.length,1);
   assert.match(scans[0],/id\s*>\s*\?/);
   const params=[city,districtId,...(filter.sector===undefined?[]:[filter.sector]),'',48,0];
   const explained=db.prepare('EXPLAIN QUERY PLAN '+scans[0]).all(...params).map(q=>q.detail).join('; ');
   assert.match(explained,/SEARCH.+city=\?.+district_id=\?.+id>\?/);
   assert.doesNotMatch(explained,/TEMP B-TREE|SCAN/);
  }
  checkPaging({},[...authorities.keys()].sort());
  checkPaging({sector:4},[...authorities.values()].filter(a=>a.sector===4).map(a=>a.id).sort());
  const query={city,districtId,worldMs:0};
  assert.deepEqual(r.district({...query,offset:49}),[]);
  assert.deepEqual(r.district({...query,offset:1,afterId:'local-1-1-1'}),[]);
  assert.deepEqual(r.district({...query,limit:49}),[]);
 });

 test('two independent SQLite connections racing on one opening cannot both enroll', {timeout:18000},async t=>{
  const dir=mkdtempSync(join(tmpdir(),'world63-pop-gate-')),path=join(dir,'race.sqlite');
  const db=new DatabaseSync(path,{timeout:5000}),jobs=[];
  t.after(async()=>{await Promise.all(jobs.map(j=>j.terminate()));db.close();rmSync(dir,{recursive:true,force:true})});
  isolatedOccupationRoster(db,fixture());
  const gate=new SharedArrayBuffer(4),barrier=new Int32Array(gate);
  let ready=0;
  const both=await Promise.all(adults(2).map(id=>new Promise((resolve,reject)=>{
   const job=new Worker(new URL(import.meta.url),{workerData:{id,path,gate},execArgv:[]});jobs.push(job);
   job.on('message',m=>{
    if(!m.ready){resolve(m);return}
    if(++ready===2){Atomics.store(barrier,0,1);Atomics.notify(barrier,0,2)}
   });
   job.once('error',reject);
   job.once('exit',code=>{if(code)reject(Error('enrollment worker exit '+code))});
  })));
  assert.equal(both.filter(q=>q.enrolled).length,1);
  assert.equal(db.prepare('SELECT count(*) n FROM '+table+' WHERE active=1').get().n,1);
 });
}
