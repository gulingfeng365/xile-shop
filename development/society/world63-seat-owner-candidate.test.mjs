import assert from 'node:assert/strict';
import test from 'node:test';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {hash} from './worker.mjs';
import {createProtectedIsolatedSeatOwner} from './world63-seat-owner-candidate.mjs';
import {serverCityFleet} from './world63-bus-fleet.mjs';
import {sceneSurface} from './world63-bus-surface.mjs';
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
 let interrupt=null;
 const readSnapshot=async key=>{const snapshot={...key,version:surfaceVersion,
  vehicles:[],parked:[],pedestrians:[],closures:[],occupiedSeats:key.vehicleId?external:[],
  coverage:{vehicles:true,parked:true,pedestrians:true,closures:true,seats:true}};
  // Deliberately suspend the external read after capturing its original exact key.
  await Promise.resolve();if(interrupt)await interrupt(key);return snapshot};
 function owner(){
  return createProtectedIsolatedSeatOwner({env,db,world:w,numbers:[6],readSnapshot,
   approvedActors:actors.slice(0,2).map(({uid,cid,generation})=>({uid,cid,generation})),fixture});
 }
 function updateRole(a,fn){
  const row=sql.prepare("SELECT body FROM society_entities WHERE kind='people' AND entity_id=?").get(a.uid);
  sql.prepare("UPDATE society_entities SET body=? WHERE kind='people' AND entity_id=?").run(JSON.stringify(fn(JSON.parse(row.body))),a.uid)
 }
 return {sql,db,clock,env,actors,newToken,line,policy,base,time,owner,epoch,updateRole,world:w,fleet(numbers=[6]){return serverCityFleet({world:w,db,numbers,readSurface:sceneSurface(readSnapshot)})},interrupt(fn){interrupt=fn},close:()=>sql.close(),unblock(){external=[];surfaceVersion++}};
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

/* Ported #333 original fleet.test (blob 850ab7b30a91c7734eb36ea34d16ef933eadab34)
 * blocked/missed tests onto the exact #1261 isolated DB/map/current authority.
 * No production owner or paid path is invoked. All mutations below are confined
 * to ephemeral fixture state, representing changes during an async snapshot read.
 */
for(const mode of ['present','recovered'])test('#333 async obstacle race fences: '+mode,async()=>{
 const f=await setup();try{
  const api=f.fleet();assert.ok(api);
  const [a,b]=f.actors,route=f.line.runs[0].key,next=f.line.runs[1].key;
  const request=req(a.token),reopened=req(f.newToken);
  const q=t=>f.sql.prepare(t);
  const foot=()=>q('SELECT * FROM world63_bus_motion WHERE uid=?').get(a.uid);
  const rides=()=>q('SELECT * FROM world63_confirmed_bus_rides ORDER BY lease_id').all();
  const pause=()=>Object.assign(f.clock,{paused:true,rate:0});
  const revision=()=>f.clock.revision++;
  const rate=()=>f.clock.rate=50;
  const late=()=>{f.clock.motionMs+=101;f.clock.worldMs+=152};
  const races=[];
  async function interrupt(op,mutate,restore,label,at=1){
   let reads=0;f.interrupt(()=>{if(++reads===at)mutate()});
   try{const before=foot(),beforeRides=rides(),r=await op();
    assert.ok(reads>=at,label+' reached suspended external read');
    assert.equal(r.ok,false,label+': '+JSON.stringify(r));
    assert.deepEqual(foot(),before,label+' foot receipt unchanged');
    assert.deepEqual(rides(),beforeRides,label+' seat/boarding/delivery row unchanged');
    races.push(label);
   }finally{f.interrupt(null);restore()}
  }
  f.time(f.base+1500);
  const sameTime=()=>{const m=f.clock.motionMs;return()=>f.time(m)};
  await interrupt(()=>api.place(request,f.env),pause,sameTime(),'place paused');
  assert.equal(q('SELECT count(*) n FROM world63_bus_motion').get().n,0);
  assert.equal((await api.place(request,f.env)).ok,true);
  assert.equal((await api.place(req(b.token),f.env)).ok,true);
  f.time(f.base+1900);
  const step=()=>api.step(reopened,f.env,{sequence:1,direction:'east'});
  const tokenHash=await hash(f.newToken);
  await interrupt(step,()=>q('DELETE FROM sessions WHERE token_hash=?').run(tokenHash),()=>q("INSERT INTO sessions VALUES(?,?,'2099-01-01')").run(tokenHash,a.uid),'walk logout');
  await interrupt(step,()=>f.updateRole(a,p=>({...p,generation:2})),()=>f.updateRole(a,p=>({...p,generation:1})),'walk generation changed');
  await interrupt(step,()=>f.updateRole(a,p=>({...p,cid:'fixture-different-cid'})),()=>f.updateRole(a,p=>({...p,cid:a.cid})),'walk CID changed');
  const h=q('SELECT version FROM society_world WHERE singleton=1').get().version;
  await interrupt(step,()=>q('UPDATE society_world SET version=? WHERE singleton=1').run(h+1),()=>q('UPDATE society_world SET version=? WHERE singleton=1').run(h),'walk world head changed');
  await interrupt(step,()=>q("INSERT INTO society_receipts VALUES('','initial-national-world',0,'national-initial-world.formal.v2',?,2)").run(1802480205843),()=>q("DELETE FROM society_receipts WHERE request_id='national-initial-world.formal.v2'").run(),'walk epoch changed');
  await interrupt(step,rate,sameTime(),'walk rate changed');
  await interrupt(step,late,sameTime(),'walk clock frame expired');
  assert.equal((await step()).ok,true);
  f.time(f.base+2000);
  const wait=()=>api.wait(reopened,f.env,{route,sequence:2});
  await interrupt(wait,pause,sameTime(),'wait paused');
  assert.equal((await wait()).ok,true);
  const first=await api.capture(request,f.env,route);assert.equal(first.doorOpen,false);
  f.time(f.base+2040);
  const open=await api.capture(request,f.env,route);assert.equal(open.doorOpen,true,JSON.stringify(open));
  const board=()=>api.board(reopened,f.env,route,2);
  await interrupt(board,revision,sameTime(),'board clock revision changed',2);
  await interrupt(board,rate,sameTime(),'board rate changed',2);
  await interrupt(board,late,sameTime(),'board frame expired',2);
  const joined=await board();assert.equal(joined.ok,true,JSON.stringify(joined));assert.ok(joined.leaseId);
  assert.equal(rides().length,1);
  const proof=rides()[0];assert.equal(proof.vehicle_id,f.line.key);
  f.time(f.base+13000);
  const resumed=await api.resume(reopened,f.env);assert.equal(resumed.state,'riding');
  assert.equal(resumed.leaseId,joined.leaseId);assert.equal(resumed.vehicleId,proof.vehicle_id);
  const arrival=Math.ceil(open.arrivalPhase)+1;
  f.time(arrival);
  if(mode==='present'){
   assert.equal((await api.capture(request,f.env,next)).doorOpen,false);
   f.time(arrival+50);assert.equal((await api.capture(request,f.env,next)).doorOpen,true);
  }else{
   assert.equal((await api.observeArrivals(f.env)).opened,0);
   f.time(arrival+50);assert.equal((await api.observeArrivals(f.env)).opened,1);
   f.time(arrival+20000);
  }
  const release=()=>api.release(reopened,f.env);
  await interrupt(release,pause,sameTime(),mode+' exit paused',mode==='present'?1:2);
  assert.equal(foot().lease,joined.leaseId);assert.equal(rides()[0].delivered_motion_ms,null);
  const same=await api.resume(reopened,f.env);assert.equal(same.leaseId,joined.leaseId);assert.equal(same.vehicleId,proof.vehicle_id);
  const exited=await release();assert.equal(exited.ok,true,JSON.stringify(exited));assert.equal(exited.state,'arrived');
  assert.equal(exited.recovered===true,mode==='recovered');
  assert.equal((await release()).ok,false);
  assert.equal(foot().lease,null);assert.deepEqual([foot().x,foot().y],[proof.curb_x,proof.curb_y]);
  assert.equal(rides().length,1);assert.equal(rides()[0].boarding_receipt,proof.boarding_receipt);
  assert.equal(q('SELECT count(*) n FROM society_receipts WHERE delta<>0').get().n,0);
  assert.equal(races.length,13);
 }finally{f.close()}
});
test('#333 all eight current real map dual-direction line surveys',async()=>{
 const f=await setup();try{
  assert.ok(f.fleet(apricotLines.map(a=>a.number)));
  assert.equal(apricotLines.reduce((n,line)=>n+line.runs.length*2,0),324);
 }finally{f.close()}
});
