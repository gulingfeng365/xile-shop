import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import test from 'node:test';
import {DatabaseSync} from 'node:sqlite';
import {region,simulate} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {blocker,streetStops} from '../../site/city2d-geometry.js';
import {activeDepotTitle} from '../../site/city2d-depot-title.js';
import {chooseRegisteredDepotBay} from '../../site/city2d-depot-bays.js';
import {clearDriveHull,pickupDoorPoint,sweptDriveGround} from '../../site/city2d-drive-ground.js';
import {roadVehicleFootprint,stationaryRoadOverlap} from '../../site/city2d-traffic.js';
import {models} from '../../site/city2d-vehicles.js';
import {isolatedParkingInstanceKey} from './world63-parking-instance-key.mjs';
import {fleetPlate} from '../../site/city2d-fleet.js';
import {dualPhaseV1} from './world-clock-contract.mjs';
import {world63VisualReturnScope} from './world63-visual-return.mjs';
import {isolatedParkingEnd} from './world63-parking-evidence.mjs';
import {readRecordedParking} from './world63-parking-read.mjs';

import {isolatedParkingFinderAction,isolatedParkingFinderRead} from './world63-parking-finder-bridge.mjs';
assert.equal(process.env.CITY_NATIONAL,'1');
const finderSource=readFileSync(new URL('../../site/city2d.js',import.meta.url),'utf8');
const marker=finderSource.indexOf(" const locateVehicle=button('定位我的车辆'");
const markerEnd=finderSource.indexOf(" locateVehicle.id=",marker);
assert.ok(marker>=0&&markerEnd>marker);
const finderCallback=new Function('markRegisteredPickup','finder','button',
  finderSource.slice(marker,markerEnd)+';return locateVehicle;');

const uid='fixture-park-A',cid='fixture-role-current',generation=3,at=1802479753842;
const instance='531335d1-1efb-4609-9e6f-8eab079de025',different='cd198255-9ebe-46d6-8b9d-6d41cd7ae595';
const epoch={request_id:'national-initial-world.formal.v2',world_ms:at};
const me={cid,generation,caravan:{city:1,model:0,vehicleInstanceId:instance,
 plate:fleetPlate(1,41),purchased:at+200,insuredUntil:at+800000}};
const clock={protocol:dualPhaseV1,rate:1.5,paused:false,revision:2,motionMs:11500,worldMs:at+2250};
const world=region(simulate(0));world.at(...streetStops.home.slice(0,2)).stops=streetStops;expand(world,0,()=>{});
const title=activeDepotTitle({me,now:clock.worldMs},()=>true);
const checked=chooseRegisteredDepotBay(world,title);
assert.ok(checked.ok);
const bay=checked.pickup,heading=bay.heading;
const position={x:Math.round(bay.x+2*Math.cos(heading)),y:Math.round(bay.y+2*Math.sin(heading)),heading};
assert.notDeepEqual([position.x,position.y],[Math.round(bay.x),Math.round(bay.y)]);
const adapter=db=>({prepare(sql){return {async first(){return db.prepare(sql).get()??null},bind(...p){return {async first(){return db.prepare(sql).get(...p)??null}}}}}});
function fixture(t){
 const uri='file:parking-R136-finder-isolated?mode=memory&cache=shared',db=new DatabaseSync(uri);
 t.after(()=>{if(db.isOpen)db.close()});
 db.exec(`CREATE TABLE users(id TEXT PRIMARY KEY);
 CREATE TABLE bank_accounts(user_id TEXT PRIMARY KEY,deposit INTEGER,frozen INTEGER);
 CREATE TABLE society_world(singleton INTEGER PRIMARY KEY,version INTEGER NOT NULL,body TEXT NOT NULL);
 CREATE TABLE society_entities(kind TEXT,entity_id TEXT,revision INTEGER,body TEXT,PRIMARY KEY(kind,entity_id));
 CREATE TABLE society_receipts(actor TEXT,request_id TEXT,command TEXT,delta INTEGER,version INTEGER,world_ms INTEGER);
 CREATE TABLE world63_parked_pose_fixture (
  actor TEXT NOT NULL,scope TEXT NOT NULL,title_key TEXT NOT NULL,x INTEGER NOT NULL,y INTEGER NOT NULL,heading REAL NOT NULL,
  record_version INTEGER NOT NULL,world_ms INTEGER NOT NULL,epoch_key TEXT NOT NULL,bay_key TEXT NOT NULL,
  occupied INTEGER NOT NULL CHECK(occupied IN (0,1)),PRIMARY KEY(actor,scope,title_key,bay_key));
 CREATE UNIQUE INDEX fixture_one_occupant_per_bay ON world63_parked_pose_fixture(epoch_key,bay_key) WHERE occupied=1;
 CREATE UNIQUE INDEX fixture_one_bay_per_title ON world63_parked_pose_fixture(actor,scope,title_key) WHERE occupied=1;`);
 db.prepare('INSERT INTO users VALUES (?)').run(uid);
 db.prepare('INSERT INTO bank_accounts VALUES (?,37,0)').run(uid);
 db.prepare('INSERT INTO society_world VALUES(1,2,?)').run(JSON.stringify({format:2,now:at}));
 db.prepare('INSERT INTO society_entities VALUES(?,?,?,?)').run('people',uid,2,JSON.stringify(me));
 db.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)').run('',epoch.request_id,'initial-national-world',0,2,at);
 return {uri,db};
}

const shape='sedan';
const epochKey=JSON.stringify([epoch.request_id,at]);
const model=models[shape],body=p=>({...roadVehicleFootprint({...p,angle:p.heading,shape}),level:'surface'});
const isPavedHull=(x,y,a)=>{const t=world.at(x,y);return t&&!t.lake&&!t.network?.tunnel&&clearDriveHull(world,model,x,y,a)};
const walkable=(x,y)=>!blocker('street',x,y,world,true);
const guard={halfWidth:model[1],clear:isPavedHull,walkable};
const axes={c:Math.cos(heading),s:Math.sin(heading)};
const final={x:Math.round(bay.x-2*axes.c),y:Math.round(bay.y-2*axes.s),heading};
const initial=position;
const atPose=(p,d)=>({...p,x:p.x+d*axes.c,y:p.y+d*axes.s});
const worldTime=motionMs=>at+Math.round((motionMs-10000)*1.5);
const foot=(p,motionMs,frameRevision)=>({...p,actor:uid,mode:'foot',level:'surface',motionMs,frameRevision});

test('original R136 Finder callback reads one restarted authority snapshot after the same vehicle returns to its actual bay',async t=>{
 const {db,uri}=fixture(t),XILE_DB=adapter(db);
 const scope=await world63VisualReturnScope(XILE_DB,uid,me,epoch);
 const owner=Object.freeze({});
 let clockRead={...clock},serviceScene=null,ending=null,departing=null,sceneCalls=0;
 let liveDb=XILE_DB;
 const env={SOCIETY:'sandbox',WORLD63_DUAL_PHASE:'isolated-v1',WORLD_CLOCK:{fetch:async()=>Response.json(clockRead)},
  get XILE_DB(){return liveDb}};
 const now=motionMs=>{clockRead={...clockRead,motionMs,worldMs:worldTime(motionMs)};};
 let view=()=>({scope,clockRevision:clockRead.revision,motionMs:clockRead.motionMs});
 const readScene=async request=>{sceneCalls++;return serviceScene?{...request,...serviceScene}:null};
 const inspect=isolatedParkingFinderRead({enabled:true,env,world,owner,readParkedScene:readScene});
 const messages=[],directions=[];
 let finderClosed=0;
 const locate=isolatedParkingFinderAction({enabled:true,lookup:()=>inspect(uid,owner),readView:()=>view(),
  setWaypoint:p=>directions.push(p),tell:s=>messages.push(s)});
 const button=finderCallback(locate,{close(){++finderClosed}},(label,run)=>({label,run}));
 assert.equal(button.label,'定位我的车辆');
 async function click(){
  const before=finderClosed;
  // Existing Finder's event does not await markRegisteredPickup().
  let work;
  const captured=finderCallback(()=>{work=locate()}, {close(){++finderClosed}}, (_label,invoke)=>invoke);
  captured();assert.equal(finderClosed,before+1);return work;
 }
 assert.deepEqual(await click(),{ok:false,reason:'finder-no-recorded-location'});
 assert.equal(sceneCalls,0);assert.deepEqual(directions,[]);
 assert.deepEqual(await isolatedParkingFinderRead({env,world,owner,readParkedScene:readScene})(uid,owner),
  {ok:false,code:'pickup-authority-unavailable'});
 assert.deepEqual(await isolatedParkingFinderRead({enabled:true,env:{...env,SOCIETY:'formal'},world,owner,readParkedScene:readScene})(uid,owner),
  {ok:false,code:'pickup-authority-unavailable'});
 const persist=isolatedParkingEnd({env,world,requireMotionOwner:true,observeEnding:async id=>id===ending?.endId?ending:null,
  observeDeparture:async id=>id===departing?.endId?departing:null});
 const proof=(p,m,rev,key)=>{
  const frame=(source,motionMs,frameRevision,driver)=>({...source,driver,speed:0,motionMs,frameRevision,worldMs:worldTime(motionMs)});
  const door=pickupDoorPoint(p,bay.door.x,bay.door.y,guard);
  assert.ok(door);
  return {actor:uid,cid,generation,vehicleInstanceId:instance,scope,titleKey:title.key,endId:key,source:'isolated-authoritative-drive-terminal-v1',
   worldEpoch:epochKey,bayKey:bay.key,worldVersion:2,clockRevision:clockRead.revision,complete:true,dynamic:[],
   approach:frame(atPose(p,-4),m-800,rev,uid),halt:frame(p,m-400,rev+1,uid),exit:frame(p,m,rev+2,null),
   driverOnFoot:foot(door,m,rev+2)};
 };
 const parked=(p,driver,override={})=>({
  source:'isolated-authoritative-parked-scene-v1',frameRevision:driver.frameRevision,complete:true,obstacles:[],
  driver:{...driver,motionMs:clockRead.motionMs},vehicles:[{...p,level:'surface',kind:'registered-parked',
   vehicleInstanceId:instance,speed:0,motionMs:clockRead.motionMs,frameRevision:driver.frameRevision}],...override});
 ending=proof(initial,11100,10,'initial-registration-parking');
 assert.deepEqual(await persist(uid,ending.endId),{ok:true,worldMs:ending.exit.worldMs});
 serviceScene=parked(initial,ending.driverOnFoot);
 assert.deepEqual(await click(),{ok:true,state:'at-verified-door'});
 assert.equal(directions.length,0);
 const parkedWorldMs=ending.exit.worldMs;
 now(13200);
 const observed=direction=>Array.from({length:7},(_,i)=>({...atPose(initial,direction*i*22),driver:uid,
   motionMs:11850+i*90,worldMs:worldTime(11850+i*90),frameRevision:20+i,level:'surface',
   vehicleInstanceId:instance,driveControlRevision:9}));
 const bayHull={...body(bay),halfLength:bay.length/2+2,halfWidth:bay.width/2+2};
 const trace=[1,-1].map(observed).find(a=>a.slice(1).every((p,i)=>sweptDriveGround(a[i],p,isPavedHull))&&
  !stationaryRoadOverlap(body(a.at(-1)),bayHull));
 assert.ok(trace);
 departing={actor:uid,cid,generation,worldEpoch:epochKey,vehicleInstanceId:instance,
  source:'isolated-authoritative-drive-departure-v1',clearance:'committed-swept-movement-v1',complete:true,scope,bayKey:bay.key,
  titleKey:title.key,endId:'clear-original-bay',parkedWorldMs,clockRevision:clockRead.revision,worldVersion:2,driveControlRevision:9,frames:trace};
 assert.deepEqual(await persist.release(uid,departing.endId),{ok:true,worldMs:trace.at(-1).worldMs});
 // A render cache still contains the old car. Without an occupied authority
 // row Finder may neither use that snapshot nor fall back to the depot.
 assert.deepEqual(await click(),{ok:false,reason:'finder-no-recorded-location'});
 now(15600);
 assert.ok(Math.hypot(final.x-initial.x,final.y-initial.y)>2,'saved final differs from origin');
 ending=proof(final,15000,40,'same-car-returned');
 const returnTrace=[...trace].reverse().concat([ending.approach,ending.halt,ending.exit]);
 assert.ok(returnTrace.slice(1).every((p,i)=>sweptDriveGround(returnTrace[i],p,isPavedHull)));
 // The same road collision/door/clock authority is in charge, not browser pose.
 assert.deepEqual(await persist(uid,ending.endId),{ok:true,worldMs:ending.exit.worldMs});
 assert.equal((await persist(uid,ending.endId)).ok,false);
 const restart=new DatabaseSync(uri);t.after(()=>restart.close());db.close();liveDb=adapter(restart);
 const far=foot({...bay.door,x:bay.door.x+360},clockRead.motionMs,52);
 const afterDoor=pickupDoorPoint(final,far.x,far.y,guard),oldDoor=pickupDoorPoint(initial,far.x,far.y,guard);
 assert.ok(afterDoor&&oldDoor);assert.notDeepEqual([afterDoor.x,afterDoor.y],[oldDoor.x,oldDoor.y]);
 serviceScene=parked(initial,far);
 assert.deepEqual(await click(),{ok:false,reason:'finder-authority-unavailable'});
 assert.deepEqual(directions,[]);
 serviceScene=parked(final,far);
 assert.deepEqual(await click(),{ok:true,state:'walk-to-parked-door'});
 assert.deepEqual(directions,[{name:'原登记车辆 · '+(afterDoor.side<0?'左':'右')+'侧车门',x:afterDoor.x,y:afterDoor.y}]);
 assert.equal(Object.hasOwn(directions[0],'depotKey'),false);
 const legacySource=serviceScene;
 serviceScene={...serviceScene,driver:{...serviceScene.driver,frameRevision:51}};
 assert.equal((await click()).ok,false);
 serviceScene={...serviceScene,source:'presence'};
 assert.equal((await click()).ok,false);
 serviceScene=legacySource;
 const start=clockRead.motionMs;
 const stale=isolatedParkingFinderAction({enabled:true,lookup:async()=>{const r=await inspect(uid,owner);now(start+600);return r},
  readView:()=>view(),setWaypoint:p=>directions.push(p),tell:s=>messages.push(s)});
 assert.deepEqual(await stale(),{ok:false,reason:'finder-stale-frame'});
 serviceScene=parked(final,far);
 const replaced=isolatedParkingFinderAction({enabled:true,lookup:async()=>{const r=await inspect(uid,owner);
   view=()=>({scope:'a'.repeat(64),clockRevision:clockRead.revision,motionMs:clockRead.motionMs});return r},
  readView:()=>view(),setWaypoint:p=>directions.push(p),tell:s=>messages.push(s)});
 assert.deepEqual(await replaced(),{ok:false,reason:'finder-scope-changed'});
 assert.equal(directions.length,1);
 const saved=await readRecordedParking(liveDb,{user:uid,scope,me,clock:clockRead,version:2,requireVehicleInstance:true});
 assert.deepEqual(saved.pose,final);
 assert.deepEqual(restart.prepare('SELECT occupied,COUNT(*) n FROM world63_parked_pose_fixture').get(),{__proto__:null,occupied:1,n:1});
 assert.equal(restart.prepare('SELECT deposit FROM bank_accounts').get().deposit,37);
 assert.equal(restart.prepare("SELECT body FROM society_entities WHERE kind='people'").get().body,JSON.stringify(me));
});
