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
import {apricot6SeatReadEntry,readApricot6Seat} from './world63-apricot6-seat-read.mjs';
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
 const adapter={prepare(query){const keys=[];const sql=query.replace(/\?(\d+)/g,(_,n)=>(keys.push(+n-1),'?'));
  return {bind(...p){return {async first(){return db.prepare(sql).get(...keys.map(i=>p[i]))??null}}}};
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
 const seat=r=>db.prepare(`INSERT INTO world63_apricot6_active_seats
  (receipt_id,uid,cid,generation,world_epoch,topology_version,service_cycle,vehicle_id,assigned_motion_ms)
  VALUES (?,?,?,?,?,?,?,?,?)`).run(r.receiptId,a.uid,a.cid,a.generation,a.worldEpoch,topologyVersion,r.cycle,r.vehicleId,r.boardedMotionMs);
 return {db,player,bus,door,foot,put,ready,rows,options,readOnly,ro,accept,seat};
}


test('new first-boarding receipt alone is not a seat; the same accepted seat survives a read with no write',async t=>{
 const a=actor(returning),f=fixture(t,a),r=await f.accept();
 assert.deepEqual(await f.ro(),{ok:true,state:'none'});
 f.seat(r);
 const total=f.db.prepare('SELECT total_changes() AS n').get().n;
 const seated=await f.ro();
 assert.equal(seated.state,'seated');
 assert.deepEqual([seated.vehicleId,seated.cycle,seated.from,seated.to],[r.vehicleId,r.cycle,r.from,r.to]);
 assert.equal(seated.receiptId,undefined);assert.equal(seated.uid,undefined);
 const later=clock(a.clock.motionMs+12000);
 const moving=await f.ro(later);
 assert.equal(moving.state,'riding');
 assert.deepEqual(moving.vehicle,((v)=>({x:v.x,y:v.y,angle:v.angle,stopped:false}))(apricotBusAt(later.motionMs,route)));
 const paused=await f.ro({...later,paused:true,rate:0});
 assert.equal(paused.paused,true);assert.deepEqual(paused.vehicle,moving.vehicle);
 assert.equal(f.db.prepare('SELECT total_changes() AS n').get().n,total);
 assert.equal(f.rows(),1);assert.equal(f.db.prepare('SELECT value FROM wallet_untouched').get().value,31);
});

test('old clock, arrival inclusive, different actor, changed CID/generation and latest epoch cannot reuse original seat',async t=>{
 const a=actor(),f=fixture(t,a),r=await f.accept();f.seat(r);
 assert.equal((await f.ro({worldMs,rate:50,paused:false})).code,'clock-unavailable');
 for(const c of [clock(first-1),{...clock(),worldMs:worldMs-1},{...clock(),revision:revision-1},
  clock(Math.ceil(r.arrivalMotionMs)),clock(Math.ceil(r.arrivalMotionMs)+1)])
  assert.equal((await f.ro(c)).state,'none');
 assert.equal((await f.ro(a.clock,'account-other')).state,'none');
 f.player(a.uid,a.cid,a.generation+1);
 assert.equal((await f.ro()).state,'none');
 f.player(a.uid,'different-cid',a.generation);
 assert.equal((await f.ro()).state,'none');
 f.player(a.uid,a.cid,a.generation);
 f.db.exec("UPDATE society_receipts SET world_ms=1800000000001");
 assert.equal((await f.ro()).state,'none');
});

test('wrong service, revoked seat or geometry revision do not fall back to any other bus',async t=>{
 const a=actor(),f=fixture(t,a),r=await f.accept();f.seat(r);
 assert.equal((await f.ro(a.clock,a.uid,{...f.options,topologyVersion:'different'})).state,'none');
 f.db.exec('UPDATE world63_apricot6_active_seats SET service_cycle=service_cycle+1');
 assert.equal((await f.ro()).state,'none');
 f.db.exec('UPDATE world63_apricot6_active_seats SET service_cycle=service_cycle-1,revoked_motion_ms=assigned_motion_ms');
 assert.equal((await f.ro()).state,'none');
});

test('candidate GET-only private route defaults off; never accepts a client receipt or movement input',async t=>{
 const a=actor(),f=fixture(t,a),r=await f.accept();f.seat(r);
 const readConfig={...f.options,authenticateWorld63:async req=>req.headers.get('X-Test-Authenticated')===a.uid?a.uid:null,
  readAuthority:async()=>({ok:true,uid:a.uid,clock:a.clock})};
 const url='https://qa.invalid/api/world/world63/society/apricot6-active-seat';
 const req=(params='',options={})=>new Request(url+params,{...options,
  headers:{'X-Xile-Map-Mode':'national-63','X-Test-Authenticated':a.uid,...options.headers}});
 const env={XILE_DB:f.readOnly};
 const before=f.db.prepare('SELECT total_changes() AS n').get().n;
 assert.equal((await apricot6SeatReadEntry(readConfig)(req(),env)).status,404);
 const run=apricot6SeatReadEntry({...readConfig,enabled:true});
 assert.equal((await run(req('',{method:'POST',body:'{"x":1}'}),env)).status,405);
 assert.equal((await run(req('?receipt='+r.receiptId),env)).status,400);
 assert.equal((await run(req('',{headers:{origin:'https://other.invalid'}}),env)).status,403);
 assert.equal((await run(req('',{headers:{'X-Test-Authenticated':'unrelated'}}),env)).status,401);
 const res=await run(req(),env);
 assert.equal(res.status,200);assert.equal(res.headers.get('cache-control'),'private, no-store');
 const result=await res.json();assert.equal(result.state,'seated');assert.equal(result.receiptId,undefined);
 assert.equal(f.db.prepare('SELECT total_changes() AS n').get().n,before);
});
