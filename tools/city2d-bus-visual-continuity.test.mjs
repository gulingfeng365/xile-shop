import test from 'node:test';
import assert from 'node:assert/strict';
import {busVisualHoldMs,createBusVisualContinuity} from '../site/city2d-bus-continuation.js';
import {createTrafficClock} from '../site/city2d-traffic-clock.js';
import {region,simulate} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {streetStops} from '../site/city2d-geometry.js';
import {apricotBusAt,compileApricotBus} from '../site/city2d-physical-bus.js';

const scope='a'.repeat(64),other='b'.repeat(64);
function realRoute(){
 assert.equal(process.env.CITY_NATIONAL,'1');
 const world=region(simulate(0));
 world.at(...streetStops.home.slice(0,2)).stops=streetStops;
 expand(world,0,()=>{});
 const route=compileApricotBus(world);
 assert.ok(route);
 return {world,route};
}
test('real clock failure paints the same actual bus briefly, then instantly uses only the restored sample',()=>{
 const {world,route}=realRoute();
 const clock=createTrafficClock(),hold=createBusVisualContinuity();
 const packet=(motionMs)=>({worldMs:1700000000000+motionMs,paused:false,protocol:'world63-dual-phase-v1',
  motionMs,rate:1.5,revision:5});
 const frame=(now,identity=scope)=>({world,city:0,scope:identity,now,phase:clock.phase(now)});
 clock.observe(packet(13000),1000);
 const bus=apricotBusAt(clock.phase(1000),route);assert.ok(bus);
 assert.equal(hold.visualOnly(frame(1000)).length,0);
 hold.remember(frame(1000),[bus]);
 clock.observe(null,0); // matches the actual society GET-failure branch
 assert.equal(apricotBusAt(clock.phase(1250),route),null);
 const [cached]=hold.visualOnly(frame(1250,null));
 assert.deepEqual([cached.route,cached.x,cached.y,cached.angle],[bus.route,bus.x,bus.y,bus.angle]);
 assert.equal(cached.opacity,1-250/busVisualHoldMs);
 assert.equal(hold.visualOnly(frame(1300,null))[0].x,bus.x,'no synthesized movement');
 clock.observe(packet(16900),1450);
 assert.deepEqual(hold.visualOnly(frame(1450)),[]);
 const fresh=apricotBusAt(clock.phase(1450),route);
 assert.notDeepEqual([fresh.x,fresh.y],[bus.x,bus.y]);
 hold.remember(frame(1450),[fresh]);
 clock.observe(null,0);
 assert.equal(hold.visualOnly(frame(1500,null))[0].x,fresh.x);
});
test('expired, scoped-out, disconnected-then-unpublished or never-visible vehicles do not linger',()=>{
 const {world,route}=realRoute(),bus=apricotBusAt(12000,route);
 const next=(now,patch={})=>({world,city:0,scope,now,phase:null,...patch});
 const hold=createBusVisualContinuity();
 const observe=(patched={})=>hold.remember(next(500,{phase:12000,...patched}),[bus,{x:1,y:2,bus:false}]);
 assert.deepEqual(hold.visualOnly(next(1000)),[]);
 observe();assert.equal(hold.visualOnly(next(1000)).length,1);
 assert.deepEqual(hold.visualOnly(next(500+busVisualHoldMs)),[]);
 observe();assert.deepEqual(hold.visualOnly(next(700,{city:1})),[]);
 assert.deepEqual(hold.visualOnly(next(705)),[]);
 observe();assert.deepEqual(hold.visualOnly(next(700,{scope:other})),[]);
 observe();assert.deepEqual(hold.visualOnly(next(700,{world:{}})),[]);
 observe();assert.deepEqual(hold.visualOnly(next(700,{rejected:true,scope:null})),[]);
 observe();assert.deepEqual(hold.visualOnly(next(499)),[]);
 observe();hold.remember(next(700,{phase:13000}),[]);
 assert.deepEqual(hold.visualOnly(next(800,{scope:null})),[],'confirmed service disappearance must not be masked');
});
