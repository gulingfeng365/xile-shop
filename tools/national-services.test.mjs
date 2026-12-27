import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

process.env.CITY_NATIONAL = '1';
const {stepServices} = await import('../development/society/national-life/city2d-national-services.js');
const {schools} = await import('../site/city2d-schools.js');
const {cities,address} = await import('../site/city2d-jobs.js');
const regions = JSON.parse(readFileSync(new URL('../design/world/regions.json',import.meta.url)));
const keys = ['age0to5','age6to11','age12to14','age15to17','age18to22','age23to64','age65plus'];
const sum = (xs,fn = x => x) => xs.reduce((n,x) => n+fn(x),0);
function profile(r,counts) {
  return {...r, city:cities.findIndex(c => c.id === r.cityId), district:r.id,
    population:sum(counts), age:Object.fromEntries(keys.map((k,i) => [k,counts[i]]))};
}
// Exact regional totals, deliberately synthetic age distributions for isolated
// stress testing. No identity or official admission data required.
const districts = regions.filter(r => r.tier === 'district').map(r => {
  const x = Math.floor(r.population/20);
  return profile(r,[x,2*x,x,x,x,r.population-10*x,4*x]);
});
const small = [profile(districts[0],[0,200,50,0,0,0,1000]),profile(districts[1],[0,100,0,0,0,0,1000])];
const clinic = address(0,4).id;
const school = schools.find(f => f.stage === 0 && f.city === 0).id;
const snapshot = (day,id,capacity,extra={}) => ({day,id,capacity,verified:true,open:true,...extra});

function conserved(row) {
  assert.equal(row.schoolDemand,row.waitingSchool+row.enrolled);
  assert.equal(row.medicalDemand+row.previousWaitingMedical,row.waitingMedical+row.treated);
  assert.ok(row.waitingMedical+row.treated <= row.population);
  assert.ok(row.enrolled <= row.schoolCapacity && row.treated <= row.medicalCapacity);
  assert.ok(row.verifiedSchoolCapacity <= row.schoolCapacity && row.verifiedMedicalCapacity <= row.medicalCapacity);
  for (const stage of row.stages) {
    assert.equal(stage.enrolled+stage.waiting,stage.demand);
    assert.ok(stage.enrolled <= stage.capacity);
  }
}
function verifyState(s) {
  conserved(s.totals);
  for (const row of s.cities) conserved(row);
  for (const d of s.districts) {
    conserved(d);
    let last = -1;
    const counts = keys.map(() => 0);
    for (const [day,batch] of d.queue) {
      assert.ok(day > last && day <= s.day);
      last = day;
      batch.forEach((n,i) => { counts[i]+=n; });
    }
    assert.deepEqual(counts,d.pending);
    assert.ok(counts.every((n,i) => n>=0 && n<=d.counts[i]));
    for (const c of d.stages) assert.equal(c.waiting,sum(c.queue,b => b[1][0]));
  }
  for (const f of s.facilities) assert.ok(f.used <= f.capacity);
  for (const [kind,load,limit] of [['school','enrolled','schoolCapacity'],['medical','treated','medicalCapacity']]) {
    const sites = s.facilities.filter(f => f.kind === kind);
    assert.equal(sum(sites,f => f.used),s.totals[load]);
    assert.equal(sum(sites,f => f.capacity),s.totals[limit]);
  }
}

test('25M residents across 296 districts use 567 map schools and 63 hospitals, never higher stages',() => {
  const s = stepServices({day:1,districts});
  assert.equal(s.totals.population,25000000);
  assert.equal(s.districts.length,296);
  assert.equal(s.cities.length,63);
  assert.equal(s.totals.schoolCapacity,567*850);
  assert.equal(s.totals.medicalCapacity,63*60);
  assert.equal(s.totals.verifiedMedicalCapacity+s.totals.verifiedSchoolCapacity,0);
  const ids = new Set(schools.filter(f => f.stage <= 2).map(f => f.id));
  cities.forEach((c,i) => ids.add(address(i,4).id));
  assert.deepEqual(new Set(s.facilities.map(f => f.id)),ids);
  assert.ok(s.facilities.every(f => f.source === 'modeled'));
  verifyState(s);
});

test('planning capacities include shared hubs exactly once; zero capacity and percentage changes',() => {
  const opts = {districts,scenario:'planned'};
  const initial = stepServices({...opts,day:1});
  const federal = regions.find(r => r.tier === 'federal');
  assert.equal(initial.totals.schoolCapacity,federal.schoolSeats);
  assert.equal(initial.totals.medicalCapacity,federal.clinicVisitsDay);
  assert.ok(initial.facilities.every(f => f.source === 'planned' && f.district && f.serviceHub));
  const closed = stepServices({...opts,day:2,schoolPct:0,capacityPct:0},initial);
  assert.equal(closed.totals.enrolled+closed.totals.treated,0);
  const expanded = stepServices({...opts,day:3,schoolPct:200,capacityPct:200},closed);
  assert.equal(expanded.totals.schoolCapacity,2*federal.schoolSeats);
  assert.equal(expanded.totals.medicalCapacity,2*federal.clinicVisitsDay);
  verifyState(initial);
  verifyState(closed);
  verifyState(expanded);
});

test('observed stock, closures and bounded capacity override modeled percentages; older requests served first',() => {
  const opts = {districts:small,verifiedOnly:true,capacityPct:500,schoolPct:500};
  const a = stepServices({...opts,day:1,snapshots:[snapshot(1,school,100),snapshot(1,clinic,70,{stock:0})]});
  assert.equal(a.totals.enrolled,100);
  assert.equal(a.totals.waitingSchool,250);
  assert.equal(a.totals.treated,0);
  const saved = JSON.stringify(a);
  const b = stepServices({...opts,day:2,snapshots:[snapshot(2,school,100,{sealed:true}),
    snapshot(2,clinic,70,{stock:5})]},a);
  assert.equal(JSON.stringify(a),saved);
  assert.equal(b.totals.enrolled,0);
  assert.equal(b.totals.verifiedMedicalCapacity,5);
  assert.equal(b.totals.treated,5);
  const c = stepServices({...opts,day:3,snapshots:[snapshot(3,school,200),
    snapshot(3,clinic,a.totals.waitingMedical-5,{stock:100})]},JSON.parse(JSON.stringify(b)));
  assert.equal(c.totals.oldestWaitDays,1);
  assert.equal(c.totals.oldestSchoolWaitDays,2); // no middle-school seats
  assert.equal(c.totals.enrolled,200);
  assert.equal(c.totals.verifiedSchoolCapacity,200);
  for (const d of c.districts) {
    assert.equal(d.queue[0][0],2);
    assert.equal(d.stages[0].queue[0][0],2);
  }
  const d = stepServices({...opts,day:4},c);
  assert.equal(d.totals.medicalCapacity+d.totals.schoolCapacity,0);
  assert.equal(stepServices({...opts,day:4},d),d);
  for (const state of [a,b,c,d]) verifyState(state);
});

test('saturated queues admit no duplicates, including tiny cohorts and long closures',() => {
  const isolated = [profile(districts[0],[1,1,1,1,1,1,1])];
  let state;
  for (let day=0;day<1000;day++) state = stepServices({day,districts:isolated,verifiedOnly:true},state);
  assert.equal(state.totals.waitingMedical,7);
  assert.equal(state.totals.medicalDemand,0);
  assert.equal(state.totals.oldestWaitDays,954);
  verifyState(state);
  const cleared = stepServices({day:1000,districts:isolated,verifiedOnly:true,
    snapshots:[snapshot(1000,clinic,7,{stock:7})]},state);
  assert.equal(cleared.totals.treated,7);
  assert.equal(cleared.totals.waitingMedical,0);
});

test('bad snapshots, stale or duplicate days, changed cohorts and mixed plans are rejected',() => {
  const input = {day:1,districts:small};
  const first = stepServices(input);
  const verified = snapshot(1,clinic,100,{stock:100});
  for (const snapshots of [[{...verified,day:0}],[{...verified,verified:false}],[verified,verified],
    [{...verified,stock:-1}],[{...verified,id:'unknown'}]]) assert.throws(() => stepServices({...input,snapshots}));
  assert.throws(() => stepServices({...input,districts:[small[0],small[0]]}));
  assert.throws(() => stepServices({...input,day:3},first));
  assert.throws(() => stepServices({...input,scenario:'planned',snapshots:[verified]}));
  assert.throws(() => stepServices({...input,day:2,scenario:'planned'},first));
  assert.throws(() => stepServices({...input,day:2,districts:[small[0]]},first));
  assert.throws(() => stepServices({...input,day:2,districts:[small[0],{...small[1],population:1}]},first));
  assert.deepEqual(stepServices({...input,districts:small.slice().reverse()}),first);
});

test('one full national year conserves patient flows through closures and reopening',() => {
  let s, arrivals=0, visits=0;
  for (let day=1;day<=365;day++) {
    s = stepServices({day,districts,capacityPct:day<=30 ? 0 : 100},s);
    conserved(s.totals);
    arrivals += s.totals.medicalDemand;
    visits += s.totals.treated;
    assert.equal(s.totals.waitingMedical,arrivals-visits);
    if (day%90 === 0 || day === 365) verifyState(s);
  }
});

test('Retain each open campus, transfer before new admissions and count travel only within the same city and stage',async()=>{
 const {pixelsPerKm,streetTop}=await import('../site/city2d-grid.js');
 const local=schools.filter(s=>s.stage===0&&s.city===0);
 const [a,b,c]=local;
 const center=f=>[(f.i*840+420)/pixelsPerKm,(streetTop(f.j)+220)/pixelsPerKm];
 const input=[a,b].map((f,i)=>({...profile(districts[i],[0,80,0,0,0,0,0]),center:center(f)}));
 const step=(day,cap,previous)=>stepServices({day,verifiedOnly:true,districts:input,
   snapshots:local.map((f,k)=>snapshot(day,f.id,cap[k]))},previous);
 const initial=step(1,[60,60,0]);
 const row=(s,i)=>s.districts.find(r=>r.district===input[i].district).stages[0];
 assert.deepEqual(row(initial,0).placements,[{id:a.id,distanceKm:0,students:60,retained:0,admitted:60,transferred:0}]);
 assert.equal(row(initial,1).placements[0].id,b.id);
 const saved=JSON.stringify(initial);
 const closed=step(2,[0,60,70],initial);
 assert.equal(JSON.stringify(initial),saved);
 assert.equal(row(closed,1).retained,60);
 assert.equal(row(closed,0).transferred,60);
 assert.equal(row(closed,0).placements[0].id,c.id);
 assert.equal(row(closed,0).admitted+row(closed,1).admitted,10);
 assert.equal(closed.totals.verifiedSchoolCapacity,130);
 const shrunk=step(3,[0,60,0],closed);
 assert.equal(row(shrunk,1).retained,60);
 assert.equal(row(shrunk,0).enrolled,0);
 assert.equal(row(shrunk,0).queue.at(-1)[0],3);
 const reopened=step(4,[100,60,0],shrunk);
 assert.equal(reopened.totals.waitingSchool,0);
 assert.equal(row(reopened,1).retained,60);
 for(const state of [initial,closed,shrunk,reopened])verifyState(state);
});

test('Each completion has an age cohort, wait and real hospital, with stock capped at the supplied amount',()=>{
 const a=stepServices({day:1,districts:small,verifiedOnly:true,snapshots:[snapshot(1,clinic,100,{stock:0})]});
 const b=stepServices({day:2,districts:small,verifiedOnly:true,snapshots:[snapshot(2,clinic,50,{stock:6})]},a);
 const f=b.facilities.find(f=>f.id===clinic);
 assert.deepEqual([f.used,f.fromQueue,f.sameDay,f.stockUsed,f.stockRemaining,f.waitDays],[6,6,0,6,0,6]);
 assert.equal(sum(b.districts,r=>sum(r.visits.byAge)),6);
 for(const row of b.districts)assert.equal(row.visits.id,clinic);
 const c=stepServices({day:3,districts:small,verifiedOnly:true,snapshots:[snapshot(3,clinic,2000,{stock:2000})]},b);
 const g=c.facilities.find(f=>f.id===clinic);
 assert.equal(g.fromQueue,b.totals.waitingMedical);
 assert.equal(g.sameDay,c.totals.medicalDemand);
 assert.equal(g.used+g.stockRemaining,2000);
 for(const state of [a,b,c])verifyState(state);
});

test('One-day exercises can close an individual map venue without being counted as verified capacity',()=>{
 const a=stepServices({day:1,districts:small,trial:{id:school,capacity:0}});
 const b=stepServices({day:2,districts:small,trial:{id:clinic,capacity:120,stock:2}},a);
 const look=(s,id)=>s.facilities.find(f=>f.id===id);
 assert.equal(look(a,school).source,'trial');
 assert.equal(look(a,school).used,0);
 assert.equal(look(b,school).capacity,850);
 assert.equal(look(b,clinic).capacity,2);
 assert.equal(look(b,clinic).stockRemaining,0);
 assert.equal(b.totals.verifiedSchoolCapacity+b.totals.verifiedMedicalCapacity,0);
 for(const trial of [{id:clinic,capacity:6},{id:clinic,capacity:6,stock:-1},{id:school,capacity:1,verified:true},
   {id:school,capacity:1,stock:1},{id:'unknown',capacity:0},{id:school,capacity:1.5}])
   assert.throws(()=>stepServices({day:1,districts:small,trial}));
 for(const extra of [{verifiedOnly:true},{snapshots:[snapshot(1,school,100)]},{scenario:'planned'}])
   assert.throws(()=>stepServices({day:1,districts:small,trial:{id:school,capacity:500},...extra}));
});
