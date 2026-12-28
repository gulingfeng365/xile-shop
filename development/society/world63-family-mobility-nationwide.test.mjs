import test from 'node:test';
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {national} from '../../site/city2d-grid.js';
import {quoteCar} from '../../site/city2d-fleet.js';
import {oneWorld,regional,assemblyFixture,initializeAssembly,applyFixtureStatements} from './world63-family-mobility-nationwide-fixture.mjs';
import {prepareFamilyAssembly,familySchemaReview} from './world63-family-mobility-assembly.mjs';
import {familyVehicleReadAuthority} from './world63-family-vehicle-feed-core.mjs';
import {createNationalVehicleRegister} from './world63-family-vehicle-feed-national.mjs';
import {serviceFixture} from './world63-family-mobility-service-fixture.mjs';
import {testTariff} from './world63-family-mobility-parking-fixture.mjs';

const all=process.env.FAMILY_NPC_ALL_CITIES==='1';
const enabled=national&&regional;
test('assembly review alone cannot install a table or silently omit regional coordination',async t=>{
 const {e}=await assemblyFixture(t,[0],{withRegion:false});
 assert.equal(await prepareFamilyAssembly(e.XILE_DB),null);
 const result=await prepareFamilyAssembly(e.XILE_DB,familySchemaReview);
 assert.equal(result.code,'prerequisites');
 assert.ok(result.missing.includes('world63_region_source_watermark_v1'));
 assert.equal(e.db.prepare("SELECT count(*) n FROM sqlite_schema WHERE name GLOB 'world63_family_*'").get().n,0);
 if(process.env.FAMILY_REGION_ROOT||all)assert.ok(regional,'supply original regional owner sources');
});
if(enabled)test('one cold assembly checks the original guards at commit and rolls back a late failure',async t=>{
 const {e}=await assemblyFixture(t),db=e.XILE_DB;
 const original=()=>e.db.prepare("SELECT name,sql FROM sqlite_schema WHERE sql IS NOT NULL ORDER BY name").all();
 const before=original(),p=await prepareFamilyAssembly(db,familySchemaReview);
 assert.equal(p.ok,true);
 assert.deepEqual(original(),before);
 const late=[...p.statements,["INSERT INTO world63_family_vehicle_live_v1 VALUES(NULL,NULL,NULL,NULL,NULL,NULL,NULL)"]];
 await assert.rejects(applyFixtureStatements(db,e.db,late),/constraint failed/);
 assert.deepEqual(original(),before);
 e.db.exec("DROP TRIGGER bank_loan_fund;CREATE TRIGGER bank_loan_fund AFTER INSERT ON bank_loans BEGIN SELECT 1; END");
 assert.equal((await prepareFamilyAssembly(db,familySchemaReview)).code,'original-bank-version');
 await assert.rejects(applyFixtureStatements(db,e.db,p.statements),/CHECK constraint/);
 assert.equal(e.db.prepare("SELECT count(*) n FROM sqlite_schema WHERE name GLOB 'world63_family_*'").get().n,0);
});

async function reconcile(f,s){
 const reader=createNationalVehicleRegister({manifestId:f.manifestId,world:f.world},familyVehicleReadAuthority);
 const stock=await reader.openStock(s.db,await s.pin());
 for(;;){
  const result=await stock.advance(7);
  assert.ok(result.ok,result.code);
  if(result.done)return result;
 }
}

async function cash(s){
 return (await s.read(`SELECT json_extract(w.body,'$.treasury')
  +(SELECT sum(json_extract(value,'$.dealer')) FROM json_each(w.body,'$.districts'))
  +(SELECT sum(deposit) FROM bank_accounts WHERE npc_principal_key IS NOT NULL) total
  FROM society_world w WHERE singleton=1`)).total;
}
async function peerCounts(s){
 return s.read(`SELECT count(*) members,
  count(DISTINCT json_extract(actor_json,'$.caravan.vehicleInstanceId')) cars,
  count(DISTINCT json_extract(actor_json,'$.caravan.plate')) plates,
  count(DISTINCT json_extract(actor_json,'$.caravan.vehicleParking.key')) occupied,
  (SELECT count(*) FROM society_receipts WHERE command='npc-vehicle-buy') purchases,
  (SELECT count(*) FROM society_receipts WHERE command='npc-vehicle-pay') payments,
  (SELECT count(*) FROM world63_family_stock_sales_v1) sold,
  (SELECT count(*) FROM world63_family_vehicle_checkout_v1) posted,
  (SELECT count(*) FROM users) users,(SELECT count(*) FROM society_entities WHERE kind='people') players
  FROM society_npc_economic_principals`);
}

async function nationwide(t,f,db,sqlite){
 const count=f.rows.length,notes=f.rows.filter(r=>r.city%2===0).length;
 const ddl=await initializeAssembly(db,sqlite);
 assert.ok(ddl>100);
 assert.equal((await prepareFamilyAssembly(db,familySchemaReview)).ok,false);
 const s=f.on(db);
 await s.payroll();
 const before=await cash(s);assert.ok(Number.isSafeInteger(before));
 const {prepare,page,advance,files,apply}=serviceFixture(f,s);
 const phase=name=>{if(all)t.diagnostic(JSON.stringify({engine:sqlite?'sqlite':'d1',phase:name,cities:count}))};
 phase('payroll');
 // Alternate the isolated operators to cover paid and free spaces with
 // both financing paths. No city or tariff rule in the actual service.
 const payments=new Map();
 for(const row of f.rows){
  const docs=files.get(row.ordinal);
  if(row.city%3===0){
   const tariff={...testTariff(docs.parking.until),bill:'invoice-'+row.city};
   Object.assign(docs.parking,{monthlyCost:30,tariff});
   docs.parkingPayment={receipt:'paid-bay-'+row.city,evidence:docs.parking.evidence,verified:true,
    budgetApproved:true,consent:true,amount:tariff.amount,bill:tariff.bill,payee:tariff.payee,protectedReserve:5000};
   payments.set(row.ordinal,tariff.amount);
  }
  await prepare(row);
  if(payments.has(row.ordinal))assert.equal((await apply(row,'parkingPayment')).status,'recorded');
 }
 assert.equal(await cash(s),before);
 phase('rights');
 let cursor=null,queued=0;
 do{
  const result=await page({cursor,limit:4});
  assert.equal(result.status,'processed');assert.equal(result.counts.held,0);
  queued+=result.counts.queued;
  cursor=result.next;
 }while(cursor);
 assert.equal(queued,count);
 phase('decisions');
 assert.equal((await peerCounts(s)).cars,0);
 const start=await reconcile(f,s);
 assert.equal(start.linked.verifiedZero,count);
 assert.equal(start.nationwideOwnedVehicles,null);
 for(const row of f.rows.filter((_,i)=>i%2===0))
  assert.equal((await advance({kind:'buyer',city:row.city})).counts.purchased,1);
 for(let i=0;i<Math.floor(count/2);i++)
  assert.equal((await advance({kind:'buyer'})).counts.purchased,1);
 assert.equal((await advance({kind:'buyer'})).status,'idle');
 phase('registered');
 assert.deepEqual({...await peerCounts(s)},{members:count,cars:count,plates:count,occupied:count,purchases:count,
  payments:0,sold:count,posted:count,users:0,players:0});
 assert.equal(await cash(s),before);
 assert.equal((await advance({kind:'payment'})).status,'idle');
 for(let cycle=1;cycle<=6;cycle++){
  await s.age(cycle);
  for(let i=0;i<notes;i+=4){
   const limit=Math.min(4,notes-i);
   assert.equal((await advance({kind:'payment',limit})).counts.paid,limit,'due #'+i);
  }
  assert.equal((await advance({kind:'payment'})).status,'idle');
  assert.equal(await cash(s),before);
  phase('period-'+cycle);
 }
 for(const {city,ordinal} of f.rows){
  const v=await s.read(`SELECT b.deposit,json_extract(p.actor_json,'$.caravan.city') city,
   json_extract(p.actor_json,'$.caravan.vehicleParking.kind') kind
   FROM society_npc_economic_principals p JOIN bank_accounts b ON b.npc_principal_key=p.principal_key WHERE p.ordinal=?`,ordinal);
  assert.deepEqual({...v},{deposit:80000-(payments.get(ordinal)??0)-(city%2?quoteCar(1).total:45000+23206),city,kind:'depot'});
 }
 const fees=await s.read("SELECT count(*) n,-sum(delta) total FROM society_receipts WHERE command='npc-vehicle-parking'");
 assert.deepEqual({...fees},{n:payments.size,total:[...payments.values()].reduce((a,b)=>a+b,0)});
 assert.equal((await peerCounts(s)).payments,6*notes);
 assert.equal((await s.read('SELECT count(*) n FROM world63_family_dispatch_v1')).n,0);
 const debts=await s.read(`SELECT count(*) n,sum(total) nominal,sum(paid) paid FROM world63_family_dealer_notes_v1
  WHERE closed_ms IS NOT NULL AND periods_paid=6`);
 assert.deepEqual({...debts},{n:notes,nominal:notes*23206,paid:notes*23206});
 const stock=await reconcile(f,s),a=stock.linked;
 assert.deepEqual([a.verifiedOne,a.households,a.members,a.verifiedFleets,a.verifiedParked,a.registeredOwned],
  [count,count,count,count,count,count]);
 assert.equal(stock.byCity.filter(r=>r.verifiedOne===1).length,count);
 assert.equal(stock.nationwideOwnedVehicles,null);assert.equal(stock.mapVehicles,null);
 assert.deepEqual((await db.prepare('PRAGMA foreign_key_check').all()).results,[]);
 t.diagnostic(JSON.stringify({cities:count,originalOrdinals:count,queued,reviewedZero:start.linked.verifiedZero,delivered:a.verifiedParked,
  cashPurchases:count-notes,contracts:notes,periodPayments:6*notes,principalAndInterest:debts.paid,
  prepaidBays:fees.n,parkingFees:fees.total,players:0,balanced:true,nationalTitleCount:stock.nationwideOwnedVehicles,visible:stock.mapVehicles}));
}
if(enabled)test('one SQLite world from payroll and licence through cross-city indexed registration and six billing periods',async t=>{
 const f=await oneWorld(t,all?undefined:[0,1,62]);
 await nationwide(t,f,f.store,f.e.db);
});
if(enabled&&process.env.MINIFLARE_MODULE)test('same complete owner assembly and nationwide processing in one isolated Workerd D1',async t=>{
 const {Miniflare}=await import(pathToFileURL(process.env.MINIFLARE_MODULE));
 const {initializeFamilyD1}=await import('../../tools/world63-family-mobility-d1-fixture.mjs');
 const f=await oneWorld(t,all?undefined:[0,1,62]);
 const mf=new Miniflare({host:'127.0.0.1',port:0,telemetry:{enabled:false},compatibilityDate:'2025-04-01',
  modules:true,script:'export default {fetch(){return new Response(null,{status:404})}}',d1Persist:false,d1Databases:{DB:'national'}});
 t.after(()=>mf.dispose());
 const db=await mf.getD1Database('DB');
 await initializeFamilyD1(db,f.e);
 await nationwide(t,f,db,null);
});

if(enabled)test('a real regional lease on an empty delivery bay rolls back both the NPC down payment and the dealer loan',async t=>{
 const {stageNpcPurchase,familyNpcBuyer}=await import('./world63-family-mobility-npc-purchase.mjs');
 const {advanceNpcBuyer,familyNpcWalkAuthority}=await import('./world63-family-mobility-npc-walk.mjs');
 const {readFormalSceneTopology,formalMotionContextAuthority}=await import('./world63-pop-formal-local-scene-feed.mjs');
 const {reserveTestRegion}=await import('./world63-family-mobility-region-fixture.mjs');
 const {resolve}=await import('node:path');
 const dir=process.env.FAMILY_REGION_ROOT?pathToFileURL(resolve(process.env.FAMILY_REGION_ROOT)+'/'):new URL('./',import.meta.url);
 const f=await oneWorld(t,[0]);await initializeAssembly(f.store,f.e.db);
 const s=f.on(f.store),row=f.rows[0];
 await s.payroll();await s.approve(row);
 const p=await s.pin(),topology=await readFormalSceneTopology(s.env,p,formalMotionContextAuthority);
 const q={...p,...topology,...row.m,nowMs:Date.now(),world:topology.map,peers:[],city:0,householdId:row.householdId};
 const approval='order-0',order=await stageNpcPurchase(s.db,q,approval,familyNpcBuyer);
 await advanceNpcBuyer(s.db,{...q,nowMs:Date.now()},{approval,direction:'hold',sequence:0,
  request:crypto.randomUUID()},familyNpcWalkAuthority);
 const before=await peerCounts(s),money=await cash(s),{x,y}=row.foot;
 const path=new URL('world63-regional-collision-coordinator.mjs',dir);
 // preview.mjs commits synchronously and throws on failure. Supply D1's
 // batch result shape to the unmodified coordinator after actual commit.
 const regionalDb={...s.db,batch:async statements=>{
  await s.db.batch(statements);return statements.map(()=>({success:true}));
 }};
 const {stmt,all,lease,watermarks}=await reserveTestRegion(path,regionalDb,topology.map,
  {...q,uid:'isolated-observer',rect:[x-315,y-315,x+315,y+315],nowMs:Date.now()},0);
 await assert.rejects(order.confirm(),/regional source revision or owner changed/);
 assert.deepEqual(await peerCounts(s),before);assert.equal(await cash(s),money);
 assert.equal((await s.read('SELECT count(*) n FROM world63_family_dealer_notes_v1')).n,0);
 assert.equal((await all('SELECT category FROM '+watermarks+' WHERE valid=0')).length,0);
 await stmt("INSERT INTO world63_region_lease_outcome_v1 VALUES(?,'cancelled',NULL,NULL,?)",lease,Date.now()).run();
 assert.equal((await order.confirm()).replayed,false);
 const changed=await all('SELECT category FROM '+watermarks+' WHERE valid=0');
 assert.ok(changed.length>0&&changed.every(x=>x.category==='registered-parked'));
 assert.equal((await peerCounts(s)).purchases,1);
 assert.equal(await cash(s),money);
});
