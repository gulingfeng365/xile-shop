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
import {isolatedParkedFinderScene} from './world63-parking-committed-scene-adapter.mjs';
import {isolatedWorldMotionScene,isolatedWorldMotionSceneDDL} from './world63-isolated-motion-scene.mjs';
import {apricot6MotionHandoffIsolatedDDL} from './world63-apricot6-motion-handoff-schema.mjs';
import {makeApricot6PrivateFootCursor} from './world63-apricot6-private-foot-cursor.mjs';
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
 const uri='file:parking-R136-shared-authority-joint?mode=memory&cache=shared',db=new DatabaseSync(uri);
 t.after(()=>{if(db.isOpen)db.close()});
 db.exec(`PRAGMA foreign_keys=ON;
 CREATE TABLE users(id TEXT PRIMARY KEY);
 CREATE TABLE sessions(token_hash TEXT PRIMARY KEY,user_id TEXT NOT NULL REFERENCES users(id),expires_at TEXT NOT NULL);
 CREATE TABLE bank_accounts(user_id TEXT PRIMARY KEY,deposit INTEGER,frozen INTEGER);
 CREATE TABLE society_world(singleton INTEGER PRIMARY KEY,version INTEGER NOT NULL,body TEXT NOT NULL);
 CREATE TABLE society_entities(kind TEXT,entity_id TEXT,revision INTEGER,body TEXT,PRIMARY KEY(kind,entity_id));
 CREATE TABLE society_receipts(actor TEXT,request_id TEXT,command TEXT,delta INTEGER,version INTEGER,world_ms INTEGER);
 CREATE TABLE world63_parked_pose_fixture (
  actor TEXT NOT NULL,scope TEXT NOT NULL,title_key TEXT NOT NULL,x INTEGER NOT NULL,y INTEGER NOT NULL,heading REAL NOT NULL,
  record_version INTEGER NOT NULL,world_ms INTEGER NOT NULL,epoch_key TEXT NOT NULL,bay_key TEXT NOT NULL,
  occupied INTEGER NOT NULL CHECK(occupied IN (0,1)),PRIMARY KEY(actor,scope,title_key,bay_key));
 CREATE UNIQUE INDEX fixture_one_occupant_per_bay ON world63_parked_pose_fixture(epoch_key,bay_key) WHERE occupied=1;
 CREATE UNIQUE INDEX fixture_one_bay_per_title ON world63_parked_pose_fixture(actor,scope,title_key) WHERE occupied=1;`+apricot6MotionHandoffIsolatedDDL+isolatedWorldMotionSceneDDL);
 db.prepare('INSERT INTO users VALUES (?)').run(uid);
 for(const ref of ['fixture-session-original','fixture-session-other'])
  db.prepare('INSERT INTO sessions VALUES (?,?,?)').run(ref,uid,'2031-01-01T00:00:00.000Z');
 db.prepare('INSERT INTO bank_accounts VALUES (?,37,0)').run(uid);
 db.prepare('INSERT INTO society_world VALUES(1,2,?)').run(JSON.stringify({format:2,now:at}));
 db.prepare('INSERT INTO society_entities VALUES(?,?,?,?)').run('people',uid,2,JSON.stringify(me));
 db.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)').run('',epoch.request_id,'initial-national-world',0,2,at);
 return {uri,db};
}


const canonicalClock=clock,shape='sedan',topologyVersion='isolated-r136-national-63';
const epochKey=JSON.stringify([epoch.request_id,epoch.world_ms]),epochColon=epoch.request_id+':'+at;
const owner=Object.freeze({});
const privateActor={owner,uid,cid,generation,worldEpoch:epochColon,topologyVersion};
const model=models[shape],clear=(x,y,a)=>clearDriveHull(world,model,x,y,a);
const walkable=(x,y)=>!blocker('street',x,y,world,true);
const guard={halfWidth:model[1],walkable,clear};
const located=pickupDoorPoint(position,bay.door.x,bay.door.y,guard);
assert.ok(located);
const initialFoot=[360,-360,120,-120].map(dx=>({x:Math.round(located.x+dx),y:Math.round(located.y)}))
 .find(p=>walkable(p.x,p.y)&&pickupDoorPoint(position,p.x,p.y,guard));
assert.ok(initialFoot);
const extent={left:Math.floor(Math.min(position.x,initialFoot.x))-115,top:Math.floor(Math.min(position.y,initialFoot.y))-115,
 right:Math.ceil(Math.max(position.x,initialFoot.x))+115,bottom:Math.ceil(Math.max(position.y,initialFoot.y))+115};
const frame=(p,motionMs,frameRevision,driver)=>({...p,driver,speed:0,motionMs,frameRevision,worldMs:at+Math.round((motionMs-10000)*1.5)});
const proof=scope=>({actor:uid,cid,generation,vehicleInstanceId:instance,scope,titleKey:title.key,endId:'same-parked-vehicle',
 source:'isolated-authoritative-drive-terminal-v1',worldEpoch:epochKey,bayKey:bay.key,worldVersion:2,clockRevision:clock.revision,
 complete:true,dynamic:[],approach:frame({...position,x:position.x-4*Math.cos(heading),y:position.y-4*Math.sin(heading)},10300,4,uid),
 halt:frame(position,10700,5,uid),exit:frame(position,11100,6,null),
 driverOnFoot:{...located,actor:uid,motionMs:11100,frameRevision:6,level:'surface'}});
const now=()=> '2027-01-01T00:00:00.000Z';
const environment=(db,readClock)=>({SOCIETY:'sandbox',WORLD63_DUAL_PHASE:'isolated-v1',
 WORLD_CLOCK:{fetch:async()=>Response.json(readClock())},XILE_DB:adapter(db)});

test('shared authoritative collision and foot snapshot drives the original Finder after SQLite reload',async t=>{
 const {db,uri}=fixture(t);
 let pin=canonicalClock,captureCount=0;
 const readClock=()=>pin;
 const a=environment(db,readClock),scope=await world63VisualReturnScope(a.XILE_DB,uid,me,epoch);
 const ending=proof(scope);
 const persist=isolatedParkingEnd({env:a,world,requireMotionOwner:true,observeEnding:async id=>id===ending.endId?ending:null});
 assert.deepEqual(await persist(uid,ending.endId),{ok:true,worldMs:ending.exit.worldMs});
 db.prepare(`INSERT INTO world63_apricot6_motion_control(uid,cid,generation,world_epoch,topology_version,locomotion,
  control_revision,frame_revision,blocker_revision,clock_revision,motion_ms,world_ms)
  VALUES(?,?,?,?,?,'street-foot',9,12,20,?,?,?)`).run(uid,cid,generation,epochColon,topologyVersion,clock.revision,clock.motionMs,clock.worldMs);
 const writeFoot=makeApricot6PrivateFootCursor({enabled:true,topologyVersion,readLatestCommittedFootFrame:async()=>({
  ...privateActor,...initialFoot,source:'authoritative-world63-motion',room:'street',locomotion:'foot',frameRevision:12,
  clockRevision:clock.revision,motionMs:clock.motionMs,worldMs:clock.worldMs
 })});
 assert.equal((await writeFoot(a.XILE_DB,privateActor,clock)).state,'current');

 let sessionRef='fixture-session-original';
 const readIdentity=async()=>({...privateActor,version:2,sessionRef});
 const maker=env=>isolatedWorldMotionScene({env,enabled:true,owner,topologyVersion,readIdentity,now,
  captureCommittedLocalScene:async committed=>{
   captureCount++;
   // This tiny isolated physical scene has only the original parked car.
   // Scope, foot and actor occupancy are tied to the live fixture cursor.
   assert.deepEqual([committed.foot.x,committed.foot.y],[initialFoot.x,initialFoot.y]);
   return {...committed,owner,source:'isolated-world63-local-physics-v1',complete:true,coverage:extent,
    vehicles:[{...position,kind:'registered-parked',level:'surface',vehicleInstanceId:instance,speed:0,
     motionMs:committed.motionMs,frameRevision:committed.frameRevision}],obstacles:[]}
  }});
 assert.equal(await maker(a).publish(owner,clock,extent),true);
 assert.equal(captureCount,1);
 const reconnect=new DatabaseSync(uri);t.after(()=>reconnect.close());db.close();
 const env=environment(reconnect,readClock),reader=maker(env);
 const bridge=isolatedParkedFinderScene({enabled:true,reader,owner,readPinnedClock:async()=>readClock(),
  readCertifiedExtent:async()=>extent});
 const inspect=isolatedParkingFinderRead({enabled:true,env,world,owner,readParkedScene:bridge});
 const mark=[],messages=[];
 const locate=isolatedParkingFinderAction({enabled:true,lookup:()=>inspect(uid,owner),readView:()=>({
  scope,clockRevision:pin.revision,motionMs:pin.motionMs}),setWaypoint:x=>mark.push(x),tell:x=>messages.push(x)});
 async function find(){
  let after,closed=false;
  const action=finderCallback(()=>{after=locate()},{close(){closed=true}},(label,invoke)=>{assert.equal(label,'定位我的车辆');return invoke});
  action();assert.equal(closed,true);return after
 }
 const request={actor:uid,cid,generation,worldEpoch:epochKey,version:2,vehicleInstanceId:instance,
  clockRevision:clock.revision,motionMs:clock.motionMs};
 assert.equal(await isolatedParkedFinderScene({reader,owner,readPinnedClock:async()=>pin,
  readCertifiedExtent:async()=>extent})(request),null);
 assert.equal(await bridge({...request,vehicleInstanceId:different}),null);
 assert.equal(await bridge({...request,worldEpoch:'["wrong-world",1]'}),null);
 assert.deepEqual(await find(),{ok:true,state:'walk-to-parked-door'});
 const target=pickupDoorPoint(position,initialFoot.x,initialFoot.y,guard);
 assert.deepEqual(mark,[{name:'原登记车辆 · '+(target.side<0?'左':'右')+'侧车门',x:target.x,y:target.y}]);
 assert.equal(captureCount,1,'reload reads the committed original scene, not a new browser/world position');
 assert.equal(Object.hasOwn(mark[0],'depotKey'),false);
 sessionRef='fixture-session-other';
 assert.deepEqual(await find(),{ok:false,reason:'finder-authority-unavailable'});
 sessionRef='fixture-session-original';
 pin={...clock,motionMs:clock.motionMs+20,worldMs:clock.worldMs+30};
 assert.deepEqual(await find(),{ok:false,reason:'finder-authority-unavailable'});
 pin=clock;
 reconnect.prepare("UPDATE world63_apricot6_motion_control SET blocker_revision=21 WHERE uid=?").run(uid);
 assert.deepEqual(await find(),{ok:false,reason:'finder-authority-unavailable'});
 assert.equal(mark.length,1);assert.equal(captureCount,1);
 assert.deepEqual((await readRecordedParking(env.XILE_DB,{user:uid,scope,me,clock,version:2,requireVehicleInstance:true})).pose,position);
 assert.equal(reconnect.prepare('SELECT count(*) AS n FROM world63_parked_pose_fixture WHERE occupied=1').get().n,1);
 assert.equal(reconnect.prepare('SELECT deposit FROM bank_accounts').get().deposit,37);
 assert.equal(reconnect.prepare("SELECT body FROM society_entities WHERE kind='people'").get().body,JSON.stringify(me));
});