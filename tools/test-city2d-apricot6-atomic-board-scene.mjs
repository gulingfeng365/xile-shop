// CITY_NATIONAL=1 node --experimental-default-type=module tools/test-city2d-apricot6-atomic-board-scene.mjs
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {region,simulate} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {streetStops} from '../site/city2d-geometry.js';
import {apricotBusAt,compileApricotBus} from '../site/city2d-physical-bus.js';
import {streetBusAccess} from '../site/city2d-vehicles.js';
import {streetBusStandingPoint} from '../site/city2d-traffic.js';
import {dualPhaseV1} from '../development/society/world-clock-contract.mjs';
import {makeApricot6PrivateFootCursor} from '../development/society/world63-apricot6-private-foot-cursor.mjs';
import {apricot6AtomicBoardSceneIsolatedDDL} from '../development/society/world63-apricot6-board-scene-schema.mjs';
import {completeApricot6Boarding,completeApricot6BoardingWithSceneFence} from '../development/society/world63-apricot6-boarding-receipt.mjs';

assert.equal(process.env.CITY_NATIONAL,'1');
import {makeApricot6FirstBoardScene} from '../development/society/world63-apricot6-first-board-scene.mjs';
const world=region(simulate(0));world.at(...streetStops.home.slice(0,2)).stops=streetStops;
expand(world,0,()=>{});
const route=compileApricotBus(world);
assert.deepEqual(route.stations.map(s=>s.name),['杏花北苑','杏花北苑西南站']);
const first=100;
const topologyVersion='apricot6-authoritatively-audited-fixture';
const worldMs=1802480205842,revision=7;
const clock=(motionMs=first)=>({protocol:dualPhaseV1,motionMs,worldMs:worldMs+Math.floor(motionMs*1.5),revision,rate:1.5,paused:false});
const actor=motionMs=>({uid:'account-fixture',cid:'character-alpha',generation:6,
 worldEpoch:'national-initial-world.formal.v2:1800000000000',restricted:false,clock:clock(motionMs)});



async function scenario(action){
 const boardAt=first;
 const a=actor(boardAt),db=new DatabaseSync(':memory:');
 db.exec(`PRAGMA foreign_keys=ON;
 CREATE TABLE users(id TEXT PRIMARY KEY);
 CREATE TABLE society_world(singleton INTEGER PRIMARY KEY,version INTEGER NOT NULL,body TEXT NOT NULL);
 CREATE TABLE society_entities(kind TEXT,entity_id TEXT,revision INTEGER,body TEXT,PRIMARY KEY(kind,entity_id));
 CREATE TABLE society_receipts(actor TEXT,request_id TEXT,command TEXT,version INTEGER,world_ms INTEGER,delta INTEGER);
 INSERT INTO users VALUES('account-fixture');
 INSERT INTO society_world VALUES(1,2,'{"format":2}');
 INSERT INTO society_receipts VALUES ('','national-initial-world.formal.v2','initial-national-world',2,1800000000000,0);
 CREATE TABLE wallet_untouched(value INTEGER);INSERT INTO wallet_untouched VALUES(31);`+
 apricot6AtomicBoardSceneIsolatedDDL);
 db.prepare("INSERT INTO society_entities VALUES('people',?,2,?)").run(a.uid,JSON.stringify({cid:a.cid,generation:a.generation}));
 let beforeWrite=()=>{},attempts=0;
 const adapter={prepare(q){const keys=[],sql=q.replace(/\?(\d+)/g,(_,n)=>(keys.push(+n-1),'?'));
  return {bind(...p){const args=keys.length?keys.map(k=>p[k]):p;
   return {first:async()=>db.prepare(sql).get(...args)??null,run:async()=>{if(q.startsWith('INSERT INTO world63_apricot6_boarding_receipts')){attempts++;beforeWrite();}
    return db.prepare(sql).run(...args)}}
  }}}};
 const B=apricotBusAt(boardAt,route),q=streetBusStandingPoint(B,streetBusAccess(B));
 const owner=Object.freeze({}),ground=world.busGroundRevision?.()??0;
 const cursor=makeApricot6PrivateFootCursor({enabled:true,topologyVersion,readLatestCommittedFootFrame:async()=>({
  uid:a.uid,cid:a.cid,generation:a.generation,worldEpoch:a.worldEpoch,topologyVersion,x:Math.round(q.x),y:Math.round(q.y),
  source:'authoritative-world63-motion',room:'street',locomotion:'foot',frameRevision:31,
  clockRevision:a.clock.revision,motionMs:a.clock.motionMs,worldMs:a.clock.worldMs
 })});
 const tracked=await cursor(adapter,a,a.clock);assert.equal(tracked.state,'current');
 const revisions={frameRevision:31,clockRevision:a.clock.revision,controlRevision:40,blockerRevision:36,
  observationRevision:28,motionMs:a.clock.motionMs,worldMs:a.clock.worldMs,groundRevision:ground};
 const scope=[a.uid,a.cid,a.generation,a.worldEpoch,topologyVersion];
 db.prepare(`INSERT INTO world63_apricot6_motion_control
  (uid,cid,generation,world_epoch,topology_version,locomotion,control_revision,frame_revision,
   blocker_revision,clock_revision,motion_ms,world_ms) VALUES(?,?,?,?,?,'street-foot',?,?,?,?,?,?)`)
   .run(...scope,revisions.controlRevision,revisions.frameRevision,revisions.blockerRevision,revisions.clockRevision,
    revisions.motionMs,revisions.worldMs);
 const door=streetBusAccess(B),foot={x:Math.round(q.x),y:Math.round(q.y),level:'surface',room:'street',locomotion:'foot',...revisions};
 assert.equal(door.side,1);
 const now=()=>db.prepare("SELECT CAST((julianday('now')-2440587.5)*86400000 AS INTEGER) AS ms").get().ms;
 const init=now();
 db.prepare(`INSERT INTO world63_apricot6_board_fences
  (proof_id,uid,cid,generation,world_epoch,topology_version,route_key,vehicle_id,service_cycle,from_stop,to_stop,
   foot_x,foot_y,door_side,door_clear,clock_revision,motion_ms,world_ms,frame_revision,control_revision,
   blocker_revision,ground_revision,observation_revision,valid_from_wall_ms,expires_wall_ms)
  VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,1,1,?,?,?,?,?,?,?,?,?,?)`)
  .run(tracked.proof,...scope,B.route,B.route,B.cycle,B.atStop,B.nextStop,foot.x,foot.y,
   revisions.clockRevision,revisions.motionMs,revisions.worldMs,revisions.frameRevision,revisions.controlRevision,
   revisions.blockerRevision,ground,revisions.observationRevision,init-10,init+235);
 let reads=0,lastVerified=0;
 const readAuthoritativePlatformFrame=makeApricot6FirstBoardScene({enabled:true,mode:'isolated-fixture',owner,route,world,topologyVersion,
  requireObservationRevision:true,readPinnedClock:async()=>({owner,worldEpoch:a.worldEpoch,topologyVersion,clock:a.clock}),
  readCommittedBoardScene:async (o,e)=>{
   assert.equal(o,owner);reads++;
   const row=db.prepare('SELECT observation_revision,revoked,consumed_receipt_id FROM world63_apricot6_board_fences WHERE proof_id=?').get(tracked.proof);
   if(row.revoked||row.consumed_receipt_id)return null;
   return {...e,...revisions,owner,source:'synthetic-committed-apricot6-scene',complete:true,foot,
    coverage:{left:B.x-250,right:B.x+250,top:B.y-250,bottom:B.y+250},bodies:[],
    bus:{...B,...revisions,vehicleId:B.route,level:'surface'},observationRevision:row.observation_revision}
  },
  confirmCommittedBoardScene:async (o,v)=>{
   const row=db.prepare('SELECT observation_revision,revoked FROM world63_apricot6_board_fences WHERE proof_id=?').get(v.proof);
   if(o!==owner||row?.revoked||row?.observation_revision!==v.observationRevision)return false;
   lastVerified++;return true
  }
 });
 const options={isolation:'fixture-only',freePilotApproved:true,route,world,topologyVersion,readAuthoritativePlatformFrame};
 const board=()=>completeApricot6BoardingWithSceneFence(adapter,a,tracked.proof,options);
 const stats=()=>['boarding_receipts','active_seats','board_consumptions','boarding_handoffs'].map(t=>
  db.prepare('SELECT count(*) AS n FROM world63_apricot6_'+t).get().n);
 if(action==='concurrent'){
  const results=await Promise.all([board(),board()]);
  assert.ok(results.every(r=>r.ok),JSON.stringify(results));
  assert.equal(results.filter(r=>r.replay===false).length,1);
  assert.equal(results.filter(r=>r.replay===true).length,1);
  assert.equal(results[0].receiptId,results[1].receiptId);
  assert.ok(results.every(r=>r.fare===0));
  assert.deepEqual(stats(),[1,1,1,1]);
  const live=db.prepare('SELECT locomotion,receipt_id,frame_revision,control_revision FROM world63_apricot6_motion_control').get();
  assert.deepEqual({...live},{locomotion:'bus-seat',receipt_id:results[0].receiptId,frame_revision:32,control_revision:41});
  assert.equal(db.prepare('SELECT proof_id FROM world63_apricot6_boarding_feet').get().proof_id,'retired:'+live.receipt_id);
  const consumed=db.prepare('SELECT consumed_receipt_id FROM world63_apricot6_board_fences').get().consumed_receipt_id;
  assert.equal(consumed,live.receipt_id);
 }else{
  beforeWrite=()=>{
   assert.ok(lastVerified>0,'mutation must occur after the accepted read');
   beforeWrite=()=>{};
   if(action==='revoked')db.prepare('UPDATE world63_apricot6_board_fences SET revoked=1').run();
   if(action==='expired')db.prepare('UPDATE world63_apricot6_board_fences SET valid_from_wall_ms=?,expires_wall_ms=?').run(now()-250,now()-1);
   if(action==='changed-door')db.prepare('UPDATE world63_apricot6_board_fences SET door_clear=0, observation_revision=observation_revision+1').run();
   if(action==='wrong-foot')db.prepare('UPDATE world63_apricot6_board_fences SET foot_x=foot_x+1').run();
   if(action==='missing-trigger')db.exec('DROP TRIGGER world63_apricot6_consume_board_scene');
  };
  const result=action==='old-entry'?await completeApricot6Boarding(adapter,a,tracked.proof,options):await board();
  assert.equal(result.ok,false,action);assert.equal(attempts,1,action);
  assert.deepEqual(stats(),[0,0,0,0],action);
  assert.equal(db.prepare('SELECT locomotion FROM world63_apricot6_motion_control').get().locomotion,'street-foot');
  assert.equal(db.prepare('SELECT proof_id FROM world63_apricot6_boarding_feet').get().proof_id,tracked.proof);
  assert.equal(db.prepare('SELECT consumed_receipt_id FROM world63_apricot6_board_fences').get().consumed_receipt_id,null);
 }
 assert.ok(reads>=1);assert.equal(db.prepare('SELECT value FROM wallet_untouched').get().value,31);
 db.close();
 return {action,twoCallsSameReceipt:action==='concurrent',atomicState:action==='concurrent'?'one-original-seat':'no-state-change',fare:0};
}
const actions=['concurrent','revoked','expired','changed-door','wrong-foot','missing-trigger','old-entry'];
const results=[];
for(const action of actions)results.push(await scenario(action));
console.log(JSON.stringify({isolatedSynthetic:true,at:route.stations[0].name,results}));
