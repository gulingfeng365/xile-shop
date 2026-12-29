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


import {createGeneratedTransitOverlay,originalUserSeatConflict,generatedTransitOverlayAuthority as cap} from './generated-transit-overlay.mjs';
test('actual original protected user bus seat cannot be reused as generated NPC carrier evidence',async t=>{
 const f=await setup();try{
  const owner=f.owner(),[a]=f.actors,route=f.line.runs[0].key;assert.ok(owner);
  f.time(f.base+1500);assert.equal((await result(owner,f.env,a.token,{op:'place'})).ok,true);
  f.time(f.base+1900);assert.equal((await result(owner,f.env,a.token,{op:'step',sequence:1,direction:'east'})).ok,true);
  f.time(f.base+2000);assert.equal((await result(owner,f.env,a.token,{op:'wait',route,sequence:2})).ok,true);
  assert.equal((await result(owner,f.env,a.token,{op:'advance'})).doorOpen,false);
  f.time(f.base+2040);assert.equal((await result(owner,f.env,a.token,{op:'advance'})).doorOpen,true);
  const actual=await result(owner,f.env,a.token,{op:'board',route,sequence:2});assert.equal(actual.state,'riding',JSON.stringify(actual));
  const r=f.sql.prepare('SELECT * FROM world63_confirmed_bus_rides WHERE lease_id=?').get(actual.leaseId);
  const frame=f.sql.prepare('SELECT * FROM world63_bus_vehicle_frames WHERE vehicle_id=?').get(r.vehicle_id);
  assert.ok(frame.capture_id);assert.ok(f.sql.prepare('SELECT lease_id FROM world63_bus_board_evidence WHERE lease_id=?').get(r.lease_id));
  const conflict=()=>originalUserSeatConflict(f.db,f.epoch,r.vehicle_id,r.seat_id,cap);
  const first=await conflict();assert.deepEqual(first,{occupied:true,verifiedOriginalUserLease:true,generatedAuthority:false,complete:false});
  assert.equal((await originalUserSeatConflict(f.db,f.epoch,r.vehicle_id,'other-seat',cap)).generatedAuthority,false);
  assert.equal(await originalUserSeatConflict(f.db,f.epoch,r.vehicle_id,r.seat_id,Symbol()),null);
  const fk=f.sql.prepare('PRAGMA foreign_key_list(world63_confirmed_bus_rides)').all();assert.ok(fk.some(x=>x.table==='users'&&x.from==='uid'));
  const rolesBefore=f.sql.prepare('SELECT count(*) n FROM users').get().n;
  const env={...f.env,WORLD63_REALTIME_GENERATED_TRANSIT_OVERLAY:'owner-reviewed-generated-transit-overlay-v1'};
  const scope={epochId:'national-initial-world.formal.v1',epochAt:Number(f.epoch.split(':').at(-1)),worldVersion:frame.world_version,worldMs:frame.world_ms,topologyHash:'a'.repeat(64),clockRevision:frame.revision};
  const q={scope,subjects:[{ordinal:1,cid:r.cid,generation:r.generation,receiptId:r.foot_receipt,seq:2}]};
  const original={readAuthorizedContext:async()=>({db:f.db,verified:true,...scope,fence:{sql:'1',bind:[]}}),readOriginalCommittedFrame:async()=>{throw Error('player row must fail before frame lookups')}};
  const unavailable=await createGeneratedTransitOverlay(original)(env,q,cap);assert.equal(unavailable.reason,'typed-generated-seat-owner-unavailable');
  const tagged=await createGeneratedTransitOverlay({...original,expectedGeneratedOwnerHash:'c'.repeat(64),readTypedGeneratedSeatBatch:async()=>({source:'formal-generated-exclusive-bus-seat-v1',sourceHash:'c'.repeat(64),db:f.db,verified:true,allSeatWritersFenced:true,sameTransactionalDatabase:true,scope,at:Date.now(),fence:{sql:'1',bind:[]},rows:[{subjectKind:'player',cid:r.cid,generation:r.generation,ordinal:1,footReceipt:r.foot_receipt,footSeq:2,leaseId:r.lease_id}]})})(env,q,cap);
  assert.equal(tagged.reason,'typed-seat-row-mismatch');assert.equal(tagged.rows.length,0);
  const forged=await createGeneratedTransitOverlay({...original,expectedGeneratedOwnerHash:'c'.repeat(64),readTypedGeneratedSeatBatch:async()=>({source:'formal-generated-exclusive-bus-seat-v1',sourceHash:'c'.repeat(64),db:f.db,verified:true,allSeatWritersFenced:true,sameTransactionalDatabase:true,scope,at:Date.now(),fence:{sql:'1',bind:[]},rows:[{subjectKind:'generated-npc',cid:r.cid,generation:r.generation,ordinal:1,footReceipt:r.foot_receipt,footSeq:2,leaseId:r.lease_id,state:'carrier-owned',mode:'bus',vehicleId:r.vehicle_id,route:r.route_key,seatId:r.seat_id,boardingReceipt:r.boarding_receipt,frameReceipt:frame.capture_id,surfaceToken:JSON.parse(frame.body).surfaceToken,claimDigest:'f'.repeat(64),cycle:r.cycle,motionMs:frame.motion_ms,frameWorldMs:frame.world_ms,observedRealMs:Date.now()}]})})(env,q,cap);
  assert.equal(forged.reason,'original-user-seat-conflict');assert.equal(forged.rows.length,0);
  assert.equal((await createGeneratedTransitOverlay(original)({...env,WORLD63_REALTIME_GENERATED_TRANSIT_OVERLAY:''},q,cap)).reason,'disabled');
  const old=await result(f.owner(),f.env,f.newToken);assert.equal(old.leaseId,r.lease_id);assert.equal((await conflict()).occupied,true);
  f.time(Math.ceil(r.arrival_phase)+1);assert.equal((await owner.onFrame(f.env)).ok,true);
  f.time(f.clock.motionMs+50);assert.equal((await owner.onFrame(f.env)).opened,1);
  const done=await result(owner,f.env,f.newToken,{op:'advance'});assert.equal(done.state,'walking',JSON.stringify(done));
  assert.deepEqual(await conflict(),{occupied:false,verifiedOriginalUserLease:false,generatedAuthority:false,complete:false});
  assert.equal(f.sql.prepare('SELECT count(*) n FROM users').get().n,rolesBefore);
  assert.equal((await createGeneratedTransitOverlay(original)(env,q,cap)).reason,'typed-generated-seat-owner-unavailable');
  t.diagnostic(JSON.stringify({actualOriginalUserBoarded:1,actualOriginalUserArrival:1,seatConflictBeforeExit:true,seatConflictAfterExit:false,generatedPositive:0,generatedAbsence:false,addedUsers:0}));
 }finally{f.close()}
});
