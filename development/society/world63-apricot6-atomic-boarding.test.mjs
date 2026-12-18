import assert from 'node:assert/strict';
import test from 'node:test';
import {DatabaseSync} from 'node:sqlite';
import {region,simulate} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {streetStops} from '../../site/city2d-geometry.js';
import {apricotBusAt,compileApricotBus} from '../../site/city2d-physical-bus.js';
import {streetBusAccess} from '../../site/city2d-vehicles.js';
import {streetBusStandingPoint} from '../../site/city2d-traffic.js';
import {dualPhaseV1} from './world-clock-contract.mjs';
import {apricot6AtomicSeatIsolatedDDL} from './world63-apricot6-boarding-schema.mjs';
import {readApricot6Seat} from './world63-apricot6-seat-read.mjs';
import {makeApricot6PrivateFootCursor} from './world63-apricot6-private-foot-cursor.mjs';
import {completeApricot6Boarding} from './world63-apricot6-boarding-receipt.mjs';

assert.equal(process.env.CITY_NATIONAL,'1');
const world=region(simulate(0));world.at(...streetStops.home.slice(0,2)).stops=streetStops;
expand(world,0,()=>{});
const route=compileApricotBus(world);
assert.deepEqual(route.stations.map(s=>s.name),['杏花北苑','杏花北苑西南站']);
const [first,returning]=[100,Math.ceil(route.legs[0].travel+9000)+100];
const topologyVersion='apricot6-authoritatively-audited-fixture';
const worldMs=1802480205842,revision=7;
const clock=(motionMs=first)=>({protocol:dualPhaseV1,motionMs,worldMs,revision,rate:1.5,paused:false});
const actor=motionMs=>({uid:'account-fixture',cid:'character-alpha',generation:6,
 worldEpoch:'national-initial-world.formal.v2:1800000000000',restricted:false,clock:clock(motionMs)});

function fixture(t,a=actor()){
 const db=new DatabaseSync(':memory:');
 t.after(()=>db.close());db.exec(`PRAGMA foreign_keys=ON;
 CREATE TABLE users(id TEXT PRIMARY KEY);
 CREATE TABLE society_world(singleton INTEGER PRIMARY KEY,version INTEGER NOT NULL,body TEXT NOT NULL);
 CREATE TABLE society_entities(kind TEXT,entity_id TEXT,revision INTEGER,body TEXT,PRIMARY KEY(kind,entity_id));
 CREATE TABLE society_receipts(actor TEXT,request_id TEXT,command TEXT,version INTEGER,world_ms INTEGER,delta INTEGER);
 INSERT INTO users VALUES ('account-fixture'),('account-other');
 INSERT INTO society_world VALUES(1,2,'{"format":2}');
 INSERT INTO society_receipts VALUES ('','national-initial-world.formal.v2','initial-national-world',2,1800000000000,0);
 CREATE TABLE wallet_untouched(value INTEGER);INSERT INTO wallet_untouched VALUES(31);
 CREATE TABLE society_presence(actor TEXT,x INTEGER,y INTEGER); `);
 db.exec(apricot6AtomicSeatIsolatedDDL);
 const player=(uid,cid,generation,extra={})=>db.prepare("INSERT OR REPLACE INTO society_entities VALUES('people',?,2,?)")
  .run(uid,JSON.stringify({cid,generation,...extra}));
 player(a.uid,a.cid,a.generation);player('account-other','character-other',a.generation);
 const bus=apricotBusAt(a.clock.motionMs,route),door=streetBusAccess(bus);
 assert.equal(door?.side,1);
 const q=streetBusStandingPoint(bus,door);
 const foot={x:Math.round(q.x),y:Math.round(q.y)};
 const put=(point=foot,{proofId='trusted-foot-1',footRev=21,topology=topologyVersion,aOwn=a}={})=>
  db.prepare(`INSERT OR REPLACE INTO world63_apricot6_boarding_feet
   VALUES (?,?,?,?,?,?,?,?,?,?,'street','foot',?,?)`).run(aOwn.uid,aOwn.cid,aOwn.generation,aOwn.worldEpoch,
    topology,proofId,footRev,aOwn.clock.revision,aOwn.clock.worldMs,aOwn.clock.motionMs,point.x,point.y);
 let beforeSeatInsert=()=>{};
 const adapter={prepare(query){const keys=[];const sql=query.replace(/\?(\d+)/g,(_,n)=>(keys.push(+n-1),'?'));
  return {bind(...p){const bound=keys.map(i=>p[i]);return {async first(){return db.prepare(sql).get(...bound)??null},async run(){return db.prepare(sql).run(...bound)}}}};
 }};
 const options={freePilotApproved:true,route,world,topologyVersion,
  readAuthoritativePlatformFrame:async q=>({...q,bodies:[],clockRevision:a.clock.revision,motionMs:a.clock.motionMs})};
 const ready=(opts=options,asActor=a,proof='trusted-foot-1')=>completeApricot6Boarding(adapter,asActor,proof,opts);
 const rows=()=>db.prepare('SELECT count(*) AS n FROM world63_apricot6_boarding_receipts').get().n;
 const readOnly={prepare(query){
  assert.match(query.trim(),/^(WITH|SELECT)\b/);
  assert.doesNotMatch(query,/\b(INSERT|UPDATE|DELETE|REPLACE|DROP)\b/i);
  return adapter.prepare(query)
 }};
 const ro=(c=a.clock,uid=a.uid,platform=options)=>readApricot6Seat(readOnly,uid,c,platform);
 const accept=async()=>{put();const r=await ready();assert.equal(r.ok,true,JSON.stringify(r));return r;};
 const seatFixture=r=>db.prepare(`INSERT INTO world63_apricot6_active_seats
  (receipt_id,uid,cid,generation,world_epoch,topology_version,service_cycle,vehicle_id,assigned_motion_ms)
  VALUES (?,?,?,?,?,?,?,?,?)`).run(r.receiptId,a.uid,a.cid,a.generation,a.worldEpoch,topologyVersion,r.cycle,r.vehicleId,r.boardedMotionMs);
 const seatCount=()=>db.prepare('SELECT count(*) AS n FROM world63_apricot6_active_seats').get().n;
 return {db,adapter,ready,player,bus,door,foot,put,rows,options,ro,accept,seatCount,intercept:x=>{beforeSeatInsert=x}};

}




test('same trusted boarding attempt competing at both real terminals commits exactly one pair',async t=>{
 for(const tm of [first,returning]){
  const a=actor(tm),f=fixture(t,a);f.put();
  const [x,y]=await Promise.all([f.ready(),f.ready()]);
  assert.equal(x.ok,true,JSON.stringify(x));assert.equal(y.ok,true,JSON.stringify(y));
  assert.equal(x.receiptId,y.receiptId);
  assert.equal(x.originalSeat,true);assert.equal(y.originalSeat,true);
  assert.deepEqual([x.replay,y.replay].sort(),[false,true]);
  assert.deepEqual([f.rows(),f.seatCount()],[1,1]);
  assert.equal((await f.ro()).state,'seated');
  assert.equal((await f.ro(clock(tm+12000))).state,'riding');
  const [link]=f.db.prepare(`SELECT r.receipt_id,s.receipt_id AS seat,s.assigned_motion_ms,r.foot_revision
   FROM world63_apricot6_boarding_receipts r JOIN world63_apricot6_active_seats s ON s.receipt_id=r.receipt_id`).all();
  assert.deepEqual([link.receipt_id,link.seat,link.assigned_motion_ms,link.foot_revision],[x.receiptId,x.receiptId,tm,21]);
  assert.equal(f.db.prepare('SELECT value FROM wallet_untouched').get().value,31);
  f.db.exec('UPDATE world63_apricot6_active_seats SET revoked_motion_ms=assigned_motion_ms');
  assert.equal((await f.ready()).ok,false);
  assert.equal((await f.ro()).state,'none');
  assert.deepEqual([f.rows(),f.seatCount()],[1,1]);
 }
});

test('abort the seat INSERT in SQLite: neither record, the same authorized attempt can retry',async t=>{
 const f=fixture(t);f.put();
 f.db.exec(`CREATE TRIGGER simulate_seat_fault BEFORE INSERT ON world63_apricot6_active_seats
  BEGIN SELECT RAISE(ABORT, 'synthetic seat failure'); END;`);
 const bad=await f.ready();
 assert.deepEqual(bad,{ok:false,code:'boarding-transaction-failed'});
 assert.deepEqual([f.rows(),f.seatCount()],[0,0]);
 assert.equal((await f.ro()).state,'none');
 f.db.exec('DROP TRIGGER simulate_seat_fault');
 const ok=await f.ready();
 assert.equal(ok.originalSeat,true);assert.equal(ok.replay,false);
 assert.deepEqual([f.rows(),f.seatCount()],[1,1]);
});

test('missing seat trigger cannot commit a receipt tagged as paired, even when the foot proof remains valid',async t=>{
 const f=fixture(t);f.put();f.db.exec('DROP TRIGGER world63_apricot6_commit_original_seat');
 assert.deepEqual(await f.ready(),{ok:false,code:'boarding-transaction-failed'});
 assert.deepEqual([f.rows(),f.seatCount()],[0,0]);
 assert.equal((await f.ro()).state,'none');
});

test('motion owner advances the protected cursor before commit: no orphan, newly valid standing attempt can board same run',async t=>{
 const a=actor(),f=fixture(t,a);
 let frame={uid:a.uid,cid:a.cid,generation:a.generation,worldEpoch:a.worldEpoch,
  source:'authoritative-world63-motion',topologyVersion,room:'street',locomotion:'foot',...f.foot,
  worldMs:a.clock.worldMs,motionMs:a.clock.motionMs,clockRevision:a.clock.revision,frameRevision:18};
 const update=makeApricot6PrivateFootCursor({enabled:true,topologyVersion,readLatestCommittedFootFrame:async()=>frame});
 const before=await update(f.adapter,a,a.clock);
 let next;
 const raced={...f.options,readAuthoritativePlatformFrame:async q=>{
  frame={...frame,frameRevision:19};next=await update(f.adapter,a,a.clock);
  return f.options.readAuthoritativePlatformFrame(q);
 }};
 assert.equal((await f.ready(raced,a,before.proof)).ok,false);
 assert.deepEqual([f.rows(),f.seatCount()],[0,0]);
 assert.equal((await f.ro()).state,'none');
 assert.equal(next.state,'current');assert.notEqual(next.proof,before.proof);
 const ok=await f.ready(f.options,a,next.proof);
 assert.equal(ok.originalSeat,true,JSON.stringify(ok));
 assert.deepEqual([f.rows(),f.seatCount()],[1,1]);assert.equal((await f.ro()).state,'seated');
});
