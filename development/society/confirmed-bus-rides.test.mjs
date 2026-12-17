import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {sandbox,guest} from './preview.mjs';
import {newBlankPlayer} from './player-shape.mjs';
import {initializePausedNationalWorld} from './fresh-national-world.mjs';
import {readWorld63Epoch} from './world63-visual-return.mjs';
import {apricotResumptionSchema,readConfirmedRideGeometry,keepConfirmedApricotRide,settleConfirmedApricotArrival} from './confirmed-bus-rides.mjs';
import {confirmedRideEntry} from './world63-confirmed-ride-entry.mjs';
import {national} from '../../site/city2d-grid.js';
import {region,simulate} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {streetStops,blocker} from '../../site/city2d-geometry.js';
import {apricotBusAt,compileApricotBus} from '../../site/city2d-physical-bus.js';
import {apricotBoardingState,stampApricotBoarding} from '../../site/city2d-bus-continuation.js';

function map(){
 const w=region(simulate(0));w.at(...streetStops.home.slice(0,2)).stops=streetStops;expand(w,0,()=>{});
 return w
}
const path='/api/world/world63/society/confirmed-ride';

test('manifested Apricot seat stays on original phase and finds first destination even several cycles after suspension',()=>{
 if(!national)return;
 const route=compileApricotBus(map());
 for(const expected of [0,1]){
  const t=(expected?9000+route.legs[0].travel:0)+1000,observed=apricotBusAt(t,route);
  const from=route.stations[expected].name,to=route.stations[1-expected].name;
  assert.equal(stampApricotBoarding({phase:t,route,from,to,observed:{...observed,cycle:observed.cycle+1}}),null);
  const lease=stampApricotBoarding({phase:t,route,from,to,observed});
  assert.ok(lease);
  assert.deepEqual(apricotBoardingState(lease,route,t+15000).vehicle,apricotBusAt(t+15000,route));
  assert.equal(apricotBoardingState(lease,route,t-10),null);
  for(const skip of [0,3500,route.cycleMs*2]){
   const state=apricotBoardingState(lease,route,lease.arrivalPhase+skip);
   assert.deepEqual(state,{state:'arrived',stop:to,curb:{x:route.stations[1-expected].footX,y:route.stations[1-expected].footY}});
  }
 }
});

test('owner cookie reentry does not invent a seat; persisted verified seat resumes and settles physical arrival once',async t=>{
 if(!national){t.skip('run with CITY_NATIONAL=1');return}
 const w=map(),route=compileApricotBus(w),env=sandbox();t.after(()=>env.db.close());
 const db=env.db,start=1_802_480_205_842;
 const clock={worldMs:start,paused:true,rate:0,revision:1};
 let upstreamDown=false;
 Object.assign(env,{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD_CLOCK:{fetch:()=>upstreamDown?new Response(null,{status:503}):Response.json(clock)}});
 db.exec(readFileSync(new URL('../../database/migrations/world63-confirmed-bus-rides.sql',import.meta.url),'utf8'));
 db.exec('CREATE TABLE authoritative_foot_fixture(uid TEXT PRIMARY KEY,x INTEGER NOT NULL,y INTEGER NOT NULL)');
 const owner=await guest(db),other=await guest(db);
 for(const p of [owner,other])db.prepare("INSERT INTO society_entities VALUES('people',?,0,?)").run(p.id,JSON.stringify(newBlankPlayer()));
 assert.equal((await initializePausedNationalWorld(env,{worldMs:start,revision:1})).ok,true);
 const epoch=await readWorld63Epoch(env.XILE_DB),worldEpoch=epoch.request_id+':'+epoch.world_ms;
 const actor={uid:owner.id,generation:1,worldEpoch,clock,restricted:false};
 let blocked=false;
 const verifiedCurb=({x,y})=>!blocked&&!blocker('street',x,y,w,true);
 const app=confirmedRideEntry({approved:true,route,verifiedCurb});
 const req=(user,pathname=path,method='GET',target=app)=>target.fetch(new Request('https://fixture-owner.invalid'+pathname,{
  method,headers:{'X-Xile-Map-Mode':'national-63',Cookie:user?'__Host-xile_session='+user.token:''}
 }),env);
 assert.equal((await req(owner,path,'GET',confirmedRideEntry())).status,404);
 assert.equal((await req(null)).status,401);
 assert.equal((await req(owner,path+'?from=银杏路')).status,404);
 assert.deepEqual((await(await req(owner)).json()),{ok:true,state:'none'});
 assert.equal((await req(owner,path,'POST')).status,405);
 assert.equal((await keepConfirmedApricotRide(env.XILE_DB,actor,'unverified',{route,readVerifiedBoarding:()=>null})).code,'boarding-unproved');
 const cycle=Math.ceil(start/50/route.cycleMs),phase=cycle*route.cycleMs+2000;
 Object.assign(clock,{worldMs:Math.ceil(phase*50),paused:false,rate:50,revision:2});
 const from=route.stations[0].name,to=route.stations[1].name,boardedWorldMs=clock.worldMs;
 const proof={uid:owner.id,generation:1,worldEpoch,route:route.key,vehicleId:route.key,seatId:'seat:01',cycle,from,to,boardedWorldMs,
  receiptId:'fixture-auth-board',geometryDigest:await readConfirmedRideGeometry(route),admission:'seated-at-verified-door',topologyVersion:apricotResumptionSchema};
 const opts={route,readVerifiedBoarding:(uid,id)=>uid===owner.id&&id===proof.receiptId?proof:null};
 assert.equal((await keepConfirmedApricotRide(env.XILE_DB,{...actor,generation:2},proof.receiptId,opts)).code,'boarding-unproved');
 const created=await keepConfirmedApricotRide(env.XILE_DB,actor,proof.receiptId,opts);
 assert.ok(created.ok&&!created.replay);
 const retry=await keepConfirmedApricotRide(env.XILE_DB,actor,proof.receiptId,opts);
 assert.deepEqual(retry,{ok:true,leaseId:created.leaseId,replay:true});
 assert.equal((await(await req(other)).json()).state,'none');
 // No intermediate client call, timers or browser coordinates.
 clock.worldMs+=16_000*50;
 const resumed=await(await req(owner)).json();
 assert.equal(resumed.state,'riding');assert.equal(resumed.vehicle.route,route.key);
 assert.equal(resumed.vehicle.atStop,null);
 assert.equal(resumed.journeyId,created.leaseId);
 assert.equal(resumed.serviceCycle,cycle);
 assert.equal(resumed.motionApplied,false);
 const changedRoad={...route,legs:route.legs.map((leg,l)=>l?leg:{...leg,poses:leg.poses.map((p,i)=>i===8?{...p,x:p.x+1}:p)})};
 assert.equal((await(await req(owner,path,'GET',confirmedRideEntry({approved:true,route:changedRoad,verifiedCurb}))).json()).code,'stale-ride-geometry');
 const update=db.prepare("UPDATE society_entities SET body=json_set(body,'$.generation',?) WHERE kind='people' AND entity_id=?");
 update.run(2,owner.id);
 assert.equal((await(await req(owner)).json()).state,'none');
 update.run(1,owner.id);
 assert.equal((await(await req(owner)).json()).journeyId,created.leaseId);

 assert.deepEqual([resumed.vehicle.x,resumed.vehicle.y],[apricotBusAt(clock.worldMs/50,route).x,apricotBusAt(clock.worldMs/50,route).y]);
 const seatBefore=db.prepare('SELECT lease_id,delivered_world_ms FROM world63_confirmed_bus_rides').get();
 const depositBefore=db.prepare('SELECT deposit FROM bank_accounts WHERE user_id=?').get(owner.id);
 const worldBefore=db.prepare('SELECT version FROM society_world WHERE singleton=1').get();
 upstreamDown=true;
 const outage=await req(owner);
 assert.equal(outage.status,409);assert.equal((await outage.json()).code,'clock-unavailable');
 assert.equal((await(await req(owner)).json()).code,'clock-unavailable');
 upstreamDown=false;
 const correctTime=clock.worldMs;
 clock.worldMs=boardedWorldMs-1;
 assert.equal((await(await req(owner)).json()).code,'schedule-unavailable');
 clock.worldMs=correctTime+100;
 const recovered=await(await req(owner)).json();
 assert.equal(recovered.state,'riding');assert.equal(recovered.journeyId,created.leaseId);
 assert.equal(recovered.serviceCycle,cycle);
 assert.deepEqual(db.prepare('SELECT lease_id,delivered_world_ms FROM world63_confirmed_bus_rides').get(),seatBefore);
 assert.deepEqual(db.prepare('SELECT deposit FROM bank_accounts WHERE user_id=?').get(owner.id),depositBefore);
 assert.deepEqual(db.prepare('SELECT version FROM society_world WHERE singleton=1').get(),worldBefore);

 const arrivedAt=cycle*route.cycleMs+9000+route.legs[0].travel;
 Object.assign(clock,{worldMs:Math.ceil((arrivedAt+route.cycleMs*3)*50),paused:true,rate:0,revision:3});
 const ready=await(await req(owner)).json();
 assert.equal(ready.state,'arrived');assert.equal(ready.stop,to);
 assert.deepEqual(ready.curb,{x:7895460,y:8367329});
 // The official World state has since processed this tick. A stale replay well
 // before the destination may not regress the ride or skip to another arrival.
 const arrivalClock=clock.worldMs;
 db.prepare("UPDATE society_world SET body=json_set(body,'$.now',?) WHERE singleton=1").run(arrivalClock);
 clock.worldMs=correctTime;
 assert.equal((await(await req(owner)).json()).code,'clock-behind-state');
 clock.worldMs=arrivalClock;
 assert.equal((await(await req(owner)).json()).journeyId,created.leaseId);
 assert.deepEqual(db.prepare('SELECT lease_id,delivered_world_ms FROM world63_confirmed_bus_rides').get(),seatBefore);

 assert.equal((await settleConfirmedApricotArrival(env.XILE_DB,actor,{route,verifiedCurb,fencedArrival:()=>true})).code,'arrival-authority-unavailable');
 blocked=true;assert.equal((await(await req(owner)).json()).state,'arrival-blocked');
 blocked=false;
 Object.assign(clock,{paused:false,rate:50,revision:4});
 const closed=await settleConfirmedApricotArrival(env.XILE_DB,actor,{route,verifiedCurb,fencedArrival({statement,point,expectedLease,actor}){
  assert.equal(expectedLease,created.leaseId);
  db.exec('BEGIN IMMEDIATE');
  try{
   if(!statement.first()){db.exec('ROLLBACK');return false}
   db.prepare('INSERT INTO authoritative_foot_fixture VALUES(?,?,?)').run(actor.uid,point.x,point.y);
   db.exec('COMMIT');return true
  }catch(e){db.exec('ROLLBACK');throw e}
 }});
 assert.ok(closed.ok);
 assert.deepEqual(Object.values(db.prepare('SELECT x,y FROM authoritative_foot_fixture WHERE uid=?').get(owner.id)),[7895460,8367329]);
 assert.equal((await(await req(owner)).json()).state,'none');
 assert.ok((await keepConfirmedApricotRide(env.XILE_DB,actor,proof.receiptId,opts)).replay);
 assert.equal((await(await req(owner)).json()).state,'none','used receipt cannot restore the old ride again');
 assert.equal(db.prepare('SELECT deposit FROM bank_accounts WHERE user_id=?').get(owner.id).deposit,2000);
 assert.equal(db.prepare('SELECT count(*) n FROM society_receipts WHERE delta!=0').get().n,0);
});

test('two real independent session cookies cannot share one certified fixture seat, even across the return leg until authoritative release',async t=>{
 assert.ok(national,'run CITY_NATIONAL=1');
 const w=map(),route=compileApricotBus(w),env=sandbox();t.after(()=>env.db.close());
 const db=env.db,start=1_802_480_205_842;
 const clock={worldMs:start,paused:true,rate:0,revision:1};
 Object.assign(env,{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD_CLOCK:{fetch:()=>Response.json(clock)}});
 db.exec(readFileSync(new URL('../../database/migrations/world63-confirmed-bus-rides.sql',import.meta.url),'utf8'));
 const persons=await Promise.all([guest(db),guest(db)]);
 for(const p of persons)db.prepare("INSERT INTO society_entities VALUES('people',?,0,?)").run(p.id,JSON.stringify(newBlankPlayer()));
 assert.ok((await initializePausedNationalWorld(env,{worldMs:start,revision:1})).ok);
 const epoch=await readWorld63Epoch(env.XILE_DB),worldEpoch=epoch.request_id+':'+epoch.world_ms;
 const cycle=Math.ceil(start/50/route.cycleMs),at=cycle*route.cycleMs+1000;
 const digest=await readConfirmedRideGeometry(route);
 const actors=persons.map(p=>({uid:p.id,generation:1,worldEpoch,clock,restricted:false}));
 const verifiedCurb=({x,y})=>!blocker('street',x,y,w,true);
 const app=confirmedRideEntry({approved:true,route,verifiedCurb});
 const read=async p=>(await app.fetch(new Request('https://fixture-owner.invalid'+path,
  {headers:{'X-Xile-Map-Mode':'national-63',Cookie:'__Host-xile_session='+p.token}}),env)).json();
 const [a,b]=route.stations.map(s=>s.name);
 const proof=(index,receiptId,from,to)=>({uid:actors[index].uid,generation:1,worldEpoch,route:route.key,vehicleId:route.key,
  seatId:'seat:01',cycle,from,to,boardedWorldMs:clock.worldMs,receiptId,geometryDigest:digest,
  topologyVersion:apricotResumptionSchema,admission:'seated-at-verified-door'});
 const keep=(actor,p)=>keepConfirmedApricotRide(env.XILE_DB,actor,p.receiptId,{route,
  readVerifiedBoarding:(uid,id)=>uid===p.uid&&id===p.receiptId?p:null});
 Object.assign(clock,{worldMs:Math.ceil(at*50),rate:50,paused:false,revision:2});
 const attempts=persons.map((_,i)=>proof(i,'boarding-attempt-'+i,a,b));
 const results=await Promise.all(actors.map((actor,i)=>keep(actor,attempts[i])));
 const winner=results.findIndex(r=>r.ok),loser=1-winner;
 assert.ok(winner>=0);
 assert.equal(results.filter(r=>r.ok).length,1);
 assert.equal(results[loser].code,'seat-already-held');
 assert.equal((await read(persons[loser])).state,'none');
 assert.equal((await read(persons[winner])).journeyId,results[winner].leaseId);
 const arrivedAt=cycle*route.cycleMs+9000+route.legs[0].travel;
 clock.worldMs=Math.ceil(arrivedAt*50)+100;
 assert.equal((await keep(actors[loser],attempts[loser])).code,'stale-boarding-window');
 const reverse=proof(loser,'return-door-verified',b,a);
 assert.equal((await keep(actors[loser],reverse)).code,'seat-already-held','reaching the stop alone does not release');
 const declined=await settleConfirmedApricotArrival(env.XILE_DB,actors[winner],{route,verifiedCurb,fencedArrival:()=>false});
 assert.equal(declined.code,'arrival-concurrent-or-stale');
 assert.equal((await keep(actors[loser],reverse)).code,'seat-already-held','a failed transaction cannot release');
 db.exec('CREATE TABLE authority_arrival_fixture(uid TEXT PRIMARY KEY, x INTEGER, y INTEGER)');
 const moved=await settleConfirmedApricotArrival(env.XILE_DB,actors[winner],{route,verifiedCurb,
  fencedArrival:async ({actor,statement,point})=>{
   db.exec('BEGIN IMMEDIATE');
   try{
    if(!statement.first()){db.exec('ROLLBACK');return false}
    db.prepare('INSERT INTO authority_arrival_fixture VALUES(?,?,?)').run(actor.uid,point.x,point.y);
    db.exec('COMMIT');return true
   }catch(e){db.exec('ROLLBACK');throw e}
  }});
 assert.ok(moved.ok);
 const after=await keep(actors[loser],reverse);
 assert.ok(after.ok);
 assert.equal((await read(persons[winner])).state,'none');
 assert.equal((await read(persons[loser])).journeyId,after.leaseId);
 assert.equal((await keep(actors[winner],attempts[winner])).replay,true);
 assert.equal((await read(persons[winner])).state,'none','closed confirmation stays closed');
 assert.equal(db.prepare('SELECT count(*) n FROM world63_confirmed_bus_rides WHERE delivered_world_ms IS NULL').get().n,1);
 assert.equal(db.prepare('SELECT count(*) n FROM society_receipts WHERE delta<>0').get().n,0);
});
