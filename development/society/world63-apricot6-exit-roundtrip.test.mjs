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


import {withVerifiedBusSeatSession} from './world63-bus-seat-response-binding.mjs';
import {apricot6ActiveSeatPath} from '../../site/city2d-apricot6-cold-resume.js';
import {formalRoleReadPath,wireApricot6ColdResume} from '../../site/city2d-apricot6-seat-identity.js';
import {apricot6SeatPresentation} from '../../site/city2d-apricot6-seat-presentation.js';

function browserProbe(f,a){
 const readOnly={prepare(sql){
  assert.match(sql.trim(),/^(WITH|SELECT)\b/);assert.doesNotMatch(sql,/\b(INSERT|UPDATE|DELETE|REPLACE|DROP)\b/i);
  return {bind(...args){return {async first(){return f.db.prepare(sql).get(...args)??null}}}};
 }};
 const rows=new Map(),queue=[],painted=[],http=[];
 let motionMs=a.clock.motionMs,arrival={freePilotApproved:true,world},queued;
 const wire=wireApricot6ColdResume({canApply:()=>true,
  storage:()=>({getItem:k=>rows.get(k)??null,setItem:(k,v)=>rows.set(k,v),removeItem:k=>rows.delete(k)}),
  fetchImpl:async(path,options)=>{
   assert.deepEqual(options,{method:'GET',credentials:'same-origin',cache:'no-store',redirect:'error',
    headers:{'X-Xile-Map-Mode':'national-63'}});
   let response;
   if(path===formalRoleReadPath){
    const req=new Request('https://fixture.invalid'+path,{headers:{...options.headers,cookie:'__Host-xile_session=fixture-A'}});
    const me=JSON.parse(f.db.prepare("SELECT body FROM society_entities WHERE kind='people' AND entity_id=?").get(a.uid).body);
    // Isolation's narrow official-role shape. Actual request/session SQL and
    // helper output are not mocked; fleet supplies the real seat Response.
    response=await withVerifiedBusSeatSession(req,Response.json({
     readOnly:true,preview:false,visualReturnScope:'a'.repeat(64),me
    }),readOnly,a);
   }else{
    assert.equal(path,apricot6ActiveSeatPath);
    response=await f.get(motionMs,{arrival});
   }
   const projection=await response.clone().json();
   http.push({path,status:response.status,projection});
   return response
  }
 });
 const ui=apricot6SeatPresentation({wire,present:update=>painted.push(update),
  queue:fn=>{queue.push(fn);const signal=queued;queued=null;signal?.()}
 });
 return {rows,queue,painted,http,wire,
  at:(t,observe)=>{motionMs=t;arrival={freePilotApproved:true,world,...(observe?{readAuthoritativeExitFrame:async()=>observe}:{})}},
  issue(){const scheduled=new Promise(resolve=>queued=resolve);return {scheduled,done:ui.refresh()}}
 };
}

test('actual bound seat HTTP keeps existing exterior view for wait/blocked, and closed seat reads none without moving or spending',{timeout:8000},async t=>{
 const a=actor(first),f=fixture(t,a),r=await f.board(),m=Math.ceil(r.arrivalMotionMs),frame=f.motion(r,m);
 f.setMotion(frame);
 const position=streetBusStandingPoint(apricotBusAt(m,route),streetBusAccess(apricotBusAt(m,route)));
 const hit={x:position.x,y:position.y,c:1,s:0,halfLength:1,halfWidth:1,kind:'car',level:'surface'};
 const moving=browserProbe(f,a),baseline=changes(f);
 moving.at(m-1);
 const initial=moving.issue();await initial.scheduled;moving.queue.shift()();
 assert.equal(await initial.done,'confirmed');assert.equal(moving.painted[0].attachment.view,'exterior-vehicle-follow');
 assert.equal(moving.wire.rememberConfirmedSeat(moving.painted[0].attachment),true);
 for(const [state,observed] of [['awaiting-exit',null],['exit-blocked',{...frame,bodies:[hit]}]]){
  moving.at(m,observed);
  const load=moving.issue();await load.scheduled;moving.queue.shift()();
  assert.equal(await load.done,state);
  const p=moving.painted.at(-1);assert.equal(p.attachment,null);assert.equal(p.exit.keepExistingFollow,true);
  assert.equal(p.exit.stop,r.to);assert.equal(p.exit.cycle,r.cycle);assert.equal(p.exit.arrivalCycle,r.cycle);
  const raw=moving.http.filter(x=>x.path===apricot6ActiveSeatPath).at(-1);
  assert.equal(raw.status,200);assert.equal(raw.projection.state,state);assert.match(raw.projection.seatSessionBinding,/^[a-f0-9]{64}$/);
  for(const forbidden of ['landing','vehicle','x','y','receiptId','authorized'])assert.equal(raw.projection[forbidden],undefined);
  assert.equal(moving.rows.size,1);
  neutral(f);assert.equal(changes(f),baseline);
 }
 // A separate trusted server operation closes the fixture seat, not the client.
 assert.equal((await f.close(m,frame)).state,'seat-closed');
 const afterClose=changes(f);moving.at(m,frame);
 const closed=moving.issue();await closed.scheduled;moving.queue.shift()();
 assert.equal(await closed.done,'none');
 assert.deepEqual(moving.painted.at(-1),{status:'none',attachment:null});
 assert.equal(moving.rows.size,0);assert.equal(changes(f),afterClose);
 assert.equal(f.db.prepare('SELECT value FROM wallet_untouched').get().value,31);
});

test('real older riding render callback cannot cover a newer exit-window HTTP response on the return-leg cycle',{timeout:8000},async t=>{
 const a=actor(returning),f=fixture(t,a),r=await f.board(),m=Math.ceil(r.arrivalMotionMs),p=browserProbe(f,a);
 const baseline=changes(f);p.at(m-1);
 const old=p.issue();await old.scheduled;
 p.at(m);const current=p.issue();await current.scheduled;
 p.queue[1]();assert.equal(await current.done,'awaiting-exit');
 p.queue[0]();assert.equal(await old.done,'superseded');
 assert.deepEqual(p.painted.map(x=>x.status),['awaiting-exit']);
 assert.equal(p.painted[0].exit.arrivalCycle,r.cycle+1);
 assert.equal(p.painted[0].exit.keepExistingFollow,false);
 assert.equal(p.painted[0].attachment,null);assert.equal(f.state().seat,null);
 assert.equal(changes(f),baseline);
});
