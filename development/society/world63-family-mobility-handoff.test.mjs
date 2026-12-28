import test from 'node:test';
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {national} from '../../site/city2d-grid.js';
import {quoteCar} from '../../site/city2d-fleet.js';
import {createFamilyHandoff,familyHandoffAuthority} from './world63-family-mobility-handoff.mjs';
import {coupled,handoffScene} from './world63-family-mobility-handoff-fixture.mjs';

test('incomplete or unauthorized services expose no handoff',()=>{
 assert.equal(createFamilyHandoff({}),null);
 assert.equal(createFamilyHandoff({drive:{},readAssignment:async()=>null},familyHandoffAuthority),null);
 if(process.env.FAMILY_MOBILITY_INTEGRATION==='1')assert.ok(coupled);
});

async function startTest(t){
 const a=await handoffScene();t.after(a.close);return a;
}
if(national&&coupled)test('an action belongs to the signed viewer, member, title and current permission only',async t=>{
 const a=await startTest(t);
 assert.equal((await a.use(0)).status,404);
 const car=await a.buy();
 const first=await a.view(0),op={actionRef:first.actions.grant};
 assert.equal(first.phase,'available');
 assert.equal(first.labels.memberLabel,'已选家庭成员乙');
 assert.equal(first.labels.purposeLabel,'上学');
 const changed=a.route.schoolStop({...a.s.head(),uid:a.driver});
 changed.pose={...changed.pose,x:changed.pose.x+1};
 a.change({intent:changed});
 assert.equal((await a.use(0,op)).status,409);
 a.change({});
 const {actions}=await a.view(1);
 assert.deepEqual(actions,{});
 assert.equal((await a.use(2,op)).status,401);
 assert.equal((await a.use(1,op)).status,409);
 assert.equal((await a.use(0,op,{origin:'https://other.invalid'})).status,403);
 assert.equal((await a.use(0,{quoteRef:op.actionRef})).status,400);
 for(const key of ['uid','cid','xyz','plate','expires','grant','action','ownerOrdinal','worldMs'])
  assert.equal((await a.use(0,{...op,[key]:1})).status,400);
 for(const change of [{verified:false},{canUse:false},{classification:'enterprise'},{vehicleInstanceId:crypto.randomUUID()},
   {uid:a.driver},{driverOrdinal:4},{generation:99},{worldVersion:0},{ownerOrdinal:2}]){
  a.change(change);assert.equal((await a.use(0,op)).status,404);
 }
 for(const change of [{licence:null},{driverOrdinal:3},{expires:0},{selectionId:'changed'},{activityRef:'changed'},
   {memberLabel:'另一成员'}]){
  a.change(change);assert.equal((await a.use(0,op)).status,409);
 }
 a.change({});
 assert.equal((await a.use(0,op)).status,200);
 assert.equal((await a.use(0,op)).status,409);
 assert.equal((await a.view(1)).phase,'offered');
 assert.equal((await a.use(1,{actionRef:(await a.view(1)).actions.preparePickup})).status,409);
 await a.send(0,'revoke');
 assert.equal((await a.view(1)).phase,'unavailable');
 assert.deepEqual(await a.title(),car);
 assert.equal(await a.title(a.driver),null);
 assert.equal(a.s.db.prepare('SELECT count(*) n FROM world63_family_vehicle_keys_v1').get().n,1);
 assert.equal(a.s.db.prepare('SELECT count(*) n FROM world63_family_vehicle_live_v1').get().n,0);
});

async function journey(a,path,destination){
 await a.depart();
 const first=await a.view(1);
 assert.equal(first.drive.sequence,0);
 assert.equal((await a.view(0)).drive,null);
 let actionRef=first.actions.sample;
 const initial=actionRef;
 for(const [i,pose] of path.entries()){
  if(i&&i%50===0)await a.tick();
  await a.position(pose);
  const posted=await a.use(1,{actionRef});
  assert.equal(posted.status,200,'motion sample '+i);
  const saved=await posted.json();
  assert.equal(saved.sequence,i+1);
  actionRef=saved.next;
  if(i===36&&destination===a.route.start){
   const narrow=await a.view(1);
   assert.deepEqual([narrow.drive.pose.x,narrow.drive.pose.y],[pose.x,pose.y]);
   assert.ok(Math.abs(Math.sin(narrow.drive.pose.angle-pose.angle))<1e-8);
   assert.equal(narrow.drive.sequence,i+1);assert.equal(narrow.actions.park,undefined);
   assert.equal(narrow.actions.sample,actionRef);
  }
  if(i===2){
   assert.equal((await a.use(1,{actionRef:initial})).status,409);
   assert.equal((await a.use(0,{actionRef})).status,409);
   const again=await a.view(1);
   assert.equal(again.actions.sample,actionRef);
   assert.deepEqual(again.drive.pose,pose);
  }
 }
 await a.position(destination,true);
 const last=await a.use(1,{actionRef});
 assert.equal(last.status,200);
 const stopped=await a.view(1);
 assert.deepEqual(stopped.drive.pose,destination);
 await a.send(1,'park');
 const parked=await a.view(1);
 assert.equal(parked.drive,null);assert.ok(parked.walk.atDoor);
 assert.equal((await a.view(0)).walk,null);
 assert.equal((await a.use(1,{actionRef:stopped.actions.park})).status,409);
}

if(national&&coupled)test('signed checkout → shared dealer departure → approved street bay → same car to real job',async t=>{
 const a=await startTest(t);
 const car=await a.buy();
 const {start,end,returnSamples,commuteSamples}=a.route;
 const same=async(point,kind)=>{
  const restored=await a.title();
  assert.equal(restored.vehicleInstanceId,car.vehicleInstanceId);assert.equal(restored.plate,car.plate);
  assert.deepEqual(restored.vehicleParking.pose,point);
  assert.equal(restored.vehicleParking.kind,kind);assert.equal(restored.vehicleParking.status,'parked');
  assert.equal(await a.title(a.driver),null);assert.equal(a.s.count(),1);
  assert.equal(a.s.balance(),500000-quoteCar(1).total);
  assert.equal(a.s.balance(1),500000);
  const {summary}=await (await a.s.req()).json();
  assert.deepEqual([summary.registered,summary.parked,summary.mapVehicles],[1,1,null]);
 };
 await same(end,'depot');
 const outbound=returnSamples(),inbound=commuteSamples();
 await journey(a,outbound,start);
 await same(start,'marked-street');
 a.commute();
 await journey(a,inbound,end);
 await same(end,'depot');
 const rows=a.s.db.prepare('SELECT vehicle_id,details FROM world63_family_vehicle_ends_v1 ORDER BY rowid').all();
 assert.equal(rows.length,2);
 assert.ok(rows.every(r=>r.vehicle_id===car.vehicleInstanceId));
 const [one,two]=rows.map(r=>JSON.parse(r.details));
 assert.equal(one.arrived,true);assert.equal(two.arrived,true);
 assert.equal(one.from,two.to);assert.equal(one.to,two.from);
 assert.equal(one.purpose,'school');assert.equal(two.purpose,'work');
 assert.equal(two.target.firm,8);
 assert.equal(a.s.db.prepare('SELECT count(*) n FROM world63_family_vehicle_live_v1').get().n,0);
 t.diagnostic(JSON.stringify({checkout:1,ownerTitles:1,borrowerTitles:0,toStreet:outbound.length,toWork:inbound.length,
  sameVehicle:true,employer:two.target.site}));
});

if(national&&coupled&&process.env.MINIFLARE_MODULE)test('two signed Workerd D1 sessions keep the purchased vehicle, bank and live driver exclusive',async t=>{
 const {Miniflare}=await import(pathToFileURL(process.env.MINIFLARE_MODULE));
 const {initializeFamilyD1}=await import(process.env.FAMILY_D1_FIXTURE?pathToFileURL(process.env.FAMILY_D1_FIXTURE):
   '../../tools/world63-family-mobility-d1-fixture.mjs');
 const mf=new Miniflare({host:'127.0.0.1',port:0,telemetry:{enabled:false},compatibilityDate:'2025-04-01',
  modules:true,script:'export default {fetch(){return new Response(null,{status:404})}}',
  d1Persist:false,d1Databases:{DB:'family-use'}});
 t.after(()=>mf.dispose());
 const a=await startTest(t),db=await mf.getD1Database('DB');
 await a.workerd(db,initializeFamilyD1);
 const car=await a.buy();
 await a.send(0,'grant');
 const prepare=(await a.view(1)).actions.preparePickup;
 await a.standing();
 const time=Date.now(),reserved=await a.use(1,{actionRef:prepare});
 assert.equal(reserved.status,200,'prepare '+(Date.now()-time)+' ms');
 const depart=(await a.view(1)).actions.depart;
 await a.position(a.route.end);
 assert.equal((await a.use(1,{actionRef:depart})).status,200);
 const driving=await a.view(1);
 assert.deepEqual(driving.drive.pose,a.route.end);
 assert.equal((await a.view(0)).drive,null);
 const point=a.route.returnSamples()[0];
 await a.position(point);
 const actionRef=driving.actions.sample;
 const replies=await Promise.all([a.use(1,{actionRef}),a.use(1,{actionRef})]);
 assert.deepEqual(replies.map(r=>r.status).sort(),[200,409]);
 assert.deepEqual((await a.view(1)).drive,{pose:point,sequence:1});
 const row=await db.prepare(`SELECT l.vehicle_id id,l.seq,l.stage,
  (SELECT count(*) FROM world63_family_vehicle_checkout_v1) purchases,
  (SELECT count(*) FROM world63_family_vehicle_keys_v1) grants,
  (SELECT deposit FROM bank_accounts WHERE user_id=l.owner) ownerBalance,
  (SELECT deposit FROM bank_accounts WHERE user_id=l.driver) driverBalance
  FROM world63_family_vehicle_live_v1 l WHERE l.owner=? AND l.driver=?`).bind(a.owner,a.driver).first();
 assert.deepEqual(row,{id:car.vehicleInstanceId,seq:1,stage:'driving',purchases:1,grants:1,
  ownerBalance:500000-quoteCar(1).total,driverBalance:500000});
 assert.equal(await a.title(a.driver),null);
});

if(national&&coupled)test('a movement uses the two active participants, rejects a changed licence or a civil move without a world tick',async t=>{
 const a=await startTest(t),car=await a.buy();
 await a.depart();
 const op={actionRef:(await a.view(1)).actions.sample};
 await a.position(a.route.returnSamples()[0]);
 for(const change of [{licence:null},{activityRef:'other'},{vehicleInstanceId:crypto.randomUUID()}]){
  a.change(change);
  assert.ok([404,409].includes((await a.use(1,op)).status));
 }
 a.change({});
 const db=a.env.XILE_DB,original=db.prepare,statements=[];
 db.prepare=function(sql){statements.push(sql);return original.call(this,sql)};
 const posted=await a.use(1,op);
 db.prepare=original;
 assert.equal(posted.status,200);
 assert.ok(statements.some(s=>s.includes('UPDATE world63_family_vehicle_live_v1 SET detail=')));
 assert.ok(!statements.some(s=>s.includes('FROM roster')||s.includes('world63_c38_initial_household_receipt_v1')));
 const {next}=await posted.json();
 const before=a.s.head();
 const {testMembers}=await import('./world63-family-mobility-fixture.mjs');
 await a.s.event(testMembers[0],'household',{householdId:'separate'});
 assert.equal(before.worldVersion,a.s.head().worldVersion);
 await a.position(a.route.returnSamples()[1]);
 assert.equal((await a.use(1,{actionRef:next})).status,409);
 assert.equal(a.s.db.prepare('SELECT seq FROM world63_family_vehicle_live_v1').get().seq,1);
 assert.equal((await a.title()).vehicleInstanceId,car.vehicleInstanceId);
 assert.equal(a.s.count(),1);
});
