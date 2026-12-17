import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {sandbox,guest} from './preview.mjs';
import {readState,writeState} from './storage.mjs';
import {newBlankPlayer} from './player-shape.mjs';
import {initializePausedNationalWorld} from './fresh-national-world.mjs';
import {readWorld63Epoch} from './world63-visual-return.mjs';
import {readConfirmedRideGeometry,apricotResumptionSchema} from './confirmed-bus-rides.mjs';
import {sharedConfirmedBusSeat} from './world63-shared-confirmed-bus-seat.mjs';
import {region,simulate} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {streetStops,blocker} from '../../site/city2d-geometry.js';
import {apricotBusAt,compileApricotBus} from '../../site/city2d-physical-bus.js';

test('private scene authority supplies real cookie and persisted CID to replay boarding, recover same seat and commit one arrival',async t=>{
 const env=sandbox();t.after(()=>env.db.close());const {db}=env;
 const start=1_802_480_205_842,clock={worldMs:start,paused:true,rate:0,revision:1};
 Object.assign(env,{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD_CLOCK:{fetch:()=>Response.json(clock)}});
 db.exec(readFileSync(new URL('../../database/migrations/world63-confirmed-bus-rides.sql',import.meta.url),'utf8'));
 db.exec('CREATE TABLE authoritative_station_fixture(uid TEXT PRIMARY KEY,x INTEGER,y INTEGER)');
 const [player,other]=await Promise.all([guest(db),guest(db)]);
 for(const p of [player,other])db.prepare("INSERT INTO society_entities VALUES('people',?,0,?)")
  .run(p.id,JSON.stringify(newBlankPlayer()));
 assert.ok((await initializePausedNationalWorld(env,{worldMs:start,revision:1})).ok);
 const epoch=await readWorld63Epoch(env.XILE_DB);
 const {state,version,previous}=await readState(env.XILE_DB);
 state.people[player.id].cid='actual-cid';state.people[other.id].cid='other-cid';
 await env.XILE_DB.batch(writeState(env.XILE_DB,state,version,previous));
 const w=region(simulate(0));w.at(...streetStops.home.slice(0,2)).stops=streetStops;expand(w,0,()=>{});
 const route=compileApricotBus(w),cycle=Math.ceil(start/50/route.cycleMs),begin=cycle*route.cycleMs+1000;
 Object.assign(clock,{worldMs:Math.ceil(begin*50),paused:false,rate:50,revision:2});
 const at=apricotBusAt(clock.worldMs/50,route);
 assert.ok(at.stopped);
 assert.equal(blocker('street',at.footX,at.footY,w,true),undefined);
 // Independent trusted fixture commits a station observation, then exposes
 // its certified seat. The timetable alone cannot enter this source.
 db.prepare('INSERT INTO authoritative_station_fixture VALUES(?,?,?)').run(player.id,at.footX,at.footY);
 const proof={receiptId:'fixture-proof',admission:'seated-at-verified-door',uid:player.id,cid:'actual-cid',generation:1,
  route:route.key,vehicleId:route.key,seatId:'seat:04',cycle,from:at.atStop,to:at.nextStop,boardedWorldMs:clock.worldMs,
  topologyVersion:apricotResumptionSchema,geometryDigest:await readConfirmedRideGeometry(route),worldEpoch:epoch.request_id+':'+epoch.world_ms};
 let race=false;
 const api=sharedConfirmedBusSeat({route,verifiedCurb:({x,y})=>!blocker('street',x,y,w,true),
  readVerifiedBoarding(uid,id){
   const valid=uid===player.id&&id===proof.receiptId&&db.prepare('SELECT x,y FROM authoritative_station_fixture WHERE uid=?').get(uid)?.x===at.footX;
   if(race)db.exec('UPDATE society_world SET version=version+1');
   return valid?proof:null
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
 race=true;
 assert.equal((await api.acceptVerifiedBoarding(req(),env,proof.receiptId)).ok,false);
 assert.equal(db.prepare('SELECT count(*) n FROM world63_confirmed_bus_rides').get().n,0);
 race=false;
 const joined=await api.acceptVerifiedBoarding(req(),env,proof.receiptId);
 assert.ok(joined.ok&&!joined.replay);
 assert.equal((await api.acceptVerifiedBoarding(req(),env,proof.receiptId)).replay,true);
 assert.equal((await api.describe(req(other),env)).state,'none');
 clock.worldMs+=15_000*50;
 const ride=await api.describe(req(),env);
 assert.equal(ride.journeyId,joined.leaseId);
 assert.equal(ride.serviceCycle,cycle);assert.equal(ride.state,'riding');
 const changeCid=db.prepare("UPDATE society_entities SET body=json_set(body,'$.cid',?) WHERE kind='people' AND entity_id=?");
 changeCid.run('changed-cid',player.id);
 assert.equal((await api.describe(req(),env)).state,'none');
 changeCid.run('actual-cid',player.id);
 clock.worldMs=Math.ceil((cycle*route.cycleMs+9000+route.legs[0].travel+route.cycleMs)*50);
 const arrived=await api.describe(req(),env);
 assert.equal(arrived.state,'arrived');assert.equal(arrived.motionApplied,false);
 assert.ok((await api.commitArrival(req(),env)).ok);
 assert.equal((await api.describe(req(),env)).state,'none');
 assert.equal((await api.commitArrival(req(),env)).code,'no-confirmed-ride');
 assert.equal(db.prepare('SELECT count(*) n FROM society_receipts WHERE delta<>0').get().n,0);
});
