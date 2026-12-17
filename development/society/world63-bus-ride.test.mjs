import assert from 'node:assert/strict';
import test from 'node:test';
import {guest,sandbox} from './preview.mjs';
import {world63OwnerEntry} from './world63-owner-entry.mjs';
import {initializePausedNationalWorld} from './fresh-national-world.mjs';
import {newBlankPlayer} from './player-shape.mjs';
import {hash} from './worker.mjs';
import {busRouteCertificate as route} from './world63-bus-ride.mjs';
import {region,simulate} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {compilePhysicalBus,apricotBus,apricotBusAt} from '../../site/city2d-physical-bus.js';

test('the server certificate is the actual surveyed Apricot 6 physical route and opens only real dwell windows',()=>{
 const world=region(simulate(0));expand(world,0,()=>{});
 const actual=compilePhysicalBus(world,apricotBus);assert.ok(actual);
 assert.equal(actual.key,route.route);assert.equal(actual.cycleMs,route.cycleMs);
 assert.deepEqual(actual.legs.map(l=>l.travel),Array.from(route.travel));
 assert.deepEqual(actual.stations.map(p=>({name:p.name,x:p.footX,y:p.footY})),Array.from(route.stops));
 const next=Math.ceil(route.dwell+route.travel[0]);
 assert.equal(apricotBusAt(route.dwell-1,actual).stopped,true);
 assert.equal(apricotBusAt(route.dwell,actual).stopped,false);
 assert.equal(apricotBusAt(next-1,actual).stopped,false);
 assert.equal(apricotBusAt(next,actual).atStop,route.stops[1].name);
});

test('official Worker commits one free trip, returns it to a refreshed same-owner session and confirms arrival without charging',async t=>{
 const env=sandbox(),db=env.db;t.after(()=>db.close());
 const rider=await guest(db,607),other=await guest(db,950),renewed=crypto.randomUUID();
 db.prepare("INSERT INTO sessions VALUES(?,?,'2099-01-01','')").run(await hash(renewed),rider.id);
 for(const owner of [rider,other])db.prepare("INSERT INTO society_entities VALUES('people',?,0,?)")
  .run(owner.id,JSON.stringify(newBlankPlayer()));
 const stamp=1802480205842;
 const clock={worldMs:stamp,motionMs:1000,paused:true,rate:0,revision:1,protocol:'world63-dual-phase-v1'};
 const move=(motionMs,paused=false)=>Object.assign(clock,{worldMs:clock.worldMs+100,motionMs,paused,rate:paused?0:1.5});
 Object.assign(env,{SOCIETY:'enabled',WORLD63_DUAL_PHASE:'cutover-v1',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',
  WORLD_CLOCK:{fetch:()=>Response.json(clock)}});
 const seeded=await initializePausedNationalWorld(env,{worldMs:stamp,revision:1});
 assert.equal(seeded.ok,true,JSON.stringify(seeded));
 // A fixture with a nonzero role generation; no production character is changed.
 db.prepare("UPDATE society_entities SET body=json_set(body,'$.generation',3) WHERE kind='people'").run();
 Object.assign(clock,{paused:false,rate:1.5,revision:2});
 const app=world63OwnerEntry([]),origin='https://bus-fixture.invalid',api='/api/world/world63/society';
 const send=async(token,body,path='')=>{
  const headers={origin,'X-Xile-Map-Mode':'national-63','Content-Type':'application/json'};
  if(token)headers.Cookie='__Host-xile_session='+token;
  const out=await app.fetch(new Request(origin+api+path,{method:body?'POST':'GET',headers,...(body?{body:JSON.stringify(body)}:{})}),env);
  return {status:out.status,data:await out.json()}
 };
 const a=route.stops[0],b=route.stops[1];
 const board={type:'busRide',op:'board',route:route.route,run:route.route+':0:0',from:a.name,to:b.name,generation:3,request:'bus-proof-board-1'};
 const saved=()=>JSON.parse(db.prepare("SELECT body FROM society_entities WHERE kind='people' AND entity_id=?").get(rider.id).body);
 const receipt=()=>db.prepare("SELECT request_id,delta FROM society_receipts WHERE actor=? ORDER BY rowid").all(rider.id).map(r=>[r.request_id,r.delta]);
 const deposit=()=>db.prepare('SELECT deposit FROM bank_accounts WHERE user_id=?').get(rider.id).deposit;
 const reject=async(body,message)=>{const r=await send(rider.token,body);assert.equal(r.status,409,JSON.stringify(r.data));if(message)assert.match(r.data.error,message)};
 const spot=point=>send(rider.token,{room:'street',x:point.x,y:point.y,vehicle:false},'/presence');
 assert.equal((await send(null,board)).status,401);
 await reject(board,/候车点/);
 assert.equal((await spot({x:7860000,y:8360000})).status,200);
 assert.equal(JSON.parse(db.prepare('SELECT detail FROM society_outfits WHERE actor=?').get(rider.id).detail).presenceProof,undefined);
 assert.equal((await spot(b)).status,200);
 await reject(board,/候车点/);
 assert.equal((await spot(a)).status,200);
 db.prepare("UPDATE society_outfits SET detail=json_set(detail,'$.presenceProof.generation',2) WHERE actor=?").run(rider.id);
 await reject(board,/候车点/);
 assert.equal((await spot(a)).status,200);
 const nearby=await send(other.token,{room:'street',x:a.x,y:a.y,vehicle:false},'/presence');
 assert.equal(nearby.status,200);
 assert.ok(nearby.data.nearby.length>0);
 assert.equal(nearby.data.nearby.some(p=>Object.hasOwn(p,'presenceProof')),false);
 await reject({...board,generation:2},/角色/);
 await reject({...board,run:route.route+':1:0'},/未在本站/);
 await reject({...board,phase:0},/仅核验/);
 move(route.dwell);
 await reject(board,/未在本站/);
 assert.equal(receipt().length,0);assert.equal(deposit(),607);
 // Sample a later verified departure without rolling the official motion time backwards.
 const at=Math.ceil(route.cycleMs)+1000;move(at);
 const accepted={...board,run:route.route+':1:0'};
 const res=await send(rider.token,accepted);
 assert.equal(res.status,200,JSON.stringify(res.data));
 const trip=res.data.me.busJourney;
 assert.equal(trip.vehicle,route.route);
 assert.equal(trip.fare,0);assert.deepEqual(trip.stops,[a.name,b.name]);
 assert.equal(trip.boardedMotion,at);assert.equal(saved().busJourney.id,board.request);
 assert.deepEqual((await send(renewed)).data.me.busJourney,trip);
 assert.equal((await send(other.token)).data.me.busJourney,undefined);
 assert.equal((await send(rider.token,accepted)).data.replay,true);
 await reject({...accepted,request:'bus-proof-duplicate'},/已有公交/);
 assert.deepEqual(receipt(),[[board.request,0]]);assert.equal(deposit(),607);
 const arrive={type:'busRide',op:'arrive',ride:trip.id,generation:3,request:'bus-proof-arrive-1'};
 move(trip.arrivalMotion-1);await reject(arrive,/尚未到站/);
 move(trip.arrivalMotion,true);await reject(arrive,/时钟已暂停/);
 assert.equal((await send(renewed)).data.me.busJourney.id,trip.id);
 move(trip.arrivalMotion);
 const done=await send(renewed,arrive);assert.equal(done.status,200,JSON.stringify(done.data));
 assert.equal(done.data.me.busJourney,undefined);
 assert.equal(done.data.me.busLastArrival.to,b.name);assert.equal(done.data.me.busLastArrival.confirmedMotion,trip.arrivalMotion);
 assert.deepEqual((await send(renewed)).data.me.busLastArrival,done.data.me.busLastArrival);
 assert.equal((await send(rider.token,arrive)).data.replay,true);
 assert.deepEqual(receipt(),[[board.request,0],[arrive.request,0]]);assert.equal(deposit(),607);
});
