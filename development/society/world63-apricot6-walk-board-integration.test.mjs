import assert from 'node:assert/strict';
import test from 'node:test';
import {DatabaseSync} from 'node:sqlite';
import {makeApricot6PrivateFootCursor} from './world63-apricot6-private-foot-cursor.mjs';
import {apricot6AtomicSeatIsolatedDDL} from './world63-apricot6-boarding-schema.mjs';
import {completeApricot6Boarding} from './world63-apricot6-boarding-receipt.mjs';
import {apricot6SeatReadEntry} from './world63-apricot6-seat-read.mjs';
import {region,simulate} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {blocker,streetStops} from '../../site/city2d-geometry.js';
import {apricotBusAt,compileApricotBus} from '../../site/city2d-physical-bus.js';
import {streetBusAccess} from '../../site/city2d-vehicles.js';
import {streetBusStandingPoint} from '../../site/city2d-traffic.js';
import {dualPhaseV1} from './world-clock-contract.mjs';
import {makeApricot6IsolatedWalking} from './world63-apricot6-isolated-walking.mjs';

assert.equal(process.env.CITY_NATIONAL,'1');
const world=region(simulate(0)); world.at(...streetStops.home.slice(0,2)).stops=streetStops;
expand(world,0,()=>{});
const route=compileApricotBus(world),bus=apricotBusAt(100,route),door=streetBusAccess(bus),curb=streetBusStandingPoint(bus,door);
assert.equal(door.side,1);
const {x,y}={x:Math.round(curb.x),y:Math.round(curb.y)};
const options=[['east',1,0],['west',-1,0],['north',0,-1],['south',0,1]];
const [direction,dx,dy]=options.find(([,a,b])=>Array.from({length:10},(_,i)=>!blocker('street',x-i*a,y-i*b,world,true)).every(Boolean));
const scope={uid:'fake-user',cid:'fake-role',generation:3,worldEpoch:'national-initial-world.formal.v2:1800000000000',topologyVersion:'official-shapes-fixture',restricted:false};
const boot={protocol:dualPhaseV1,motionMs:100,worldMs:1_000_000,paused:false,rate:1.5,revision:12};
function ownerFixture(start={}){
 const owner=Object.freeze({});
 let control={...scope,owner,mode:'street-foot',level:'surface',controlRevision:2,frameRevision:4,blockerRevision:10,clockRevision:12,walk:155};
 control.authorizedStart={...control,x,y,direction:null,motionMs:boot.motionMs,worldMs:boot.worldMs,...start};
 let sample=boot,current=null,bodies=[],race=()=>{},calls=0;
 const svc=makeApricot6IsolatedWalking({owner,world,readClock:async()=>sample,
  readControl:async()=>({...control}),readMotion:async()=>current,
  readBlockerFrame:async request=>({...request,bodies}),
  commitMotion:async(expected,next)=>{
   race();
   if(control.mode!==expected.mode||control.level!==expected.level||!['uid','cid','generation','worldEpoch','topologyVersion','controlRevision',
    'frameRevision','blockerRevision','clockRevision'].every(k=>control[k]===expected[k])||
    ['motionMs','worldMs'].some(k=>sample[k]!==expected[k]))return false;
   calls++;current=next;control={...control,frameRevision:next.frameRevision};return true;
  }});
 return {svc,clock:()=>sample,latest:()=>svc.readLatestCommittedFootFrame(scope),raw:()=>current,calls:()=>calls,
  time:(d,patch={})=>{sample={...boot,motionMs:boot.motionMs+d,worldMs:boot.worldMs+Math.round(d*boot.rate),...patch}},
  race:f=>{race=f},control:p=>{control={...control,...p}},bodies:p=>{bodies=p}};
}

function authorityDB(t){
 const db=new DatabaseSync(':memory:');
 t.after(()=>db.close());
 db.exec(`PRAGMA foreign_keys=ON;
 CREATE TABLE users(id TEXT PRIMARY KEY);
 CREATE TABLE society_world(singleton INTEGER PRIMARY KEY,version INTEGER NOT NULL,body TEXT NOT NULL);
 CREATE TABLE society_entities(kind TEXT,entity_id TEXT,revision INTEGER,body TEXT,PRIMARY KEY(kind,entity_id));
 CREATE TABLE society_receipts(actor TEXT,request_id TEXT,command TEXT,version INTEGER,world_ms INTEGER,delta INTEGER);
 INSERT INTO users VALUES ('fake-user');
 INSERT INTO society_world VALUES(1,2,'{"format":2}');
 INSERT INTO society_entities VALUES('people','fake-user',2,'{"cid":"fake-role","generation":3}');
 INSERT INTO society_receipts VALUES ('','national-initial-world.formal.v2','initial-national-world',2,1800000000000,0);
 CREATE TABLE wallet_untouched(value INTEGER);INSERT INTO wallet_untouched VALUES(31);`);
 db.exec(apricot6AtomicSeatIsolatedDDL);
 const prepare=sql=>{
  const ids=[],q=sql.replace(/\?(\d+)/g,(_,i)=>(ids.push(+i-1),'?'));
  return {bind(...params){const p=ids.length?ids.map(i=>params[i]):params;
   return {async first(){return db.prepare(q).all(...p)[0]??null},
    async run(){return db.prepare(q).run(...p)}};
  }};
 };
 const receipt=()=>db.prepare('SELECT receipt_id,foot_revision,boarded_motion_ms,boarded_world_ms,fare FROM world63_apricot6_boarding_receipts').all();
 const seat=()=>db.prepare('SELECT receipt_id,vehicle_id,service_cycle,revoked_motion_ms FROM world63_apricot6_active_seats').all();
 return {db,adapter:{prepare},receipt,seat};
}

test('real right-curb step to private foot snapshot to original seat to refresh; motion scope mismatch has no seat',async t=>{
 // The fixture mints the authoritative start/clock/blocker frame and
 // controller CAS. The actual service computes the step/persisted frame.
 const motion=ownerFixture({x:x-9*dx,y:y-9*dy});
 const auth=authorityDB(t);
 const mirror=makeApricot6PrivateFootCursor({enabled:true,topologyVersion:scope.topologyVersion,
  readLatestCommittedFootFrame:motion.svc.readLatestCommittedFootFrame});
 const advance=async()=>{
  const latest=await motion.latest();
  assert.deepEqual([latest.x,latest.y],[x,y]);
  const result=await mirror(auth.adapter,scope,motion.clock());assert.equal(result.state,'current');
  assert.equal(result.frameRevision,latest.frameRevision);
  return result;
 };
 const platform=async claim=>{
  const f=await motion.latest(),c=motion.clock();
  if(!f||f.frameRevision!==claim.footRevision||f.motionMs!==c.motionMs||f.worldMs!==c.worldMs)return null;
  return {...claim,clockRevision:c.revision,motionMs:c.motionMs,bodies:[]};
 };
 const board=proof=>completeApricot6Boarding(auth.adapter,{...scope,clock:motion.clock()},proof,
  {freePilotApproved:true,route,world,topologyVersion:scope.topologyVersion,readAuthoritativePlatformFrame:platform});
 assert.equal((await motion.svc.command(scope,{op:'start',direction})).ok,true);
 motion.time(250);
 assert.equal((await motion.svc.command(scope,{op:'stop'})).ok,true);
 const proof=await advance();
 // Movement advances the frame even at rest; the older mirror cannot claim
 // a newer obstruction/foot sample from that service with old proof.
 motion.time(251);
 assert.equal((await motion.svc.tick(scope)).ok,true);
 assert.equal((await board(proof.proof)).code,'platform-authority-unavailable');
 assert.deepEqual([auth.receipt().length,auth.seat().length],[0,0]);

 const so=await advance();
 const r=await board(so.proof);
 assert.equal(r.ok,true,JSON.stringify(r));assert.equal(r.originalSeat,true);
 assert.equal(r.boardedMotionMs,motion.clock().motionMs);
 assert.equal(r.boardedWorldMs,motion.clock().worldMs);
 assert.equal(r.from,bus.atStop);assert.equal(r.to,bus.nextStop);
 const next=await board(so.proof);assert.equal(next.receiptId,r.receiptId);assert.equal(next.replay,true);
 assert.deepEqual(auth.receipt().map(s=>[s.receipt_id,s.foot_revision,s.boarded_motion_ms,s.boarded_world_ms,s.fare]),
  [[r.receiptId,so.frameRevision,r.boardedMotionMs,r.boardedWorldMs,0]]);
 assert.deepEqual(auth.seat().map(s=>[s.receipt_id,s.vehicle_id,s.service_cycle,s.revoked_motion_ms]),[[r.receiptId,r.vehicleId,r.cycle,null]]);
 // In the fixture the controller switch is explicit. It is not guaranteed by
 // boarding write alone in the deployment candidate and must be wired by the
 // same future authority transaction, with a foot-proof retirement.
 motion.control({mode:'bus-seat',controlRevision:3});
 assert.equal(await motion.latest(),null);
 assert.equal((await motion.svc.command(scope,{op:'start',direction})).code,'walking-control-unavailable');

 const riding=Math.floor((r.arrivalMotionMs+r.boardedMotionMs)/2);
 const get=apricot6SeatReadEntry({enabled:true,topologyVersion:scope.topologyVersion,route,
  authenticateWorld63:async()=>scope.uid,
  readAuthority:async()=>({ok:true,uid:scope.uid,clock:{...boot,motionMs:riding,worldMs:boot.worldMs+riding*2}})});
 const total=()=>auth.db.prepare('SELECT total_changes() AS n').get().n;
 const before=total(),response=await get(new Request('https://test.invalid/api/world/world63/society/apricot6-active-seat',
  {headers:{'X-Xile-Map-Mode':'national-63'}}),{XILE_DB:auth.adapter});
 const view=await response.json();assert.equal(response.status,200);
 assert.equal(view.state,'riding');assert.equal(view.vehicleId,r.vehicleId);assert.equal(view.cycle,r.cycle);
 assert.equal(view.receiptId,undefined);assert.equal(total(),before);
 assert.equal(auth.db.prepare('SELECT value FROM wallet_untouched').get().value,31);
});
