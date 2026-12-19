// CITY_NATIONAL=1 node --experimental-default-type=module tools/test-city2d-apricot6-first-board-scene.mjs
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {region,simulate} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {streetStops} from '../site/city2d-geometry.js';
import {apricotBusAt,compileApricotBus} from '../site/city2d-physical-bus.js';
import {streetBusAccess} from '../site/city2d-vehicles.js';
import {streetBusStandingPoint} from '../site/city2d-traffic.js';
import {dualPhaseV1} from '../development/society/world-clock-contract.mjs';
import {apricot6ExitMotionIsolatedDDL} from '../development/society/world63-apricot6-exit-motion-schema.mjs';
import {makeApricot6PrivateFootCursor} from '../development/society/world63-apricot6-private-foot-cursor.mjs';
import {apricot6AtomicSeatIsolatedDDL} from '../development/society/world63-apricot6-boarding-schema.mjs';
import {observeApricot6Exit,closeApricot6SeatAtArrival} from '../development/society/world63-apricot6-exit-gate.mjs';
import {completeApricot6Boarding} from '../development/society/world63-apricot6-boarding-receipt.mjs';

assert.equal(process.env.CITY_NATIONAL,'1');
import {makeApricot6FirstBoardScene} from '../development/society/world63-apricot6-first-board-scene.mjs';
import {readApricot6Seat} from '../development/society/world63-apricot6-seat-read.mjs';
const world=region(simulate(0));world.at(...streetStops.home.slice(0,2)).stops=streetStops;
expand(world,0,()=>{});
const route=compileApricotBus(world);
assert.deepEqual(route.stations.map(s=>s.name),['杏花北苑','杏花北苑西南站']);
const [first,returning]=[100,Math.ceil(route.legs[0].travel+9000)+100];
const topologyVersion='apricot6-authoritatively-audited-fixture';
const worldMs=1802480205842,revision=7;
const clock=(motionMs=first)=>({protocol:dualPhaseV1,motionMs,worldMs:worldMs+Math.floor(motionMs*1.5),revision,rate:1.5,paused:false});
const actor=motionMs=>({uid:'account-fixture',cid:'character-alpha',generation:6,
 worldEpoch:'national-initial-world.formal.v2:1800000000000',restricted:false,clock:clock(motionMs)});


import {makeApricot6DispatchStopSource} from '../development/society/world63-apricot6-dispatch-stop-source.mjs';

async function scenario(boardAt){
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
 apricot6AtomicSeatIsolatedDDL+apricot6ExitMotionIsolatedDDL);
 db.prepare("INSERT INTO society_entities VALUES('people',?,2,?)").run(a.uid,JSON.stringify({cid:a.cid,generation:a.generation}));
 const adapter={prepare(q){const keys=[],sql=q.replace(/\?(\d+)/g,(_,n)=>(keys.push(+n-1),'?'));
  return {bind(...p){const args=keys.length?keys.map(k=>p[k]):p;
   return {first:async()=>db.prepare(sql).get(...args)??null,run:async()=>db.prepare(sql).run(...args)}
  }}}};
 const B=apricotBusAt(boardAt,route),q=streetBusStandingPoint(B,streetBusAccess(B));
 const owner=Object.freeze({}),ground=world.busGroundRevision?.()??0;
 const cursor=makeApricot6PrivateFootCursor({enabled:true,topologyVersion,readLatestCommittedFootFrame:async()=>({
  uid:a.uid,cid:a.cid,generation:a.generation,worldEpoch:a.worldEpoch,topologyVersion,x:Math.round(q.x),y:Math.round(q.y),
  source:'authoritative-world63-motion',room:'street',locomotion:'foot',frameRevision:31,
  clockRevision:a.clock.revision,motionMs:a.clock.motionMs,worldMs:a.clock.worldMs
 })});
 const tracked=await cursor(adapter,a,a.clock);assert.equal(tracked.state,'current');
 let mode='no-vehicle',frameStill=true;
 const readAuthoritativePlatformFrame=makeApricot6FirstBoardScene({enabled:true,mode:'isolated-fixture',owner,route,world,topologyVersion,
  readPinnedClock:async()=>({owner,worldEpoch:a.worldEpoch,topologyVersion,clock:a.clock}),
  readCommittedBoardScene:async(o,e)=>{
   assert.equal(o,owner);
   const pin={frameRevision:31,clockRevision:e.clockRevision,motionMs:e.motionMs,worldMs:e.worldMs};
   const body={...pin,x:q.x,y:q.y,c:1,s:0,halfLength:20,halfWidth:20,level:'surface'};
   return {...e,owner,source:'synthetic-committed-apricot6-scene',complete:true,frameRevision:31,
    blockerRevision:36,controlRevision:40,coverage:{left:B.x-250,right:B.x+250,top:B.y-250,bottom:B.y+250},
    foot:{...pin,x:Math.round(q.x),y:Math.round(q.y),level:'surface',room:'street',locomotion:'foot',controlRevision:40},
    bus:mode==='no-vehicle'?null:{...B,...pin,vehicleId:mode==='wrong-vehicle'?'another-vehicle':B.route,level:'surface'},
    bodies:mode==='occupied-right-door'?[body]:[]}
  },
  confirmCommittedBoardScene:async(o,f)=>o===owner&&f.frameRevision===31&&f.controlRevision===40&&frameStill
 });
 const base={freePilotApproved:true,topologyVersion,route,world,readAuthoritativePlatformFrame};
 const count=()=>db.prepare('SELECT count(*) AS n FROM world63_apricot6_boarding_receipts').get().n;
 const board=()=>completeApricot6Boarding(adapter,a,tracked.proof,base);
 for(const cause of ['no-vehicle','wrong-vehicle','occupied-right-door']){
  mode=cause;assert.equal((await board()).code,'platform-authority-unavailable',cause);assert.equal(count(),0);
 }
 mode='actual-synthetic-scene';frameStill=false;assert.equal((await board()).code,'platform-authority-unavailable');
 assert.equal(count(),0);frameStill=true;
 const seat=await board();
 assert.equal(seat.ok,true,JSON.stringify(seat));
 assert.equal(seat.originalSeat,true);assert.equal(seat.replay,false);
 const changes=()=>db.prepare('SELECT total_changes() AS n').get().n;
 const initial=changes(),retry=await board();
 assert.equal(retry.replay,true);assert.equal(retry.receiptId,seat.receiptId);assert.equal(seat.fare,0);
 assert.equal(count(),1);assert.equal(changes(),initial);
 const mid=Math.floor((a.clock.motionMs+seat.arrivalMotionMs)/2);
 const readOnly={prepare:(sql)=>{assert.match(sql.trim(),/^(WITH|SELECT)\b/);
  assert.doesNotMatch(sql,/\b(INSERT|UPDATE|DELETE|REPLACE)\b/i);return adapter.prepare(sql);}};
 const observeSeat=(at,arrival)=>readApricot6Seat(readOnly,a.uid,clock(at),{route,topologyVersion,arrival,scope:a});
 const freshRead=await observeSeat(mid);
 assert.equal(freshRead.state,'riding');assert.equal(freshRead.route,seat.route);assert.equal(freshRead.vehicleId,seat.vehicleId);
 assert.equal(freshRead.cycle,seat.cycle);assert.equal(freshRead.to,seat.to);assert.equal(freshRead.receiptId,undefined);
 assert.equal(changes(),initial);
 const nominal=Math.ceil(seat.arrivalMotionMs);
 let phase=nominal,dwall=0,frames=100,blocks=false,lastRelevant=null;
 const make=()=>makeApricot6DispatchStopSource({enabled:true,owner,route,world,worldEpoch:a.worldEpoch,topologyVersion,now:()=>dwall,
  readPinnedDispatchClock:async()=>({owner,worldEpoch:a.worldEpoch,topologyVersion,clock:clock(phase)}),
  readSameTickTraffic:async (o,pin,area)=>{
   assert.equal(o,owner);assert.equal(pin.motionMs,phase);assert.equal(pin.groundRevision,ground);
   const p=apricotBusAt(phase,route);
   return {owner,source:'isolated-authoritative-local-traffic',complete:true,...pin,frameRevision:frames,blockerRevision:50,
    coverage:{left:area.x-240,right:area.x+240,top:area.y-240,bottom:area.y+240},
    bodies:blocks?[{x:p.x,y:p.y,c:1,s:0,level:'surface',halfWidth:30,halfLength:30,kind:'car'}]:[]}
  },
  readCommittedSeatedMotion:async(o,expected)=>{
   assert.equal(o,owner);lastRelevant=expected;
   const row=db.prepare(`SELECT uid,cid,generation,world_epoch,topology_version,vehicle_id,service_cycle
    FROM world63_apricot6_active_seats WHERE receipt_id=? AND revoked_motion_ms IS NULL`).get(expected.receiptId);
   return row&&{...expected,owner,source:'authoritative-world63-motion',locomotion:'bus-seat',
    uid:row.uid,cid:row.cid,generation:row.generation,worldEpoch:row.world_epoch,topologyVersion:row.topology_version,
    vehicleId:row.vehicle_id,boardedCycle:row.service_cycle,frameRevision:frames,blockerRevision:50,controlRevision:85}
  }
 });
 const tick=async(src,at)=>{
  dwall+=100;phase=at;frames++;
  return src.tick(owner)
 };
 const gate=src=>observeApricot6Exit(adapter,{...a,clock:clock(phase)},{...base,
  readAuthoritativeExitFrame:src.readAuthoritativeExitFrame});
 const real=make();
 // No waiter may turn a predicted arrival into landing; move in the real route
 // simulator, then settle against the test scene for a same-run stop.
 phase=nominal+120;
 assert.equal((await gate(real)).code,'exit-authority-unavailable');
 phase=mid;assert.equal((await gate(real)).code,'not-arrived');
 for(const at of [nominal-220,nominal-120,nominal+20])assert.equal(await tick(real,at),false);
 assert.equal(await tick(real,nominal+120),true);
 const permitted=await gate(real);
 assert.equal(permitted.state,'door-open');assert.equal(permitted.stop,seat.to);
 assert.equal(lastRelevant.receiptId,seat.receiptId);
 // Reusable real SQLite close requires the already-committed seated-motion
 // row. Here the isolated engine simulation is its explicitly synthetic source.
 db.prepare(`INSERT INTO world63_apricot6_exit_motion
  (uid,cid,generation,world_epoch,topology_version,seat_id,vehicle_id,boarded_cycle,arrival_cycle,
  stop,clock_revision,motion_ms,world_ms,frame_revision,locomotion) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,'seated')`)
  .run(a.uid,a.cid,a.generation,a.worldEpoch,topologyVersion,seat.receiptId,seat.vehicleId,seat.cycle,
   permitted.arrivalCycle,seat.to,revision,phase,clock(phase).worldMs,frames);
 const localArrival={freePilotApproved:true,world,readAuthoritativeExitFrame:real.readAuthoritativeExitFrame};
 const atStop=await observeSeat(phase,localArrival);
 assert.equal(atStop.state,'awaiting-exit');assert.equal(atStop.stop,seat.to);
 const exit=await closeApricot6SeatAtArrival(adapter,{...a,clock:clock(phase)},
  {...base,readAuthoritativeExitFrame:real.readAuthoritativeExitFrame});
 assert.equal(exit.state,'seat-closed',JSON.stringify(exit));
 const after=await observeSeat(phase,localArrival);
 assert.equal(after.state,'none');
 assert.equal((await closeApricot6SeatAtArrival(adapter,{...a,clock:clock(phase)},
  {...base,readAuthoritativeExitFrame:real.readAuthoritativeExitFrame})).ok,false);
 assert.equal(db.prepare('SELECT revoked_motion_ms FROM world63_apricot6_active_seats').get().revoked_motion_ms,phase);
 assert.equal(db.prepare('SELECT value FROM wallet_untouched').get().value,31);
 assert.equal(count(),1);
 const landing=db.prepare('SELECT landing_x,landing_y FROM world63_apricot6_exit_motion').get();
 const right=streetBusStandingPoint(apricotBusAt(phase,route));
 assert.deepEqual({...landing},{landing_x:right.x,landing_y:right.y});
 db.close();
 return {from:seat.from,to:seat.to,cycle:seat.cycle,states:['board:original','read:riding','read:awaiting-exit','seat-closed','read:none'],
  duplicateCharge:false,boardings:1};
}
console.log(JSON.stringify({isolatedSynthetic:true,...await scenario(first)}));
