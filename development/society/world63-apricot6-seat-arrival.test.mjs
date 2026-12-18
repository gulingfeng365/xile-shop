import assert from 'node:assert/strict';
import test from 'node:test';
import {DatabaseSync} from 'node:sqlite';
import {createHash} from 'node:crypto';
import {region,simulate} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {streetStops} from '../../site/city2d-geometry.js';
import {apricotBusAt,compileApricotBus} from '../../site/city2d-physical-bus.js';
import {streetBusAccess} from '../../site/city2d-vehicles.js';
import {streetBusStandingPoint} from '../../site/city2d-traffic.js';
import {dualPhaseV1} from './world-clock-contract.mjs';
import {apricot6ExitMotionIsolatedDDL} from './world63-apricot6-exit-motion-schema.mjs';
import {makeApricot6PrivateFootCursor} from './world63-apricot6-private-foot-cursor.mjs';
import {apricot6AtomicSeatIsolatedDDL} from './world63-apricot6-boarding-schema.mjs';
import {apricot6SeatReadEntry} from './world63-apricot6-seat-read.mjs';
import {closeApricot6SeatAtArrival} from './world63-apricot6-exit-gate.mjs';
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
 CREATE TABLE sessions(user_id TEXT,token_hash TEXT PRIMARY KEY,expires_at TEXT);
 CREATE TABLE wallet_untouched(value INTEGER);INSERT INTO wallet_untouched VALUES(31);
 CREATE TABLE society_presence(actor TEXT,x INTEGER,y INTEGER); `);
 db.exec(apricot6AtomicSeatIsolatedDDL+apricot6ExitMotionIsolatedDDL);
 const player=(uid,cid,generation,extra={})=>db.prepare("INSERT OR REPLACE INTO society_entities VALUES('people',?,2,?)")
  .run(uid,JSON.stringify({cid,generation,...extra}));
 player(a.uid,a.cid,a.generation);player('account-other','character-other',a.generation);
 const session=(token,uid=a.uid,expiry='2095-01-01T00:00:00.000Z')=>db.prepare('INSERT INTO sessions VALUES(?,?,?)')
  .run(uid,createHash('sha256').update(token).digest('hex'),expiry);
 session('fixture-A');
 session('fixture-B');
 session('fixture-expired',a.uid,'1900-01-01T00:00:00.000Z');
 session('fixture-other','account-other');
 let interceptWrite=()=>{};
 const adapter={prepare(query){
  const keys=[],sql=query.replace(/\?(\d+)/g,(_,n)=>(keys.push(+n-1),'?'));
  return {bind(...p){const bound=keys.length?keys.map(i=>p[i]):p;return {
   async first(){return db.prepare(sql).all(...bound)[0]??null},
   async run(){interceptWrite(query);return db.prepare(sql).run(...bound)}
  }}};
 }};
 const bus=apricotBusAt(a.clock.motionMs,route),door=streetBusAccess(bus),q=streetBusStandingPoint(bus,door);
 assert.equal(door.side,1);
 const trusted={uid:a.uid,cid:a.cid,generation:a.generation,worldEpoch:a.worldEpoch};
 const foot={...trusted,source:'authoritative-world63-motion',topologyVersion,clockRevision:a.clock.revision,
  frameRevision:31,motionMs:a.clock.motionMs,worldMs:a.clock.worldMs,room:'street',locomotion:'foot',
  x:Math.round(q.x),y:Math.round(q.y)};
 let upstream=foot;
 // Tests use authoritative *interfaces* with synthetic movement/obstruction
 // feeds. The route, physical geometry, phase and SQL are actual code.
 const cursor=makeApricot6PrivateFootCursor({enabled:true,topologyVersion,readLatestCommittedFootFrame:async()=>upstream});
 const options={freePilotApproved:true,route,world,topologyVersion,
  readAuthoritativePlatformFrame:async q=>({...q,bodies:[],clockRevision:a.clock.revision,motionMs:a.clock.motionMs})};
 const board=async()=>{
  const f=await cursor(adapter,a,a.clock);
  assert.equal(f.state,'current');
  const r=await completeApricot6Boarding(adapter,a,f.proof,options);assert.equal(r.ok,true,JSON.stringify(r));
  assert.equal((await completeApricot6Boarding(adapter,a,f.proof,options)).receiptId,r.receiptId);
  upstream={...foot,frameRevision:32,locomotion:'bus'};
  assert.equal((await cursor(adapter,a,a.clock)).state,'retired');
  return r;
 };
 const at=motionMs=>({...a,clock:clock(motionMs)});
 const get=async (motionMs,{method='GET',token='fixture-A',arrival={freePilotApproved:true,world},
  authenticate=a.uid,ownerOverrides={}}={})=>{
  const readOnly={prepare(sql){assert.match(sql.trim(),/^(WITH|SELECT)\b/);assert.doesNotMatch(sql,/\b(INSERT|UPDATE|DELETE|REPLACE)\b/i);return adapter.prepare(sql)}};
  const entry=apricot6SeatReadEntry({enabled:true,route,topologyVersion,authenticateWorld63:async()=>authenticate,
   arrival,readAuthority:async()=>({ok:true,...a,uid:authenticate,clock:clock(motionMs),...ownerOverrides})});
  const req=new Request('https://fixture.invalid/api/world/world63/society/apricot6-active-seat',
   {method,headers:{'X-Xile-Map-Mode':'national-63',cookie:'__Host-xile_session='+token}});
  return entry(req,{XILE_DB:readOnly});
 };
 const motion=(r,m)=>{
  const vehicle=apricotBusAt(m,route);
  return {...trusted,topologyVersion,receiptId:r.receiptId,vehicleId:r.vehicleId,
   boardedCycle:r.cycle,arrivalCycle:vehicle.cycle,stop:r.to,clockRevision:revision,motionMs:m,worldMs,frameRevision:49,bodies:[]};
 };
 const setMotion=f=>db.prepare(`INSERT INTO world63_apricot6_exit_motion (
  uid,cid,generation,world_epoch,topology_version,seat_id,vehicle_id,boarded_cycle,arrival_cycle,
  stop,clock_revision,motion_ms,world_ms,frame_revision,locomotion) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,'seated')`)
  .run(f.uid,f.cid,f.generation,f.worldEpoch,topologyVersion,f.receiptId,f.vehicleId,f.boardedCycle,
   f.arrivalCycle,f.stop,f.clockRevision,f.motionMs,f.worldMs,f.frameRevision);
 const close=(m,f)=>closeApricot6SeatAtArrival(adapter,at(m),{...options,readAuthoritativeExitFrame:async()=>f});
 const state=()=>({seat:db.prepare('SELECT revoked_motion_ms AS m FROM world63_apricot6_active_seats').get()?.m,
  landing:db.prepare('SELECT locomotion,landing_x AS x,landing_y AS y FROM world63_apricot6_exit_motion').get(),
  receipt:db.prepare('SELECT count(*) AS n FROM world63_apricot6_boarding_receipts').get().n,
  exits:db.prepare('SELECT count(*) AS n FROM world63_apricot6_exit_commit').get().n});
 return {db,board,get,motion,setMotion,close,state,player,intercept:cb=>{interceptWrite=cb}};
}
const beforeClose=f=>assert.deepEqual({...f.state().landing},{locomotion:'seated',x:null,y:null});
const neutral=f=>{beforeClose(f);assert.equal(f.state().seat,null);assert.equal(f.state().exits,0)};
const changes=f=>f.db.prepare('SELECT total_changes() AS n').get().n;


test('actual both destinations expose original seat pending exit only during matching right door',async t=>{
 for(const tm of [first,returning]){
  const f=fixture(t,actor(tm)),r=await f.board(),m=Math.ceil(r.arrivalMotionMs);
  const before=await (await f.get(m-1)).json();assert.equal(before.state,'riding');
  const response=await f.get(m);assert.equal(response.status,200);
  const data=await response.json();
  assert.deepEqual({...data,seatSessionBinding:undefined},{ok:true,state:'awaiting-exit',route:r.route,
   vehicleId:r.vehicleId,cycle:r.cycle,arrivalCycle:r.cycle+(tm===returning?1:0),
   stop:r.to,from:r.from,to:r.to,seatSessionBinding:undefined});
  assert.match(data.seatSessionBinding,/^[a-f0-9]{64}$/);
  assert.equal(before.seatSessionBinding,data.seatSessionBinding);
  assert.match(response.headers.get('Cache-Control'),/no-store/);
  for(const otherPhase of [Math.ceil(r.arrivalMotionMs+9000),Math.ceil(r.arrivalMotionMs+route.cycleMs)]){
   assert.equal((await (await f.get(otherPhase)).json()).state,'none');
  }
  assert.equal((await (await f.get(m,{arrival:{freePilotApproved:false}})).json()).state,'none');
  assert.equal(f.state().seat,null);
 }
});

test('trusted blocker changes display only; clear exit commits separately and after refresh is none',async t=>{
 const f=fixture(t),r=await f.board(),m=Math.ceil(r.arrivalMotionMs),frame=f.motion(r,m);
 f.setMotion(frame);
 const bus=apricotBusAt(m,route),p=streetBusStandingPoint(bus,streetBusAccess(bus));
 const hit={x:p.x,y:p.y,c:1,s:0,halfLength:1,halfWidth:1,kind:'car',level:'surface'};
 const arrival=b=>({freePilotApproved:true,world,readAuthoritativeExitFrame:async()=>b});
 const n=changes(f), blocked=await (await f.get(m,{arrival:arrival({...frame,bodies:[hit]})})).json();
 assert.equal(blocked.state,'exit-blocked');
 for(const secret of ['vehicle','x','y','receiptId','landing','authorized'])assert.equal(blocked[secret],undefined);
 assert.equal(changes(f),n);neutral(f);
 assert.equal((await (await f.get(m,{arrival:arrival({...frame,motionMs:m-1,bodies:[hit]})})).json()).state,'awaiting-exit');
 assert.equal((await (await f.get(m,{arrival:arrival({...frame,frameRevision:undefined,bodies:[hit]})})).json()).state,'awaiting-exit');
 assert.equal((await (await f.get(m,{arrival:arrival(frame)})).json()).state,'awaiting-exit');
 assert.equal((await f.close(m,frame)).state,'seat-closed');
 assert.equal((await (await f.get(m,{arrival:arrival(frame)})).json()).state,'none');
});

test('HTTP pending exit follows current valid session and strict role/epoch on both datastore reads',async t=>{
 const f=fixture(t),r=await f.board(),m=Math.ceil(r.arrivalMotionMs),frame=f.motion(r,m);
 const first=await (await f.get(m)).json();
 const next=await (await f.get(m,{token:'fixture-B'})).json();
 assert.equal(first.state,'awaiting-exit');assert.equal(next.state,'awaiting-exit');
 assert.notEqual(first.seatSessionBinding,next.seatSessionBinding);
 assert.doesNotMatch(JSON.stringify(first),/fixture-A|character-alpha|account-fixture/);
 for(const token of ['fixture-other','fixture-expired','fixture-unknown']){
  const denied=await f.get(m,{token});assert.equal(denied.status,503);assert.equal((await denied.json()).state,undefined);
 }
 for(const ownerOverrides of [{generation:7},{worldEpoch:'different-epoch'},{cid:'different-life'}]){
  const denied=await f.get(m,{ownerOverrides});assert.equal(denied.status,503);
 }
 const delayed=await f.get(m,{arrival:{freePilotApproved:true,world,readAuthoritativeExitFrame:async()=>{
  f.player(frame.uid,'character-replaced',frame.generation);
  return frame;
 }}});
 assert.equal(delayed.status,503);assert.equal((await delayed.json()).state,undefined);
});
