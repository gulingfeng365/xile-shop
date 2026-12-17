import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {sandbox,guest} from './preview.mjs';
import {hash} from './worker.mjs';
import {readState,writeState} from './storage.mjs';
import {newBlankPlayer} from './player-shape.mjs';
import {initializePausedNationalWorld} from './fresh-national-world.mjs';
import {readWorld63Epoch} from './world63-visual-return.mjs';
import {readConfirmedRideGeometry,apricotResumptionSchema} from './confirmed-bus-rides.mjs';
import {existingMetro2Arrival} from './world63-bus-continuous-evidence.mjs';
import {metro2Action} from './rail-life.mjs';
import {metro2Sample} from '../../site/city2d-corridors.js';
import {sharedConfirmedBusSeat} from './world63-shared-confirmed-bus-seat.mjs';
import {region,simulate} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {streetStops,blocker} from '../../site/city2d-geometry.js';
import {apricotBusAt,compileApricotBus} from '../../site/city2d-physical-bus.js';

test('private scene authority supplies real cookie and persisted CID to replay boarding, recover same seat and commit one arrival',async t=>{
 const env=sandbox();t.after(()=>env.db.close());const {db}=env;
 const start=1_802_480_205_842,clock={worldMs:start,paused:true,rate:0,revision:1};
 Object.assign(env,{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD63_DUAL_PHASE:'cutover-v1',WORLD_CLOCK:{fetch:()=>Response.json(clock)}});
 db.exec(readFileSync(new URL('../../database/migrations/world63-confirmed-bus-rides.sql',import.meta.url),'utf8'));
 db.exec('CREATE TABLE authoritative_station_fixture(uid TEXT PRIMARY KEY,x INTEGER,y INTEGER)');
 const [player,other]=await Promise.all([guest(db),guest(db)]);
 const reopened={id:player.id,token:crypto.randomUUID()};
 db.prepare("INSERT INTO sessions VALUES(?,?,'2099-01-01','')").run(await hash(reopened.token),player.id);
 for(const p of [player,other])db.prepare("INSERT INTO society_entities VALUES('people',?,0,?)")
  .run(p.id,JSON.stringify(newBlankPlayer()));
 assert.ok((await initializePausedNationalWorld(env,{worldMs:start,revision:1})).ok);
 const epoch=await readWorld63Epoch(env.XILE_DB);
 const {state,version,previous}=await readState(env.XILE_DB);
 state.people[player.id].cid='actual-cid';state.people[other.id].cid='other-cid';
 await env.XILE_DB.batch(writeState(env.XILE_DB,state,version,previous));
 const w=region(simulate(0));w.at(...streetStops.home.slice(0,2)).stops=streetStops;expand(w,0,()=>{});
 const route=compileApricotBus(w),cycle=Math.ceil(start/50/route.cycleMs),begin=cycle*route.cycleMs+1000;
 const motionOrigin=Math.ceil(begin),worldOrigin=start+1500;
 Object.assign(clock,{worldMs:worldOrigin,motionMs:motionOrigin,protocol:'world63-dual-phase-v1',paused:false,rate:1.5,revision:3});
 const advanceTo=motionMs=>Object.assign(clock,{motionMs,worldMs:worldOrigin+Math.floor((motionMs-motionOrigin)*3/2)});
 const at=apricotBusAt(clock.motionMs,route);
 assert.ok(at.stopped);
 assert.equal(blocker('street',at.footX,at.footY,w,true),undefined);
 // Independent trusted fixture commits a station observation, then exposes
 // its certified seat. The timetable alone cannot enter this source.
 db.prepare('INSERT INTO authoritative_station_fixture VALUES(?,?,?)').run(player.id,at.footX,at.footY);
 const proof={receiptId:'fixture-proof',admission:'seated-at-verified-door',uid:player.id,cid:'actual-cid',generation:1,
  route:route.key,vehicleId:route.key,seatId:'seat:04',cycle,from:at.atStop,to:at.nextStop,boardedWorldMs:clock.worldMs,
  topologyVersion:apricotResumptionSchema,geometryDigest:await readConfirmedRideGeometry(route),worldEpoch:epoch.request_id+':'+epoch.world_ms};
 let race=false,mode='continuous';
 const api=sharedConfirmedBusSeat({route,verifiedCurb:({x,y})=>!blocker('street',x,y,w,true),
  observeBoarding(ctx){
   const valid=ctx.actor.uid===player.id&&ctx.eventId===proof.receiptId&&db.prepare('SELECT x,y FROM authoritative_station_fixture WHERE uid=?').get(player.id)?.x===at.footX;
   if(race)db.exec('UPDATE society_world SET version=version+1');
   if(!valid)return null;
   return {...ctx,...(mode==='wrong-context'?{clockRevision:99}:{}),
    source:mode==='timetable'?'timetable-door-only':'world63-committed-motion',
    motion:{walkReceipt:'step-fixture',seatReceipt:'seat-fixture',movementStream:'shared-fixture',
     geometryDigest:proof.geometryDigest,
     foot:{mode:'foot',room:'street',x:at.footX,y:at.footY,sequence:2,worldMs:proof.boardedWorldMs-3,motionMs:motionOrigin-2},
     seat:{mode:'bus-seat',route:proof.route,vehicleId:proof.vehicleId,seatId:proof.seatId,cycle,
      from:proof.from,to:proof.to,sequence:mode==='gap'?4:3,worldMs:proof.boardedWorldMs,motionMs:motionOrigin}}};
  },
  async fencedArrival({actor,point,statement}){
   db.exec('BEGIN IMMEDIATE');
   try{
    if(!statement.first()){db.exec('ROLLBACK');return false}
    db.prepare('UPDATE authoritative_station_fixture SET x=?,y=? WHERE uid=?').run(point.x,point.y,actor.uid);
    db.exec('COMMIT');return true
   }catch(e){db.exec('ROLLBACK');throw e}
  }});
 const req=(p=player)=>new Request('https://fixture.invalid/open-world?cid=wrong&uid='+other.id,{headers:{Cookie:p?'__Host-xile_session='+p.token:''}});
 assert.equal((await api.describe(req(null),env)).code,'sign-in-required');
 assert.equal((await api.acceptVerifiedBoarding(req(other),env,proof.receiptId)).code,'boarding-unproved');
 assert.equal((await api.describe(req(),env)).state,'none');
 for(const bad of ['timetable','gap','wrong-context']){
  mode=bad;
  assert.equal((await api.acceptVerifiedBoarding(req(),env,proof.receiptId)).code,'boarding-unproved');
 }
 mode='continuous';
 race=true;
 assert.equal((await api.acceptVerifiedBoarding(req(),env,proof.receiptId)).ok,false);
 assert.equal(db.prepare('SELECT count(*) n FROM world63_confirmed_bus_rides').get().n,0);
 race=false;
 const joined=await api.acceptVerifiedBoarding(req(),env,proof.receiptId);
 assert.ok(joined.ok&&!joined.replay);
 assert.equal((await api.acceptVerifiedBoarding(req(),env,proof.receiptId)).replay,true);
 assert.equal((await api.describe(req(other),env)).state,'none');
 advanceTo(motionOrigin+15_000);
 const ride=await api.describe(req(reopened),env);
 const pose=apricotBusAt(clock.motionMs,route);
 assert.deepEqual([ride.vehicle.x,ride.vehicle.y],[pose.x,pose.y]);
 assert.equal(pose.atStop,null);
 assert.notEqual(Math.floor(clock.worldMs/50),clock.motionMs,'do not reconstruct the physical motion clock');
 assert.equal(ride.journeyId,joined.leaseId);
 assert.equal(ride.serviceCycle,cycle);assert.equal(ride.state,'riding');
 const changeCid=db.prepare("UPDATE society_entities SET body=json_set(body,'$.cid',?) WHERE kind='people' AND entity_id=?");
 changeCid.run('changed-cid',player.id);
 assert.equal((await api.describe(req(),env)).state,'none');
 changeCid.run('actual-cid',player.id);
 const physicalArrival=Math.ceil(cycle*route.cycleMs+9000+route.legs[0].travel);
 advanceTo(physicalArrival-1);
 assert.equal((await api.advanceVerifiedTransit(req(reopened),env)).state,'riding');
 advanceTo(physicalArrival);
 const arrived=await api.describe(req(reopened),env);
 assert.equal(arrived.state,'arrived');assert.equal(arrived.motionApplied,false);
 assert.equal(arrived.stop,route.stations[1].name);
 const advanced=await api.advanceVerifiedTransit(req(reopened),env);
 assert.equal(advanced.motionApplied,true);
 assert.deepEqual(Object.values(db.prepare('SELECT x,y FROM authoritative_station_fixture WHERE uid=?').get(player.id)),
  [route.stations[1].footX,route.stations[1].footY]);
 assert.equal(db.prepare('SELECT delivered_motion_ms AS ms FROM world63_confirmed_bus_rides').get().ms,physicalArrival);
 assert.equal((await api.describe(req(),env)).state,'none');
 assert.equal((await api.commitArrival(req(),env)).code,'no-confirmed-ride');
 assert.equal(db.prepare('SELECT count(*) n FROM society_receipts WHERE delta<>0').get().n,0);
});

test('existing Metro 2 rejects early or wrong-generation arrivals, consumes one stored trip at its exact existing boundary',()=>{
 const s={now:30000},p={generation:3},service=metro2Sample(s.now);
 const check=(ok,msg)=>{if(!ok)throw Error(msg)};
 metro2Action(s,p,{op:'board',from:service.from,to:service.to,service:service.id},{room:'metro-0:1',x:420,y:220},check);
 assert.equal(existingMetro2Arrival(p,{worldMs:service.until-1}).ready,false);
 s.now=service.until-1;
 assert.throws(()=>metro2Action(s,p,{op:'arrive',service:service.id},null,check),/尚未到站/);
 assert.equal(existingMetro2Arrival({...p,generation:4},{worldMs:service.until}),null);
 assert.equal(existingMetro2Arrival(p,{worldMs:service.until}).ready,true);
 s.now=service.until;
 assert.equal(metro2Action(s,p,{op:'arrive',service:service.id},null,check)[0],0);
 assert.equal(p.metro2History.id,service.id);
 assert.equal(existingMetro2Arrival(p,{worldMs:service.until}),null);
});
