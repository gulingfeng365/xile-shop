import assert from 'node:assert/strict';
import {test} from 'node:test';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {gzipSync} from 'node:zlib';
import {sandbox,guest} from './preview.mjs';
import {world63OwnerEntry} from './world63-owner-entry.mjs';
import {initializePausedNationalWorld} from './fresh-national-world.mjs';
import {newBlankPlayer} from './player-shape.mjs';
import {activeDepotTitle,recordedParkingEntity} from '../../site/city2d-depot-title.js';
import {chooseRegisteredDepotBay} from '../../site/city2d-depot-bays.js';
import {clearDriveHull,sweptDriveGround} from '../../site/city2d-drive-ground.js';
import {roadVehicleFootprint,stationaryRoadOverlap} from '../../site/city2d-traffic.js';
import {region,simulate} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {streetStops} from '../../site/city2d-geometry.js';
import {models} from '../../site/city2d-vehicles.js';
import {isolatedParkingEnd} from './world63-parking-evidence.mjs';
import {fleet,quoteCar} from '../../site/city2d-fleet.js';

assert.equal(process.env.CITY_NATIONAL,'1');
const origin='https://xn--fjqs1p.shop',api='/api/world/world63/society';
const assets={'/open-world.html':gzipSync('<html lang="zh-CN"><title>车辆原位置核对</title></html>').toString('base64')};
const at=1802479753842;
const clock={worldMs:at,paused:true,rate:0,revision:1};
const defaults=env=>Object.assign(env,{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',
 WORLD_CLOCK:{fetch:()=>Response.json(clock)},
 ASSETS:{fetch:()=>assert.fail('No external or production assets in test')}});
const call=(router,env,user,path=api,{method='GET',body}={})=>router.fetch(new Request(origin+path,{
 method,headers:{...(user?{Cookie:'__Host-xile_session='+user.token}:{}),
  'X-Xile-Map-Mode':'national-63',...(body?{'Content-Type':'application/json',Origin:origin}:{})},
 ...(body?{body:JSON.stringify(body)}:{})
}),env);
const rows=db=>Object.fromEntries(['society_world','society_entities','society_receipts','society_presence','wallet_ledger','bank_accounts','world63_parked_pose_fixture'].map(table=>[table,db.prepare('SELECT * FROM '+table+' ORDER BY rowid').all()]));
function installFixture(db){
 db.exec(`CREATE TABLE world63_parked_pose_fixture (
  actor TEXT NOT NULL, scope TEXT NOT NULL, title_key TEXT NOT NULL,
  x INTEGER NOT NULL, y INTEGER NOT NULL, heading REAL NOT NULL,
  record_version INTEGER NOT NULL, world_ms INTEGER NOT NULL,
  epoch_key TEXT NOT NULL, bay_key TEXT NOT NULL, occupied INTEGER NOT NULL CHECK(occupied IN (0,1)),
  PRIMARY KEY(actor,scope,title_key,bay_key)
 );
 CREATE UNIQUE INDEX fixture_one_occupant_per_bay
  ON world63_parked_pose_fixture(epoch_key,bay_key) WHERE occupied=1;
 CREATE UNIQUE INDEX fixture_one_bay_per_title
  ON world63_parked_pose_fixture(actor,scope,title_key) WHERE occupied=1`);
}
const title=s=>activeDepotTitle(s,()=>true);
const world=region(simulate(0));world.at(...streetStops.home.slice(0,2)).stops=streetStops;expand(world,0,()=>{});
const model=fleet.findIndex(row=>row[4]==='sedan');
assert.ok(model>=0);
function driveable(x,y,heading){
 const tile=world.at(x,y);
 return !!(tile&&!tile.lake&&!tile.network?.tunnel&&clearDriveHull(world,models.sedan,x,y,heading));
}

test('official entry and account-segregated actual entity poses survive a fresh database handle and fresh map router, without authorizing pickup',async t=>{
 const dir=mkdtempSync(join(tmpdir(),'world63-parking-'));
 t.after(()=>rmSync(dir,{recursive:true,force:true}));
 const filename=join(dir,'game.sqlite'),first=defaults(sandbox(filename));
 const a=await guest(first.db,217),b=await guest(first.db,386),visitor=await guest(first.db,88);
 const add=first.db.prepare("INSERT INTO society_entities VALUES('people',?,0,?)");
 for(const user of [a,b])add.run(user.id,JSON.stringify(newBlankPlayer()));
 assert.equal((await initializePausedNationalWorld(first,{worldMs:at,revision:1})).ok,true);
 const ownRow=first.db.prepare("SELECT body FROM society_entities WHERE kind='people' AND entity_id=?");
 const fixtureTitle=first.db.prepare("UPDATE society_entities SET body=? WHERE kind='people' AND entity_id=?");
 for(const [i,user] of [a,b].entries())fixtureTitle.run(JSON.stringify({...JSON.parse(ownRow.get(user.id).body),generation:1,
  caravan:{city:i+1,model,plate:'测试·0000'+(i+1),purchased:at-1000,deliveries:0,condition:100,income:0,insuredUntil:at+500000}}),user.id);
 installFixture(first.db);
 const normal=world63OwnerEntry(assets);
 assert.equal((await call(normal,first,a,'/open-world')).status,200);
 assert.equal((await call(normal,first,null,api)).status,401);
 const initialA=await(await call(normal,first,a)).json(),initialB=await(await call(normal,first,b)).json();
 assert.equal(initialA.recordedParking,undefined);
 assert.ok(initialA.me.caravan&&initialB.me.caravan);
 assert.notEqual(initialA.visualReturnScope,initialB.visualReturnScope);
 assert.notEqual(title(initialA).key,title(initialB).key);
 const fixtures=[{who:a,view:initialA},{who:b,view:initialB}].map(({who,view},i)=>{
  const bay=chooseRegisteredDepotBay(world,title(view));
  assert.ok(bay.ok);
  const {x,y,heading,door,key}=bay.pickup;
  const p={x:Math.round(x+2*Math.cos(heading)),y:Math.round(y+2*Math.sin(heading)),heading};
  assert.notDeepEqual([p.x,p.y],[Math.round(x),Math.round(y)],'restore actual verified pose rather than substituting bay centre');
  const atStart={...p,x:p.x-4*Math.cos(heading),y:p.y-4*Math.sin(heading)};
  const endId='isolated-end-'+i;
  return {who,view,p,frame:{actor:who.id,scope:view.visualReturnScope,titleKey:title(view).key,endId,bayKey:key,
    worldVersion:view.worldVersion,clockRevision:2,complete:true,dynamic:[],driverOnFoot:door,
    approach:{...atStart,driver:who.id,worldMs:at+1000},
    halt:{...p,speed:0,driver:who.id,worldMs:at+10000},
    exit:{...p,speed:0,driver:null,worldMs:at+27000}}};
 });
 const observed=new Map(fixtures.map(({frame})=>[frame.endId,frame]));
 const write=isolatedParkingEnd({env:first,world,observeEnding:async key=>observed.get(key)});
 const f=fixtures[0],frame=f.frame;
 assert.equal((await write(a.id,frame.endId)).reason,'clock-unavailable-or-paused');
 Object.assign(clock,{paused:false,rate:50,revision:2,worldMs:at+30000});
 t.after(()=>Object.assign(clock,{paused:true,rate:0,revision:1,worldMs:at}));
 assert.equal((await write(a.id,'unobserved')).reason,'no-verified-driving-end');
 assert.equal((await write(b.id,frame.endId)).reason,'no-verified-driving-end');
 const invalid=[
  ['no-verified-driving-end',{scope:initialB.visualReturnScope}],
  ['no-verified-driving-end',{titleKey:title(initialB).key}],
  ['no-verified-driving-end',{complete:false}],
  ['not-stopped-and-exited',{halt:{...frame.halt,speed:20}}],
  ['not-stopped-and-exited',{exit:{...frame.exit,driver:a.id}}],
  ['not-stopped-and-exited',{exit:{...frame.exit,worldMs:at+11000}}],
  ['no-certified-bay',{bayKey:'unmarked-road'}],
  ['outside-certified-bay',{halt:{...frame.halt,x:frame.halt.x+90},exit:{...frame.exit,x:frame.exit.x+90}}],
  ['vehicle-contact',{dynamic:[{...f.p,level:'surface',halfLength:5,halfWidth:5}]}],
  ['no-physical-door-exit',{driverOnFoot:{x:f.p.x,y:f.p.y}}]
 ];
 for(const [reason,override] of invalid){
  observed.set(frame.endId,{...frame,...override});
  assert.deepEqual(await write(a.id,frame.endId),{ok:false,reason});
 }
 observed.set(frame.endId,frame);
 const changed=isolatedParkingEnd({env:first,world,observeEnding:async()=>{clock.revision=3;return frame}});
 assert.equal((await changed(a.id,frame.endId)).reason,'authority-changed');
 clock.revision=2;
 const oldPerson=ownRow.get(a.id).body;
 const changedTitle=isolatedParkingEnd({env:first,world,observeEnding:async()=>{
  fixtureTitle.run(JSON.stringify({...JSON.parse(oldPerson),generation:2}),a.id);
  return frame;
 }});
 assert.equal((await changedTitle(a.id,frame.endId)).reason,'replayed-occupied-or-authority-changed');
 fixtureTitle.run(oldPerson,a.id);
 assert.equal(first.db.prepare('SELECT COUNT(*) n FROM world63_parked_pose_fixture').get().n,0);
 const stable=rows(first.db);delete stable.world63_parked_pose_fixture;
 for(const {who,p,frame} of fixtures){
  assert.ok(driveable(p.x,p.y,p.heading));
  assert.deepEqual(await write(who.id,frame.endId),{ok:true,worldMs:frame.exit.worldMs});
  assert.equal((await write(who.id,frame.endId)).reason,'replayed-occupied-or-authority-changed');
 }
 const afterWrites=rows(first.db);delete afterWrites.world63_parked_pose_fixture;
 assert.deepEqual(afterWrites,stable,'fixture writes affect no world, owner, title, ledger or presence table');
 const late=fixtures[0],old={...late.frame,endId:'older-verified',exit:{...late.frame.exit,worldMs:at+26000}};
 observed.set(old.endId,old);
 assert.equal((await write(late.who.id,old.endId)).reason,'replayed-occupied-or-authority-changed');
 const ins=first.db.prepare('INSERT INTO world63_parked_pose_fixture VALUES(?,?,?,?,?,?,?,?,?,?,?)');
 // Conflicting input from another owner remains out of scope even if that
 // row copies the exact view scope and title from the legitimate account.
 ins.run(b.id,initialA.visualReturnScope,title(initialA).key,10,10,0,initialA.worldVersion,at,'foreign-test','unoccupied',1);
 const before=rows(first.db);
 first.db.close();
 const env=defaults(sandbox(filename));t.after(()=>env.db.close());
 const reconstructed=world63OwnerEntry(assets,{isolatedParkingRead:true});
 assert.equal((await call(reconstructed,env,a,'/open-world')).status,200);
 assert.equal((await call(reconstructed,env,null,api)).status,401);
 for(const {who,view,p} of fixtures){
  const r=await call(reconstructed,env,who,api+'?uid='+b.id+'&scope='+initialA.visualReturnScope);
  assert.equal(r.status,200);
  const saved=await r.json();
  assert.equal(saved.visualReturnScope,view.visualReturnScope);
  assert.deepEqual(saved.recordedParking.pose,p);
  assert.equal(saved.recordedParking.mode,'read-only-fixture-v1');
  assert.equal(saved.recordedParking.owner,undefined);
  const v=recordedParkingEntity(saved,title(saved),saved.visualReturnScope,driveable);
  assert.equal(v.recordedReadOnly,true);
  assert.deepEqual(v.spot,p);
  // Same shape and coordinates consumed by the existing scene road-body
  // projection, not a second sprite or an alternative surveyed depot bay.
  const {x,y,halfWidth}=roadVehicleFootprint({x:v.spot.x,y:v.spot.y,angle:v.spot.heading,shape:'sedan'});
  assert.deepEqual([x,y,halfWidth],[p.x,p.y,models.sedan[1]]);
  const foreign=who.id===a.id?initialB:initialA;
  assert.equal(recordedParkingEntity(saved,title(foreign),foreign.visualReturnScope,driveable),null);
  assert.equal(recordedParkingEntity({...saved,recordedParking:{...saved.recordedParking,pose:{...p,x:world.w+20}}},title(saved),saved.visualReturnScope,driveable),null);
 }
 const stranger=await(await call(reconstructed,env,visitor)).json();
 assert.equal(stranger.admission,'new-player');
 assert.equal(stranger.recordedParking,undefined);
 assert.equal((await(await call(world63OwnerEntry(assets),env,a)).json()).recordedParking,undefined);
 // The actual entry exposes no parking write route or authority, regardless of the body.
 assert.equal((await call(reconstructed,env,a,api+'/parking',{method:'POST',body:{pose:fixtures[0].p}})).status,404);
 assert.deepEqual(rows(env.db),before,'reads do not mutate titles, ledger, presence, world or persisted parking');
 const state=JSON.parse(env.db.prepare("SELECT body FROM society_entities WHERE kind='people' AND entity_id=?").get(a.id).body);
 env.db.prepare("UPDATE society_entities SET body=? WHERE kind='people' AND entity_id=?").run(JSON.stringify({...state,generation:2}),a.id);
 const successor=await(await call(reconstructed,env,a)).json();
 assert.notEqual(successor.visualReturnScope,initialA.visualReturnScope);
 assert.equal(successor.recordedParking.pose,null);
 assert.equal(recordedParkingEntity(successor,title(successor),successor.visualReturnScope,driveable),null);
});

test('one physical bay excludes two concurrent accounts, then only verified departure hands it to a new arrival',async t=>{
 const dir=mkdtempSync(join(tmpdir(),'world63-bay-exclusion-'));
 t.after(()=>rmSync(dir,{recursive:true,force:true}));
 const filename=join(dir,'game.sqlite'),left=defaults(sandbox(filename));
 t.after(()=>left.db.close());
 const two=[await guest(left.db,550),await guest(left.db,660)];
 const add=left.db.prepare("INSERT INTO society_entities VALUES('people',?,0,?)");
 for(const u of two)add.run(u.id,JSON.stringify(newBlankPlayer()));
 assert.equal((await initializePausedNationalWorld(left,{worldMs:at,revision:1})).ok,true);
 const take=left.db.prepare("SELECT body FROM society_entities WHERE kind='people' AND entity_id=?");
 const set=left.db.prepare("UPDATE society_entities SET body=? WHERE kind='people' AND entity_id=?");
 const departureFixtureCity=1;
 for(const [i,u] of two.entries())set.run(JSON.stringify({...JSON.parse(take.get(u.id).body),generation:1,
  caravan:{city:departureFixtureCity,model,plate:'双端车位·000'+i,purchased:at-500,deliveries:0,condition:100,income:0,insuredUntil:at+500000}}),u.id);
 installFixture(left.db);
 const right=defaults(sandbox(filename));t.after(()=>right.db.close());
 const peers=[left,right].map(env=>({env,router:world63OwnerEntry(assets,{isolatedParkingRead:true})}));
 for(const [i,peer] of peers.entries()){
  assert.equal((await call(peer.router,peer.env,two[i],'/open-world')).status,200);
  peer.view=await(await call(peer.router,peer.env,two[i])).json();
  assert.equal(peer.view.recordedParking.pose,null);
 }
 assert.notEqual(peers[0].view.visualReturnScope,peers[1].view.visualReturnScope);
 const bays=peers.map(p=>chooseRegisteredDepotBay(world,title(p.view)).pickup);
 const bay=bays[0],{x,y,heading,door,key}=bay;
 assert.equal(bay.key,bays[1].key,'a single actual shared bay, not two design fixtures at nearby addresses');
 const p={x:Math.round(x),y:Math.round(y),heading};
 const entry={...p,x:p.x-4*Math.cos(heading),y:p.y-4*Math.sin(heading)};
 const ends=new Map(),departures=new Map();
 let allow;const bothReady=new Promise(r=>{allow=r});let arrivals=0;
 for(const [i,peer] of peers.entries()){
  const actor=two[i].id,view=peer.view,endId='simultaneous-'+i;
  ends.set(endId,{actor,scope:view.visualReturnScope,titleKey:title(view).key,endId,bayKey:key,
   worldVersion:view.worldVersion,clockRevision:2,complete:true,dynamic:[],driverOnFoot:door,
   approach:{...entry,driver:actor,worldMs:at+1000},
   halt:{...p,speed:0,driver:actor,worldMs:at+10000},
   exit:{...p,speed:0,driver:null,worldMs:at+27000}});
  peer.endId=endId;peer.actor=actor;
  peer.write=isolatedParkingEnd({env:peer.env,world,observeDeparture:async k=>departures.get(k),observeEnding:async k=>{
   if(k===endId&&arrivals<2){if(++arrivals===2)allow();await bothReady}
   return ends.get(k);
  }});
 }
 Object.assign(clock,{paused:false,rate:50,revision:2,worldMs:at+30000});
 t.after(()=>Object.assign(clock,{paused:true,rate:0,revision:1,worldMs:at}));
 const storesBefore=rows(left.db);delete storesBefore.world63_parked_pose_fixture;
 const assigned=await Promise.all(peers.map(peer=>peer.write(peer.actor,peer.endId)));
 assert.equal(arrivals,2,'both account sessions reach the same pre-write barrier');
 assert.equal(assigned.filter(q=>q.ok).length,1);
 assert.equal(assigned.find(q=>!q.ok).reason,'replayed-occupied-or-authority-changed');
 const winnerN=assigned.findIndex(q=>q.ok),loserN=1-winnerN;
 const winner=peers[winnerN],loser=peers[loserN];
 const occupied=()=>left.db.prepare('SELECT actor,bay_key FROM world63_parked_pose_fixture WHERE occupied=1').all().map(r=>({...r}));
 assert.deepEqual(occupied(),[{actor:winner.actor,bay_key:key}]);
 const loadPose=async i=>(await(await call(peers[i].router,peers[i].env,two[i])).json()).recordedParking.pose;
 assert.deepEqual(await loadPose(winnerN),p);
 assert.equal(await loadPose(loserN),null);
 const bayBody={...roadVehicleFootprint({...bay,angle:heading,shape:'sedan'}),halfLength:bay.length/2+2,halfWidth:bay.width/2+2};
 const trace=[1,-1].map(sign=>Array.from({length:7},(_,n)=>({...p,x:p.x+sign*n*22*Math.cos(heading),
  y:p.y+sign*n*22*Math.sin(heading),driver:winner.actor,worldMs:at+32000+n*10000}))).find(path=>
   path.slice(1).every((a,i)=>sweptDriveGround(path[i],a,driveable))&&
    !stationaryRoadOverlap(roadVehicleFootprint({...path.at(-1),angle:heading,shape:'sedan'}),bayBody));
 assert.ok(trace,'surveyed bay admits actual continuous ground exit');
 const parked=ends.get(winner.endId),leave={...parked,endId:'verified-departure',frames:trace,parkedWorldMs:parked.exit.worldMs};
 Object.assign(clock,{worldMs:at+100000});
 departures.set(leave.endId,leave);
 assert.equal((await loser.write.release(loser.actor,leave.endId)).reason,'no-existing-occupant');
 departures.set(leave.endId,{...leave,frames:trace.slice(0,3)});
 assert.equal((await winner.write.release(winner.actor,leave.endId)).reason,'vehicle-not-clear-of-bay');
 departures.set(leave.endId,{...leave,frames:[trace[0],trace[4],trace.at(-1)]});
 assert.equal((await winner.write.release(winner.actor,leave.endId)).reason,'vehicle-not-clear-of-bay');
 departures.set(leave.endId,leave);
 const duplicate='duplicate-before-departure';
 ends.set(duplicate,{...parked,endId:duplicate,exit:{...parked.exit,worldMs:at+28000}});
 assert.equal((await winner.write(winner.actor,duplicate)).reason,'replayed-occupied-or-authority-changed');
 Object.assign(clock,{paused:true,rate:0});
 assert.equal((await winner.write.release(winner.actor,leave.endId)).reason,'clock-unavailable-or-paused');
 Object.assign(clock,{paused:false,rate:50});
 assert.deepEqual(await winner.write.release(winner.actor,leave.endId),{ok:true,worldMs:trace.at(-1).worldMs});
 assert.equal((await winner.write.release(winner.actor,leave.endId)).reason,'no-existing-occupant');
 assert.equal(await loadPose(winnerN),null);
 assert.deepEqual(occupied(),[]);
 // The compare-and-swap remembers the vacate time, not merely a free flag.
 // Re-presenting the old verified stop cannot claim a newly freed bay.
 assert.equal((await winner.write(winner.actor,winner.endId)).reason,'replayed-occupied-or-authority-changed');
 assert.equal((await loser.write(loser.actor,loser.endId)).reason,'replayed-occupied-or-authority-changed');
 const waiting=ends.get(loser.endId),newArrival='new-arrival';
 const later={...waiting,endId:newArrival,approach:{...waiting.approach,worldMs:at+93000},
    halt:{...waiting.halt,worldMs:at+105000},exit:{...waiting.exit,worldMs:at+123000}};
 Object.assign(clock,{worldMs:at+125000});
 ends.set(newArrival,later);
 assert.deepEqual(await loser.write(loser.actor,newArrival),{ok:true,worldMs:later.exit.worldMs});
 assert.equal((await winner.write.release(winner.actor,leave.endId)).reason,'no-existing-occupant');
 assert.deepEqual(occupied(),[{actor:loser.actor,bay_key:key}]);
 assert.deepEqual(await loadPose(loserN),p);
 assert.equal(await loadPose(winnerN),null);
 const storesAfter=rows(right.db);delete storesAfter.world63_parked_pose_fixture;
 assert.deepEqual(storesAfter,storesBefore);
});

test('official dealer sale or fixture-only life receipt never releases an old bay without corroborating scene removal',async t=>{
 const env=defaults(sandbox());t.after(()=>env.db.close());
 const selector=world63OwnerEntry(assets,{isolatedParkingRead:true});
 const [seller,heir]=[await guest(env.db,500000),await guest(env.db,500000)];
 const players=env.db.prepare("INSERT INTO society_entities VALUES('people',?,0,?)");
 for(const u of [seller,heir])players.run(u.id,JSON.stringify(newBlankPlayer()));
 assert.equal((await initializePausedNationalWorld(env,{worldMs:at,revision:1})).ok,true);
 installFixture(env.db);
 Object.assign(clock,{paused:false,rate:50,revision:2,worldMs:at+1000});
 t.after(()=>Object.assign(clock,{paused:true,rate:0,revision:1,worldMs:at}));
 const seenEnds=new Map(),seenRemovals=new Map();
 const park=isolatedParkingEnd({env,world,observeEnding:async key=>seenEnds.get(key),observeRetirement:async key=>seenRemovals.get(key)});
 const transact=async(u,body)=>{
  const r=await call(selector,env,u,api,{method:'POST',body});
  assert.equal(r.status,200,await r.clone().text());
  return r.json();
 };
 for(const [i,owner] of [seller,heir].entries()){
  await transact(owner,{type:'registerCar',city:i+1,model,price:quoteCar(model).total,request:'buy-retirement-'+i});
 }
 const holds=()=>env.db.prepare('SELECT actor,bay_key,world_ms FROM world63_parked_pose_fixture WHERE occupied=1 ORDER BY bay_key').all();
 const claimed=[];
 Object.assign(clock,{worldMs:at+30000});
 for(const [i,owner] of [seller,heir].entries()){
  const view=await(await call(selector,env,owner)).json();
  const {pickup:bay}=chooseRegisteredDepotBay(world,title(view)),heading=bay.heading;
  const p={x:Math.round(bay.x),y:Math.round(bay.y),heading},endId='park-for-retirement-'+i;
  const frame={actor:owner.id,scope:view.visualReturnScope,titleKey:title(view).key,endId,bayKey:bay.key,
   worldVersion:view.worldVersion,clockRevision:2,complete:true,dynamic:[],driverOnFoot:bay.door,
   approach:{...p,x:p.x-4*Math.cos(heading),y:p.y-4*Math.sin(heading),driver:owner.id,worldMs:at+4000},
   halt:{...p,speed:0,driver:owner.id,worldMs:at+10000},
   exit:{...p,speed:0,driver:null,worldMs:at+27000}};
  seenEnds.set(endId,frame);
  assert.equal((await park(owner.id,endId)).ok,true);
  claimed.push({view,owner,frame});
 }
 assert.equal(holds().length,2);
 const receipt=env.db.prepare('SELECT version,world_ms FROM society_receipts WHERE actor=? AND request_id=?');
 const s=claimed[0],saleId='retirement-genuine-vehicle-sale';
 Object.assign(clock,{worldMs:at+70000});
 assert.equal((await park.releaseRetired(seller.id,saleId)).reason,'no-committed-title-or-life-change');
 const titleToSell=s.view.me.caravan.plate;
 await transact(seller,{type:'sellCar',plate:titleToSell,minimum:1,request:saleId});
 const sale=receipt.get(seller.id,saleId);
 assert.ok(sale.version>s.frame.worldVersion);
 const sellerView=await(await call(selector,env,seller)).json();
 assert.equal(sellerView.me.caravan,undefined);
 assert.equal(sellerView.recordedParking,undefined);
 assert.equal(holds().length,2,'confirmed sale without a scene witness is not physical clearance');
 assert.equal((await park.releaseRetired(seller.id,saleId)).reason,'no-verified-scene-removal');
 const stopped={actor:seller.id,request:saleId,complete:true,status:'vehicle-removed-by-authority',receiptVersion:sale.version,
  worldVersion:sellerView.worldVersion,clockRevision:2,oldGeneration:1,vacatedWorldMs:clock.worldMs,
  bayKey:s.frame.bayKey,titleKey:s.frame.titleKey,parkedWorldMs:s.frame.exit.worldMs};
 seenRemovals.set(saleId,{...stopped,status:'client-reported'});
 assert.equal((await park.releaseRetired(seller.id,saleId)).reason,'no-verified-scene-removal');
 seenRemovals.set(saleId,{...stopped,titleKey:claimed[1].frame.titleKey});
 assert.equal((await park.releaseRetired(seller.id,saleId)).reason,'identity-or-title-unchanged');
 seenRemovals.set(saleId,stopped);
 assert.equal((await park.releaseRetired(heir.id,saleId)).reason,'no-committed-title-or-life-change');
 const stable=rows(env.db);delete stable.world63_parked_pose_fixture;
 assert.deepEqual(await park.releaseRetired(seller.id,saleId),{ok:true,worldMs:stopped.vacatedWorldMs});
 assert.equal((await park.releaseRetired(seller.id,saleId)).reason,'replayed-or-authority-changed');
 const after=rows(env.db);delete after.world63_parked_pose_fixture;
 assert.deepEqual(after,stable,'scene retirement does not change the already committed bank, vehicle or world receipt');
 assert.deepEqual(holds().map(r=>r.actor),[heir.id]);

 const lifeRequest='fixture-only-life-change',h=claimed[1];
 Object.assign(clock,{worldMs:at+85000});
 assert.equal((await park.releaseRetired(heir.id,lifeRequest)).reason,'no-committed-title-or-life-change');
 // Current live world deliberately blocks continuation. Materialize a committed
 // history fixture solely to exercise what a future lifecycle integration needs.
 // Keep the same inherited registered title; its old-life occupancy remains
 // until jointly proved scene removal, and cannot remove the next life later.
 const head=env.db.prepare('SELECT version,body FROM society_world').get(),version=head.version+1;
 const current=env.db.prepare("SELECT body FROM society_entities WHERE kind='people' AND entity_id=?").get(heir.id);
 const next={...JSON.parse(current.body),generation:2};
 env.db.exec('BEGIN');
 env.db.prepare("INSERT INTO society_receipts VALUES(?,?,?,?,?,?)").run(heir.id,lifeRequest,JSON.stringify({type:'continueLife',request:lifeRequest}),0,version,clock.worldMs);
 env.db.prepare("UPDATE society_entities SET revision=?,body=? WHERE kind='people' AND entity_id=?").run(version,JSON.stringify(next),heir.id);
 env.db.prepare("UPDATE society_world SET version=?,body=?").run(version,JSON.stringify({...JSON.parse(head.body),now:clock.worldMs}));
 env.db.exec('COMMIT');
 const heirView=await(await call(selector,env,heir)).json();
 assert.notEqual(heirView.visualReturnScope,h.view.visualReturnScope);
 assert.equal(heirView.recordedParking.pose,null);
 assert.equal(holds().length,1,'a new life scope alone does not clear the old parked body');
 assert.equal((await park.releaseRetired(heir.id,lifeRequest)).reason,'no-verified-scene-removal');
 const retiredLife={...stopped,actor:heir.id,request:lifeRequest,receiptVersion:version,worldVersion:version,
  vacatedWorldMs:clock.worldMs,bayKey:h.frame.bayKey,titleKey:h.frame.titleKey,parkedWorldMs:h.frame.exit.worldMs};
 seenRemovals.set(lifeRequest,{...retiredLife,oldGeneration:2});
 assert.equal((await park.releaseRetired(heir.id,lifeRequest)).reason,'identity-or-title-unchanged');
 seenRemovals.set(lifeRequest,retiredLife);
 assert.deepEqual(await park.releaseRetired(heir.id,lifeRequest),{ok:true,worldMs:retiredLife.vacatedWorldMs});
 assert.equal(holds().length,0);
 const event=`retirement-next-life`,nextFrame={...h.frame,endId:event,scope:heirView.visualReturnScope,worldVersion:version,
   approach:{...h.frame.approach,worldMs:at+90000},halt:{...h.frame.halt,worldMs:at+100000},
   exit:{...h.frame.exit,worldMs:at+120000}};
 Object.assign(clock,{worldMs:at+125000});
 seenEnds.set(event,nextFrame);
 assert.equal((await park(heir.id,event)).ok,true);
 assert.equal((await park.releaseRetired(heir.id,lifeRequest)).reason,'replayed-or-authority-changed');
 assert.deepEqual(holds().map(r=>r.actor),[heir.id],'a stale retirement cannot clear the new life holding the very same inherited title and bay');
 assert.equal((await call(selector,env,heir,api+'/parking/retire',{method:'POST',body:{request:lifeRequest}})).status,404);
});
