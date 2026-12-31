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
 let interrupt=null, snapshotPatch={};
 const readSnapshot=async key=>{const snapshot={...key,version:surfaceVersion,
  vehicles:[],parked:[],pedestrians:[],closures:[],occupiedSeats:key.vehicleId?external:[],
  coverage:{vehicles:true,parked:true,pedestrians:true,closures:true,seats:true},...snapshotPatch};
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
 return {sql,db,clock,env,actors,newToken,line,policy,base,time,owner,epoch,updateRole,world:w,fleet(numbers=[6]){return serverCityFleet({world:w,db,numbers,readSurface:sceneSurface(readSnapshot)})},interrupt(fn){interrupt=fn},patch(p){snapshotPatch=p},close:()=>sql.close(),unblock(){external=[];surfaceVersion++}};
}


test('#327 occupied landing and #326 complete scene coverage on actual R830 line6',async()=>{
 const f=await setup();try{
  const api=f.fleet();assert.ok(api);
  const [a,b]=f.actors,route=f.line.runs[0].key,next=f.line.runs[1].key;
  const request=req(a.token),reopened=req(f.newToken),other=req(b.token);
  const q=t=>f.sql.prepare(t);
  const foot=()=>q('SELECT * FROM world63_bus_motion WHERE uid=?').get(a.uid);
  const rides=()=>q('SELECT * FROM world63_confirmed_bus_rides ORDER BY lease_id').all();
  const cash=()=>q('SELECT count(*) n FROM society_receipts WHERE delta<>0').get().n;
  const cover={vehicles:true,parked:true,pedestrians:true,closures:true,seats:true};
  f.time(f.base+1500);
  for(const kind of Object.keys(cover)){
   f.patch({coverage:Object.fromEntries(Object.entries(cover).filter(([k])=>k!==kind))});
   assert.equal((await api.place(request,f.env)).ok,false,'missing '+kind+' refuses placement');
   assert.equal(foot(),undefined);assert.equal(rides().length,0);assert.equal(cash(),0);
  }
  const parked={id:'fixture-parked-body',x:a.x,y:a.y,c:1,s:0,halfLength:10,halfWidth:10,level:'surface'};
  f.patch({parked:[parked]});
  assert.equal((await api.place(request,f.env)).ok,false,'actual parked body occupies placement');
  assert.equal(foot(),undefined);
  f.patch({});
  assert.equal((await api.place(request,f.env)).ok,true);assert.equal((await api.place(other,f.env)).ok,true);
  f.time(f.base+1900);
  const old=foot();
  const closure={...parked,id:'fixture-closure',x:a.x+12};
  f.patch({closures:[closure]});
  assert.equal((await api.step(request,f.env,{sequence:1,direction:'east'})).ok,false);
  assert.deepEqual(foot(),old);
  f.patch({});
  assert.equal((await api.step(request,f.env,{sequence:1,direction:'east'})).ok,true);
  f.time(f.base+2000);
  assert.equal((await api.wait(request,f.env,{route,sequence:2})).ok,true);
  assert.equal((await api.capture(request,f.env,route)).doorOpen,false);
  f.time(f.base+2040);
  const opened=await api.capture(request,f.env,route);
  assert.equal(opened.doorOpen,true,JSON.stringify(opened));
  // Invalidate a previously open frame with missing external seats; then
  // a new valid, physically stationary two-frame observation is required.
  f.patch({coverage:{vehicles:true,parked:true,pedestrians:true,closures:true}});
  assert.equal((await api.board(request,f.env,route,2)).ok,false);
  assert.equal(rides().length,0);assert.equal(cash(),0);
  f.patch({});
  f.time(f.base+2090);assert.equal((await api.capture(request,f.env,route)).ok,true);
  f.time(f.base+2140);assert.equal((await api.capture(request,f.env,route)).doorOpen,true);
  const joined=await api.board(request,f.env,route,2);assert.ok(joined.ok,JSON.stringify(joined));
  const receipt=rides()[0];assert.equal(receipt.lease_id,joined.leaseId);
  f.time(f.base+13000);
  assert.equal((await api.resume(reopened,f.env)).leaseId,joined.leaseId);
  f.time(Math.ceil(receipt.arrival_phase)+1);
  assert.equal((await api.capture(request,f.env,next)).doorOpen,false);
  f.time(f.clock.motionMs+50);
  assert.equal((await api.capture(request,f.env,next)).doorOpen,true);
  // #327 original regression: deterministic fixture placement of the other
  // already registered and actually placed role after the door capture.
  // This is a synthetic collision condition, not a claim of walking there.
  const move=q('UPDATE world63_bus_motion SET x=?,y=? WHERE uid=? AND lease IS NULL');
  assert.equal(move.run(receipt.curb_x+16,receipt.curb_y,b.uid).changes,1);
  const prior=foot(),priorRides=rides();
  assert.equal((await api.release(reopened,f.env)).ok,false);
  assert.deepEqual(foot(),prior);assert.deepEqual(rides(),priorRides);assert.equal(cash(),0);
  const retained=await api.resume(reopened,f.env);assert.equal(retained.leaseId,joined.leaseId);assert.equal(retained.vehicleId,receipt.vehicle_id);
  assert.equal(move.run(receipt.curb_x+17,receipt.curb_y,b.uid).changes,1);
  const exit=await api.release(reopened,f.env);
  assert.equal(exit.state,'arrived',JSON.stringify(exit));assert.equal(exit.recovered===true,false);
  assert.deepEqual([foot().x,foot().y,foot().lease],[receipt.curb_x,receipt.curb_y,null]);
  const final=rides();assert.equal(final.length,1);assert.equal(final[0].boarding_receipt,receipt.boarding_receipt);
  assert.ok(final[0].delivered_motion_ms!==null);
  assert.equal((await api.release(reopened,f.env)).ok,false);assert.deepEqual(rides(),final);
  assert.equal(cash(),0);
 }finally{f.close()}
});