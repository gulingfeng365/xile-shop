import test from 'node:test';
import assert from 'node:assert/strict';
import {national} from '../site/city2d-grid.js';
import {region,simulate} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {streetStops,blocker} from '../site/city2d-geometry.js';
import {silverRightBus,apricotBus,compilePhysicalBus,silverRightRunAt,apricotBusAt} from '../site/city2d-physical-bus.js';
import {roadVehicleFootprint,streetBusStandingPoint,visibleStreetBusBoarding,pedestrianVehicleBlocked} from '../site/city2d-traffic.js';

for(const [spec,sample] of [[silverRightBus,silverRightRunAt],[apricotBus,apricotBusAt]]){
 test(spec.name+' both surveyed curbs stay accessible and protect against an extra vehicle',{skip:!national},()=>{
  const world=region(simulate(0));
  world.at(...streetStops.home.slice(0,2)).stops=streetStops;
  expand(world,0,()=>{});
  const route=compilePhysicalBus(world,spec);
  assert.equal(route?.key,spec.key);
  const walkable=(x,y)=>!blocker('street',x,y,world,true);
  for(const phase of [1,9000+route.legs[0].travel+.01]){
   const bus=sample(phase,route),p=streetBusStandingPoint(bus);
   assert.ok(p&&walkable(p.x,p.y),bus.atStop);
   const body={...roadVehicleFootprint(bus),kind:'bus',route:bus.route,level:'surface'};
   const outside=[p.x-3*body.s,p.y+3*body.c];
   assert.ok(!pedestrianVehicleBlocked([body],...outside,p.x,p.y));
   assert.ok(pedestrianVehicleBlocked([body],p.x,p.y,bus.x,bus.y));
   const board=(bodies,shown=bus)=>visibleStreetBusBoarding(bus,shown,p.x,p.y,{walkable,bodies});
   assert.ok(board([body]),bus.atStop);
   assert.ok(!board([body,{...body,route:'other'}]));
   assert.ok(!board([body],sample(phase+route.cycleMs,route)));
   assert.ok(!board([body],sample(phase+9100,route)))
  }
 })
}
