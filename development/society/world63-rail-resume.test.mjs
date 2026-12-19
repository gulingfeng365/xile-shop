import assert from 'node:assert/strict';
import {test} from 'node:test';
import {guest,sandbox} from './preview.mjs';
import {create,act} from './model.mjs';
import {hash} from './worker.mjs';
import {world63OwnerEntry} from './world63-owner-entry.mjs';
import {national,blockKey} from '../../site/city2d-grid.js';
import {connections,terminals,railAxes} from '../../site/city2d-hubs.js';
import {metro2Gate} from '../../site/city2d-corridors.js';
import {consist} from '../../site/city2d-terminal.js';
import {trainPosition} from '../../site/city2d-alignment.js';
import {railwayPassage,railwayRestorablePassage,railwayElapsed,railMotionProtocol,matchesRailwayArrival,railwayArrivalMemory} from '../../site/city2d-rail-resume.js';

test('official G102 continued across two authenticated sessions, after pause and beyond arrival',{skip:!national},async()=>{
 const {db,XILE_DB}=sandbox();
 const rider=await guest(db,123),stranger=await guest(db,41),refresh=crypto.randomUUID();
 db.prepare("INSERT INTO sessions VALUES(?,?,'2099-01-01','')").run(await hash(refresh),rider.id);
 const worldMs=1700000000000,motionMs=33000000000;
 const state=create(worldMs);
 for(const person of [rider,stranger]){
  act(state,person.id,{type:'shop',firm:6,price:18});
  Object.assign(state.people[person.id],{cid:'fixture-'+person.id,generation:2});
 }
 const epochId='national-initial-world.formal.v1',epochMs=worldMs-1000;
 db.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)').run('',epochId,'initial-national-world',0,1,epochMs);
 db.prepare('INSERT INTO society_world VALUES(1,7,?)').run(JSON.stringify(state));
 const clock={protocol:railMotionProtocol,revision:3,motionMs,worldMs,paused:false,rate:1.5};
 const env={SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD63_DUAL_PHASE:'cutover-v1',XILE_DB,WORLD_CLOCK:{fetch:()=>Response.json(clock)}};
 const app=world63OwnerEntry({});
 const url='https://example.invalid/api/world/world63/society';
 const req=(token=rider.token,body=null)=>app.fetch(new Request(url,{method:body?'POST':'GET',headers:{
  Origin:'https://example.invalid','X-Xile-Map-Mode':'national-63','Content-Type':'application/json',Cookie:'__Host-xile_session='+token
 },...(body?{body:JSON.stringify(body)}:{})}),env);
 const get=async token=>{const r=await req(token);assert.equal(r.status,200);return r.json()};
 const line=connections.find(it=>it.name==='G102'&&it.mode==='高铁');
 const [from,to]=line.path,gate=terminals.find(q=>q.name===from);
 const board={type:'railLife',op:'board',line:line.name,from,to,request:'fixture-g102-depart'};
 assert.equal((await req(rider.token,board)).status,409,'a journey is not issued away from the current gate');
 // Fixture of existing accepted gate-position input; not ticket or physical train proof.
 db.prepare('INSERT INTO society_presence(actor,room,x,y,vehicle,seen,alias) VALUES(?,?,?,?,?,?,?)')
  .run(rider.id,'metro-'+blockKey(gate.i,gate.j)+':1',metro2Gate.x,metro2Gate.y,0,Date.now(),'test');
 const commit=await req(rider.token,board);
 assert.equal(commit.status,200);
 const created=await commit.json();
 const raw=created.me.railJourney,auth=railwayPassage(raw,line,created.me.generation);
 assert.ok(auth);
 assert.equal(auth.cid,created.me.cid);
 assert.match(auth.worldScope,/^[a-f0-9]{64}$/);
 assert.equal(auth.departMotion,motionMs);
 assert.equal(auth.arriveMotion,motionMs+line.seconds*1000);
 assert.notEqual(auth.departMotion,Math.floor(auth.departedAt/50));
 assert.equal(railwayPassage(raw,line,1),null);
 assert.equal(railwayPassage({...raw,id:undefined,motionProtocol:undefined},line,2),null);
 assert.equal(railwayPassage(raw,connections.find(it=>it.name==='K102'),2),null);
 const same=await (await req(rider.token,board)).json();
 assert.equal(same.replay,true);
 assert.equal(same.me.railJourney.id,auth.id);
 // New cookie, same persisted actor. Reads do not mutate the fare or receipt log.
 clock.motionMs+=17781;clock.worldMs+=Math.floor(17781*1.5);
 const rebound=await get(refresh);
 assert.equal(rebound.me.cid,created.me.cid);
 assert.equal(rebound.me.railJourney.id,auth.id);
 assert.equal(rebound.visualReturnScope,auth.worldScope);
 assert.deepEqual(railwayRestorablePassage(rebound.me.railJourney,line,rebound.me,rebound.visualReturnScope),auth);
 const elapsed=railwayElapsed(rebound.me.railJourney,rebound.trafficClock.motionMs);
 assert.equal(elapsed,17781);
 const axis=railAxes.find(it=>it.name===line.name);
 const initial=trainPosition(axis,from,0,0,consist.pitch),inMotion=trainPosition(axis,from,elapsed/(line.seconds*1000),0,consist.pitch);
 assert.ok(Number.isFinite(inMotion.at));
 assert.notEqual(inMotion.at,initial.at);
 assert.equal((await get(stranger.token)).me.railJourney,undefined);
 const arrive={type:'railLife',op:'arrive',line:line.name,journey:auth.id,request:'fixture-g102-arrive'};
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

 // A different native life at the same account/generation cannot claim the
 // in-flight result. Synthetic DB-only role rotation, with no backfill.
 const setCID=cid=>db.prepare(`UPDATE society_entities SET body=json_set(body,'$.cid',?)
  WHERE kind='people' AND entity_id=?`).run(cid,rider.id);
 const receipts=()=>db.prepare('SELECT count(*) n FROM society_receipts WHERE actor=?').get(rider.id).n;
 assert.equal(receipts(),1);
 setCID('fixture-replaced-role');
 const rotated=await get(refresh);
 assert.equal(rotated.visualReturnScope,auth.worldScope);
 assert.equal(rotated.me.generation,auth.generation);
 assert.equal(railwayRestorablePassage(rotated.me.railJourney,line,rotated.me,rotated.visualReturnScope),null);
 assert.equal((await req(refresh,{...arrive,request:'fixture-arrive-other-role'})).status,409);
 assert.equal(receipts(),1);
 setCID(auth.cid);

 // A genuine but different initialization epoch also refuses continuation.
 const setEpoch=ms=>db.prepare("UPDATE society_receipts SET world_ms=? WHERE actor='' AND request_id=?").run(ms,epochId);
 setEpoch(epochMs+1);
 const nextEpoch=await get(refresh);
 assert.notEqual(nextEpoch.visualReturnScope,auth.worldScope);
 assert.equal(railwayRestorablePassage(nextEpoch.me.railJourney,line,nextEpoch.me,nextEpoch.visualReturnScope),null);
 assert.equal((await req(refresh,{...arrive,request:'fixture-arrive-other-epoch'})).status,409);
 assert.equal(receipts(),1);
 setEpoch(epochMs);

 const local = new Map();
 const storage=()=>({
  getItem:key=>local.get(key)??null,
  setItem:(key,value)=>local.set(key,value),
  removeItem:key=>local.delete(key)
 });
 const pending=()=>railwayArrivalMemory({storage,now:()=>10000});
 assert.equal(pending().remember(auth,rebound.me,rebound.visualReturnScope),true);
 // Commit reached the server, but reload can discard the answer before the
 // old frame places the rider in the new hall.
 const lostReply=await req(refresh,arrive);
 assert.equal(lostReply.status,200);
 await lostReply.body?.cancel();
 const arrived=await get(refresh);
 assert.equal(arrived.me.railJourney,undefined);
 assert.equal(arrived.me.railHistory[0].id,auth.id);
 assert.equal(arrived.me.railHistory[0].to,to);
 assert.equal(arrived.me.railHistory[0].from,from);
 assert.equal(arrived.me.railHistory[0].cid,auth.cid);
 assert.equal(arrived.me.railHistory[0].worldScope,auth.worldScope);
 assert.equal(arrived.me.railHistory[0].confirmedMotion,clock.motionMs);
 const reloaded=pending();
 assert.equal(reloaded.receipt(arrived.me,arrived.visualReturnScope,clock.motionMs-1),null);
 const handoff=reloaded.receipt(arrived.me,arrived.visualReturnScope,clock.motionMs);
 assert.deepEqual(handoff,arrived.me.railHistory[0]);
 assert.equal(handoff.to,to);
 assert.equal(reloaded.markPlaced(handoff,arrived.me,arrived.visualReturnScope,clock.motionMs),true);
 const nextReload=pending();
 assert.equal(nextReload.receipt(arrived.me,arrived.visualReturnScope,clock.motionMs),null);
 assert.equal(nextReload.placed(arrived.me,arrived.visualReturnScope,clock.motionMs).acceptedRoom,null);
 const destination=terminals.find(q=>q.name===to);
 const sample={room:'metro-'+blockKey(destination.i,destination.j)+':1',x:metro2Gate.x,y:metro2Gate.y};
 const matchesDestination=s=>s.room===sample.room;
 const pos=()=>db.prepare('SELECT room,x,y FROM society_presence WHERE actor=?').get(rider.id);
 const oldPosition=pos();
 assert.notEqual(oldPosition.room,sample.room);
 assert.equal(nextReload.presenceTicket(arrived.me,arrived.visualReturnScope,clock.motionMs,oldPosition,matchesDestination),null);
 const sent=nextReload.presenceTicket(arrived.me,arrived.visualReturnScope,clock.motionMs,sample,matchesDestination);
 assert.ok(sent);
 assert.equal(nextReload.acceptPresence(sent,{nearby:[]},arrived.me,arrived.visualReturnScope,clock.motionMs),false);
 // The verified owner's real application presence handler must write the
 // sampled destination room and return its acknowledgement (synthetic D1).
 const ack=await app.fetch(new Request(url+'/presence',{method:'POST',headers:{
  Origin:'https://example.invalid','X-Xile-Map-Mode':'national-63','Content-Type':'application/json',Cookie:'__Host-xile_session='+refresh
 },body:JSON.stringify(sample)}),env);
 assert.equal(ack.status,200);
 const acknowledged=await ack.json();
 assert.equal(typeof acknowledged.alias,'string');
 assert.deepEqual({...pos()},sample);
 assert.equal(nextReload.acceptPresence(sent,acknowledged,arrived.me,arrived.visualReturnScope,clock.motionMs),true);
 assert.equal(pending().placed(arrived.me,arrived.visualReturnScope,clock.motionMs).acceptedRoom,sample.room);
 // No ordinary new tab is placed by completed history alone.
 assert.equal(railwayArrivalMemory({storage:()=>null}).receipt(arrived.me,arrived.visualReturnScope,clock.motionMs),null);
 const afterReload=await get(refresh);
 assert.equal(afterReload.me.railJourney,undefined);
 assert.equal(matchesRailwayArrival(afterReload.me.railHistory[0],auth,afterReload.me,afterReload.visualReturnScope),true);
 assert.equal((await req(refresh,{...arrive,request:'fixture-second-arrival'})).status,409);
 assert.equal((await (await req(rider.token,arrive)).json()).replay,true);
 assert.deepEqual((await get(rider.token)).me.railHistory,arrived.me.railHistory);
 assert.deepEqual(db.prepare('SELECT delta FROM society_receipts WHERE actor=? ORDER BY version').all(rider.id).map(r=>r.delta),[0,0]);
 assert.equal(db.prepare('SELECT deposit FROM bank_accounts WHERE user_id=?').get(rider.id).deposit,123);
 db.close()
});
