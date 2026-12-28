import assert from 'node:assert/strict';
import test from 'node:test';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {hash} from './worker.mjs';
import {createWorld63PaidBusOwner} from './world63-bus-service.mjs';
import {createWorld63TicketService} from './world63-ticket-service.mjs';
import {createManagedCompany} from './enterprise.mjs';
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
 sql.exec('PRAGMA foreign_keys=ON');
 for(const p of ['../../database/schema.sql','../../database/migrations/youdan-bank.sql','../../database/migrations/city2d-society.sql','./world63-bus-motion.sql','./world63-ticket-ledger.sql'])sql.exec(readFileSync(new URL(p,import.meta.url),'utf8'));
 const start=1802480205842,epoch='national-initial-world.formal.v1:'+start;
 sql.prepare("INSERT INTO society_receipts(actor,command,delta,request_id,world_ms,version) VALUES('','initial-national-world',0,'national-initial-world.formal.v1',?,1)").run(start);
 sql.prepare('INSERT INTO society_world VALUES(1,2,?)').run(JSON.stringify({now:start,format:2,lawRevision:0}));
 for(let i=0;i<756;i++)sql.prepare('INSERT INTO society_entities VALUES(?,?,2,?)').run('firms',String(i),JSON.stringify({city:Math.floor(i/12),sector:i%12}));
 const actors=[{uid:'fixture-a',cid:'isolated-a',generation:1,token:'fixture-session-a',x:7898657-12,y:8364445},
  {uid:'fixture-b',cid:'isolated-b',generation:1,token:'fixture-session-b',x:7898657+12,y:8364445},
  {uid:'fixture-not-approved',cid:'isolated-c',generation:1,token:'fixture-session-c',x:7898657+48,y:8364445}];
 let version=2;
 for(const a of actors){
  sql.prepare("INSERT INTO users VALUES(?,?,'','',0,'')").run(a.uid,a.uid);
  sql.prepare("INSERT INTO sessions VALUES(?,?,'2099-01-01','')").run(await hash(a.token),a.uid);
  sql.prepare("INSERT INTO bank_accounts VALUES(?,?,?,0,'')").run(a.uid,a===actors[0]?100:0,a.uid);
  const before={cid:a.cid,generation:a.generation,birthInvite:{cid:a.cid,consent:'isolated-fixture'}};
  sql.prepare("INSERT INTO society_entities VALUES('people',?,0,?)").run(a.uid,JSON.stringify(before));
  // Exact existing enrollment trigger; no unverified position submitted to
  // the bus owner. This is an isolated fixture's synthetic birth registration.
  const after={...before,birthHome:{registration:'fixture-birth:'+a.uid,x:a.x,y:a.y}};
  sql.prepare("UPDATE society_entities SET revision=?,body=? WHERE kind='people' AND entity_id=?").run(++version,JSON.stringify(after),a.uid);
  sql.prepare('UPDATE society_world SET version=? WHERE singleton=1').run(version);
 }
 const newToken='fixture-session-a-reopen';
 sql.prepare("INSERT INTO sessions VALUES(?,?,'2099-01-01','')").run(await hash(newToken),actors[0].uid);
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
 function owner(){return createWorld63PaidBusOwner({world:w,db,numbers:[6],readSnapshot},createWorld63TicketService)}
 function updateRole(a,fn){
  const row=sql.prepare("SELECT body FROM society_entities WHERE kind='people' AND entity_id=?").get(a.uid);
  sql.prepare("UPDATE society_entities SET body=? WHERE kind='people' AND entity_id=?").run(JSON.stringify(fn(JSON.parse(row.body))),a.uid)
 }
 return {sql,db,clock,env,actors,newToken,line,policy,base,time,owner,epoch,updateRole,close:()=>sql.close(),unblock(){external=[];surfaceVersion++}};
}


test('#304/#330 paid owner exact reviewed fare: no free boarding, single atomic bank settlement, replay and arrival',async()=>{
 const f=await setup();try{
  let owner=f.owner();assert.ok(owner);
  const [a,b,payee]=f.actors,route=f.line.runs[0].key;
  const q=t=>f.sql.prepare(t);
  const company=createManagedCompany({id:'fixture-transit',owner:b.uid,executives:[b.uid],approvers:[a.uid],requireSeparateApprover:true});
  const before=JSON.parse(q('SELECT body FROM society_world WHERE singleton=1').get().body);
  q('UPDATE society_world SET body=? WHERE singleton=1').run(JSON.stringify({...before,enterprises:{[company.id]:company}}));
  q('INSERT INTO bus_route_operators VALUES(?,?,?,?,?,1)').run(f.epoch,f.line.key,company.id,payee.uid,'fixture-reviewed-route');
  const ticket=async(p,msg)=>{const r=await owner.ticket(req(p,msg),f.env);return {http:r.status,...await r.json()}};
  const tariff=async(amount)=>{
   const proposal=await ticket(b.token,{op:'propose',line:f.line.key,amount});assert.ok(proposal.ok,JSON.stringify(proposal));
   assert.equal((await ticket(b.token,{op:'approve',line:f.line.key,proposal:proposal.proposal})).ok,false);
   const approved=await ticket(a.token,{op:'approve',line:f.line.key,proposal:proposal.proposal});assert.ok(approved.ok,JSON.stringify(approved));
   return approved.revision;
  };
  f.time(f.base+1500);
  assert.equal((await ticket(a.token,{op:'propose',line:f.line.key,amount:2})).ok,false);
  assert.equal(await tariff(2),1);
  assert.equal((await result(owner,f.env,a.token,{op:'place'})).ok,true);
  f.time(f.base+1900);assert.equal((await result(owner,f.env,a.token,{op:'step',sequence:1,direction:'east'})).ok,true);
  f.time(f.base+2000);assert.equal((await result(owner,f.env,a.token,{op:'wait',route,sequence:2})).ok,true);
  const old=await ticket(a.token,{op:'quote',route,sequence:2});assert.equal(old.amount,2,JSON.stringify(old));
  assert.equal(await tariff(3),2);
  const fresh=await ticket(a.token,{op:'quote',route,sequence:2});assert.equal(fresh.amount,3,JSON.stringify(fresh));
  const confirm=(p=a.token,id=fresh.offer)=>ticket(p,{op:'confirm',route,sequence:2,offer:id});
  const account=a=>q('SELECT deposit FROM bank_accounts WHERE user_id=?').get(a.uid).deposit;
  const count=t=>q('SELECT count(*) n FROM '+t).get().n;
  const current=()=>[account(a),account(payee),count('bus_ticket'),count('world63_confirmed_bus_rides'),count('society_receipts WHERE delta<>0'),count('world63_bus_motion WHERE lease IS NOT NULL'),q('SELECT version FROM society_world WHERE singleton=1').get().version];
  const baseline=current();
  assert.equal((await confirm(a.token,old.offer)).ok,false);assert.deepEqual(current(),baseline);
  assert.equal((await confirm(b.token)).ok,false);assert.deepEqual(current(),baseline);
  assert.equal((await result(owner,f.env,a.token,{op:'board',route,sequence:2})).code,'ticket-required');
  assert.deepEqual(current(),baseline);
  assert.equal((await result(owner,f.env,a.token,{op:'advance'})).doorOpen,false);
  f.time(f.base+2040);assert.equal((await result(owner,f.env,a.token,{op:'advance'})).doorOpen,true);
  q('UPDATE bus_route_operators SET enabled=0').run();
  assert.equal((await confirm()).ok,false);assert.deepEqual(current(),baseline);
  q('UPDATE bus_route_operators SET enabled=1').run();
  for(const u of [a,payee]){
   q('UPDATE bank_accounts SET frozen=1 WHERE user_id=?').run(u.uid);
   assert.equal((await confirm()).ok,false);assert.deepEqual(current(),baseline);
   q('UPDATE bank_accounts SET frozen=0 WHERE user_id=?').run(u.uid);
  }
  q('UPDATE bank_accounts SET deposit=2 WHERE user_id=?').run(a.uid);
  assert.equal((await confirm()).ok,false);q('UPDATE bank_accounts SET deposit=100 WHERE user_id=?').run(a.uid);
  assert.deepEqual(current(),baseline);
  f.sql.exec("CREATE TRIGGER lateFailure BEFORE UPDATE OF version ON society_world BEGIN SELECT RAISE(ABORT,'late'); END");
  assert.equal((await confirm()).ok,false);assert.deepEqual(current(),baseline);f.sql.exec('DROP TRIGGER lateFailure');
  f.time(f.base+33000);assert.equal((await confirm()).ok,false);assert.deepEqual(current(),baseline);
  f.time(f.base+2040);
  const results=await Promise.all(Array.from({length:8},(_,i)=>confirm(i%2?a.token:f.newToken)));
  const replay=await confirm(f.newToken);assert.ok(replay.ok,JSON.stringify(replay));assert.equal(replay.replay,true);
  assert.ok(results.some(r=>r.ok));assert.ok(results.every(r=>!r.ok||r.leaseId===replay.leaseId));
  assert.deepEqual(current(),[97,3,1,1,2,1,baseline[6]+1]);
  assert.equal(JSON.stringify(q("SELECT command,delta FROM society_receipts WHERE delta<>0 ORDER BY delta").all().map(x=>[x.command,x.delta])),JSON.stringify([['bus-fare',-3],['bus-revenue',3]]));
  const row=q('SELECT * FROM world63_confirmed_bus_rides WHERE lease_id=?').get(replay.leaseId);
  owner=f.owner();
  f.time(f.base+13000);
  const ride=await result(owner,f.env,f.newToken);assert.equal(ride.leaseId,replay.leaseId);assert.equal(ride.vehicleId,row.vehicle_id);assert.equal(ride.state,'riding');
  f.time(Math.ceil(row.arrival_phase)+1);assert.equal((await owner.onFrame(f.env)).opened,0);
  f.time(f.clock.motionMs+50);assert.equal((await owner.onFrame(f.env)).opened,1);
  const exit=await result(owner,f.env,f.newToken,{op:'advance'});assert.equal(exit.state,'walking',JSON.stringify(exit));
  const after=await confirm(f.newToken);assert.equal(after.leaseId,replay.leaseId);assert.equal(after.replay,true);
  assert.deepEqual(current(),[97,3,1,1,2,0,baseline[6]+1]);
 }finally{f.close()}
});