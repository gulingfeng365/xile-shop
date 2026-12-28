import assert from 'node:assert/strict';
import test from 'node:test';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {hash} from './worker.mjs';
import {createProtectedIsolatedSeatOwner} from './world63-seat-owner-candidate.mjs';
import {region,simulate} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {streetStops} from '../../site/city2d-geometry.js';
import {apricotLines} from '../../site/city2d-apricot-lines.js';
import {apricotTiming} from '../../site/city2d-apricot-timing.js';

const fixture='synthetic-private-seat-owner-v1';
function localD1(sql){
 return {prepare(statement){
  return {bind(...bindings){return {
   async first(){return sql.prepare(statement).get(...bindings)??null},
   async all(){return {results:sql.prepare(statement).all(...bindings)}},
   async run(){const a=sql.prepare(statement).run(...bindings);return {meta:{changes:a.changes}}}
  }},async first(){return sql.prepare(statement).get()??null},async all(){return {results:sql.prepare(statement).all()}},async run(){const a=sql.prepare(statement).run();return {meta:{changes:a.changes}}}}
 }};
}
function req(token,msg){
 return new Request('https://isolated-fixture.invalid/local-seat-owner',{method:msg?'POST':'GET',
  headers:{...(token?{Cookie:'__Host-xile_session='+token}:{}),...(msg?{Origin:'https://isolated-fixture.invalid','Content-Type':'application/json'}:{})},
  ...(msg?{body:JSON.stringify(msg)}:{})});
}
async function result(owner,env,token,msg){const r=await owner.handle(req(token,msg),env);return {http:r.status,...await r.json()}}
async function setup(){
 const sql=new DatabaseSync(':memory:');
 sql.exec(`PRAGMA foreign_keys=ON;CREATE TABLE users(id TEXT PRIMARY KEY);
  CREATE TABLE sessions(token_hash TEXT PRIMARY KEY,user_id TEXT REFERENCES users(id),expires_at TEXT);
  CREATE TABLE bank_accounts(user_id TEXT PRIMARY KEY,deposit INTEGER,frozen INTEGER);
  CREATE TABLE society_world(singleton INTEGER PRIMARY KEY,version INTEGER,body TEXT);
  CREATE TABLE society_entities(kind TEXT,entity_id TEXT,revision INTEGER,body TEXT,PRIMARY KEY(kind,entity_id));
  CREATE TABLE society_receipts(actor TEXT,command TEXT,delta INTEGER,request_id TEXT,world_ms INTEGER,version INTEGER);`);
 sql.exec(readFileSync(new URL('./world63-bus-motion.sql',import.meta.url),'utf8'));
 const start=1802480205842,epoch='national-initial-world.formal.v1:'+start;
 sql.prepare('INSERT INTO society_world VALUES(1,2,?)').run(JSON.stringify({now:start,format:2,lawRevision:0}));
 sql.prepare("INSERT INTO society_receipts VALUES('','initial-national-world',0,'national-initial-world.formal.v1',?,1)").run(start);
 for(let i=0;i<756;i++)sql.prepare('INSERT INTO society_entities VALUES(?,?,2,?)').run('firms',String(i),JSON.stringify({city:Math.floor(i/12),sector:i%12}));
 const actors=[{uid:'fixture-a',cid:'isolated-a',generation:1,token:'fixture-session-a',x:7898657-12,y:8364445},
  {uid:'fixture-b',cid:'isolated-b',generation:1,token:'fixture-session-b',x:7898657+12,y:8364445},
  {uid:'fixture-not-approved',cid:'isolated-c',generation:1,token:'fixture-session-c',x:7898657+48,y:8364445}];
 let version=2;
 for(const a of actors){
  sql.prepare('INSERT INTO users VALUES(?)').run(a.uid);
  sql.prepare("INSERT INTO sessions VALUES(?,?,'2099-01-01')").run(await hash(a.token),a.uid);
  const before={cid:a.cid,generation:a.generation,birthInvite:{cid:a.cid,consent:'isolated-fixture'}};
  sql.prepare("INSERT INTO society_entities VALUES('people',?,0,?)").run(a.uid,JSON.stringify(before));
  // Exact existing enrollment trigger; no unverified position submitted to
  // the bus owner. This is an isolated fixture's synthetic birth registration.
  const after={...before,birthHome:{registration:'fixture-birth:'+a.uid,x:a.x,y:a.y}};
  sql.prepare("UPDATE society_entities SET revision=?,body=? WHERE kind='people' AND entity_id=?").run(++version,JSON.stringify(after),a.uid);
  sql.prepare('UPDATE society_world SET version=? WHERE singleton=1').run(version);
 }
 const newToken='fixture-session-a-reopen';
 sql.prepare("INSERT INTO sessions VALUES(?,?,'2099-01-01')").run(await hash(newToken),actors[0].uid);
 const db=localD1(sql);
 const clock={protocol:'world63-dual-phase-v1',worldMs:start,motionMs:0,paused:false,rate:1.5,revision:3};
 const env={SOCIETY:'enabled',WORLD63_DUAL_PHASE:'cutover-v1',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',
   WORLD63_SEAT_OWNER_FIXTURE:fixture,XILE_DB:db,WORLD_CLOCK:{fetch:()=>Response.json(clock)}};
 const w=region(simulate(0));w.at(...streetStops.home.slice(0,2)).stops=streetStops;expand(w,0,()=>{});
 const line=apricotLines[5],policy=apricotTiming[5],base=policy.offset+policy.period;
 const time=motionMs=>Object.assign(clock,{motionMs,worldMs:start+Math.floor(motionMs*1.5),paused:false,rate:1.5,revision:3});
 let surfaceVersion=1;
 const extra=Array.from({length:34},(_,i)=>'v-city:'+(i+3));
 let external=extra;
 // Isolated test scene has no outside road entities; explicit complete
 // synthetic external seat leases reserve all but one allowed seat. Never
 // represent this fixture as the production fleet or real NPC population.
 const readSnapshot=key=>({...key,version:surfaceVersion,
  vehicles:[],parked:[],pedestrians:[],closures:[],occupiedSeats:key.vehicleId?external:[],
  coverage:{vehicles:true,parked:true,pedestrians:true,closures:true,seats:true}});
 function owner(){
  return createProtectedIsolatedSeatOwner({env,db,world:w,numbers:[6],readSnapshot,
   approvedActors:actors.slice(0,2).map(({uid,cid,generation})=>({uid,cid,generation})),fixture});
 }
 function updateRole(a,fn){
  const row=sql.prepare("SELECT body FROM society_entities WHERE kind='people' AND entity_id=?").get(a.uid);
  sql.prepare("UPDATE society_entities SET body=? WHERE kind='people' AND entity_id=?").run(JSON.stringify(fn(JSON.parse(row.body))),a.uid)
 }
 return {sql,db,clock,env,actors,newToken,line,policy,base,time,owner,epoch,updateRole,close:()=>sql.close(),unblock(){external=[];surfaceVersion++}};
}

test('isolated actual #333 bus owner with current role authority: full wait, restart, arrival and next run',async()=>{
 const f=await setup();try{
  let owner=f.owner();assert.ok(owner,'real national line survey compiles');
  const [a,b,c]=f.actors,route=f.line.runs[0].key,next=f.line.runs[1].key;
  f.time(f.base+1500);
  assert.equal((await result(owner,f.env,null,{op:'place'})).http,403);
  assert.equal((await result(owner,f.env,c.token,{op:'place'})).http,403);
  assert.equal((await result(owner,{...f.env},a.token,{op:'place'})).http,403);
  f.updateRole(a,p=>({...p,busRide:{route:'formal-existing'}}));
  assert.equal((await result(owner,f.env,a.token,{op:'place'})).http,403,'do not conflict with existing ordinary busRide');
  f.updateRole(a,p=>{delete p.busRide;return p});
  assert.equal((await result(owner,f.env,a.token,{op:'place'})).ok,true);
  assert.equal((await result(owner,f.env,b.token,{op:'place'})).ok,true);
  f.time(f.base+1900);
  const step=await result(owner,f.env,a.token,{op:'step',sequence:1,direction:'east'});
  assert.equal(step.ok,true,JSON.stringify(step));
  f.time(f.base+2000);
  const wa=await result(owner,f.env,a.token,{op:'wait',route,sequence:2});assert.equal(wa.ok,true,JSON.stringify(wa));
  let gate=await result(owner,f.env,a.token,{op:'advance'});assert.equal(gate.doorOpen,false,JSON.stringify(gate));
  f.time(f.base+2040);
  gate=await result(owner,f.env,a.token,{op:'advance'});assert.equal(gate.doorOpen,true,JSON.stringify(gate));
  let load=await owner.passengerLoad(req(a.token),f.env,route);
  assert.equal(load.ok,true,JSON.stringify(load));assert.equal(load.boardableSeatCount,1);assert.equal(load.confirmedSameRun,0);
  const boarded=await result(owner,f.env,a.token,{op:'board',route,sequence:2});assert.equal(boarded.state,'riding',JSON.stringify(boarded));
  assert.ok(boarded.leaseId);const lease=boarded.leaseId;
  const receipt=f.sql.prepare('SELECT boarding_receipt,route_key,cycle,vehicle_id FROM world63_confirmed_bus_rides WHERE lease_id=?').get(lease);
  assert.equal(receipt.route_key,route);assert.equal(receipt.cycle,1);assert.equal(receipt.vehicle_id,f.line.key);
  const replay=await result(owner,f.env,a.token,{op:'board',route,sequence:2});
  assert.equal(replay.leaseId,lease);assert.equal(f.sql.prepare('SELECT count(*) n FROM world63_confirmed_bus_rides').get().n,1);
  // The second actor enters the actual platform queue only after A boarded.
  f.time(f.base+2050);
  const sb=await result(owner,f.env,b.token,{op:'step',sequence:1,direction:'west'});assert.equal(sb.ok,true,JSON.stringify(sb));
  f.time(f.base+2090);
  const wb=await result(owner,f.env,b.token,{op:'wait',route,sequence:2});assert.equal(wb.ok,true,JSON.stringify(wb));
  const open2=await result(owner,f.env,b.token,{op:'advance'});assert.equal(open2.ok,true,JSON.stringify(open2));
  f.time(f.base+2140);
  const open3=await result(owner,f.env,b.token,{op:'advance'});assert.equal(open3.doorOpen,true,JSON.stringify(open3));
  load=await owner.passengerLoad(req(b.token),f.env,route);
  assert.equal(load.confirmedSameRun,1,JSON.stringify(load));assert.equal(load.waitingAtRoutePlatform,1);assert.equal(load.boardingGate,'full');assert.equal(load.boardableSeatCount,0);
  const denied=await result(owner,f.env,b.token,{op:'board',route,sequence:2});
  assert.equal(denied.ok,false,JSON.stringify(denied));
  assert.equal((await result(owner,f.env,b.token)).state,'waiting');
  // Destroy/recreate owner object while the same actual SQLite DB remains.
  // This proves owner restart and session rotation, not a process/DB reopen.
  owner=f.owner();assert.ok(owner);
  f.time(f.base+13000);
  const restored=await result(owner,f.env,f.newToken);
  assert.equal(restored.state,'riding',JSON.stringify(restored));assert.equal(restored.leaseId,lease);assert.equal(restored.vehicleId,receipt.vehicle_id);assert.equal(restored.route,route);
  assert.equal(f.sql.prepare('SELECT boarding_receipt FROM world63_confirmed_bus_rides WHERE lease_id=?').get(lease).boarding_receipt,receipt.boarding_receipt);
  const arrival=f.sql.prepare('SELECT arrival_phase FROM world63_confirmed_bus_rides WHERE lease_id=?').get(lease).arrival_phase;
  f.time(Math.ceil(arrival)+1);
  let observed=await owner.onFrame(f.env);assert.equal(observed.ok,true,JSON.stringify(observed));
  f.time(f.clock.motionMs+50);
  observed=await owner.onFrame(f.env);assert.equal(observed.opened,1,JSON.stringify(observed));
  const delivered=await result(owner,f.env,f.newToken,{op:'advance'});
  assert.equal(delivered.ok,true,JSON.stringify(delivered));
  assert.equal(delivered.state,'walking',JSON.stringify(delivered));
  const row=f.sql.prepare('SELECT boarding_receipt,route_key,delivered_motion_ms FROM world63_confirmed_bus_rides WHERE lease_id=?').get(lease);
  assert.equal(row.boarding_receipt,receipt.boarding_receipt);assert.equal(row.route_key,route);assert.ok(row.delivered_motion_ms>=arrival);
  const repeat=await result(owner,f.env,f.newToken,{op:'advance'});
  assert.equal(repeat.state,'walking');assert.equal(f.sql.prepare('SELECT count(*) n FROM world63_confirmed_bus_rides').get().n,1);
  assert.equal((await result(owner,f.env,b.token)).state,'waiting');
  // Actual next vehicle cycle, not an instant teleport to the missed run.
  f.time(f.base+f.policy.period+2000);
  assert.equal((await result(owner,f.env,b.token,{op:'advance'})).doorOpen,false);
  f.time(f.clock.motionMs+50);
  assert.equal((await result(owner,f.env,b.token,{op:'advance'})).doorOpen,true);
  const later=await result(owner,f.env,b.token,{op:'board',route,sequence:2});
  assert.equal(later.state,'riding',JSON.stringify(later));assert.equal(later.route,route);assert.equal(later.cycle,2);assert.notEqual(later.leaseId,lease);
  assert.equal(f.sql.prepare('SELECT count(*) n FROM society_receipts WHERE delta<>0').get().n,0);
 }finally{f.close()}
});
