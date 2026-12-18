import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {sandbox,guest} from './preview.mjs';
import {hash} from './worker.mjs';
import {readState,writeState} from './storage.mjs';
import {newBlankPlayer} from './player-shape.mjs';
import {initializePausedNationalWorld} from './fresh-national-world.mjs';
import {readWorld63Epoch} from './world63-visual-return.mjs';
import {readConfirmedRideGeometry} from './confirmed-bus-rides.mjs';
import {sharedConfirmedBusSeat} from './world63-shared-confirmed-bus-seat.mjs';
import {region,simulate} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {blocker} from '../../site/city2d-geometry.js';
import {apricotBusAt,compileApricotBus} from '../../site/city2d-physical-bus.js';

test('private replay reads the accepted intent after the once-consumable source is gone, without crossing world epochs',async t=>{
 const env=sandbox();t.after(()=>env.db.close());const {db}=env;
 const start=1_802_480_205_842,clock={worldMs:start,paused:true,rate:0,revision:1};
 Object.assign(env,{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD63_DUAL_PHASE:'cutover-v1',WORLD_CLOCK:{fetch:()=>Response.json(clock)}});
 db.exec(readFileSync(new URL('../../database/migrations/world63-confirmed-bus-rides.sql',import.meta.url),'utf8'));
 const qa=await guest(db,100),second=crypto.randomUUID();
 db.prepare("INSERT INTO sessions VALUES(?,?,'2099-01-01','')").run(await hash(second),qa.id);
 const cid='fixture-cid-apricot-replay';
 db.prepare("INSERT INTO society_entities VALUES('people',?,0,?)").run(qa.id,JSON.stringify(newBlankPlayer()));
 assert.ok((await initializePausedNationalWorld(env,{worldMs:start,revision:1})).ok);
 const initialEpoch=await readWorld63Epoch(env.XILE_DB);
 const {state,version,previous}=await readState(env.XILE_DB);
 state.people[qa.id].cid=cid;
 await env.XILE_DB.batch(writeState(env.XILE_DB,state,version,previous));
 const req=token=>new Request('https://fixture.invalid/open-world',{headers:{Cookie:'__Host-xile_session='+token}});
 const map=expand(region(simulate(0)),0,()=>{}),route=compileApricotBus(map);
 const phase=Math.ceil(route.cycleMs*113+1000);
 Object.assign(clock,{worldMs:start+1500,motionMs:phase,paused:false,rate:1.5,revision:3,protocol:'world63-dual-phase-v1'});
 const bus=apricotBusAt(phase,route), geometryDigest=await readConfirmedRideGeometry(route);
 assert.ok(bus.stopped);
 const intent={route:route.key,vehicleId:route.key,cycle:bus.cycle,from:bus.atStop,to:bus.nextStop,seatId:'seat-fixture-4'};
 const envelope={eventId:'epoch-fixture-board-4',intent};
 let observed=0;
 const api=sharedConfirmedBusSeat({route,verifiedCurb:({x,y})=>!blocker('street',x,y,map,true),
  observeBoarding(ctx){
   observed++;
   if(observed>1) return null; // once-consumable trusted isolation source
   return {...ctx,source:'world63-committed-motion',motion:{geometryDigest,walkReceipt:'walk-fixture-4',seatReceipt:'seat-fixture-4',
    movementStream:'motion-fixture',
    foot:{mode:'foot',room:'street',x:bus.footX,y:bus.footY,sequence:41,worldMs:clock.worldMs-3,motionMs:phase-2},
    seat:{...intent,mode:'bus-seat',sequence:42,worldMs:clock.worldMs,motionMs:phase}}};
  }});
 const joined=await api.acceptVerifiedBoarding(req(qa.token),env,envelope);
 assert.equal(joined.ok,true);
 db.exec('UPDATE society_world SET version=version+1');
 clock.motionMs+=15000;clock.worldMs+=22500;
 const replay=await api.acceptVerifiedBoarding(req(second),env,envelope);
 assert.deepEqual(replay,{ok:true,leaseId:joined.leaseId,replay:true,delivered:false});
 assert.equal(observed,1,'same CID retries never pull a consumed source again');
 const conflict=await api.acceptVerifiedBoarding(req(second),env,{...envelope,intent:{...intent,seatId:'other-seat'}});
 assert.deepEqual(conflict,{ok:false,code:'boarding-event-conflict'});
 // Simulate a distinct initialization epoch while deliberately retaining the old ride row.
 db.prepare('UPDATE society_receipts SET world_ms=? WHERE request_id=? AND world_ms=?')
  .run(initialEpoch.world_ms+1,initialEpoch.request_id,initialEpoch.world_ms);
 const read=await api.describe(req(second),env);
 assert.deepEqual(read,{ok:true,state:'none'});
 const stale=await api.acceptVerifiedBoarding(req(second),env,envelope);
 assert.deepEqual(stale,{ok:false,code:'boarding-event-scope-mismatch'});
 assert.equal(observed,1);
 assert.equal(db.prepare('SELECT COUNT(*) AS n FROM world63_confirmed_bus_rides').get().n,1);
 assert.equal(db.prepare('SELECT COUNT(*) AS n FROM society_receipts WHERE delta<>0').get().n,0);
 assert.equal(db.prepare('SELECT deposit FROM bank_accounts WHERE user_id=?').get(qa.id).deposit,100);
});
