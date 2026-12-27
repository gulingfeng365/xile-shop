import assert from 'node:assert/strict';
import {test} from 'node:test';
import {guest,sandbox} from './preview.mjs';
import {create,act} from './model.mjs';
import {hash} from './worker.mjs';
import {world63OwnerEntry} from './world63-owner-entry.mjs';
import {national,blockKey} from '../../site/city2d-grid.js';
import {connections,terminals,railAxes,ordinaryRailGate} from '../../site/city2d-hubs.js';
import {metro2Gate} from '../../site/city2d-corridors.js';
import {consist} from '../../site/city2d-terminal.js';
import {trainPosition} from '../../site/city2d-alignment.js';
import {railwayPassage,railwayElapsed,railMotionProtocol,checkpointRailArrival,confirmedPendingRailArrival,clearPendingRailArrival} from '../../site/city2d-rail-resume.js';

for(const [service,mode,door,other] of [['G102','高铁',metro2Gate,'K102'],['K102','普通铁路',ordinaryRailGate,'G102']])
for(const reverse of [false,true])
test(`official ${service} ${reverse?'return':'outbound'} continues across two sessions, pause and arrival`,{skip:!national},async t=>{

 const {db,XILE_DB}=sandbox();
 t.after(()=>db.close());
 const rider=await guest(db,123),stranger=await guest(db,41),refresh=crypto.randomUUID();
 db.prepare("INSERT INTO sessions VALUES(?,?,'2099-01-01','')").run(await hash(refresh),rider.id);
 const worldMs=1700000000000,motionMs=33000000000;
 const state=create(worldMs);
 for(const person of [rider,stranger]){
  act(state,person.id,{type:'shop',firm:6,price:18});
  Object.assign(state.people[person.id],{cid:'fixture-'+person.id,generation:2});
 }
 db.prepare('INSERT INTO society_world VALUES(1,7,?)').run(JSON.stringify(state));
 const clock={protocol:railMotionProtocol,revision:3,motionMs,worldMs,paused:false,rate:1.5};
 const env={SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD63_DUAL_PHASE:'cutover-v1',XILE_DB,WORLD_CLOCK:{fetch:()=>Response.json(clock)}};
 const app=world63OwnerEntry({});
 const url='https://example.invalid/api/world/world63/society';
 const req=(token=rider.token,body=null)=>app.fetch(new Request(url,{method:body?'POST':'GET',headers:{
  Origin:'https://example.invalid','X-Xile-Map-Mode':'national-63','Content-Type':'application/json',Cookie:'__Host-xile_session='+token
 },...(body?{body:JSON.stringify(body)}:{})}),env);
 const get=async token=>{const r=await req(token);assert.equal(r.status,200);return r.json()};
 const line=connections.find(it=>it.name===service&&it.mode===mode);
 const [from,to]=reverse?[...line.path].reverse():line.path,gate=terminals.find(q=>q.name===from);
 const board={type:'railLife',op:'board',line:line.name,from,to,request:'fixture-'+service+'-depart'};
 assert.equal((await req(rider.token,board)).status,409,'a journey is not issued away from the current gate');
 // Fixture of existing accepted gate-position input; not ticket or physical train proof.
 const wrong=door===metro2Gate?ordinaryRailGate:metro2Gate;
 assert.ok(Math.hypot(door.x-wrong.x,door.y-wrong.y)>door.radius+wrong.radius);
 db.prepare('INSERT INTO society_presence(actor,room,x,y,vehicle,seen,alias) VALUES(?,?,?,?,?,?,?)')
  .run(rider.id,'metro-'+blockKey(gate.i,gate.j)+':1',wrong.x,wrong.y,0,Date.now(),'test');
 assert.equal((await req(rider.token,board)).status,409,'wrong gate in the right terminal');
 assert.equal((await get(refresh)).me.railJourney,undefined);
 db.prepare('UPDATE society_presence SET x=?,y=?,seen=? WHERE actor=?').run(door.x,door.y,Date.now(),rider.id);
 const competingBoard={...board,request:board.request+'-second'};
 const attempts=await Promise.all([req(rider.token,board),req(refresh,competingBoard)]);
 assert.deepEqual(attempts.map(r=>r.status).sort(),[200,409]);
 const first=attempts.findIndex(r=>r.status===200);
 const commit=attempts[first];
 assert.equal(commit.status,200);
 const created=await commit.json();
 const raw=created.me.railJourney,auth=railwayPassage(raw,line,created.me.generation);
 assert.ok(auth);
 assert.equal(auth.departMotion,motionMs);
 assert.equal(auth.arriveMotion,motionMs+line.seconds*1000);
 assert.notEqual(auth.departMotion,Math.floor(auth.departedAt/50));
 assert.equal(railwayPassage(raw,line,1),null);
 assert.equal(railwayPassage({...raw,id:undefined,motionProtocol:undefined},line,2),null);
 assert.equal(railwayPassage(raw,connections.find(it=>it.name===other),2),null);
 const same=await (await req(first===0?refresh:rider.token,first===0?board:competingBoard)).json();
 assert.equal(same.replay,true);
 assert.equal(same.me.railJourney.id,auth.id);
 // New cookie, same persisted actor. Reads do not mutate the fare or receipt log.
 clock.motionMs+=17781;clock.worldMs+=Math.floor(17781*1.5);
 const rebound=await get(refresh);
 assert.equal(rebound.me.cid,created.me.cid);
 assert.equal(rebound.me.railJourney.id,auth.id);
 const elapsed=railwayElapsed(rebound.me.railJourney,rebound.trafficClock.motionMs);
 assert.equal(elapsed,17781);
 clock.motionMs+=2000;clock.worldMs+=3000;
 const second=await get(rider.token);
 assert.equal(second.me.cid,rebound.me.cid);
 assert.deepEqual(second.me.railJourney,rebound.me.railJourney);
 assert.equal(railwayElapsed(second.me.railJourney,second.trafficClock.motionMs),19781);
 const axis=railAxes.find(it=>it.name===(line.alignment??line.name));
 const initial=trainPosition(axis,from,0,0,consist.pitch),inMotion=trainPosition(axis,from,elapsed/(line.seconds*1000),0,consist.pitch);
 assert.ok(Number.isFinite(inMotion.at));
 assert.notEqual(inMotion.at,initial.at);
 assert.equal((await get(stranger.token)).me.railJourney,undefined);
 const arrive={type:'railLife',op:'arrive',line:line.name,journey:auth.id,request:'fixture-'+service+'-arrive'};
 clock.paused=true;clock.rate=0;clock.revision++;
 assert.equal((await req(refresh,arrive)).status,409);
 assert.equal((await get(refresh)).me.railJourney.id,auth.id);
 clock.paused=false;clock.rate=1.5;clock.revision++;
 clock.motionMs=auth.arriveMotion-1;clock.worldMs=worldMs+Math.floor((clock.motionMs-motionMs)*1.5);
 assert.equal((await req(refresh,arrive)).status,409);
 clock.motionMs=auth.arriveMotion+15000;clock.worldMs=worldMs+Math.floor((clock.motionMs-motionMs)*1.5);
 const arrivedView=await get(refresh);
 assert.equal(railwayElapsed(arrivedView.me.railJourney,arrivedView.trafficClock.motionMs),line.seconds*1000);
 assert.equal((await req(refresh,{...arrive,journey:'different-trip',request:'different-arrival'})).status,409);
 assert.equal((await req(stranger.token,arrive)).status,409);
 // A second session can confirm the same arrival under a different request ID.
 // Keep only a same-tab marker before sending arrival; losing the
 // response does not turn the marker into a fabricated arrival.
 const pending=new Map(),storage=()=>({getItem:k=>pending.get(k)??null,setItem:(k,v)=>pending.set(k,v),removeItem:k=>pending.delete(k)});
 const scope='a'.repeat(64);
 assert.equal(checkpointRailArrival(storage,scope,auth,arrivedView.me,line),true);
 assert.equal(confirmedPendingRailArrival(storage,scope,arrivedView.me,connections),null);
 const competing={...arrive,request:arrive.request+'-second'};
 const replies=await Promise.all([req(refresh,arrive),req(rider.token,competing)]);
 assert.deepEqual(replies.map(r=>r.status).sort(),[200,409]);
 const winner=replies.findIndex(r=>r.status===200);
 const accepted=winner===0?arrive:competing;
 const arrived=await replies[winner].json();
 assert.equal((await req(refresh,winner===0?competing:arrive)).status,409);
 assert.equal(arrived.me.railJourney,undefined);
 assert.equal(arrived.me.railHistory.filter(item=>item.id===auth.id).length,1);
 assert.equal(arrived.me.railHistory[0].id,auth.id);
 assert.equal(arrived.me.railHistory[0].to,to);
 assert.equal((await (await req(winner===0?rider.token:refresh,accepted)).json()).replay,true);
 assert.deepEqual((await get(rider.token)).me.railHistory,arrived.me.railHistory);
 // Simulate refresh immediately after the SQLite transaction commits,
 // dropping the original response before frontend arrive() has run.
 const refreshed=await get(refresh);
 assert.deepEqual(confirmedPendingRailArrival(storage,scope,refreshed.me,connections),{id:auth.id,to,mode});
 assert.deepEqual(confirmedPendingRailArrival(storage,scope,refreshed.me,connections),{id:auth.id,to,mode});
 clearPendingRailArrival(storage);
 assert.equal(confirmedPendingRailArrival(storage,scope,refreshed.me,connections),null);
 for(const changed of [{cid:'other-role'},{generation:3},{railHistory:[{...refreshed.me.railHistory[0],to:from}]}]){
  checkpointRailArrival(storage,scope,auth,arrivedView.me,line);
  assert.equal(confirmedPendingRailArrival(storage,scope,{...refreshed.me,...changed},connections),null);
 }

 assert.deepEqual(db.prepare('SELECT delta FROM society_receipts WHERE actor=? ORDER BY version').all(rider.id).map(r=>r.delta),[0,0]);
 assert.equal(db.prepare('SELECT deposit FROM bank_accounts WHERE user_id=?').get(rider.id).deposit,123);
});
