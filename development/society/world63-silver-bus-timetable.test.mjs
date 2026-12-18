import assert from 'node:assert/strict';
import test from 'node:test';
import {readSilverBusTimetable} from './world63-silver-bus-timetable.mjs';
import {coreX,coreY,national} from '../../site/city2d-grid.js';
import {region,simulate} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {streetStops} from '../../site/city2d-geometry.js';
import {compilePhysicalBus,silverRightBus} from '../../site/city2d-physical-bus.js';

test('real Silver geometry binds legacy and dual times to the same direction, cycle and dwell',{skip:!national},()=>{
 const w=region(simulate(0));w.at(coreX,coreY).stops={...streetStops};expand(w,0,()=>{});
 const route=compilePhysicalBus(w,silverRightBus);assert.ok(route);
 const sampled=p=>readSilverBusTimetable({worldMs:Math.round(p*50),rate:50,paused:false},route);
 const a=sampled(10),departure=sampled(9001),b=sampled(Math.ceil(a.nextArrivalMotionMs)+1),
  cycle2=sampled(Math.ceil(route.cycleMs)+1);
 assert.equal(a.scheduledDwell,true);assert.equal(departure.scheduledDwell,false);
 assert.equal(a.route,'silver-bus:01');assert.equal(a.vehicleId,'silver-bus:01');
 assert.equal(a.cycle,0);assert.equal(b.cycle,0);assert.equal(cycle2.cycle,1);
 assert.equal(a.from,'银杏路');assert.equal(a.to,'大学路');assert.equal(b.from,a.to);assert.equal(b.to,a.from);
 const dual={protocol:'world63-dual-phase-v1',motionMs:10,worldMs:7890123,rate:1.5,revision:7,paused:false};
 assert.equal(readSilverBusTimetable(dual,route),null);
 const dualRead=readSilverBusTimetable(dual,route,{dual:true});
 for(const key of ['route','vehicleId','routeRevision','cycle','from','to','scheduledDwell','nextArrivalMotionMs'])
  assert.equal(dualRead[key],a[key]);
 assert.equal(dualRead.motionMs,10);assert.equal(dualRead.worldMs,7890123);assert.equal(dualRead.clockRevision,7);
 assert.equal(readSilverBusTimetable({...dual,paused:true,rate:0},route,{dual:true}).paused,true);
 assert.equal(readSilverBusTimetable({...dual,rate:0},route,{dual:true}),null);
 for(const key of ['door','doors','player','x','y','receipt','boarding','occupancy'])assert.equal(Object.hasOwn(dualRead,key),false);
 assert.equal(readSilverBusTimetable(dual,{...route,key:'other'},{dual:true}),null);
 assert.equal(readSilverBusTimetable(dual,{...route,stations:route.stations.slice().reverse()},{dual:true}),null);
});
