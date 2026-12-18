// FLEET_AUTHORITY_ROOT points to the 15fb5207 checkout's development/society.
// CITY_NATIONAL=1 FLEET_AUTHORITY_ROOT=/that/checkout/development/society node --experimental-default-type=module tools/test-city2d-handu-shared-scene.mjs
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {region,simulate} from '../site/city2d-region.js';
import {streetStops,blocker} from '../site/city2d-geometry.js';
import {expand} from '../site/city2d-roam.js';
import {regionalCityBuses} from '../site/city2d-regional-bus.js';
import {northeastCivicBusSpecs} from '../site/city2d-northeast-civic-bus-specs.js';
import {walkingConnectionDistance} from '../site/city2d-traffic-clock.js';
import {makeHanduSharedStreetReader,makeHanduSharedStreetPilot,handuOriginSceneExtent} from '../development/society/world63-handu-shared-scene-bridge.mjs';
import {handuRoute,handuDestination,handuVehicle,handuFrom} from '../development/society/world63-handu-bus-finder-pilot.mjs';

async function fleet(n){
 assert(process.env.FLEET_AUTHORITY_ROOT,'use the existing exact Fleet 15fb5207 checkout');
 return import(pathToFileURL(resolve(process.env.FLEET_AUTHORITY_ROOT,n)));
}
const {isolatedWorldMotionScene,isolatedWorldMotionSceneDDL}=await fleet('world63-isolated-motion-scene.mjs');
const {apricot6MotionHandoffIsolatedDDL}=await fleet('world63-apricot6-motion-handoff-schema.mjs');
const {makeApricot6PrivateFootCursor}=await fleet('world63-apricot6-private-foot-cursor.mjs');
const world=region(simulate(0));world.at(...streetStops.home.slice(0,2)).stops=streetStops;expand(world,0,()=>{});
const spec=northeastCivicBusSpecs.find(x=>x.key===handuRoute),r=regionalCityBuses({specs:[spec]});
const expectedFeet={x:14722122,y:6550205},goal={x:14733763.5,y:6565307};
const query={from:expectedFeet,to:goal,accessUnits:12000};
r.planningServices(world,query);for(let n=0;n<1800&&r.planningPending(world);n++)r.pumpPlanning(world);
assert(r.planningServices(world,query).some(s=>s.from===handuFrom));
const platform=r.platform(world,handuFrom,handuRoute);
assert.deepEqual([platform.x,platform.y],[expectedFeet.x,expectedFeet.y]);
assert.equal(r.state(world,platform.x,platform.y),'operating');

const actor={uid:'local-user',cid:'local-character',generation:2,worldEpoch:'national-initial-world.formal.v2:1800000000000',
 topologyVersion:'fixture-hospatial-r136',version:2,restricted:false};
const clock={protocol:'world63-dual-phase-v1',rate:1.5,paused:false,revision:5,motionMs:1,worldMs:1800000000002};
const owner=Object.freeze({}),confirmedSession=Object.freeze({}),otherSession=Object.freeze({}),extent=handuOriginSceneExtent();
const ref={clockRevision:5,controlRevision:21,frameRevision:36,blockerRevision:15,motionMs:1,worldMs:clock.worldMs};
const db=new DatabaseSync(':memory:');
db.exec(`PRAGMA foreign_keys=ON;
 CREATE TABLE users(id TEXT PRIMARY KEY);
 CREATE TABLE sessions(token_hash TEXT PRIMARY KEY,user_id TEXT REFERENCES users(id),expires_at TEXT NOT NULL);
 CREATE TABLE society_world(singleton INTEGER PRIMARY KEY,version INTEGER NOT NULL,body TEXT);
 CREATE TABLE society_entities(kind TEXT,entity_id TEXT,revision INTEGER,body TEXT,PRIMARY KEY(kind,entity_id));
 CREATE TABLE society_receipts(actor TEXT,request_id TEXT,command TEXT,delta INTEGER,version INTEGER,world_ms INTEGER);
 CREATE TABLE handu_control(id INTEGER PRIMARY KEY, locomotion TEXT NOT NULL);
 INSERT INTO handu_control VALUES(1,'street-foot');
 CREATE TABLE handu_trips(scope TEXT PRIMARY KEY,body TEXT NOT NULL);
 CREATE TABLE handu_replay(scope TEXT,id TEXT,body TEXT NOT NULL,PRIMARY KEY(scope,id));
 `+apricot6MotionHandoffIsolatedDDL+isolatedWorldMotionSceneDDL);
db.prepare('INSERT INTO users VALUES(?)').run(actor.uid);
for(const session of ['fixture-a','fixture-b'])db.prepare('INSERT INTO sessions VALUES(?,?,?)').run(session,actor.uid,'2030-01-01');
db.prepare('INSERT INTO society_world VALUES(1,2,?)').run(JSON.stringify({format:2,now:1800000000000}));
db.prepare("INSERT INTO society_entities VALUES('people',?,2,?)").run(actor.uid,JSON.stringify({cid:actor.cid,generation:actor.generation}));
db.prepare("INSERT INTO society_receipts VALUES('','national-initial-world.formal.v2','initial-national-world',0,2,1800000000000)").run();
db.prepare(`INSERT INTO world63_apricot6_motion_control(uid,cid,generation,world_epoch,topology_version,locomotion,
 control_revision,frame_revision,blocker_revision,clock_revision,motion_ms,world_ms)
 VALUES(?,?,?,?,?,'street-foot',?,?,?,?,?,?)`).run(actor.uid,actor.cid,actor.generation,actor.worldEpoch,actor.topologyVersion,...Object.values(ref).slice(1,4),ref.clockRevision,ref.motionMs,ref.worldMs);
const sql={
 prepare(q){const offsets=[];const stmt=q.replace(/\?(\d+)/g,(_,n)=>(offsets.push(+n-1),'?'));
  return {bind(...args){const vals=offsets.length?offsets.map(i=>args[i]):args;return {
   first:async()=>db.prepare(stmt).get(...vals)??null,
   run:async()=>db.prepare(stmt).run(...vals)
  }}}}
};
const cursor=makeApricot6PrivateFootCursor({enabled:true,topologyVersion:actor.topologyVersion,
 readLatestCommittedFootFrame:async()=>({...actor,...ref,...expectedFeet,source:'authoritative-world63-motion',room:'street',locomotion:'foot'})});
assert.equal((await cursor(sql,actor,clock)).state,'current');
let parked=[],obstacles=[];
const sceneFor=(XILE_DB,auth)=>isolatedWorldMotionScene({enabled:true,env:{SOCIETY:'sandbox',WORLD63_DUAL_PHASE:'isolated-v1',XILE_DB},
 owner,topologyVersion:actor.topologyVersion,now:()=>'2027-01-01',
 readIdentity:async()=>({...actor,owner,sessionRef:auth===confirmedSession?'fixture-a':'fixture-b'}),
 captureCommittedLocalScene:async pinned=>({...pinned,source:'isolated-world63-local-physics-v1',owner,complete:true,coverage:extent,
 vehicles:parked,obstacles})});
assert.equal(await sceneFor(sql,confirmedSession).publish(owner,clock,extent),true);
const parse=(table,where,...bindings)=>JSON.parse(db.prepare('SELECT body FROM '+table+' WHERE '+where).get(...bindings)?.body??'null');
const tx={
 ...sql,getTrip:s=>parse('handu_trips','scope=?',s),
 putTrip:(s,x)=>db.prepare('INSERT OR REPLACE INTO handu_trips VALUES(?,?)').run(s,JSON.stringify(x)),
 getReplay:(s,id)=>parse('handu_replay','scope=? AND id=?',s,id),
 putReplay:(s,id,x)=>db.prepare('INSERT INTO handu_replay VALUES(?,?,?)').run(s,id,JSON.stringify(x)),
 commitLocomotion:(s,v)=>db.prepare('UPDATE handu_control SET locomotion=? WHERE id=1').run(v.locomotion)
};
let active=false,doorMode='missing';
const inTransaction=async f=>{assert(!active);db.exec('BEGIN IMMEDIATE');active=true;
 try{const res=await f(tx);db.exec('COMMIT');return res}catch(e){db.exec('ROLLBACK');throw e}
 finally{active=false}};
const readScene=makeHanduSharedStreetReader({enabled:true,owner,
 readBoundControl:async(t,a)=>{assert(active&&t===tx);return {owner,actor,clock,...ref,room:'street',
  seatSessionBinding:(a===confirmedSession?'a':'b').repeat(64),
  locomotion:db.prepare('SELECT locomotion FROM handu_control WHERE id=1').get().locomotion}},
 bindSharedScene:(t,a)=>{assert(active&&t===tx);return sceneFor(t,a)},
 readConfirmedDoor:async(t,a,covered)=>{
  assert(active&&t===tx&&a===confirmedSession);assert.deepEqual(covered,extent);
  if(doorMode==='missing')return null;
  const activeBus=r.at(world,clock.motionMs,handuRoute);
  const bus={...activeBus,...ref,level:'surface'};
  if(doorMode==='stale')bus.frameRevision--;
  return {...actor,...ref,owner,source:'isolated-handu-active-door-v1',complete:true,bus};
 }});
const walkable=(x,y)=>!blocker('street',x,y,world,true);
const pilot=makeHanduSharedStreetPilot({enabled:true,owner,inTransaction,readScene,
 nativeWalkable:walkable,walkAccess:(a,b)=>walkingConnectionDistance(a,b,{width:world.w,walkable}),walkEgress:()=>null});
const read=auth=>inTransaction(t=>readScene(t,auth));
const ask=(action,requestId)=>pilot(confirmedSession,{action,requestId,...(action==='begin'?{destinationId:handuDestination}:{})});
assert.equal(await read(otherSession),null,'same role in another signed session cannot read the incumbent scene');
assert.equal((await ask('begin','a')).state,'walk-to-approved-stop');
assert.equal((await ask('wait','w')).state,'waiting');
assert.equal((await ask('board','b')).state,'keep-waiting','parked-only shared frame does not provide a bus');
doorMode='stale';assert.equal((await ask('board','b')).state,'keep-waiting');
doorMode='matching';
parked=[{vehicleInstanceId:'531335d1-1efb-4609-9e6f-8eab079de025',kind:'registered-parked',speed:0,
 heading:0,level:'surface',x:platform.x+20,y:platform.y,frameRevision:ref.frameRevision,motionMs:1}];
assert.equal(await sceneFor(sql,confirmedSession).publish(owner,clock,extent),true);
assert.equal(await read(confirmedSession),null,'registered park without a same-frame licensed hull cannot be considered clear');
parked=[];
assert.equal(await sceneFor(sql,confirmedSession).publish(owner,clock,extent),true);
assert.equal((await read(confirmedSession)).bus?.vehicleId,handuVehicle,'genuine isolated physics geometry with same-frame door');
assert.equal((await ask('board','b')).state,'riding');
assert.equal((await ask('alight','z')).state,'identity-unavailable','incumbent street reader is not a seated arrival producer');
assert.equal(db.prepare('SELECT locomotion FROM handu_control WHERE id=1').get().locomotion,'bus-seat');
assert.equal(db.prepare('SELECT COUNT(*) AS n FROM handu_replay').get().n,3);
db.close();
console.log(JSON.stringify({sharedSqlUsed:true,leg:'street-foot through door only',sameTransaction:true,
 missingOrMismatchedFrameHeld:true,passengerArrivalNeedsNewLiveAuthority:true,official:false}));
