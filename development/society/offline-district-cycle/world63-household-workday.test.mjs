import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
const old=process.env.CITY_NATIONAL;
process.env.CITY_NATIONAL='1';
const {startMs,example}=await import('./example.mjs');
const {isolatedDistrictCycle}=await import('./world63-district-cycle-store.mjs');
const {advanceDistrictCycle,districtCycleReport,districtCycleScene}=await import('./world63-district-cycle.mjs');
const {projectDistrictCycle}=await import('./city2d-district-cycle-scene.js');
const {createWorkdays,openWorkdays}=await import('./world63-household-workday.mjs');
if(old===undefined)delete process.env.CITY_NATIONAL;
else process.env.CITY_NATIONAL=old;

const shift=14400000;
function fixture(t){
 const r=example({workdays:true});
 t.after(r.close);
 r.advance=(s,elapsed,opening=s.active?undefined:r.opening(s.nowMs))=>
  advanceDistrictCycle(s,{nowMs:startMs+elapsed,opening},r.cross);
 return r;
}
const result=s=>districtCycleReport(s).workday;

test('actual alighting is visible briefly, only on a clear mapped platform',t=>{
 const r=fixture(t);
 const draw=(s,options={})=>projectDistrictCycle(districtCycleScene(s),{cross:r.cross,nowMs:s.nowMs,
  clearFootway:()=>true,visible:()=>true,...options}).people.filter(p=>p.intent==='model_to_work');
 const first=r.advance(r.initial,224467);
 assert.equal(draw(first).length,0);
 const stop=r.advance(first,224468);
 const actors=draw(stop);
 assert.equal(actors.length,1);
 assert.equal(actors[0].formalPresence,false);
 assert.ok(!('cid' in actors[0]));
 for(const opt of [{busyCids:['A']},{crowd:actors},{clearFootway:()=>false},{visible:()=>false},
  {cross:null},{nowMs:stop.nowMs+1}])assert.equal(draw(stop,opt).length,0);
 const later=r.advance(stop,254468);
 assert.notEqual(draw(later)[0].x,actors[0].x);
 assert.equal(draw(r.advance(later,284468)).length,0);
});

test('daily trips repeat without new commands, retail bound by released meals and wages',t=>{
 const r=fixture(t);
 let s=r.initial;
 for(let i=1;i<=9;i++){
  const opening=r.opening(s.nowMs);
  opening.bindings=[];
  s=r.advance(s,i*shift,opening);
  if(i===2)assert.equal(result(s).wages,0);
  if(i===3)assert.deepEqual(result(s),{paidShifts:2,wages:24,spent:12,consumed:4,unmet:0});
  if(i===6)assert.deepEqual(result(s),{paidShifts:2,wages:24,spent:18,consumed:6,unmet:2});
 }
 assert.equal(result(s).paidShifts,4);
 assert.equal(districtCycleReport(s).completed,8);
 assert.equal(r.initial.workdays.workers[0].remaining,120);
 assert.ok(!JSON.stringify(result(s)).includes('family-'));
});

test('capacity delays reduce hours, one shift cannot credit another household',t=>{
 const r=fixture(t);
 for(const p of r.initial.workdays.workers)p.contract.minimumMs=35500000;
 let s=r.initial;
 for(let i=1;i<=3;i++)s=r.advance(s,i*shift);
 assert.deepEqual(result(s),{paidShifts:1,wages:12,spent:6,consumed:2,unmet:2});
 assert.deepEqual(s.workdays.wallets.map(a=>a.cash),[6,0]);
});

test('assignment change stops pay but preserves the actual trip to the same home',t=>{
 const r=fixture(t);
 let s=r.advance(r.initial,shift);
 for(let i=2;i<=3;i++){
  const o=r.opening(s.nowMs);
  o.family.households[0].members[0].occupation.assignmentId='replacement';
  s=r.advance(s,i*shift,o);
 }
 assert.equal(result(s).paidShifts,1);
 assert.equal(districtCycleReport(s).completed,4);
 const a=s.workdays.workers[0];
 assert.equal(a.phase,'home');
 assert.equal(a.arrival.stop,a.contract.inbound.to);
 assert.equal(a.orders,0);
 assert.equal(a.paid,0);
});

test('no budget or private car means no scheduled outward or orphan return',t=>{
 const r=fixture(t);
 r.initial.workdays.workers[0].contract.budget=0;
 r.initial.workdays.workers[0].remaining=0;
 r.initial.workdays.funding=120;
 let s=r.initial;
 for(let i=1;i<=3;i++){
  const o=r.opening(s.nowMs);
  if(i===1)o.privateCarCids=['B'];
  s=r.advance(s,i*shift,o);
 }
 assert.equal(districtCycleReport(s).entered,0);
 assert.equal(result(s).spent,0);
});

test('SQLite reopen, intermediate checkpoints and replay preserve exact settlement',t=>{
 const r=fixture(t),db=new DatabaseSync(':memory:');
 t.after(()=>db.close());
 const open=()=>isolatedDistrictCycle(db,r.initial,r.cross);
 let s=r.initial,revision=0;
 for(let i=1;i<=3;i++){
  const opening=r.opening(s.nowMs);
  s=r.advance(s,i*shift,opening);
  for(const offset of [1000000,shift]){
   const q={expectedRevision:revision++,nowMs:startMs+(i-1)*shift+offset,
    opening:offset===shift?undefined:opening};
   const applied=open().apply(q);
   assert.equal(open().apply(q).replay,true);
   if(offset===shift)assert.deepEqual(applied.report.workday,result(s));
  }
 }
 assert.deepEqual(open().read().state.workdays,s.workdays);
});

test('clerk order throughput and not only stock limits household purchases',t=>{
 const r=fixture(t);
 for(const p of r.initial.workdays.workers)p.contract.counter.msPerOrder=8*3600000;
 let s=r.initial;
 for(let i=1;i<=3;i++)s=r.advance(s,i*shift);
 assert.equal(districtCycleReport(s).fulfilled,4);
 assert.deepEqual(result(s),{paidShifts:2,wages:24,spent:6,consumed:2,unmet:2});
});

test('two earners share one household balance and each budget funds just one shift',t=>{
 const r=fixture(t);
 const contracts=r.initial.workdays.workers.map(p=>({...p.contract,budget:12}));
 const [a,b]=contracts;
 Object.assign(b,{homeId:a.homeId,household:a.household,district:a.district});
 r.initial.workdays=createWorkdays({contracts,mealPrice:3});
 let s=r.initial;
 for(let i=1;i<=9;i++){
  const opening=r.opening(s.nowMs);
  const [h,k]=opening.family.households;
  const first=h.members.find(m=>m.cid===a.cid),second=k.members.find(m=>m.cid===b.cid);
  const child=h.members.find(m=>m.cid!==a.cid);
  Object.assign(second,{homeId:h.homeId,household:h.householdId});
  Object.assign(child,{homeId:k.homeId,household:k.householdId});
  h.members=[first,second];
  k.members=[child,k.members.find(m=>m.cid!==b.cid)];
  s=r.advance(s,i*shift,opening);
  if(i===3){
   assert.equal(s.workdays.wallets.length,2);
   assert.equal(result(s).unmet,2);
   assert.equal(s.workdays.wallets[0].cash,18);
  }
 }
 assert.equal(result(s).paidShifts,2);
 assert.equal(districtCycleReport(s).entered,4);
});

test('national district roster projection preserves IDs and rejects stale generations before dispatch',async t=>{
 const {default:regions}=await import('../../../design/world/regions.json',{with:{type:'json'}});
 const {projectFamilyActivity}=await import('./world63-family-lifecycle-activity.mjs');
 const r=fixture(t),family=r.opening(startMs).family;
 const areas=regions.filter(d=>d.tier==='district');
 assert.equal(new Set(areas.map(a=>a.cityId)).size,63);
 assert.equal(areas.length,296);
 const template=family.households[0],base=r.initial.workdays.workers[0].contract;
 const contracts=[];
 family.districts={};
 family.households=areas.map(({id},i)=>{
  const h=structuredClone(template);
  h.district=id;
  h.homeId='home-'+i;
  h.householdId=h.basket.key='family-'+i;
  family.districts[id]={people:2,households:1};
  for(const [j,m] of h.members.entries()){
   m.ordinal=i*2+j+1;
   m.cid='synthetic-'+m.ordinal;
   m.household=h.householdId;
   m.homeId=h.homeId;
   if(!m.occupation)continue;
   m.occupation.assignmentId='job-'+i;
   contracts.push({...base,...m.occupation,cid:m.cid,ordinal:m.ordinal,homeId:m.homeId,
    household:m.household,district:id,generation:i%2?m.generation:m.generation+1});
  }
  return h;
 });
 family.national={people:592,households:296};
 const state=createWorkdays({contracts,mealPrice:3});
 const {bindings}=openWorkdays(state,family,startMs,startMs+shift,new Set(),[]);
 const a=projectFamilyActivity(family,{worldMs:startMs,endMs:startMs+shift,bindings});
 assert.equal(a.population,592);
 assert.equal(a.arrivals.length,148);
 assert.equal(new Set(a.arrivals.map(p=>p.cid)).size,148);
});

test('interruption keeps the worker away until the next actual return, without crediting missed hours',t=>{
 for(const missed of [false,true]){
  const r=fixture(t);
  let s=r.initial;
  for(let i=1;i<=9;i++){
   const o=r.opening(s.nowMs);
   if(i===2||missed&&i===3)o.busyCids=['A'];
   s=r.advance(s,i*shift,o);
   const a=s.workdays.workers[0];
   if(i===2||missed&&i>=3&&i<=7)assert.equal(a.phase,'work');
   if(i===3||missed&&i===9){
    assert.equal(a.paid,0);
    assert.equal(a.orders,0);
    if(!missed||i===9){
     assert.equal(a.phase,'home');
     assert.equal(a.arrival.stop,a.contract.inbound.to);
     assert.ok(a.arrival.atMs>=a.returnMs);
    }
   }
  }
 }
});

test('unemployed households count every resident and can only spend existing savings',t=>{
 for(const cash of [0,4,6]){
  const r=fixture(t);
  const [a,b]=r.initial.workdays.workers.map(p=>p.contract);
  r.initial.workdays=createWorkdays({contracts:[a],mealPrice:3,savings:[{household:b.household,cash}]});
  let s=r.initial;
  for(let i=1;i<=3;i++){
   const o=r.opening(s.nowMs);
   o.bindings=[];
   o.family.households[1].members[0].occupation=null;
   s=r.advance(s,i*shift,o);
  }
  const meals=Math.floor(cash/3);
  assert.deepEqual(result(s),{paidShifts:1,wages:12,spent:6+3*meals,consumed:2+meals,unmet:2-meals});
  assert.equal(s.workdays.wallets.find(a=>a.household===b.household).cash,cash%3);
 }
});

test('dismissal while away cannot purchase at home before the actual return or take a successor home',t=>{
 for(const changedGeneration of [false,true]){
  const r=fixture(t);
  const contracts=r.initial.workdays.workers.map(p=>p.contract);
  r.initial.workdays=createWorkdays({contracts,mealPrice:3,savings:[{household:'family-A',cash:6}]});
  let s=r.advance(r.initial,shift);
  for(let i=2;i<=3;i++){
   const o=r.opening(s.nowMs);
   const m=o.family.households[0].members[0];
   m.occupation=null;
   if(changedGeneration)m.generation++;
   s=r.advance(s,i*shift,o);
   const worker=s.workdays.workers[0];
   assert.equal(worker.paid,0);
   assert.equal(worker.phase,i===3&&!changedGeneration?'home':'work');
   if(i===2&&!changedGeneration)assert.equal(s.workdays.wallets[0].cash,6);
  }
  assert.equal(districtCycleReport(s).completed,changedGeneration?3:4);
 }
});

test('pending baskets stay with the original district even after moving and reopening',t=>{
 const r=fixture(t);
 r.initial.workdays=createWorkdays({contracts:[],mealPrice:3,savings:[{household:'family-A',cash:12}]});
 const first=r.opening(startMs);
 first.bindings=[];
 first.family.households[0].members[0].occupation=null;
 const previous=r.advance(r.initial,shift,first),at=previous.nowMs;
 const members=['A','child-A'].map(cid=>({cid,generation:1}));
 r.change('move',at,{householdId:'family-A',members,departureVerified:true,
  dependentTransferVerified:true,consents:[{...members[0],eventId:'demo.0',expectedRevision:0,
   worldMs:at,consented:true}],housing:{eventId:'demo.0',worldVersion:2,
   epochId:'synthetic.activity',processedWorldMs:at,actualHouseholdOccupancyVerified:true,
   actualHouseholdId:'family-A',members,actualHome:'flat-C',district:r.east,actualBeds:2,
   currentTenure:'public-occupancy'}});
 const next=r.opening(at);
 next.bindings=[];
 next.family.households.find(h=>h.householdId==='family-A').members[0].occupation=null;
 const state=r.advance(JSON.parse(JSON.stringify(previous)),shift*2,next);
 assert.equal(state.workdays.wallets[0].district,r.east);
 assert.deepEqual(state.workdays.wallets[0].pending,[]);
 assert.equal(state.workdays.sales[0].district,r.west);
 assert.equal(state.workdays.sales[0].units,2);
 assert.equal(result(state).unmet,2);
 assert.equal(districtCycleReport(state).requested,4);
});

test('late platform arrival cannot catch a return before the foot leg ends',t=>{
 const r=fixture(t);
 const a=r.initial.workdays.workers[0].contract;
 a.inbound.atMs=a.outbound.atMs+250000;
 a.minimumMs=1000;
 const state=r.advance(r.initial,shift);
 const p=state.workdays.workers[0];
 assert.equal(p.phase,'work');
 assert.equal(p.returnMs,a.inbound.atMs+86400000);
 assert.equal(p.interrupted,true);
 assert.equal(p.orders,0);
});

test('a legacy mid-shift checkpoint restores the original unpaid orders and return eligibility',t=>{
 const r=fixture(t);
 let s=r.advance(r.initial,shift);
 s=r.advance(s,2*shift);
 s=r.advance(s,2*shift+100);
 const legacy=structuredClone(s);
 for(const a of legacy.workdays.wallets)delete a.pending;
 for(const p of legacy.workdays.workers)delete p.resident;
 const restored=r.advance(legacy,3*shift);
 assert.deepEqual(restored.workdays,r.advance(s,3*shift).workdays);
 assert.equal(result(restored).paidShifts,2);
});
