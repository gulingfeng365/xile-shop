import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {national} from '../../site/city2d-grid.js';
import {quoteCar} from '../../site/city2d-fleet.js';
import {loansFixture} from './world63-family-mobility-loans-fixture.mjs';
import {npcFixture} from './world63-family-mobility-npc-fixture.mjs';
import {readFamily} from './world63-family-mobility-roster.mjs';
import {recordFamilyRight,familyLicenceOffice,familyParkingOffice} from './world63-family-mobility-rights.mjs';
import {stageNpcPurchase,familyNpcBuyer} from './world63-family-mobility-npc-purchase.mjs';
import {familyObservationAuthority as auth,openNationalFamilyObservation} from './world63-family-mobility-observe.mjs';
import {readFamilyWagePeriod} from './world63-family-mobility-income.mjs';

const projectionProof=JSON.parse(readFileSync(new URL('./world63-c38-income-projection-proof.json',import.meta.url)));
const services=(p,q)=>({...q,verified:true,sourceRef:'verified-services',city:p.city,model:p.model,
 completeParking:true,completeLicences:true,area:'rural',transit:.15,
 period:{sourceRef:'settlement',from:p.from,closedAt:p.closedAt,payrollOnly:true,complete:true},
 budget:{...p.budget,sourceRef:'actual-budget',verified:true,payerOrdinal:p.ordinal}});
const frame=(scope,ids)=>({...scope,verified:true,sourceRef:'server-render',frameId:'complete-frame',
 visibleInstances:new Set(ids),complete:true});
const read=(env,q,readServices,readFrame)=>openNationalFamilyObservation(env,q,{projectionProof,readServices,readFrame},auth);
const changeCount=e=>e.db.prepare('SELECT total_changes() n').get().n;

async function trade(f,db){
 const env={XILE_DB:db},q=f.q(),basis=scope=>services(f.proof,scope);
 let vehicle,shown=false;
 const observer=query=>read(env,query,basis,scope=>shown?frame(scope,[vehicle]):null);
 const before=await f.read(db),first=await observer(q);
 const forecast=await first.readMobility(env,q);
 assert.equal(forecast.garage.registered,0);
 assert.equal(forecast.garage.mapVehicles,null);
 assert.equal(forecast.demand?.basis,'observed');
 assert.equal(forecast.demand.desired,1);
 assert.equal(forecast.demand.intent,'new');
 assert.equal(forecast.demand.price,quoteCar(1).total);
 assert.deepEqual(before,await f.read(db));
 const pending=await stageNpcPurchase(db,f.q(),f.approval,familyNpcBuyer);
 await f.step(db);await pending.confirm();
 const after=await f.read(db),now={...q,worldVersion:after.version};
 assert.equal(await first.readMobility(env,now),null);
 vehicle=JSON.parse(after.car).vehicleInstanceId;
 const second=await observer(now);
 const real=await second.readMobility(env,now);
 assert.deepEqual([real.garage.registered,real.garage.parked,real.garage.mapVehicles],[1,1,null]);
 assert.equal(real.demand.gap,0);
 assert.equal(real.demand.intent,null);
 shown=true;
 const stock=await(await second.openStock()).advance(1);
 assert.ok(stock.done);
 assert.deepEqual(stock.linked.demand,{households:1,observedIncome:1,initialIncome:0,zero:0,one:1,multiple:0,vehicles:1});
 assert.deepEqual([stock.linked.verifiedOne,stock.linked.visible,stock.linked.verifiedParked],[1,1,1]);
 assert.equal(stock.mapVehicles,null);
 assert.equal(stock.nationwideOwnedVehicles,null);
 for(const secret of [vehicle,f.principal,f.proof.cid,f.proof.householdId,'verified-services','settlement','server-render'])
  assert.ok(!JSON.stringify(stock).includes(secret));
 const withdraw={...f.proof,op:'revoke',evidence:'stop-bay',prior:'parking',verified:true};
 await recordFamilyRight(db,now,withdraw,familyParkingOffice);
 const revised=await second.readMobility(env,now);
 assert.equal(revised.demand.desired,0);
 assert.equal(revised.garage.registered,1);
 assert.equal(revised.demand.gap,0);
 assert.deepEqual(after,await f.read(db));
}
if(national)test('original NPC payroll, licence and parking determine demand. Only a sale changes ownership and only an actual frame counts visibility',async t=>{
 const f=await npcFixture(t);
 await trade(f,f.store);
});

if(national)test('same-version licence, budget, C38 fallback and no fabricated title, income, parking count or map evidence',async t=>{
 const f=await npcFixture(t),q=f.q(),env={XILE_DB:f.store},before=changeCount(f.e);
 const look=async(overrides={},map)=>{
  const reader=await read(env,q,scope=>({...services(f.proof,scope),...overrides}),map);
  return reader.readMobility(env,q);
 };
 assert.equal(await openNationalFamilyObservation(env,q,{}),null);
 const original=await read(env,q,scope=>services(f.proof,scope));
 assert.equal(await original.readMobility({XILE_DB:{}},q),null);
 assert.equal(await original.readMobility(env,{...q,manifestId:'another'}),null);
 assert.equal(await original.openCoverage({scope:{manifestId:'alt'}}),null);
 const fallback={scoreIncome:new Map([[41,8000]]),score:41,sourceRef:'approved-score'};
 const settings={period:null,initial:fallback,spaces:31,savings:100000000,owned:2,licensed:true};
 const initial=await look(settings);
 assert.equal(initial.demand.basis,'initial');
 assert.equal(initial.demand.desired,1);
 assert.equal(initial.garage.registered,0);
 assert.equal(initial.demand.intent,'budget-unknown');
 const period=services(f.proof,{}).period;
 for(const wrong of [{period:{...period,complete:false},initial:fallback},{worldVersion:q.worldVersion+1},
  {period:{...period,receipts:[]}}, {period:{...period,closedAt:q.worldMs+1}}, {completeParking:false},
  {verified:false},{members:[]},{completeLicences:false},{transit:-1},{listing:300},{area:'unknown'}]){
  const a=await look(wrong);
  assert.equal(a.demand,null);assert.equal(a.garage.registered,0);
 }
 const unapproved=await look({budget:{...services(f.proof,{}).budget,cashLimit:0}});
 assert.equal(unapproved.demand.intent,'save');
 for(const wrong of [{complete:false},{topologyHash:'a'},{members:[]},{verified:false},
   {visibleInstances:new Set(['invalid-vehicle'])}]){
  assert.equal((await look({},s=>({...frame(s,[]),...wrong}))).garage.mapVehicles,null);
 }
 assert.equal((await look({},s=>frame(s,[]))).garage.mapVehicles,0);
 let sample='frame-a';
 const fixed=await read(env,q,null,s=>({...frame(s,[]),frameId:sample}));
 assert.equal((await fixed.readMobility(env,q)).garage.mapVehicles,0);
 sample='frame-b';
 assert.equal((await(await fixed.openStock()).advance(1)).code,'unverified-snapshot');
 assert.equal(changeCount(f.e),before);
 await recordFamilyRight(f.store,q,{...f.proof,verified:true,op:'revoke',prior:'driver',evidence:'no-driving'},familyLicenceOffice);
 const revised=await look(settings);
 assert.equal(revised.demand.desired,0);
 assert.equal((await f.read()).sales,0);
});

if(national)test('public duty and regular wage receipts count exactly once. Loan, refund and disposal proceeds are not wages',async t=>{
 const extraReceipts=['dutyPay','transfer','sellCar','returnCar','loan','refund'].map((type,i)=>({type,amount:100+i}));
 const s=await loansFixture({extraReceipts});t.after(s.close);
 const {env,q,proof}=s;
 const family=await readFamily(env.XILE_DB,q);
 const income=()=>readFamilyWagePeriod(env.XILE_DB,family,proof);
 const amended=await income();
 assert.deepEqual(amended.receipts.map(r=>r.amount),[8000,100]);
 await assert.rejects(readFamilyWagePeriod(env.XILE_DB,{...family},proof));
 await assert.rejects(readFamilyWagePeriod(env.XILE_DB,family,{...proof,from:proof.closedAt-1}));
 const v=await read(env,q,scope=>services(proof,scope));
 const r=await v.readMobility(env,q);
 assert.equal(r.demand.basis,'observed');
 assert.equal(r.garage.registered,0);
 assert.equal((await s.read()).loans,0);
});

if(national&&process.env.MINIFLARE_MODULE)test('same single NPC, registrar, parking and posted period on isolated Workerd D1',async t=>{
 const {Miniflare}=await import(pathToFileURL(process.env.MINIFLARE_MODULE));
 const {initializeFamilyD1}=await import('../../tools/world63-family-mobility-d1-fixture.mjs');
 const f=await npcFixture(t,{install:false});
 const mf=new Miniflare({host:'127.0.0.1',port:0,telemetry:{enabled:false},compatibilityDate:'2025-04-01',
  modules:true,script:'export default {fetch(){return new Response(null,{status:404})}}',d1Persist:false,d1Databases:{DB:'survey'}});
 t.after(()=>mf.dispose());
 const db=await mf.getD1Database('DB');
 await initializeFamilyD1(db,f.e);
 await f.migrate(db);
 await trade(f,db);
});

if(national)test('the signed page receives only its map count. The private runtime distinguishes two approved drivers, one bay and two bays',async t=>{
 const {createFamilyVehicleRuntime,familyRuntimeAuthority}=await import('./world63-family-mobility-runtime.mjs');
 const {familyVehiclePath}=await import('./world63-family-mobility-gateway.mjs');
 const {origin}=await import('./world63-family-mobility-gateway-fixture.mjs');
 const {anchors}=await import('../../site/city2d-grid.js');
 const {familyStreetSpaces}=await import('./world63-family-mobility-spaces.mjs');
 const s=await loansFixture({wage:70000,finance:false});t.after(s.close);
 const {familyUseSchema}=await import('./world63-family-mobility-assignment.mjs');for(const sql of familyUseSchema)s.db.exec(sql);
 const {env,q,proof}=s,db=env.XILE_DB;
 let counts=0,rendered=new Set();
 const runtime=createFamilyVehicleRuntime({site:s.bank,manifestId:q.manifestId,projectionProof,
  readServices:(_,scope)=>{counts++;return services(proof,scope)},
  readFrame:(_,scope)=>frame(scope,rendered)},familyRuntimeAuthority);
 const signed=async()=>{
  const request=new Request(origin+familyVehiclePath,{headers:{cookie:s.cookie,'X-Xile-Map-Mode':'national-63'}});
  const response=await runtime.worker.fetch(request,env);
  assert.equal(response.status,200);
  const data=await response.json();
  for(const key of ['sourceRef','householdId','period','demand','members','visibleInstances','deposit','salary'])
   assert.equal(JSON.stringify(data).includes(key),false);
  return data.summary;
 };
 assert.equal((await signed()).mapVehicles,0);
 assert.equal(counts,0);
 const person=(await readFamily(db,q)).members[1];
 const right={...person,op:'issue',prior:null,verified:true,until:q.worldMs+86400000};
 await recordFamilyRight(db,q,{...right,evidence:'licensed-second'},familyLicenceOffice);
 const total=async()=>{const reader=await runtime.snapshot(env);return (await(await reader.openStock()).advance(4)).linked};
 const one=await total();
 assert.equal(one.demand.one,1);assert.equal(one.registeredOwned,0);
 const [i,j]=anchors[0];
 const other=[...familyStreetSpaces(q.map,{i,j,city:0,model:1,rings:3})].find(b=>b.key!==proof.bayKey);
 assert.ok(other);
 await recordFamilyRight(db,q,{...right,evidence:'permit-second',city:0,pose:other.pose,model:1,monthlyCost:0},familyParkingOffice);
 const two=await total();
 assert.equal(two.demand.multiple,1);
 assert.equal(two.demand.vehicles,2);
 assert.equal(two.registeredOwned,0);
 assert.equal((await s.read()).stock,0);
 const {offer}=await(await s.call()).json();
 await s.atDealer();
 assert.equal((await s.call(offer.actionRef)).status,200);
 const after=await s.read();
 assert.ok(after.car);
 assert.equal((await signed()).mapVehicles,0);
 rendered=new Set([after.car,crypto.randomUUID()]);
 const current=await signed();
 assert.deepEqual([current.registered,current.parked,current.mapVehicles],[1,1,1]);
 assert.equal(JSON.stringify(current).includes(after.car),false);
 assert.equal(counts,2);
 const stillOne=await total();
 assert.deepEqual([stillOne.demand.vehicles,stillOne.registeredOwned,stillOne.visible],[2,1,1]);
 s.clock.paused=true;
 assert.equal(await runtime.snapshot(env),null);
});

if(national&&process.env.FAMILY_NPC_ALL_CITIES==='1')test('every original city has a distinct observed household without granting the projected number of cars',async t=>{
 const {oneWorld,initializeAssembly}=await import('./world63-family-mobility-nationwide-fixture.mjs');
 const {createFamilyVehicleRuntime,familyRuntimeAuthority}=await import('./world63-family-mobility-runtime.mjs');
 const f=await oneWorld(t);
 await initializeAssembly(f.store,f.e.db);
 const s=f.on(f.store),from=(await s.pin()).worldMs;
 await s.payroll();
 const closedAt=(await s.pin()).worldMs;
 for(const row of f.rows)await s.approve(row);
 const byHousehold=new Map(f.rows.map(row=>[row.householdId,row]));
 const seen=new Set();
 const runtime=createFamilyVehicleRuntime({site:{fetch(){throw Error()}},manifestId:f.manifestId,projectionProof,
  readServices:(_,scope)=>{
   const {city,ordinal}=byHousehold.get(scope.householdId);
   seen.add(city);
   return services({from,closedAt,ordinal,city,model:1},scope);
  }},familyRuntimeAuthority);
 const start=changeCount(f.e),snapshot=await runtime.snapshot(s.env);
 const stock=await snapshot.openStock();
 let summary;
 do{summary=await stock.advance(8);assert.ok(summary.ok)}while(!summary.done);
 assert.equal(seen.size,63);
 assert.equal(summary.byCity.filter(c=>c.demand?.observedIncome===1).length,63);
 assert.equal(summary.linked.demand.households,63);
 assert.equal(summary.linked.demand.zero+summary.linked.demand.one,63);
 assert.equal(summary.linked.verifiedZero,63);
 assert.equal(summary.linked.visible,null);
 assert.equal(summary.nationwideOwnedVehicles,null);
 assert.equal(changeCount(f.e),start);
 t.diagnostic(JSON.stringify({cities:seen.size,demand:summary.linked.demand,registered:summary.linked.registeredOwned,visible:summary.linked.visible}));
});
