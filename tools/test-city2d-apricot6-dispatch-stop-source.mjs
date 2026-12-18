// CITY_NATIONAL=1 node --experimental-default-type=module tools/test-city2d-apricot6-dispatch-stop-source.mjs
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
import {observeApricot6Exit} from '../development/society/world63-apricot6-exit-gate.mjs';
import {completeApricot6Boarding} from '../development/society/world63-apricot6-boarding-receipt.mjs';

assert.equal(process.env.CITY_NATIONAL,'1');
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
 const base={freePilotApproved:true,topologyVersion,route,world,
  readAuthoritativePlatformFrame:async e=>({...e,bodies:[],clockRevision:a.clock.revision,motionMs:boardAt})};
 const seat=await completeApricot6Boarding(adapter,a,tracked.proof,base);
 assert.equal(seat.ok,true);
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
 const raw=make();
 // A nominally open static timetable slot with no earlier movement witness is not evidence.
 assert.equal(await tick(raw,nominal+20),false);
 assert.equal(await tick(raw,nominal+120),false);
 assert.equal((await gate(raw)).code,'exit-authority-unavailable');
 const firstSource=make();
 for(const at of [nominal-220,nominal-120]){
  assert.equal(apricotBusAt(at,route).stopped,false);assert.equal(await tick(firstSource,at),false)
 }
 assert.equal(await tick(firstSource,nominal+20),false,'one stationary sample is not settled');
 blocks=true;
 assert.equal(await tick(firstSource,nominal+120),false);
 assert.equal((await gate(firstSource)).code,'exit-authority-unavailable');
 blocks=false;
 const real=make();
 for(const at of [nominal-220,nominal-120,nominal+20])assert.equal(await tick(real,at),false);
 assert.equal(await tick(real,nominal+120),true);
 const accepted=await gate(real);assert.equal(accepted.state,'door-open');
 assert.equal(accepted.stop,seat.to);
 assert.equal(accepted.boardedCycle,seat.cycle);assert.equal(accepted.arrivalCycle,seat.cycle+(boardAt===returning?1:0));
 assert.equal(lastRelevant.receiptId,seat.receiptId);
 dwall+=251;
 assert.equal((await gate(real)).code,'exit-authority-unavailable','old parked frame expires even without another tick');
 assert.equal(db.prepare('SELECT revoked_motion_ms FROM world63_apricot6_active_seats').get().revoked_motion_ms,null);
 assert.equal(db.prepare('SELECT value FROM wallet_untouched').get().value,31);
 db.close();
 return {from:seat.from,to:seat.to,boardedCycle:seat.cycle,arrivalCycle:accepted.arrivalCycle,
  phases:[nominal-220,nominal-120,nominal+20,nominal+120]};
}
console.log(JSON.stringify({routes:[await scenario(first),await scenario(returning)],earlyStaticWindowDenied:true,
 trafficObstructionDenied:true,expiredFrameDenied:true,seatClosed:false,formal:false}));
