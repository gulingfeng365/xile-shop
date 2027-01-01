import test from 'node:test';
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {quoteCar} from '../../site/city2d-fleet.js';
import {national} from '../../site/city2d-grid.js';
import {npcFixture} from './world63-family-mobility-npc-fixture.mjs';
import {purchaseForNpc,familyNpcBuyer,stageNpcPurchase} from './world63-family-mobility-npc-purchase.mjs';
import {familyMarketOffice,approveFamilyPurchase,cancelFamilyPurchase} from './world63-family-mobility-market.mjs';
import {familyLicenceOffice,recordFamilyRight} from './world63-family-mobility-rights.mjs';
import {readFormalNpcPrincipal,formalNpcEconomyPrincipalAuthority} from './world63-formal-npc-economy-principal.mjs';
import {familyVehicleReadAuthority} from './world63-family-vehicle-feed-core.mjs';
import {createNationalVehicleRegister} from './world63-family-vehicle-feed-national.mjs';
import {prepareFamilyNpcBank,familyNpcBankReview} from './world63-family-mobility-npc-bank.mjs';
import {familyFleetSnapshot} from './world63-family-mobility-state.mjs';

const buy=(f,db=f.store)=>purchaseForNpc(db,f.q(),f.approval,familyNpcBuyer);
async function sale(f,db=f.store){
 const before=await f.read(db);
 const q=f.q(),invoice=quoteCar(1);
 assert.equal(before.car,null);
 const tickets=await Promise.all([0,1].map(()=>stageNpcPurchase(db,q,f.approval,familyNpcBuyer)));
 await f.step(db);
 const results=await Promise.all(tickets.map(v=>v.confirm()));
 assert.equal(results.filter(r=>r.replayed).length,1);
 const after=await f.read(db);
 assert.equal(after.sales,1);assert.equal(after.posted,1);assert.equal(after.stock,1);
 assert.equal(after.players,0);assert.equal(after.users,0);
 assert.equal(after.deposit,before.deposit-invoice.total);
 assert.equal(after.dealer-(before.dealer??0),invoice.retail);
 assert.equal(after.treasury-before.treasury,invoice.total-invoice.retail);
 assert.equal(after.version,before.version+1);
 const car=JSON.parse(after.car);
 assert.equal(car.vehicleParking.status,'parked');
 const current={...q,worldVersion:after.version};
 const account=await readFormalNpcPrincipal(db,current,formalNpcEconomyPrincipalAuthority);
 assert.ok(account.ok&&account.actor.caravan.vehicleInstanceId===car.vehicleInstanceId);
 const register=createNationalVehicleRegister({world:q.world,manifestId:q.manifestId},familyVehicleReadAuthority);
 const report=await (await register.openStock(db,current)).advance(1);
 assert.equal(report.linked?.verifiedOne,1,report.code);
 assert.equal(report.linked?.verifiedParked,1);
 assert.equal(report.nationwideOwnedVehicles,null);
 const {state}=await familyFleetSnapshot(db,['other'],[],()=>({spaces:[car.vehicleParking]}));
 assert.equal(state.people[f.principal].caravan.vehicleInstanceId,car.vehicleInstanceId);
 assert.equal((await buy(f,db)).replayed,true);
 assert.deepEqual(await f.read(db),after);
 await assert.rejects(async()=>db.prepare("INSERT INTO society_entities VALUES('people','copy',?,?)")
  .bind(after.version,JSON.stringify({caravan:car})).run());
 await assert.rejects(async()=>db.prepare("INSERT INTO society_receipts VALUES(?,?,?,?,?,?)")
  .bind(f.principal,'forged','npc-vehicle-buy',-1,after.version+1,q.worldMs).run());
 assert.deepEqual(await f.read(db),after);
}
if(national)test('typed wage → actual dealer, two buyers of the same order, original title, permanent bay, cross-source duplicates rejected',async t=>{
 const f=await npcFixture(t);
 await assert.rejects(buy(f));
 await assert.rejects(purchaseForNpc(f.store,f.q(),f.approval));
 await sale(f);
 assert.equal(await prepareFamilyNpcBank(f.store,familyNpcBankReview),null);
});
if(national)test('no cash, wrong depot, absent, invalidated or old authority never purchases',async t=>{
 for(const options of [{amount:4000},{remote:true},{}]){
  const f=await npcFixture(t,options);
  const before=await f.read();
  await f.step();
  if(!Object.keys(options).length){
   const cancel=await cancelFamilyPurchase(f.store,{approval:f.approval,evidence:'withdrawal'},familyMarketOffice);
   assert.equal(cancel,true);
  }
  await assert.rejects(buy(f));
  assert.deepEqual(await f.read(),before);
 }
});
if(national)test('same-world licence withdrawal, superseded position, late freeze and final audit failure roll back the complete original batch',async t=>{
 for(const edit of ['licence','step','freeze','audit']){
  const f=await npcFixture(t),{db}=f.e;
  const before=await f.read();
  await f.step();
  let arrived=false;
  const racing={prepare:sql=>f.store.prepare(sql),async batch(rows){
   arrived=true;
   if(edit==='licence')await recordFamilyRight(f.store,f.q(),{...f.proof,op:'revoke',evidence:'withdrawn',prior:'driver'},familyLicenceOffice);
   if(edit==='freeze')db.exec('UPDATE bank_accounts SET frozen=1');
   if(edit==='step')await f.step(f.store,1);
   if(edit==='audit')db.exec("CREATE TRIGGER isolated_failure BEFORE INSERT ON world63_family_stock_sales_v1 BEGIN SELECT RAISE(ABORT,'lost stock'); END");
   return f.store.batch(rows);
  }};
  await assert.rejects(buy(f,racing));
  assert.equal(arrived,true);
  assert.deepEqual(await f.read(),before);
  assert.equal(db.prepare('SELECT count(*) n FROM world63_family_npc_orders_v1').get().n,0);
 }
});
if(national)test('mismatched original trigger cannot receive the bank candidate. Original wage, typed balance and actor protections stay intact',async t=>{
 const f=await npcFixture(t,{install:false}),{db}=f.e;
 const batch=await prepareFamilyNpcBank(f.store,familyNpcBankReview);
 assert.ok(batch);assert.equal(await prepareFamilyNpcBank(f.store,null),null);
 db.exec('DROP TRIGGER society_guard;CREATE TRIGGER society_guard BEFORE INSERT ON society_receipts BEGIN SELECT 1; END');
 assert.equal(await prepareFamilyNpcBank(f.store,familyNpcBankReview),null);
 const another=await npcFixture(t);
 const sql=another.e.db;
 assert.throws(()=>sql.exec('UPDATE bank_accounts SET deposit=deposit+1'),/npc_bank_ledger/);
 assert.throws(()=>sql.exec("UPDATE society_npc_economic_principals SET actor_revision=actor_revision+1,actor_json='{}'"),/npc_actor_ledger/);
 assert.throws(()=>sql.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)').run(another.principal,
  'rent','npc-rent',-1,another.q().worldVersion+1,another.q().worldMs),/society_bank/);
 await assert.rejects(approveFamilyPurchase(another.store,another.q(),{...another.proof,consent:false},familyMarketOffice));
});
if(national&&process.env.MINIFLARE_MODULE)test('Workerd D1 original migration and atomic NPC sale with concurrent confirmation',async t=>{
 const {Miniflare}=await import(pathToFileURL(process.env.MINIFLARE_MODULE));
 const {initializeFamilyD1}=await import('../../tools/world63-family-mobility-d1-fixture.mjs');
 const mf=new Miniflare({host:'127.0.0.1',port:0,telemetry:{enabled:false},compatibilityDate:'2025-04-01',
  modules:true,script:'export default {fetch(){return new Response(null,{status:404})}}',d1Persist:false,d1Databases:{DB:'npc-market'}});
 t.after(()=>mf.dispose());
 const f=await npcFixture(t,{install:false}),db=await mf.getD1Database('DB');
 await initializeFamilyD1(db,f.e);
 await f.migrate(db);
 await sale(f,db);
});

if(national&&process.env.FAMILY_NPC_ALL_CITIES==='1')test('63 cities, original generated ordinals, typed wages, legal free permits and depot receipts',async t=>{
 const {dispatchFixture}=await import('./world63-family-mobility-dispatch-fixture.mjs');
 const {world}=await import('./world63-family-mobility-checkout-fixture.mjs');
 const {anchors}=await import('../../site/city2d-grid.js');
 const {address,towns}=await import('../../site/city2d-jobs.js');
 const {populationIndexInfo}=await import('./world63-pop-generated-index.mjs');
 const {formalDistrictAtScene}=await import('./world63-pop-formal-local-scene.mjs');
 const {familyStreetSpaces}=await import('./world63-family-mobility-spaces.mjs');
 const {districts}=populationIndexInfo();
 const seen=new Set(),bays=new Set(),failed=[];
 for(const city of towns.keys()){
  let close;
  try{
   const origin=districts.find(d=>d.city===city);
   const [i,j]=anchors[city];
   const permit=function*(){
    for(const site of [{i,j},address(city,8)])yield* familyStreetSpaces(world,{city,model:1,i:site.i,j:site.j,rings:12});
   };
   const spot=permit().find(s=>districts.find(d=>d.district===formalDistrictAtScene(s.pose.x,s.pose.y))?.city===city);
   assert.ok(spot);
   const f=await npcFixture({after:fn=>{close=fn}},{city,pose:spot.pose,ordinal:origin.ordinalFirst});
   const {step,jobs}=dispatchFixture(f.store);
   assert.equal((await step('buyer',city)).status,'purchased');
   assert.equal((await step()).status,'idle');
   assert.deepEqual(await jobs(),[]);
   assert.equal((await buy(f)).replayed,true);
   const a=await f.read();
   assert.equal(a.deposit,150000-quoteCar(1).total);
   assert.equal(a.sales,1);assert.equal(a.users,0);
   const car=JSON.parse(a.car);
   assert.equal(car.city,city);assert.equal(car.vehicleParking.kind,'depot');
   seen.add(f.principal);bays.add(car.vehicleParking.key);
  }catch(e){failed.push([city,e.message.slice(0,110)])}finally{close?.()}
 }
 t.diagnostic(JSON.stringify({cities:towns.length,principals:seen.size,delivered:bays.size,failed}));
 assert.deepEqual(failed,[]);assert.equal(seen.size,63);assert.equal(bays.size,63);
});

if(national)test('materialized buyer has to walk from the original NPC head, cannot replay an old sequence or bypass a pause',async t=>{
 const {advanceNpcBuyer,familyNpcWalkAuthority}=await import('./world63-family-mobility-npc-walk.mjs');
 const {setTimeout:pace}=await import('node:timers/promises');
 const f=await npcFixture(t);
 const head=()=>f.e.db.prepare("SELECT seq,x,y FROM world63_formal_motion_heads WHERE subject_kind='generated-npc'").get();
 const old=head();
 const action={request:'walk',direction:'west',sequence:0,approval:f.approval};
 await assert.rejects(advanceNpcBuyer(f.store,{...f.q(),clockRunning:false},action,familyNpcWalkAuthority));
 await assert.rejects(advanceNpcBuyer(f.store,f.q(),action,familyNpcWalkAuthority));
 await f.step();
 await pace(140);
 await f.step(f.store,1,'west');
 const current=head();
 assert.ok(current.x<old.x&&current.x>=old.x-80&&current.y===old.y&&current.seq===2);
 await assert.rejects(f.step(f.store,1,'east'));
 assert.deepEqual(head(),current);
 assert.equal((await buy(f)).replayed,false);
});
