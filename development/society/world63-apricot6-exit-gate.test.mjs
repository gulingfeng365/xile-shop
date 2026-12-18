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
import {observeApricot6Exit} from './world63-apricot6-exit-gate.mjs';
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
 return {db,adapter,readOnly,ready,player,bus,door,foot,put,rows,options,ro,accept,seatCount,intercept:x=>{beforeSeatInsert=x}};

}





const frame=q=>({...q,bodies:[]});
const opts=(f,readAuthoritativeExitFrame=async q=>frame(q))=>({...f.options,readAuthoritativeExitFrame});
const actorAt=(a,motionMs)=>({...a,clock:clock(motionMs)});

test('both actual right curb arrivals: outbound same cycle, return cycle plus one, read only',async t=>{
 for(const tm of [first,returning]){
  const a=actor(tm),f=fixture(t,a),r=await f.accept();
  const m=Math.ceil(r.arrivalMotionMs),bus=apricotBusAt(m,route);
  const count=f.db.prepare('SELECT total_changes() AS n').get().n;
  const gates=await observeApricot6Exit(f.readOnly,actorAt(a,m),opts(f));
  assert.deepEqual(gates,{ok:true,state:'door-open',route:r.route,vehicleId:r.vehicleId,
   boardedCycle:r.cycle,arrivalCycle:r.cycle+(tm===returning?1:0),stop:r.to});
  assert.equal(gates.arrivalCycle,bus.cycle);assert.equal(streetBusAccess(bus).side,1);
  assert.equal(gates.x,undefined);assert.equal(gates.receiptId,undefined);
  assert.equal(f.db.prepare('SELECT total_changes() AS n').get().n,count);
 }
});

test('before original arrival, closure, and next same-name trip cannot yield the exit',async t=>{
 const a=actor(),f=fixture(t,a),r=await f.accept();
 const before=Math.ceil(r.arrivalMotionMs)-1,closed=Math.ceil(r.arrivalMotionMs+9000);
 assert.equal((await observeApricot6Exit(f.readOnly,actorAt(a,before),opts(f))).code,'not-arrived');
 assert.equal(apricotBusAt(closed,route).stopped,false);
 assert.equal((await observeApricot6Exit(f.readOnly,actorAt(a,closed),opts(f))).code,'original-bus-not-open-at-destination');
 const future=Math.ceil(r.arrivalMotionMs+route.cycleMs);
 assert.equal(apricotBusAt(future,route).atStop,r.to,'same name, different cycle');
 assert.equal((await observeApricot6Exit(f.readOnly,actorAt(a,future),opts(f))).code,'original-bus-not-open-at-destination');
});

test('same level right-door or landing obstruction denies; underpass does not occupy that curb',async t=>{
 const a=actor(),f=fixture(t,a),r=await f.accept(),m=Math.ceil(r.arrivalMotionMs);
 const bus=apricotBusAt(m,route),door=streetBusAccess(bus),standing=streetBusStandingPoint(bus,door);
 const block=p=>({x:p.x,y:p.y,c:1,s:0,halfLength:1,halfWidth:1,kind:'car',level:'surface'});
 const threshold={x:door.thresholdX,y:door.thresholdY};
 for(const b of [block(threshold),block(standing)]){
  const q=opts(f,async q=>({...frame(q),bodies:[b]}));
  assert.equal((await observeApricot6Exit(f.readOnly,actorAt(a,m),q)).code,'right-door-path-blocked');
 }
 const separated=opts(f,async q=>({...frame(q),bodies:[{...block(standing),level:'underpass'}]}));
 assert.equal((await observeApricot6Exit(f.readOnly,actorAt(a,m),separated)).ok,true);
 const wrong=opts(f,async q=>({...frame(q),motionMs:m-1}));
 assert.equal((await observeApricot6Exit(f.readOnly,actorAt(a,m),wrong)).code,'exit-authority-unavailable');
});

test('same actor scope after frame read, no move when the seat is withdrawn',async t=>{
 const a=actor(),f=fixture(t,a),r=await f.accept(),m=Math.ceil(r.arrivalMotionMs);
 assert.equal((await observeApricot6Exit(f.readOnly,{...actorAt(a,m),generation:a.generation+1},opts(f))).code,'no-original-seat');
 const deny=opts(f,async q=>{
  f.db.exec('UPDATE world63_apricot6_active_seats SET revoked_motion_ms=assigned_motion_ms');
  return frame(q)
 });
 assert.equal((await observeApricot6Exit(f.readOnly,actorAt(a,m),deny)).code,'no-original-seat');
 assert.equal((await observeApricot6Exit(f.readOnly,actorAt(a,m),opts(f))).code,'no-original-seat');
 assert.deepEqual([f.rows(),f.seatCount()],[1,1]);
 assert.equal(f.db.prepare('SELECT value FROM wallet_untouched').get().value,31);
});
