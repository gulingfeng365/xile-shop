import assert from 'node:assert/strict';
import test from 'node:test';
import {createIsolatedLineageHomeFixture} from './isolated-lineage-home-transaction.mjs';
import {guest} from '../development/society/preview.mjs';
import {world63OwnerEntry} from '../development/society/world63-owner-entry.mjs';
import {world63CutoverRouter} from '../development/society/world63-cutover-router.mjs';
import {create,act} from '../development/society/model.mjs';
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
 const buyer=await guest(db,500000);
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
 const title=activeDepotTitle({me:role,now},()=>true);
 const oldScope=await world63VisualReturnScope(sql,buyer.id,role,epoch),bounds={clock:{worldMs:now},requireVehicleInstance:true};
 assert.ok(title?.plate&&role.caravan.vehicleInstanceId);assert.equal(parseFleetPlate(title.plate).city,city);
 assert.deepEqual((await readRecordedParking(sql,{...bounds,user:buyer.id,me:role,scope:oldScope,version})).pose,
  {x:plan.bay.x,y:plan.bay.y,heading:plan.bay.heading});
 // Commit a real prior decoration on the original official-shaped apartment API.
 const origin='https://isolated-lineage.invalid',url=origin+'/api/world/world63/home-build';
 const home=(cmd)=>world63CutoverRouter(world63OwnerEntry({})).fetch(new Request(url,{
  method:cmd?'POST':'GET',headers:{Origin:origin,'X-Xile-Map-Mode':'national-63',
   Cookie:'__Host-xile_session='+buyer.token,'Content-Type':'application/json'},
  ...(cmd?{body:JSON.stringify(cmd)}:{})
 }),env);
 const open=await home();assert.equal(open.status,200);
 const prior=await open.json();
 const savedResp=await home({eventId:'paid-home-original',layoutScope:prior.layoutScope,revision:prior.revision,
  plan:{...prior.plan,floor:1}});
 assert.equal(savedResp.status,200,await savedResp.clone().text());
 const saved=await savedResp.json();
 assert.equal(saved.revision,prior.revision+1);
 const r=await readState(sql),p=r.state.people[buyer.id],l=p.lease;
 // Seed a confirmed historical synthetic event; no simulation of death.
 p.deceased=true;p.lifeStatus='deceased';p.health=0;
 await sql.batch(writeState(sql,r.state,r.version+1,r.previous));
 db.prepare('INSERT INTO fixture_lineage VALUES(?,?,?,?,?,?,?,?,?,?)').run(
  event,buyer.id,fixture.world,epoch.request_id,now,now,oldCid,2,JSON.stringify(l),newCid);
 const readTable=name=>db.prepare('SELECT * FROM '+name+' ORDER BY rowid').all();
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
 return {sql,db,buyer,epoch,bounds,plan,oldScope,oldParking,submit,snapshot,edit,home,saved};
}


(national?test:test.skip)('one lineage commits real previous home and old garage together; either failure rolls back both',async t=>{
 const q=await setup(t);
 const initial=await readState(q.sql),old=initial.state.people[q.buyer.id];
 assert.equal(old.leasedHomeBuild.revision,q.saved.revision);
 assert.equal((await q.home()).status,403);
 // A malformed historical layout must fail closed even though garage is good.
 await q.edit(p=>{p.leasedHomeBuild.leaseKey='invalid-layout-proof'});
 const invalid=q.snapshot(),reject=await q.submit();
 assert.equal(reject.status,409);assert.equal((await reject.json()).code,'layout-proof');
 assert.deepEqual(q.snapshot(),invalid);
 await q.edit(p=>{p.leasedHomeBuild.leaseKey=old.leasedHomeBuild.leaseKey});
 const stable=q.snapshot(),v=(await readState(q.sql)).version;

 // Storage faults at opposite sides of the one batch: old garage anchor
 // cannot be updated; later the entity row containing the home cannot commit.
 for(const trigger of [
  `CREATE TRIGGER combined_fault BEFORE UPDATE ON world63_parked_pose_fixture
    BEGIN SELECT RAISE(ABORT,'fixture-parking-write'); END;`,
  `CREATE TRIGGER combined_fault BEFORE INSERT ON society_entities
    WHEN NEW.kind='people' AND json_extract(NEW.body,'$.generation')=3
    AND json_extract(NEW.body,'$.leasedHomeBuild.revision') IS NOT NULL
    BEGIN SELECT RAISE(ABORT,'fixture-home-write'); END;`
 ]){
  q.db.exec(trigger);
  assert.equal((await q.submit()).status,503);
  assert.deepEqual(q.snapshot(),stable);
  const f=await readState(q.sql),person=f.state.people[q.buyer.id];
  assert.equal(f.version,v);
  assert.equal(person.cid,old.cid);assert.equal(person.generation,old.generation);
  assert.deepEqual(person.leasedHomeBuild,old.leasedHomeBuild);
  assert.equal((await q.home()).status,403);
  q.db.exec('DROP TRIGGER combined_fault');
 }
 assert.equal((await q.submit()).status,201);
 const committed=await readState(q.sql),next=committed.state.people[q.buyer.id],after=q.snapshot();
 assert.equal(committed.version,v+1);assert.equal(next.generation,old.generation+1);assert.notEqual(next.cid,old.cid);
 assert.deepEqual(next.lease,old.lease);
 assert.equal(next.leasedHomeBuild.revision,old.leasedHomeBuild.revision);
 assert.deepEqual(next.leasedHomeBuild.diff,old.leasedHomeBuild.diff);
 assert.notEqual(next.leasedHomeBuild.leaseKey,old.leasedHomeBuild.leaseKey);
 const home=await q.home();assert.equal(home.status,200);
 const reopened=await home.json();
 assert.notEqual(reopened.layoutScope,q.saved.layoutScope);
 assert.deepEqual({...reopened,layoutScope:q.saved.layoutScope},q.saved);
 const scope=await world63VisualReturnScope(q.sql,q.buyer.id,next,q.epoch),title=activeDepotTitle({me:next,now:q.epoch.world_ms},()=>true);
 const read=await readRecordedParking(q.sql,{...q.bounds,user:q.buyer.id,scope,me:next,version:committed.version});
 assert.deepEqual(read.pose,{x:q.plan.bay.x,y:q.plan.bay.y,heading:q.plan.bay.heading});
 assert.deepEqual(after.world63_parked_pose_fixture.map(r=>({...r})),
  [{...q.oldParking[0],scope,title_key:isolatedParkingInstanceKey(next,title)}]);
 const receipts=after.society_receipts.filter(x=>x.request_id.startsWith('isolated-lineage-home:'));
 assert.equal(receipts.length,1);assert.equal(receipts[0].actor,q.buyer.id);
 assert.equal(receipts[0].version,committed.version);assert.equal(receipts[0].delta,0);
 assert.equal((await q.submit()).status,200);assert.deepEqual(q.snapshot(),after);
});
