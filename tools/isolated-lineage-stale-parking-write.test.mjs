import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import test from 'node:test';
import {createIsolatedLineageHomeFixture} from './isolated-lineage-home-transaction.mjs';
import {guest} from '../development/society/preview.mjs';
import {create,act} from '../development/society/model.mjs';
import {readState,writeState} from '../development/society/storage.mjs';
import {world63VisualReturnScope} from '../development/society/world63-visual-return.mjs';
import {planIsolatedNewCarDelivery,linkIsolatedNewCarDelivery} from '../development/society/world63-trial-new-car-delivery.mjs';
import {readRecordedParking} from '../development/society/world63-parking-read.mjs';
import {isolatedParkingEnd} from '../development/society/world63-parking-evidence.mjs';
import {isolatedParkingInstanceKey} from '../development/society/world63-parking-instance-key.mjs';
import {region,simulate} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {streetStops} from '../site/city2d-geometry.js';
import {clearDriveHull,sweptDriveGround} from '../site/city2d-drive-ground.js';
import {roadVehicleFootprint,stationaryRoadOverlap} from '../site/city2d-traffic.js';
import {models} from '../site/city2d-vehicles.js';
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
 const title=activeDepotTitle({me:role,now},()=>true),oldKey=isolatedParkingInstanceKey(role,title);
 const oldScope=await world63VisualReturnScope(sql,buyer.id,role,epoch),bounds={clock:{worldMs:now},requireVehicleInstance:true};
 assert.ok(title?.plate&&role.caravan.vehicleInstanceId);assert.equal(parseFleetPlate(title.plate).city,city);
 assert.deepEqual((await readRecordedParking(sql,{...bounds,user:buyer.id,me:role,scope:oldScope,version})).pose,
  {x:plan.bay.x,y:plan.bay.y,heading:plan.bay.heading});
 // A persisted old paid home scope is a prerequisite to this lineage fixture;
 // it is not a housing test or a write through the home UI.
 const lease=role.lease;
 role.leasedHomeBuild={revision:1,diff:{floor:1},leaseKey:createHash('sha256')
  .update(JSON.stringify([buyer.id,oldCid,2,epoch.request_id,now,lease.unit,lease.until])).digest('hex')};
 await sql.batch(writeState(sql,state,++version));
 fixture.clock(now+2250);
 const historicalTerminal=async()=>{
  const r=await readState(sql),p=r.state.people[buyer.id];
  p.deceased=true;p.lifeStatus='deceased';p.health=0;
  await sql.batch(writeState(sql,r.state,r.version+1,r.previous));
  db.prepare('INSERT INTO fixture_lineage VALUES(?,?,?,?,?,?,?,?,?,?)').run(
   event,buyer.id,fixture.world,epoch.request_id,now,now+2250,oldCid,2,JSON.stringify(lease),newCid);
 };
 const readTable=name=>db.prepare('SELECT * FROM '+name+' ORDER BY rowid').all();
 const oldParking=readTable('world63_parked_pose_fixture');
 const request=who=>new Request(fixture.endpoint,{method:'POST',headers:{Cookie:'__Host-xile_session='+who.token},
  body:JSON.stringify({event,nextCid:newCid,world:fixture.world})});
 const submit=who=>fixture.apply(request(who??buyer));
 const snapshot=()=>Object.fromEntries(['society_world','society_entities','society_receipts','world63_parked_pose_fixture','bank_accounts']
  .map(n=>[n,readTable(n)]));
 const raw=(await readState(sql)).state.people[buyer.id],bay=plan.bay,heading=bay.heading,instance=raw.caravan.vehicleInstanceId;
 const center={x:bay.x,y:bay.y,heading};
 const body=p=>({...roadVehicleFootprint({...p,angle:p.heading,shape:'sedan'}),level:'surface'});
 const rect={...body(bay),halfLength:bay.length/2+2,halfWidth:bay.width/2+2};
 const clear=(x,y,h)=>{
  const tile=parkingWorld.at(x,y);
  return !!tile&&!tile.lake&&!tile.network?.tunnel&&clearDriveHull(parkingWorld,models.sedan,x,y,h);
 };
 const segment=dir=>Array.from({length:7},(_,i)=>({...center,x:center.x+dir*i*22*Math.cos(heading),
  y:center.y+dir*i*22*Math.sin(heading),driver:buyer.id,worldMs:now+750+135*i,
  frameRevision:12+i,motionMs:500+90*i,level:'surface',vehicleInstanceId:instance,driveControlRevision:9}));
 const frames=[1,-1].map(segment).find(steps=>steps.slice(1).every((p,i)=>sweptDriveGround(steps[i],p,clear))&&
   !stationaryRoadOverlap(body(steps.at(-1)),rect));
 assert.ok(frames,'this exact existing parcel must have a fully swept real parking departure');
 const proof={actor:buyer.id,cid:oldCid,generation:2,worldEpoch:JSON.stringify([epoch.request_id,now]),
  vehicleInstanceId:instance,source:'isolated-authoritative-drive-departure-v1',clearance:'committed-swept-movement-v1',
  complete:true,scope:oldScope,bayKey:bay.key,titleKey:title.key,endId:'old-parking-write-awaiting-sql',
  parkedWorldMs:oldParking[0].world_ms,clockRevision:1,worldVersion:version,driveControlRevision:9,frames};
 const release=adapter=>isolatedParkingEnd({env:{...env,XILE_DB:adapter},world:parkingWorld,
  requireMotionOwner:true,observeEnding:async()=>null,observeDeparture:async id=>id===proof.endId?proof:null
 }).release(buyer.id,proof.endId);
 return {fixture,sql,db,buyer,epoch,plan,oldScope,oldKey,oldParking,submit,snapshot,readTable,historicalTerminal,release};
}


(national?test:test.skip)('a validated but late old parking write cannot clear the newly rebound bay',async t=>{
 // Positive control: the identical old-world departure proof and SQL really
 // write when there is no competing successor; not a test of occupied replay.
 const control=await setup(t),balances=control.readTable('bank_accounts');
 const accepted=await control.release(control.sql);
 assert.equal(accepted.ok,true,JSON.stringify(accepted));
 assert.equal(control.readTable('world63_parked_pose_fixture')[0].occupied,0);
 assert.deepEqual(control.readTable('bank_accounts'),balances);

 const q=await setup(t),entered=Promise.withResolvers(),go=Promise.withResolvers();
 const ownBalances=q.readTable('bank_accounts');
 let reached=0;
 const wrapped={...q.sql,prepare(source){
  const stmt=q.sql.prepare(source);
  if(!/^UPDATE world63_parked_pose_fixture SET occupied=0/.test(source))return stmt;
  return {...stmt,bind(...args){
   const bound=stmt.bind(...args);
   return {...bound,async first(){
    reached++;entered.resolve();await go.promise;
    return bound.first();
   }};
  }};
 }};
 const pending=q.release(wrapped);
 let after;
 try{
  await Promise.race([entered.promise,pending.then(out=>{throw Error('never reached validated UPDATE: '+JSON.stringify(out))})]);
  assert.equal(reached,1);
  assert.deepEqual(q.readTable('world63_parked_pose_fixture'),q.oldParking);
  await q.historicalTerminal();
  assert.equal((await q.submit()).status,201);
  after=q.snapshot();
  assert.equal(after.world63_parked_pose_fixture.length,1);
  assert.equal(after.world63_parked_pose_fixture[0].occupied,1);
 }finally{go.resolve()}
 assert.deepEqual(await pending,{ok:false,reason:'replayed-or-authority-changed'});
 assert.deepEqual(q.snapshot(),after);
 assert.equal(reached,1);
 const later=await q.release(q.sql);assert.equal(later.ok,false);
 assert.deepEqual(q.snapshot(),after);
 const r=await readState(q.sql),me=r.state.people[q.buyer.id],clock={worldMs:q.epoch.world_ms+2250};
 const scope=await world63VisualReturnScope(q.sql,q.buyer.id,me,q.epoch);
 const parked=await readRecordedParking(q.sql,{user:q.buyer.id,scope,me,clock,version:r.version,requireVehicleInstance:true});
 assert.deepEqual(parked.pose,{x:q.plan.bay.x,y:q.plan.bay.y,heading:q.plan.bay.heading});
 assert.notEqual(parked.scope,q.oldScope);
 assert.equal(after.society_receipts.filter(r=>r.request_id.startsWith('isolated-lineage-home:')).length,1);
 assert.equal(after.society_receipts.find(r=>r.request_id.startsWith('isolated-lineage-home:')).delta,0);
 assert.equal((await q.submit()).status,200);
 assert.deepEqual(q.snapshot(),after);
 assert.deepEqual(after.bank_accounts,ownBalances);
});
