import test from 'node:test';
import assert from 'node:assert/strict';
import {national} from '../../site/city2d-grid.js';
import {bindFamilySource,createFamilyService} from './world63-family-mobility-service.mjs';
import {familyLicenceOffice} from './world63-family-mobility-rights.mjs';
import {familyMarketOffice} from './world63-family-mobility-market.mjs';
import {familyQueue} from './world63-family-mobility-dispatch-schema.mjs';
import {oneWorld,regional,initializeAssembly} from './world63-family-mobility-nationwide-fixture.mjs';
import {serviceFixture} from './world63-family-mobility-service-fixture.mjs';

const enabled=regional&&national;
async function make(t,cities){
 const f=await oneWorld(t,cities);
 await initializeAssembly(f.store,f.e.db);
 const s=f.on(f.store);
 await s.payroll();
 const counts=async()=>({...await s.read(`SELECT
  (SELECT count(*) FROM world63_family_market_v1) orders,
  (SELECT count(*) FROM world63_family_dealer_grants_v1) credit,
  (SELECT count(*) FROM world63_family_stock_sales_v1) sales,
  (SELECT count(*) FROM ${familyQueue}) jobs,
  (SELECT count(*) FROM society_receipts WHERE command='npc-vehicle-pay') paid,
  (SELECT count(*) FROM users) users`)});
 return {s,f,counts,...serviceFixture(f,s)};
}
test('a coordinator cannot present an arbitrary reader as another office',()=>{
 assert.equal(createFamilyService({manifestId:'x',channels:[{}],step:()=>{}}),null);
 assert.equal(bindFamilySource('licence',()=>({})),null);
 assert.equal(bindFamilySource('underwriting',()=>({}),familyLicenceOffice),null);
 assert.equal(bindFamilySource('parking',()=>({}),familyLicenceOffice),null);
});
if(enabled)test('three sparse cities from actual pay to issued rights, autonomous applications, titles and six due periods',async t=>{
 const {s,f,worker,channels,mount,counts,prepare,apply,page,advance,service}=await make(t,[0,1,62]);
 assert.equal(worker.service,undefined);
 assert.equal(mount([{}]),null);assert.equal(mount([channels[0],channels[0]]),null);
 await assert.rejects(service.apply(s.env,{kind:'licence',ordinal:1,receipt:'x',verified:true}));
 await assert.rejects(service.apply(s.env,{kind:'underwriting',ordinal:1,receipt:'x'}));
 await assert.rejects(page({limit:33}));
 await assert.rejects(advance({kind:'payment',city:63}));
 const original={orders:0,credit:0,sales:0,jobs:0,paid:0,users:0};
 assert.deepEqual(await counts(),original);
 assert.equal((await page()).counts.held,3);
 for(const row of f.rows)await prepare(row);
 assert.equal((await apply(f.rows[0],'licence')).status,'replayed');
 const first=await page({limit:2});
 assert.equal(first.counts.examined,2);
 assert.equal(first.counts.queued,2);
 await assert.rejects(page({cursor:{...first.next,manifestId:'changed'}}));
 for(const cursor of [false,0,{...first.next,limit:6}])await assert.rejects(page({cursor}));
 const last=await page({cursor:first.next,limit:2});
 assert.equal(last.next,null);
 assert.equal(last.counts.queued,1);
 assert.equal((await page()).counts.replayed,3);
 assert.deepEqual(await counts(),{...original,orders:3,credit:2,jobs:3});
 assert.equal((await advance({kind:'buyer',city:62})).counts.purchased,1);
 assert.equal((await advance({kind:'buyer',limit:4})).counts.purchased,2);
 assert.deepEqual(await counts(),{...original,orders:3,credit:2,sales:3,jobs:2});
 assert.equal((await advance({kind:'payment'})).status,'idle');
 for(let i=1;i<=6;i++){
  await s.age(i);
  const step=await advance({kind:'payment',limit:4});
  assert.equal(step.status,'idle');assert.equal(step.counts.paid,2);
 }
 assert.deepEqual(await counts(),{...original,orders:3,credit:2,sales:3,paid:12});
 assert.deepEqual((await s.db.prepare('PRAGMA foreign_key_check').all()).results,[]);
});
if(enabled)test('missing authorizations and cheaper alternatives preclude applications, late credit failure rolls back even the job',async t=>{
 const {s,f,files,prepare,counts,apply}=await make(t,[0]);
 const [row]=f.rows,data=files.get(row.ordinal);
 await prepare(row);
 const submit=()=>apply(row,'opportunity');
 const initial=await counts();
 const funding=data.underwriting;
 data.underwriting=null;
 assert.equal((await submit()).status,'held');
 data.underwriting={...funding,totalDue:funding.totalDue+1};
 assert.equal((await submit()).status,'held');
 data.underwriting=funding;
 data.opportunity.need.tripsCoveredByAlternatives=30;
 assert.equal((await submit()).status,'held');
 data.opportunity.need.tripsCoveredByAlternatives=4;
 data.opportunity.automaticPurchaseApproved=false;
 await assert.rejects(submit());
 data.opportunity.automaticPurchaseApproved=true;
 assert.deepEqual(await counts(),initial);
 const database=f.e.db;
 database.exec("CREATE TRIGGER late_credit BEFORE INSERT ON world63_family_dealer_grants_v1 BEGIN SELECT RAISE(ABORT,'late failure'); END");
 await assert.rejects(submit(),/late failure/);
 assert.deepEqual(await counts(),initial);
 database.exec('DROP TRIGGER late_credit');
 const replies=await Promise.all([submit(),submit()]);
 assert.deepEqual(replies.map(v=>v.status).sort(),['queued','replayed']);
 assert.deepEqual(await counts(),{...initial,orders:1,credit:1,jobs:1});
 assert.equal((await s.step('buyer')).status,'purchased');
});

if(enabled)test('verified stock competes on actual annual cost, withdrawn NPC debit stops collection without repossession',async t=>{
 const {s,f,prepare,files,apply,advance,counts}=await make(t,[0]);
 const row=f.rows[0],docs=files.get(row.ordinal);
 await prepare(row);
 const quoted=docs.opportunity.offers[0];
 docs.opportunity.offers.unshift({...quoted,stockRef:'higher-running-cost',monthlyFuel:quoted.monthlyFuel+300});
 docs.opportunity.offers.push({...quoted,stockRef:'unsupported',model:999,monthlyFuel:0});
 assert.equal((await apply(row,'opportunity')).status,'queued');
 const stock=await s.read("SELECT json_extract(terms,'$.stockRef') unit FROM world63_family_market_v1");
 assert.equal(stock.unit,quoted.stockRef);
 await Promise.all([advance({kind:'buyer',city:0}),advance({kind:'buyer'})]);
 assert.equal((await counts()).sales,1);
 docs.debit={receipt:'stop',evidence:'stop',prior:0,verified:true,consent:true,enabled:false,contract:docs.underwriting.contract};
 assert.equal((await apply(row,'debit')).status,'recorded');
 await s.age(1);
 assert.equal((await advance({kind:'payment'})).counts.held,1);
 assert.deepEqual(await counts(),{orders:1,credit:1,jobs:1,paid:0,sales:1,users:0});
 assert.equal((await s.read("SELECT json_extract(actor_json,'$.caravan.vehicleParking.status') status FROM society_npc_economic_principals")).status,'parked');
 docs.debit={...docs.debit,receipt:'resume',evidence:'resume',prior:1,enabled:true};
 assert.equal((await apply(row,'debit')).status,'recorded');
 await s.age(2);
 assert.equal((await advance({kind:'payment'})).counts.paid,1);
 assert.equal((await counts()).paid,1);
});
if(national)test('only the verified trip office can dispatch a typed household car, pause and licence revocation stop it',async t=>{
 const {npcRoadFixture}=await import('./world63-family-mobility-npc-road-fixture.mjs');
 const {familyRouteOffice}=await import('./world63-family-mobility-npc-route.mjs');
 const {createFamilyVehicleRuntime,familyRuntimeAuthority}=await import('./world63-family-mobility-runtime.mjs');
 const s=await npcRoadFixture(t);
 const proof=await s.plan();
 const route=bindFamilySource('route',(_,scope,id)=>{
  const {vehicleId,firstMs,until,activity,path,destination}=proof;
  return {...scope,receipt:id,route:id,verified:true,consent:true,trafficApproved:true,
   vehicleId,firstMs,until,activity,path,destination};
 },familyRouteOffice);
 const revoke=bindFamilySource('licence',(_,scope,receipt)=>({...scope,receipt,verified:true,
  op:'revoke',prior:'driver',evidence:receipt}),familyLicenceOffice);
 const site={fetch(){throw Error('no HTTP call')}};
 const {service}=createFamilyVehicleRuntime({site,manifestId:'test',channels:[route,revoke]},familyRuntimeAuthority);
 const submit=(kind,receipt)=>service.apply(s.env,{kind,receipt,ordinal:proof.ordinal});
 assert.equal((await submit('route',proof.route)).status,'recorded');
 assert.equal((await submit('route',proof.route)).status,'replayed');
 s.dispatch.controls.paused=true;
 assert.equal((await service.advance(s.env,{kind:'drive'})).status,'unavailable');
 s.dispatch.controls.paused=false;
 const advance=()=>service.advance(s.env,{kind:'drive'});
 assert.equal((await advance()).examined,1);
 const start=await s.status();assert.equal(start.seq,0);
 await new Promise(r=>setTimeout(r,190));
 await advance();
 assert.equal((await s.status()).seq,1);
 const car=await s.title();
 assert.equal((await submit('licence','expired-for-test')).status,'recorded');
 await new Promise(r=>setTimeout(r,180));
 assert.equal((await advance()).counts.held,1);
 assert.deepEqual(await s.title(),car);
});
if(national)test('a real player sharing event only proposes the two participants, no grant or automatic decision',async t=>{
 const {runtimeFixture}=await import('./world63-family-mobility-runtime-fixture.mjs');
 const {familyActivityOffice}=await import('./world63-family-mobility-assignment.mjs');
 const {createFamilyVehicleRuntime,familyRuntimeAuthority}=await import('./world63-family-mobility-runtime.mjs');
 const s=await runtimeFixture();t.after(s.close);
 const {offer}=await s.view('/finance');
 await s.atDealer();
 assert.equal((await s.call('/finance',0,{actionRef:offer.actionRef})).status,200);
 await s.license();
 const plan=await s.plan();
 let stale=true;
 const sharing=bindFamilySource('sharing',(_,scope,receipt)=>({...scope,...plan,receipt,
  memberRevision:scope.memberRevision+Number(stale)}),familyActivityOffice);
 const never=bindFamilySource('opportunity',()=>{throw Error('player leaked into NPC policy')},familyMarketOffice);
 const {service}=createFamilyVehicleRuntime({site:s.bank,manifestId:'test',channels:[sharing,never]},familyRuntimeAuthority);
 const event={kind:'sharing',receipt:plan.selectionId,ordinal:plan.ownerOrdinal};
 await assert.rejects(service.apply(s.env,event));
 stale=false;
 assert.equal((await service.apply(s.env,event)).status,'recorded');
 assert.equal((await s.view('/use',1)).phase,'waiting');
 const r=await service.consider(s.env);
 assert.equal(r.counts.queued,0);assert.ok(r.counts.excluded>=2);
 await s.send(0,'grant');
 assert.equal((await s.view('/use',1)).phase,'offered');
});

if(enabled)test('a civil event during an office read invalidates the complete household even on the same tick',async t=>{
 const f=await oneWorld(t,[0,1]);
 await initializeAssembly(f.store,f.e.db);
 const s=f.on(f.store),{mount}=serviceFixture(f,s);
 const [a,b]=f.rows;
 const initial=await s.pin();
 const licence=bindFamilySource('licence',async(_,scope,receipt)=>{
  await f.event(b.m,'household',{householdId:a.householdId});
  return {...scope,receipt,verified:true,evidence:receipt,op:'issue',until:scope.worldMs+500000,prior:null};
 },familyLicenceOffice);
 const {service}=mount([licence]);
 await assert.rejects(service.apply(s.env,{kind:'licence',ordinal:a.ordinal,receipt:'stale'}),/许可或来源/);
 const after=await s.pin();
 assert.equal(initial.worldVersion,after.worldVersion);
 assert.equal(initial.worldMs,after.worldMs);
 assert.equal((await s.read('SELECT count(*) n FROM world63_family_vehicle_rights_v1')).n,0);
});
if(enabled)test('lost lender connection cannot silently select another offer',async t=>{
 const {familyDealerOffice}=await import('./world63-family-mobility-credit.mjs');
 const {s,f,mount,channels,files,counts,prepare}=await make(t,[0]);
 const [row]=f.rows;
 await prepare(row);
 const data=files.get(row.ordinal),quoted=data.opportunity.offers[0];
 data.opportunity.offers.push({...quoted,monthlyFuel:quoted.monthlyFuel+300,stockRef:'costly'});
 let calls=0;
 const lender=bindFamilySource('underwriting',(_,scope)=>{
  if(!calls++)throw Error('lender disconnected');
  return {...scope,...data.underwriting};
 },familyDealerOffice);
 const {service}=mount([channels[3],lender]);
 const before=await counts();
 await assert.rejects(service.consider(s.env),/lender disconnected/);
 assert.equal(calls,1);assert.deepEqual(await counts(),before);
 assert.equal((await service.consider(s.env)).counts.queued,1);
});
