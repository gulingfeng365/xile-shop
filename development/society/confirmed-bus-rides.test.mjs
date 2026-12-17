import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {sandbox,guest} from './preview.mjs';
import {newBlankPlayer} from './player-shape.mjs';
import {initializePausedNationalWorld} from './fresh-national-world.mjs';
import {readWorld63Epoch} from './world63-visual-return.mjs';
import {apricotResumptionSchema,keepConfirmedApricotRide,settleConfirmedApricotArrival} from './confirmed-bus-rides.mjs';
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
 Object.assign(env,{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD_CLOCK:{fetch:()=>Response.json(clock)}});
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
 const proof={uid:owner.id,generation:1,worldEpoch,route:route.key,cycle,from,to,boardedWorldMs,
  receiptId:'fixture-auth-board',admission:'seated-at-verified-door',topologyVersion:apricotResumptionSchema};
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
 assert.deepEqual([resumed.vehicle.x,resumed.vehicle.y],[apricotBusAt(clock.worldMs/50,route).x,apricotBusAt(clock.worldMs/50,route).y]);
 const arrivedAt=cycle*route.cycleMs+9000+route.legs[0].travel;
 Object.assign(clock,{worldMs:Math.ceil((arrivedAt+route.cycleMs*3)*50),paused:true,rate:0,revision:3});
 const ready=await(await req(owner)).json();
 assert.equal(ready.state,'arrived');assert.equal(ready.stop,to);
 assert.deepEqual(ready.curb,{x:7895460,y:8367329});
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
