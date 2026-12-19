import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import test from 'node:test';
import {createIsolatedLineageHomeFixture} from './isolated-lineage-home-transaction.mjs';
import {guest} from '../development/society/preview.mjs';
import {create,act,quote} from '../development/society/model.mjs';
import {readState,writeState} from '../development/society/storage.mjs';
import {world63VisualReturnScope} from '../development/society/world63-visual-return.mjs';
import {planIsolatedNewCarDelivery,linkIsolatedNewCarDelivery} from '../development/society/world63-trial-new-car-delivery.mjs';
import {readRecordedParking} from '../development/society/world63-parking-read.mjs';
import {isolatedParkingInstanceKey} from '../development/society/world63-parking-instance-key.mjs';
import {region,simulate} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {streetStops} from '../site/city2d-geometry.js';
import {activeDepotTitle} from '../site/city2d-depot-title.js';
import {fleet,quoteCar,parseFleetPlate} from '../site/city2d-fleet.js';
import {wards} from '../site/city2d-atlas.js';
import {shiftMs} from '../site/city2d-jobs.js';
import {national} from '../site/city2d-grid.js';

async function setup(t){
 const now=120*shiftMs, fixture=createIsolatedLineageHomeFixture(now,{parkedCar:true}),{env}=fixture;
 const sql=env.XILE_DB,db=env.db;t.after(()=>db.close());
 const buyer=await guest(db,500000),stranger=await guest(db,500000);
 const epoch={request_id:'national-initial-world.formal.v2',world_ms:now};
 const state=create(now),unit=wards.findIndex(x=>x.city===0);
 const parkingWorld=region(simulate(0));
 parkingWorld.at(...streetStops.home.slice(0,2)).stops=streetStops;expand(parkingWorld,0,()=>{});
 const carModel=fleet.findIndex(v=>v[4]==='sedan'),city=0,price=quoteCar(carModel).total;
 const oldCid='registered-driver-old',newCid='reserved-new-role',event='historical-driver-event';
 const receipt=(actor,id,command,delta,version)=>sql.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)')
  .bind(actor,id,typeof command==='string'?command:JSON.stringify(command),delta,version,now);
 const leaseCmd={type:'lease',unit};const rent=act(state,buyer.id,leaseCmd);
 assert.equal(rent,-60);const role=state.people[buyer.id];Object.assign(role,{cid:oldCid,generation:2});
 db.prepare('INSERT INTO society_world VALUES(1,1,?)').run(JSON.stringify(state));
 await sql.batch([receipt('',epoch.request_id,'initial-national-world',0,2),...writeState(sql,state,2)]);
 let version=2;
 const step=async (cmd,id,branch=null)=>{
  const stamp=version+1,delta=act(state,buyer.id,cmd);
  const extras=branch?[branch(stamp)]:[];
  assert.ok(extras.every(Boolean));
  await sql.batch([receipt(buyer.id,id,cmd,delta,stamp),...extras,...writeState(sql,state,stamp)]);
  version=stamp;return delta
 };
 await sql.batch([receipt(buyer.id,'rent-setup',leaseCmd,rent,++version),...writeState(sql,state,version)]);
 const goods=quote(state.firms[6]);
 assert.equal(await step({type:'shop',firm:6,price:goods},'original-food-order'),-goods);
 db.exec(`CREATE TABLE world63_parked_pose_fixture(
 actor TEXT NOT NULL,scope TEXT NOT NULL,title_key TEXT NOT NULL,x INTEGER NOT NULL,y INTEGER NOT NULL,heading REAL NOT NULL,
 record_version INTEGER NOT NULL,world_ms INTEGER NOT NULL,epoch_key TEXT NOT NULL,bay_key TEXT NOT NULL,
 occupied INTEGER NOT NULL CHECK(occupied IN(0,1)),PRIMARY KEY(actor,scope,title_key,bay_key));
 CREATE UNIQUE INDEX fixture_one_parked ON world63_parked_pose_fixture(epoch_key,bay_key) WHERE occupied=1;`);
 const purchase={type:'registerCar',model:carModel,city,price};
 const plan=await planIsolatedNewCarDelivery({SOCIETY:'sandbox',SOCIETY_NEW_CAR_DELIVERY:'isolated',
  ISOLATED_NEW_CAR_DEPOT_WORLD:parkingWorld},sql,buyer.id,role,purchase);
 assert.ok(plan?.ok);
 assert.equal(await step(purchase,'original-vehicle-invoice',v=>linkIsolatedNewCarDelivery(sql,plan,role,v,now)),-price);
 const title=activeDepotTitle({me:role,now},()=>true),oldKey=isolatedParkingInstanceKey(role,title);
 const oldScope=await world63VisualReturnScope(sql,buyer.id,role,epoch),bounds={clock:{worldMs:now},requireVehicleInstance:true};
 assert.ok(title?.plate&&role.caravan.vehicleInstanceId);assert.equal(parseFleetPlate(title.plate).city,city);
 assert.deepEqual((await readRecordedParking(sql,{...bounds,user:buyer.id,me:role,scope:oldScope,version})).pose,
  {x:plan.bay.x,y:plan.bay.y,heading:plan.bay.heading});
 // Existing synthetic historical lineage evidence. No new layout acceptance,
 // crossing test, physical car movement or live terminal event is run here.
 const l=role.lease;
 role.leasedHomeBuild={revision:1,diff:{floor:1},leaseKey:createHash('sha256')
  .update(JSON.stringify([buyer.id,oldCid,2,epoch.request_id,now,l.unit,l.until])).digest('hex')};
 role.deceased=true;role.lifeStatus='deceased';role.health=0;
 await sql.batch(writeState(sql,state,++version));
 db.prepare('INSERT INTO fixture_lineage VALUES(?,?,?,?,?,?,?,?,?,?)').run(event,buyer.id,fixture.world,epoch.request_id,now,now,oldCid,2,JSON.stringify(l),newCid);
 const readTable=name=>db.prepare('SELECT * FROM '+name+' ORDER BY rowid').all();
 const originalTitle=structuredClone(role.caravan),originalBag=structuredClone(role.bag);
 const oldParking=readTable('world63_parked_pose_fixture');
 const request=who=>new Request(fixture.endpoint,{method:'POST',headers:{Cookie:'__Host-xile_session='+who.token},
  body:JSON.stringify({event,nextCid:newCid,world:fixture.world})});
 const submit=who=>fixture.apply(request(who??buyer));
 const snapshot=()=>Object.fromEntries(['society_world','society_entities','society_receipts','world63_parked_pose_fixture']
  .map(n=>[n,readTable(n)]));
 const edit=async fn=>{
  const r=await readState(sql);fn(r.state.people[buyer.id],r.state);
  await sql.batch(writeState(sql,r.state,r.version+1,r.previous));
 };
 return {fixture,sql,db,buyer,stranger,epoch,bounds,plan,oldKey,oldScope,oldParking,submit,snapshot,edit};
}

(national?test:test.skip)('one existing legal bay is rebound to the same vehicle and same UID without moving the car',async t=>{
 const q=await setup(t),before=q.snapshot(),racing=await Promise.all([q.submit(),q.submit()]);
 assert.equal(racing.filter(x=>x.status===201).length,1);
 assert.ok(racing.every(x=>[201,200,409].includes(x.status)));
 const after=q.snapshot(),p=after.world63_parked_pose_fixture;
 assert.equal(p.length,1);
 const world=await readState(q.sql),me=world.state.people[q.buyer.id],scope=await world63VisualReturnScope(q.sql,q.buyer.id,me,q.epoch);
 const title=activeDepotTitle({me,now:q.epoch.world_ms},()=>true),key=isolatedParkingInstanceKey(me,title);
 assert.notEqual(scope,q.oldScope);assert.notEqual(key,q.oldKey);
 assert.deepEqual(p.map(x=>({...x})),[{...q.oldParking[0],scope,title_key:key}]);
 const boundary={...q.bounds,user:q.buyer.id,me,scope,version:world.version};
 const next=await readRecordedParking(q.sql,boundary);
 assert.deepEqual(next.pose,{x:q.plan.bay.x,y:q.plan.bay.y,heading:q.plan.bay.heading});
 assert.equal((await readRecordedParking(q.sql,{...boundary,scope:q.oldScope})).pose,null);
 assert.equal((await readRecordedParking(q.sql,{...boundary,user:q.stranger.id})).pose,null);
 assert.equal(after.society_receipts.length,before.society_receipts.length+1);
 const record=after.society_receipts.find(x=>x.request_id.startsWith('isolated-lineage-home:'));
 assert.equal(record.delta,0);
 assert.equal(JSON.parse(record.command).vehicleInstanceId,me.caravan.vehicleInstanceId);
 assert.equal((await q.submit()).status,200);
 assert.deepEqual(q.snapshot(),after);
});

(national?test:test.skip)('expired, sold, retired or conflicting bay and wrong original order never grant a new parked scope',async t=>{
 const checks=[
  ['foreign account',async q=>{},q=>q.submit(q.stranger),403],
  ['expired registration',q=>q.edit(p=>{p.caravan.insuredUntil=q.epoch.world_ms})],
  ['sold title',q=>q.edit(p=>{delete p.caravan})],
  ['wrong bay',q=>q.db.exec('UPDATE world63_parked_pose_fixture SET x=x+1')],
  ['retired bay',q=>q.db.exec('UPDATE world63_parked_pose_fixture SET occupied=0')],
  ['wrong original purchase',q=>q.db.exec("UPDATE society_receipts SET command='{}' WHERE request_id='original-vehicle-invoice'")],
  ['conflicting scope row',async q=>{
   const r=await readState(q.sql),prior=r.state.people[q.buyer.id],next={...prior,cid:'reserved-new-role',generation:3};
   const scope=await world63VisualReturnScope(q.sql,q.buyer.id,next,q.epoch);
   const title=activeDepotTitle({me:next,now:q.epoch.world_ms},()=>true),key=isolatedParkingInstanceKey(next,title);
   q.db.prepare(`INSERT INTO world63_parked_pose_fixture
       SELECT actor,?, ?,x,y,heading,record_version,world_ms,epoch_key,bay_key,0 FROM world63_parked_pose_fixture`).run(scope,key);
  }],
  ['same UUID already occupying another bay',q=>q.db.exec(`INSERT INTO world63_parked_pose_fixture
    SELECT actor,scope,title_key,x,y,heading,record_version,world_ms,epoch_key,'unverified-duplicate',1
    FROM world63_parked_pose_fixture`)],
 ];
 for(const [name,tamper,run,status] of checks)await t.test(name,async branch=>{
  const q=await setup(branch);await tamper(q);const before=q.snapshot();
  assert.equal((await (run??(q=>q.submit()))(q)).status,status??409);
  assert.deepEqual(q.snapshot(),before);
 });
});

(national?test:test.skip)('either a skipped bay update or a later world-write failure rolls back the entire handoff',async t=>{
 for(const [label,trigger] of [
  ['stale at update',`CREATE TRIGGER skip_handoff BEFORE UPDATE ON world63_parked_pose_fixture
   BEGIN SELECT RAISE(IGNORE); END;`],
  ['DB fault after bay update and receipt',`CREATE TRIGGER skip_handoff BEFORE INSERT ON society_entities
   WHEN NEW.kind='people' AND json_extract(NEW.body,'$.generation')=3 BEGIN SELECT RAISE(ABORT,'fixture'); END;`]
 ])await t.test(label,async branch=>{
  const q=await setup(branch),before=q.snapshot();q.db.exec(trigger);
  assert.equal((await q.submit()).status,503);
  assert.deepEqual(q.snapshot(),before);
  q.db.exec('DROP TRIGGER skip_handoff');assert.equal((await q.submit()).status,201);
 });
});
