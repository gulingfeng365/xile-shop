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
import {apricot6ActiveSeatIsolatedDDL,apricot6BoardingIsolatedDDL} from './world63-apricot6-boarding-schema.mjs';
import {readApricot6Seat} from './world63-apricot6-seat-read.mjs';
import {activateApricot6Seat} from './world63-apricot6-activate-seat.mjs';
import {makeApricot6PrivateFootCursor} from './world63-apricot6-private-foot-cursor.mjs';
import {issueApricot6Boarding} from './world63-apricot6-boarding-receipt.mjs';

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
 db.exec(apricot6BoardingIsolatedDDL+apricot6ActiveSeatIsolatedDDL);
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
  return {bind(...p){return {async first(){if(/^INSERT INTO world63_apricot6_active_seats/.test(query))await beforeSeatInsert();return db.prepare(sql).get(...keys.map(i=>p[i]))??null}}}};
 }};
 const options={freePilotApproved:true,route,world,topologyVersion,
  readAuthoritativePlatformFrame:async q=>({...q,bodies:[],clockRevision:a.clock.revision,motionMs:a.clock.motionMs})};
 const ready=(opts=options,asActor=a,proof='trusted-foot-1')=>issueApricot6Boarding(adapter,asActor,proof,opts);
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
 const seat=(receipt,who=a,opts=options)=>activateApricot6Seat(adapter,who,receipt,opts);
 return {db,adapter,ready,player,bus,door,foot,put,rows,options,ro,accept,seat,seatCount,intercept:x=>{beforeSeatInsert=x}};

}



test('same authoritative first receipt produces exactly one real seat and the existing read can restore it',async t=>{
 for(const tm of [first,returning]){
  const a=actor(tm),f=fixture(t,a),r=await f.accept();
  assert.equal(f.seatCount(),0);assert.equal((await f.ro()).state,'none');
  const [x,y]=await Promise.all([f.seat(r.receiptId),f.seat(r.receiptId)]);
  assert.equal(x.ok,true,JSON.stringify(x));assert.equal(y.ok,true,JSON.stringify(y));
  assert.deepEqual([x.replay,y.replay].sort(),[false,true]);
  assert.equal(x.receiptId, y.receiptId);assert.equal(x.assignedMotionMs,tm);
  assert.deepEqual([f.rows(),f.seatCount()],[1,1]);assert.equal((await f.ro()).state,'seated');
  const endOfDwell=clock(tm+12000);
  const replay=await f.seat(r.receiptId,{...a,clock:endOfDwell});
  assert.deepEqual(replay,{ok:true,replay:true,receiptId:r.receiptId,assignedMotionMs:tm});
  assert.equal((await f.ro(endOfDwell)).state,'riding');
  assert.equal(f.db.prepare('SELECT value FROM wallet_untouched').get().value,31);
 }
});

test('wrong identity, clock/service revision, late/expired proof, subsequent run and no approved free pilot: no seat',async t=>{
 const a=actor(),f=fixture(t,a),r=await f.accept();
 for(const bad of [
  {...a,uid:'account-other',cid:'character-other'}, {...a,cid:'other-cid'}, {...a,generation:7},
  {...a,worldEpoch:'old-world'}, {...a,clock:{...a.clock,revision:revision-1}},
  {...a,clock:{...a.clock,paused:true,rate:0}}, {...a,clock:{worldMs,rate:50,paused:false}},
  {...a,clock:clock(first+501)}, {...a,clock:clock(Math.ceil(r.arrivalMotionMs))},
  {...a,clock:clock(Math.ceil(route.cycleMs)+first)}
 ])assert.equal((await f.seat(r.receiptId,bad)).ok,false);
 assert.equal((await f.seat(r.receiptId,a,{...f.options,freePilotApproved:false})).code,'pilot-not-open');
 assert.equal((await f.seat('browser-guessed')).ok,false);
 f.db.exec('UPDATE world63_apricot6_boarding_receipts SET cycle=cycle+1');
 assert.equal((await f.seat(r.receiptId)).code,'service-changed-or-arrived');
 assert.equal(f.seatCount(),0);
});

test('committing seat fences the original foot revision and exact world/role and never revives a withdrawn row',async t=>{
 const a=actor(),f=fixture(t,a),r=await f.accept();
 // Keep the same opaque proof ID, but mutate its private revision between
 // verification and the SQL commit. The earlier receipt still reads valid.
 f.intercept(()=>f.put(f.foot,{footRev:22}));
 assert.equal((await f.seat(r.receiptId)).ok,false);assert.equal(f.seatCount(),0);
 f.put(f.foot,{footRev:21});
 f.intercept(()=>f.player(a.uid,'other-cid',a.generation));
 assert.equal((await f.seat(r.receiptId)).ok,false);assert.equal(f.seatCount(),0);
 f.player(a.uid,a.cid,a.generation);
 f.intercept(()=>f.db.exec('UPDATE society_receipts SET world_ms=1800000000001'));
 assert.equal((await f.seat(r.receiptId)).ok,false);assert.equal(f.seatCount(),0);
 f.db.exec('UPDATE society_receipts SET world_ms=1800000000000');
 f.intercept(()=>{});
 assert.equal((await f.seat(r.receiptId)).ok,true);
 f.db.exec('UPDATE world63_apricot6_active_seats SET revoked_motion_ms=assigned_motion_ms');
 assert.equal((await f.seat(r.receiptId)).ok,false);
 assert.equal(f.seatCount(),1);assert.equal((await f.ro()).state,'none');
});

test('a rollback of the actual SQLite seat write cannot leave a resumable seat or change the original receipt',async t=>{
 const a=actor(),f=fixture(t,a),r=await f.accept();
 f.db.exec('SAVEPOINT trusted_board_attempt');
 assert.equal((await f.seat(r.receiptId)).ok,true);
 assert.equal(f.seatCount(),1);
 f.db.exec('ROLLBACK TO trusted_board_attempt; RELEASE trusted_board_attempt');
 assert.equal(f.seatCount(),0);assert.equal(f.rows(),1);assert.equal((await f.ro()).state,'none');
});

test('same protected foot cursor, audited door, first receipt, durable seat and GET state compose',async t=>{
 const a=actor(),f=fixture(t,a),verified=fixture(t,a);
 let frame={uid:a.uid,cid:a.cid,generation:a.generation,worldEpoch:a.worldEpoch,
  source:'authoritative-world63-motion',topologyVersion,room:'street',locomotion:'foot',...f.foot,
  worldMs:a.clock.worldMs,motionMs:a.clock.motionMs,clockRevision:a.clock.revision,frameRevision:18};
 const update=makeApricot6PrivateFootCursor({enabled:true,topologyVersion,readLatestCommittedFootFrame:async()=>frame});
 const current=await update(verified.adapter,a,a.clock);
 const receipt=await verified.ready(verified.options,a,current.proof);
 assert.equal(receipt.ok,true,JSON.stringify(receipt));
 assert.equal((await verified.seat(receipt.receiptId)).ok,true);
 assert.equal((await verified.ro()).state,'seated');
 const x=await update(f.adapter,a,a.clock);
 assert.equal(x.state,'current',JSON.stringify(x));
 const boarded=await f.ready(f.options,a,x.proof);
 assert.equal(boarded.ok,true,JSON.stringify(boarded));
 assert.equal((await f.ro()).state,'none');
 // A new authoritative foot frame retires the former right-curb proof,
 // even though the earlier receipt and same physical bus still exist.
 frame={...frame,frameRevision:19};
 const y=await update(f.adapter,a,a.clock);
 assert.equal(y.state,'current');assert.notEqual(y.proof,x.proof);
 assert.equal((await f.seat(boarded.receiptId)).ok,false);
 assert.equal(f.seatCount(),0);
 const next=await f.ready(f.options,a,y.proof);
 // Same authenticated person cannot get a second first receipt for this
 // run; remain fail-closed until a fresh authorized boarding opportunity.
 assert.equal(next.ok,false);assert.equal(f.rows(),1);
});
