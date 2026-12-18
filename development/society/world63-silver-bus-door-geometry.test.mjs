import assert from 'node:assert/strict';
import test from 'node:test';
import {readSilverBusTimetable} from './world63-silver-bus-timetable.mjs';
import {coreX,coreY,national} from '../../site/city2d-grid.js';
import {region,simulate} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {streetStops,blocker} from '../../site/city2d-geometry.js';
import {compilePhysicalBus,silverRightBus,silverRightRunAt} from '../../site/city2d-physical-bus.js';
import {streetBusAccess} from '../../site/city2d-vehicles.js';
import {drawTraffic,streetBusStandingPoint,visibleStreetBusBoarding} from '../../site/city2d-traffic.js';

function paintGroundConnector(run,orbit=0){
 const traces=[];let path=[];
 const ctx=new Proxy({
  orbit,
  beginPath(){path=[]},
  moveTo(...p){path.push(p)},
  lineTo(...p){path.push(p)},
  stroke(){if(this.strokeStyle==='#fbcd76'&&this.lineWidth===2.6)traces.push(path.slice())}
 },{get(o,k){return k in o?o[k]:()=>{}}});
 drawTraffic(ctx,[run],0);
 return traces;
}
test('Silver planned dwell, body-relative right aperture and painted ground connector share one reviewed geometry',{skip:!national},()=>{
 const w=region(simulate(0));w.at(coreX,coreY).stops={...streetStops};expand(w,0,()=>{});
 const route=compilePhysicalBus(w,silverRightBus);assert.ok(route);
 const first=readSilverBusTimetable({worldMs:250,rate:50,paused:false},route);assert.ok(first);
 for(const realMs of [5,Math.ceil(first.nextArrivalMotionMs)+5,Math.ceil(route.cycleMs)+5]){
  const scheduled=readSilverBusTimetable({worldMs:realMs*50,rate:50,paused:false},route);
  assert.equal(scheduled.scheduledDwell,true);
  const run=silverRightRunAt(scheduled.motionMs,route);
  assert.deepEqual([run.route,run.vehicleId,run.cycle,run.atStop,run.nextStop],
   [scheduled.route,scheduled.vehicleId,scheduled.cycle,scheduled.from,scheduled.to]);
  const door=streetBusAccess(run),stand=streetBusStandingPoint(run,door);
  assert.equal(door.side,1);
  for(const orbit of [0,Math.PI/2,Math.PI])assert.deepEqual(paintGroundConnector(run,orbit),[[[door.thresholdX-run.x,door.thresholdY-run.y],[stand.x-run.x,stand.y-run.y]]]);
  const walkable=(x,y)=>!blocker('street',x,y,w,true);
  assert.equal(visibleStreetBusBoarding(run,run,stand.x,stand.y,{walkable}),true);
  const obstacle={x:(stand.x+door.thresholdX)/2,y:(stand.y+door.thresholdY)/2,
   c:1,s:0,halfLength:4,halfWidth:4,kind:'car',level:'surface'};
  assert.equal(visibleStreetBusBoarding(run,run,stand.x,stand.y,{walkable,bodies:[obstacle]}),false);
  assert.equal(visibleStreetBusBoarding(run,{...run,cycle:run.cycle+1},stand.x,stand.y,{walkable}),false);
  assert.equal(visibleStreetBusBoarding(run,null,stand.x,stand.y,{walkable}),false);
  assert.equal(scheduled.scheduledDwell,true,'local obstruction and paint are not part of the timetable');
 }
 const moving=silverRightRunAt(9001,route);assert.equal(streetBusAccess(moving),null);
 assert.deepEqual(paintGroundConnector(moving),[]);
});
