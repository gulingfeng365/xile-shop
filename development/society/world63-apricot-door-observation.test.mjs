import test from 'node:test';
import assert from 'node:assert/strict';
import {sandbox} from './preview.mjs';
import {region,simulate} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {streetStops} from '../../site/city2d-geometry.js';
import {compileApricotBus} from '../../site/city2d-physical-bus.js';
import {apricotDoorObserver} from './world63-apricot-door-observation.mjs';

function fixture(t){
 const w=region(simulate(0));w.at(...streetStops.home.slice(0,2)).stops=streetStops;expand(w,0,()=>{});
 const env=sandbox();t.after(()=>env.db.close());
 const clock={worldMs:50000,rate:50,paused:false,revision:1};
 env.WORLD_CLOCK={fetch:()=>Response.json(clock)};
 env.db.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)')
  .run('','national-initial-world.formal.v1','initial-national-world',0,1,0);
 env.db.exec(`INSERT INTO society_world VALUES(1,1,'{"now":0,"format":2}')`);
 const route=compileApricotBus(w);
 assert.equal(route?.key,'apricot-north-bus:06','run CITY_NATIONAL=1 with actual route assets');
 return {env,clock,route,observer:apricotDoorObserver(env,w)};
}
test('scheduled physical doors verified in both directions; movement, departure and reuse fail closed',async t=>{
 const {env,observer,clock,route}=fixture(t);
 const first=await observer.sampleDoor();
 assert.equal(first.kind,'timetable-door-only');
 assert.equal(first.from,route.stations[0].name);
 assert.equal(first.to,route.stations[1].name);
 assert.deepEqual(first.door,{x:route.stations[0].doorX,y:route.stations[0].doorY});
 assert.equal(first.uid,undefined);assert.equal(first.seat,undefined);
 assert.equal(await observer.currentObservation({...first}),false);
 assert.equal(await observer.currentObservation(first),true);
 clock.worldMs=first.closesWorldMs-1;
 assert.equal(await observer.currentObservation(first),true);
 clock.worldMs++;
 assert.equal((await observer.sampleDoor()).code,'not-stopped');
 assert.equal(await observer.currentObservation(first),false);
 clock.worldMs=Math.ceil((9000+route.legs[0].travel)*50)+10;
 const returnStop=await observer.sampleDoor();
 assert.equal(returnStop.from,first.to);assert.equal(returnStop.to,first.from);
 assert.equal(returnStop.vehicleId,first.vehicleId);
 clock.worldMs=Math.ceil((route.cycleMs+1000)*50);
 assert.equal((await observer.sampleDoor()).cycle,first.cycle+1);
 assert.equal(await observer.currentObservation(first),false);
 assert.equal(env.db.prepare('SELECT count(*) n FROM society_receipts').get().n,1);
});
test('paused, unsynchronized, no epoch, clock change and unready route never prove a current door',async t=>{
 const {env,observer,clock}=fixture(t);
 const old=await observer.sampleDoor();
 clock.revision++;
 assert.equal(await observer.currentObservation(old),false);
 clock.rate=0;clock.paused=true;
 assert.equal((await observer.sampleDoor()).ok,false);
 clock.rate=50;clock.paused=false;
 env.db.exec(`UPDATE society_world SET body='{"now":99999}'`);
 assert.equal((await observer.sampleDoor()).ok,false);
 env.db.exec(`UPDATE society_world SET body='{"now":0}'; DELETE FROM society_receipts`);
 assert.equal((await observer.sampleDoor()).ok,false);
 assert.equal((await apricotDoorObserver(env,null).sampleDoor()).code,'route-unavailable');
});
