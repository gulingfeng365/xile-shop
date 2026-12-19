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

(national?test:test.skip)('paid title, wallet and bag survive one native lineage; old bay remains uniquely held but new scope may not reuse it',async t=>{
 const now=120*shiftMs, fixture=createIsolatedLineageHomeFixture(now),{env}=fixture;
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
 const originalMoney=readTable('bank_accounts'),oldParking=readTable('world63_parked_pose_fixture');
 const originals=db.prepare('SELECT * FROM society_receipts WHERE actor=? AND delta!=0 ORDER BY version').all(buyer.id);
 assert.equal(originalMoney.find(row=>row.user_id===buyer.id).deposit,500000-60-goods-price);
 assert.equal(originalBag[6],1);
 const request=who=>new Request(fixture.endpoint,{method:'POST',headers:{Cookie:'__Host-xile_session='+who.token},
  body:JSON.stringify({event,nextCid:newCid,world:fixture.world})});
 assert.equal((await fixture.apply(request(stranger))).status,403);
 assert.equal((await fixture.apply(request(buyer))).status,201);
 assert.equal((await fixture.apply(request(buyer))).status,200);
 const r=await readState(sql),me=r.state.people[buyer.id];
 assert.equal(r.version,version+1);assert.equal(me.cid,newCid);assert.equal(me.generation,3);
 assert.deepEqual(me.caravan,originalTitle);assert.deepEqual(me.bag,originalBag);
 assert.deepEqual(readTable('bank_accounts'),originalMoney);assert.deepEqual(readTable('world63_parked_pose_fixture'),oldParking);
 assert.deepEqual(db.prepare('SELECT * FROM society_receipts WHERE actor=? AND delta!=0 ORDER BY version').all(buyer.id),originals);
 assert.equal(readTable('society_receipts').filter(x=>x.request_id.startsWith('isolated-lineage-home:')).length,1);
 assert.equal(Object.values(r.state.people).filter(p=>p.caravan?.vehicleInstanceId===originalTitle.vehicleInstanceId).length,1);
 const after=activeDepotTitle({me,now},()=>true),newScope=await world63VisualReturnScope(sql,buyer.id,me,epoch);
 assert.deepEqual(after,title);assert.notEqual(newScope,oldScope);assert.notEqual(isolatedParkingInstanceKey(me,after),oldKey);
 for(const [user,scope] of [[buyer.id,newScope],[buyer.id,oldScope],[stranger.id,newScope]]){
  const read=await readRecordedParking(sql,{...bounds,user,me,scope,version:r.version});
  assert.ok(read);assert.equal(read.pose,null,'do not revive a bay from an old role scope');
 }
 assert.equal(oldParking.length,1);assert.equal(oldParking[0].bay_key,plan.bay.key);
});
