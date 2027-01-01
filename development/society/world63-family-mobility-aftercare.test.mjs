import test from 'node:test';
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {national} from '../../site/city2d-grid.js';
import {secondHand,quoteCar,fleetPlate} from '../../site/city2d-fleet.js';
import {chooseRegisteredDepotBay} from '../../site/city2d-depot-bays.js';
import {legalRegisteredPark} from './world63-vehicle-parking.mjs';
import {oneWorld,regional,initializeAssembly} from './world63-family-mobility-nationwide-fixture.mjs';
import {serviceFixture} from './world63-family-mobility-service-fixture.mjs';
import {careFixture} from './world63-family-mobility-aftercare-fixture.mjs';
import {familySchemaReview,prepareFamilyAssembly} from './world63-family-mobility-assembly.mjs';
import {createNationalVehicleRegister} from './world63-family-vehicle-feed-national.mjs';
import {familyVehicleReadAuthority} from './world63-family-vehicle-feed-core.mjs';

const enabled=regional&&national;
async function setup(t,cities,db,copy){
 const f=await oneWorld(t,cities);
 if(db)await copy(db,f.e);
 db??=f.store;
 const plan=await prepareFamilyAssembly(db,familySchemaReview);
 const ddl=await initializeAssembly(db,db===f.store?f.e.db:null);
 t.diagnostic(JSON.stringify({objects:plan.expected.objects,ddl}));
 const s=f.on(db);
 await s.payroll();
 const service=serviceFixture(f,s);
 const read=async r=>{
  const row=await s.read(`SELECT p.actor_revision revision,p.actor_json body,b.deposit,
   h.seq,h.x,h.y,h.last_request last,w.version,json_extract(w.body,'$.treasury') treasury,
   json_extract(w.body,?) district,(SELECT count(*) FROM world63_family_npc_care_posted_v1) finished,
   (SELECT count(*) FROM society_receipts WHERE command='npc-vehicle-sell') sales,
   (SELECT count(*) FROM users) players,(SELECT count(*) FROM world63_family_npc_care_v1) mandates
   FROM society_npc_economic_principals p JOIN bank_accounts b ON b.npc_principal_key=p.principal_key
   JOIN world63_formal_motion_heads h ON h.epoch_id=p.epoch_id AND h.epoch_at=p.epoch_at AND h.subject_kind='generated-npc'
    AND h.subject_key=CAST(p.ordinal AS TEXT) JOIN society_world w ON w.singleton=1
   WHERE p.principal_key=?`,`$.districts[${r.city}]`,r.principal);
  return {...row,car:JSON.parse(row.body).caravan,d:JSON.parse(row.district)};
 };
 async function buy(r,used){
  const doc=service.files.get(r.ordinal).opportunity;
  if(used)Object.assign(doc.offers[0],{listing:used.listing,stockRef:'approved-used-'+used.listing});
  await service.prepare(r);
  assert.equal((await service.apply(r,'opportunity')).status,'queued');
  assert.equal((await service.advance({kind:'buyer',city:r.city})).counts.purchased,1);
  return read(r);
 }
 const care=(r,op='sellCar',key='one')=>careFixture(s.env,f.manifestId,r.ordinal,op,key);
 async function garage(r){
  const register=createNationalVehicleRegister({manifestId:f.manifestId,world:f.world},familyVehicleReadAuthority);
  const rec=await register.readRegistry(s.env,{...await s.pin(),householdId:r.householdId});
  assert.ok(rec.completeTitleRead);
  return rec.garage;
 }
 const cash=async city=>(await s.read(`SELECT json_extract(body,'$.treasury')+json_extract(body,?)
   +(SELECT sum(deposit) FROM bank_accounts WHERE user_id IS NULL)
   +(SELECT json_extract(body,'$.cash') FROM society_entities WHERE kind='firms' AND entity_id=?) AS money
   FROM society_world WHERE singleton=1`,`$.districts[${city}].dealer`,String(city*12+7))).money;
 return {f,rows:f.rows,s,db,read,buy,care,garage,cash};
}

async function resale(t,db,copy){
 const a=await setup(t,[1,1],db,copy),[owner,next]=a.rows;
 const money=await a.cash(1),before=await a.buy(owner);
 assert.equal(before.players,0);assert.equal((await a.garage(owner)).registered,1);
 const sell=await a.care(owner);
 const other=await a.care(owner);
 const race=await Promise.all([sell.run(),other.run()]);
 assert.deepEqual(race.map(x=>x.status).sort(),['recorded','replayed']);
 const sold=await a.read(owner),car=before.car,stock=sold.d.preowned[0];
 assert.equal(sold.car,null);
 assert.equal((await a.garage(owner)).registered,0);
 assert.equal(sold.d.dealer+sell.amount,before.d.dealer);
 assert.equal(sold.deposit,before.deposit+sell.amount);
 assert.deepEqual([sold.seq,sold.x,sold.y],[before.seq+1,before.x,before.y]);
 assert.deepEqual([sold.mandates,sold.sales,sold.finished],[1,1,1]);
 assert.deepEqual([stock.vehicleInstanceId,stock.plate,stock.vehicleParking.pose],
  [car.vehicleInstanceId,car.plate,car.vehicleParking.pose]);
 for(const key of ['footHead','pickup','lastPickupProof'])assert.ok(!Object.hasOwn(stock.vehicleParking,key));
 assert.ok(!JSON.stringify(stock).includes(owner.principal));
 const price=secondHand(stock,(await a.s.pin()).worldMs).total;
 const buyer=await a.buy(next,stock);
 assert.equal(buyer.deposit,80000-price);
 assert.equal(buyer.d.preowned.length,0);
 assert.deepEqual([buyer.car.plate,buyer.car.vehicleInstanceId,buyer.car.vehicleParking.pose,buyer.car.vehicleParking.key],
  [car.plate,car.vehicleInstanceId,car.vehicleParking.pose,car.vehicleParking.key]);
 assert.equal((await a.garage(next)).registered,1);
 assert.equal((await a.garage(owner)).registered,0);
 assert.equal((await sell.run()).status,'replayed');
 assert.deepEqual(await a.read(next),buyer);
 assert.equal(await a.cash(1),money);
 assert.deepEqual((await a.db.prepare('PRAGMA foreign_key_check').all()).results,[]);
 t.diagnostic(JSON.stringify({sale:sell.amount,used:price,sameId:true,samePlate:true,samePose:true,accounts:2,users:buyer.players}));
}
if(enabled)test('two typed households, a contested voluntary sale, the actual used lot and original title transfer',resale);

// Isolated pre-existing dealer stock, before the purchase. No alteration
// to a principal, receipt, actor revision or registered owner's vehicle.
async function usedLot(a){
 const [{city}]=a.rows,{world}=a.f,model=1,pin=await a.s.pin();
 const pickup=chooseRegisteredDepotBay(world,{city,model}).pickup;
 const pose={x:Math.round(pickup.x),y:Math.round(pickup.y),angle:pickup.heading};
 const stock={listing:7,plate:fleetPlate(city,7),model,vehicleInstanceId:crypto.randomUUID(),
  priorTrips:80,deliveries:0,invoice:quoteCar(model),purchased:pin.worldMs-86400000*300,
  insuredUntil:pin.worldMs+86400000*65,condition:61,
  vehicleParking:{status:'parked',...legalRegisteredPark(world,{city,model},pose),pose,at:pin.worldMs,revision:3}};
 const path=`$.districts[${city}]`;
 await a.db.prepare("UPDATE society_world SET body=json_set(body,?,json_array(json(?)),?,7,?,7)")
  .bind(path+'.preowned',JSON.stringify(stock),path+'.nextListing',path+'.licenses').run();
 return stock;
}
async function maintain(t,db,copy){
 const a=await setup(t,[1],db,copy),[r]=a.rows;
 const shop=async()=>JSON.parse((await a.s.read("SELECT body FROM society_entities WHERE kind='firms' AND entity_id='19'")).body);
 const money=await a.cash(1),stock=await usedLot(a),first=await a.buy(r,stock);
 assert.equal(first.car.condition,61);
 assert.equal(first.car.vehicleInstanceId,stock.vehicleInstanceId);
 const repair=await a.care(r,'serviceCar','repair');
 const old=await shop();
 assert.ok(old.open&&old.stock>0);
 repair.docs.care.protectedReserve=first.deposit;
 await assert.rejects(repair.run());
 Object.assign(repair.docs.care,{protectedReserve:5000});
 assert.deepEqual(await a.read(r),first);
 const renewal=await a.care(r,'insureCar','early');
 await assert.rejects(renewal.run());
 assert.equal((await repair.run()).status,'recorded');
 assert.equal((await repair.run()).status,'replayed');
 const refreshed=await a.read(r),next=await shop();
 assert.deepEqual(refreshed.car,{...first.car,condition:100});
 assert.equal(refreshed.deposit,first.deposit-repair.amount);
 assert.deepEqual(next,{...old,cash:old.cash+repair.amount,stock:old.stock-1});
 assert.equal(await a.cash(1),money);
 const repeat=await a.care(r,'serviceCar','second');
 await assert.rejects(repeat.run());
 assert.deepEqual(await shop(),next);
 await a.s.age(3);
 const pin=await a.s.pin(),due=await a.care(r,'insureCar','renew');
 assert.equal((await due.run()).status,'recorded');
 assert.equal((await due.run()).status,'replayed');
 const insured=await a.read(r);
 assert.equal(insured.seq,refreshed.seq);
 assert.deepEqual(insured.car,{...refreshed.car,insuredUntil:pin.worldMs+365*86400000});
 assert.equal(insured.deposit,refreshed.deposit-due.amount);
 assert.equal(insured.treasury,refreshed.treasury+due.amount);
 assert.equal(await a.cash(1),money);
 assert.deepEqual((await a.db.prepare('PRAGMA foreign_key_check').all()).results,[]);
 t.diagnostic(JSON.stringify({service:repair.amount,insurance:due.amount,stockUsed:1,cashConserved:true}));
}
if(enabled)test('used title, physical workshop with one part, insurance at expiry and no second charge',maintain);

if(enabled)test('an open note stops voluntary sale until full payment, then the same real car can be sold',async t=>{
 const a=await setup(t,[0]),[owner]=a.rows;
 const before=await a.buy(owner),sale=await a.care(owner);
 await assert.rejects(sale.run());
 assert.deepEqual(await a.read(owner),before);
 for(let i=1;i<=6;i++){
  await a.s.age(i);
  assert.equal((await a.s.step('payment')).status,'paid');
 }
 await assert.rejects(sale.run());
 const ready=await a.care(owner,'sellCar','after-loan');
 assert.equal((await ready.run()).status,'recorded');
 const after=await a.read(owner);
 assert.equal(after.car,null);assert.equal(after.sales,1);
 assert.equal(after.d.preowned[0].vehicleInstanceId,before.car.vehicleInstanceId);
 assert.equal(after.deposit,before.deposit-23206+ready.amount);
});

if(enabled)test('independent consent, real stock capacity and late failures protect a seller',async t=>{
 const a=await setup(t,[1]),[owner]=a.rows;
 const before=await a.buy(owner),request=await a.care(owner);
 const {docs,service}=request,run=request.run,{db}=a.f.e;
 await assert.rejects(service.apply(a.s.env,{kind:'workshop',ordinal:owner.ordinal,receipt:docs.workshop.receipt}));
 await assert.rejects(service.apply(a.s.env,{kind:'care',ordinal:owner.ordinal,receipt:docs.care.receipt,price:1}));
 for(const [name,change] of [['care',{consent:false}],['care',{budgetApproved:false}],['care',{sourceKind:'player'}],
   ['workshop',{accepted:false}],['workshop',{amount:0}],['workshop',{vehicleId:'mismatch'}],
   ['workshop',{mandate:'wrong-sale'}],['workshop',{generation:2}]]){
  const old=docs[name];docs[name]={...old,...change};
  await assert.rejects(run());
  docs[name]=old;
 }
 for(const update of [{amount:request.amount+1},{amount:request.amount-1},{plate:'wrong'},{parkingRevision:400},
  {vehicleId:'other'},{condition:77},{until:(await a.s.pin()).worldMs}]){
  const first=docs.care,second=docs.workshop;
  docs.care={...first,...update};docs.workshop={...second,...update};
  await assert.rejects(run());
  docs.care=first;docs.workshop=second;
 }
 assert.deepEqual(await a.read(owner),before);
 const pin=await a.s.pin();
 await assert.rejects(async()=>a.db.prepare("INSERT INTO society_receipts VALUES(?,'unapproved','npc-vehicle-sell',1,?,?)")
  .bind(owner.principal,pin.worldVersion+1,pin.worldMs).run(),/npc_care_unauthorized/);
 const full=Array.from({length:12},(_,listing)=>({listing:listing+1}));
 db.prepare("UPDATE society_world SET body=json_set(body,'$.districts[1].preowned',json(?))").run(JSON.stringify(full));
 const old=await a.read(owner);
 await assert.rejects(run(),/二手库存/);
 assert.deepEqual(await a.read(owner),old);
 db.prepare("UPDATE society_world SET body=json_set(body,'$.districts[1]',json(?))").run(before.district);
 assert.deepEqual(await a.read(owner),before);
 // An owner can pause the existing clock after both offices respond.
 let reads=0;
 const original=a.s.env.WORLD_CLOCK;
 const clock={async fetch(...args){
  const response=await original.fetch(...args);
  if(++reads<3)return response;
  return Response.json({...await response.json(),paused:true,rate:0});
 }};
 await assert.rejects(run({...a.s.env,WORLD_CLOCK:clock}),/办理期间世界时钟/);
 assert.deepEqual(await a.read(owner),before);
 // The account freezes after authority checks, before the original batch.
 const wrapped={prepare:sql=>a.db.prepare(sql),batch:async batch=>{
  db.prepare('UPDATE bank_accounts SET frozen=1 WHERE npc_principal_key=?').run(owner.principal);
  return a.db.batch(batch);
 }};
 await assert.rejects(run({...a.s.env,XILE_DB:wrapped}),/npc_care_unauthorized/);
 assert.deepEqual(await a.read(owner),before);
 db.prepare('UPDATE bank_accounts SET frozen=0 WHERE npc_principal_key=?').run(owner.principal);
 db.exec("CREATE TRIGGER fail_last BEFORE INSERT ON world63_family_npc_care_posted_v1 BEGIN SELECT RAISE(ABORT,'late_care_failure'); END");
 await assert.rejects(run(),/late_care_failure/);
 assert.deepEqual(await a.read(owner),before);
 db.exec('DROP TRIGGER fail_last');
 const competitor=await a.care(owner,'sellCar','another');
 const race=await Promise.allSettled([run(),competitor.run()]);
 assert.equal(race.filter(r=>r.value?.status==='recorded').length,1);
 const sold=await a.read(owner);
 assert.deepEqual([sold.sales,sold.finished,sold.mandates,sold.deposit],[1,1,1,before.deposit+request.amount]);
 for(const sql of ["UPDATE society_receipts SET delta=1 WHERE command='npc-vehicle-sell'",
  "DELETE FROM society_receipts WHERE command='npc-vehicle-sell'",'DELETE FROM world63_family_npc_care_v1',
  'INSERT OR REPLACE INTO world63_family_npc_care_posted_v1 SELECT * FROM world63_family_npc_care_posted_v1'])
  assert.throws(()=>db.exec(sql),/npc_care/);
 assert.deepEqual(await a.read(owner),sold);
});

if(enabled&&process.env.MINIFLARE_MODULE)test('Workerd D1 original typed resale, transfer, insurance and parts stock',async t=>{
 const {Miniflare}=await import(pathToFileURL(process.env.MINIFLARE_MODULE));
 const {initializeFamilyD1}=await import('../../tools/world63-family-mobility-d1-fixture.mjs');
 const mf=new Miniflare({host:'127.0.0.1',port:0,telemetry:{enabled:false},compatibilityDate:'2025-04-01',
  modules:true,script:'export default {fetch(){return new Response(null,{status:404})}}',
  d1Persist:false,d1Databases:{USED:'used-lot',SERVICE:'care-shop'}});
 t.after(()=>mf.dispose());
 await resale(t,await mf.getD1Database('USED'),initializeFamilyD1);
 await maintain(t,await mf.getD1Database('SERVICE'),initializeFamilyD1);
});
