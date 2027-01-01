import test from 'node:test';
import {familyFleetSnapshot} from './world63-family-mobility-state.mjs';
import assert from 'node:assert/strict';
import {national} from '../../site/city2d-grid.js';
import {npcRoadFixture} from './world63-family-mobility-npc-road-fixture.mjs';
import {cancelNpcRoute,familyRouteOffice,sameParkingPose} from './world63-family-mobility-npc-route.mjs';
import {recordFamilyRight,familyLicenceOffice,familyParkingOffice} from './world63-family-mobility-rights.mjs';
import {familyParkingPaymentOffice} from './world63-family-mobility-parking.mjs';
import {bindFamilySource,createFamilyService,familyServiceAuthority} from './world63-family-mobility-service.mjs';
import {testTariff} from './world63-family-mobility-parking-fixture.mjs';
import {pathToFileURL} from 'node:url';
import {npcFixture} from './world63-family-mobility-npc-fixture.mjs';

test('same bay tolerates only equivalent headings, never a half-turn',()=>{
 const p={x:1,y:2,angle:Math.PI};
 assert.equal(sameParkingPose(p,{...p,angle:-Math.PI}),true);
 assert.equal(sameParkingPose(p,{...p,angle:0}),false);
 assert.equal(sameParkingPose(p,{...p,x:2}),false);
});
async function leave(s){
 const proof=await s.plan();
 assert.equal((await s.approve(proof)).replayed,false);
 assert.equal((await s.approve(proof)).replayed,true);
 assert.equal((await s.status()).status,'ready');
 await assert.rejects(s.road().advance(s.env,{seq:-1,route:proof.route,x:1}));
 const started=await s.go(-1);
 assert.equal(started.seq,0);
 await assert.rejects(cancelNpcRoute(s.env,'test',{route:proof.route,evidence:'too-late'},familyRouteOffice));
 assert.deepEqual(started.pose,s.car.vehicleParking.pose);
 assert.equal((await s.go(-1)).replayed,true);
 assert.equal((await s.title()).vehicleParking.status,'driving');
 return proof;
}
if(national)test('typed owner leaves on the original authenticated car, does not create a player or touch money',async t=>{
 const s=await npcRoadFixture(t);await leave(s);
 const {f,before,db}=s;
 const q=await s.pin();
 const other=await f.read(db);
 assert.deepEqual([other.deposit,other.dealer,other.treasury,other.users,other.players,other.version],
  [before.deposit,before.dealer,before.treasury,0,0,before.version+1]);
 await recordFamilyRight(db,q,{...q,op:'revoke',verified:true,evidence:'withdrawn',prior:'driver'},familyLicenceOffice);
 await assert.rejects(s.go(0));
 assert.deepEqual(await f.read(db),other);
});
const lapse=ms=>new Promise(resolve=>setTimeout(resolve,ms));
async function travel(s,proof,{interrupt=false}={}){
 const {db,f,go,status}=s;
 let trip=await status(proof.route);

 while(!trip.arrived){
  const done=trip.leg===proof.path.length;
  await lapse(done?270:106);
  const input=trip.seq;
  trip=await go(input,proof.route);
  if(trip.status==='waiting')continue;
  if(trip.arrived)break;
  assert.equal(trip.seq,input+1);
  const expected=proof.path[Math.max(0,trip.leg-1)];
  assert.deepEqual([trip.pose.x,trip.pose.y],[expected.x,expected.y]);
  assert.ok(sameParkingPose(trip.pose,expected));
  if(trip.seq===1||trip.seq%37===0){
   assert.deepEqual((await status(proof.route)).pose,trip.pose);
   assert.equal((await go(input,proof.route)).replayed,true);
   assert.equal((await s.title()).vehicleInstanceId,s.car.vehicleInstanceId);
  }
  if(interrupt&&trip.seq===3){
   s.dispatch.controls.paused=true;
   await assert.rejects(go(trip.seq,proof.route));
   s.dispatch.controls.paused=false;
   assert.deepEqual((await status(proof.route)).pose,trip.pose);
  }
  if(trip.seq>proof.path.length+12)throw Error('route did not advance');
 }
 assert.ok(trip.arrived);
 const car=await s.title(),at=car.vehicleParking;
 assert.equal(car.vehicleInstanceId,s.car.vehicleInstanceId);
 assert.equal(car.plate,s.car.plate);
 assert.equal(at.status,'parked');assert.equal(at.key,proof.destination);
 assert.deepEqual(at.pose,proof.path.at(-1));
 const h=await db.prepare("SELECT h.x,h.y,h.last_request,r.kind FROM world63_formal_motion_heads h JOIN world63_formal_motion_receipts r ON r.request_id=h.last_request WHERE h.subject_kind='generated-npc'").first();
 assert.deepEqual([h.x,h.y,h.last_request,h.kind],[...at.footHead.position,at.footHead.receiptId,'verified-arrival-anchor']);
 assert.equal((await db.prepare('SELECT count(*) n FROM world63_family_vehicle_live_v1').first()).n,0);
 const before=await f.read(db);
 assert.equal((await go(trip.seq,proof.route)).replayed,true);
 assert.deepEqual(await f.read(db),before);
 assert.deepEqual([before.deposit,before.dealer,before.treasury],[s.before.deposit,s.before.dealer,s.before.treasury]);
 return trip.seq;
}

async function commute(s,t){
 const route=await leave(s);
 const toParking=await travel(s,route,{interrupt:true});
 const workplace=await s.workplace(),q=await s.pin();
 const until=q.worldMs+86400000,tariff=testTariff(until);
 await recordFamilyRight(s.db,q,{...q,op:'issue',prior:'at-work',evidence:'office-bay',verified:true,
  city:0,model:1,pose:workplace.path.at(-1),monthlyCost:30,tariff,until},familyParkingOffice);
 await assert.rejects(s.approve(workplace),/停车权/);
 const paid=bindFamilySource('parkingPayment',async(env,scope,receipt)=>{
  assert.equal(scope.cid,q.cid);assert.equal(receipt,'approve-work-parking');
  return {...scope,verified:true,receipt,consent:true,budgetApproved:true,protectedReserve:5000,
   evidence:'office-bay',bill:tariff.bill,payee:tariff.payee,amount:tariff.amount};
 },familyParkingPaymentOffice);
 const service=createFamilyService({manifestId:'test',channels:[paid],step:s.dispatch.step},familyServiceAuthority);
 const pay=()=>service.apply(s.env,{kind:'parkingPayment',ordinal:q.ordinal,receipt:'approve-work-parking'});
 assert.equal((await pay()).status,'recorded');
 assert.equal((await pay()).status,'replayed');
 const funded=await s.f.read(s.db);
 assert.deepEqual([funded.deposit,funded.treasury,funded.dealer],
  [s.before.deposit-tariff.amount,s.before.treasury+tariff.amount,s.before.dealer]);
 const next=await s.plan(workplace.path,'to-work','work');
 await assert.rejects(s.approve({...next,activity:{...next.activity,assignmentId:'other'}}));
 await s.approve(next);
 const departed=await s.go(-1,next.route);
 assert.equal(departed.seq,0);
 const toWork=await travel({...s,before:funded},next);
 const {db}=s;
 assert.equal((await db.prepare("SELECT count(*) n FROM society_receipts WHERE command IN ('npc-vehicle-depart','npc-vehicle-park') AND delta=0").first()).n,4);
 assert.equal((await db.prepare('SELECT count(*) n FROM world63_family_vehicle_ends_v1').first()).n,2);
 assert.deepEqual((await db.prepare('PRAGMA foreign_key_check').all()).results,[]);
 t.diagnostic(JSON.stringify({toParking,toWork,workBayPayment:tariff.amount,exits:2,sameVehicle:true,syntheticPlayers:0}));
}
if(national)test('actual route from purchase through parking, reload at the door, depart again for the registered job',async t=>{
 await commute(await npcRoadFixture(t),t);
});

if(national&&process.env.MINIFLARE_MODULE)test('Workerd D1 follows both registered journeys and original verified exit heads',async t=>{
 const {Miniflare}=await import(pathToFileURL(process.env.MINIFLARE_MODULE));
 const {initializeFamilyD1}=await import('../../tools/world63-family-mobility-d1-fixture.mjs');
 const mf=new Miniflare({host:'127.0.0.1',port:0,telemetry:{enabled:false},compatibilityDate:'2025-04-01',
  modules:true,script:'export default {fetch(){return new Response(null,{status:404})}}',d1Persist:false,d1Databases:{DB:'road'}});
 t.after(()=>mf.dispose());
 const f=await npcFixture(t,{install:false}),db=await mf.getD1Database('DB');
 await initializeFamilyD1(db,f.e);await f.migrate(db);
 await commute(await npcRoadFixture(t,f,db),t);
});

if(national)test('the national dispatcher advances one real moving body, duplicate and conflicting requests cannot jump',async t=>{
 const {createFamilyTraffic,familyTrafficAuthority}=await import('./world63-family-mobility-traffic.mjs');
 const s=await npcRoadFixture(t),plan=await s.plan();
 await s.approve(plan);
 const {jobs,step}=s.dispatch;
 assert.equal((await jobs())[0].kind,'drive');
 const out=await Promise.all([step('drive'),step('drive',0)]);
 assert.deepEqual(out.map(o=>o.status).sort(),['driving','idle']);
 const p=await s.pin(),{x,y}=s.car.vehicleParking.pose;
 const reader=createFamilyTraffic({map:p.map,regionalCellsForRect:()=>[{cellKey:'local'}]},familyTrafficAuthority);
 const read=()=>reader(s.env,{...p,rect:[x-250,y-250,x+250,y+250],nowMs:Date.now()});
 const view=await read();
 assert.ok(view.ok,view.reason);
 assert.equal(view.complete,false);assert.equal(view.authorizesMovement,false);
 assert.equal(view.payload.sweptBodies.length,1);
 const entity=view.payload.sweptBodies[0];
 assert.equal(entity.x,x);assert.equal(entity.y,y);
 for(const v of [s.f.principal,s.car.vehicleInstanceId,s.car.plate])assert.ok(!JSON.stringify(view).includes(v));
 await assert.rejects(s.go(100));
 await lapse(180);
 assert.equal((await step('drive',0)).status,'driving');
 const next=await read();
 assert.equal(next.payload.sweptBodies[0].id,entity.id);
 assert.notEqual(next.payload.sweptBodies[0].receiptId,entity.receiptId);
 await lapse(140);
 const sample=await Promise.all([s.go(1),s.go(1)]);
 assert.equal(sample.filter(v=>v.replayed).length,1);
 assert.ok(sample.every(v=>v.seq===2&&v.leg===2));
 const observed=await familyFleetSnapshot(s.db,['observer'],[],()=>({spaces:[{pose:s.car.vehicleParking.pose}]}));
 const now=await s.status();
 assert.deepEqual(observed.state.people[s.f.principal].caravan.vehicleParking.pose,now.pose);
 assert.notEqual(now.pose.x,s.car.vehicleParking.pose.x);
 assert.deepEqual((await s.title()).vehicleParking.pose,s.car.vehicleParking.pose);
 const prior=(await s.f.read()).version;
 const sql="INSERT INTO society_receipts VALUES(?,?,'npc-vehicle-park',0,?,?)";
 assert.throws(()=>s.f.e.db.prepare(sql).run(s.f.principal,'phantom',prior+1,p.worldMs),/npc_road_unverified/);
 assert.equal((await s.f.read()).version,prior);
});
if(national)test('reject a planned jump and roll back a late failure without releasing the original bay',async t=>{
 const s=await npcRoadFixture(t),plan=await s.plan();
 const invalid={...plan,path:plan.path.slice(-1),route:'invalid'};
 await s.approve(invalid);
 await assert.rejects(s.go(-1,'invalid'),/单步|方向|转向/);
 await cancelNpcRoute(s.env,'test',{route:'invalid',evidence:'bad-path'},familyRouteOffice);
 assert.deepEqual(await s.dispatch.jobs(),[]);
 await assert.rejects(s.go(-1,'invalid'));
 assert.deepEqual(await s.f.read(),s.before);
 await s.approve(plan);
 const db=s.f.e.db;
 db.exec("CREATE TRIGGER stop_live BEFORE INSERT ON world63_family_vehicle_live_v1 BEGIN SELECT RAISE(ABORT,'late');END");
 await assert.rejects(s.go(-1),/late/);
 assert.deepEqual(await s.f.read(),s.before);
 assert.equal(db.prepare('SELECT count(*) n FROM world63_family_npc_crossings_v1').get().n,0);
 db.exec('DROP TRIGGER stop_live');
 await s.go(-1);
 const row=await s.title();
 assert.equal(row.vehicleParking.status,'driving');
});
