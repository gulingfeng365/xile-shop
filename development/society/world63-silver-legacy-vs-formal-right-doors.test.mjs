import assert from 'node:assert/strict';
import test from 'node:test';
import {region,simulate,originY,width} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {streetStops,blocker} from '../../site/city2d-geometry.js';
import {stops} from '../../site/city2d-transit.js';
import {silverBusAt,silverBusStops} from '../../site/city2d-traffic-clock.js';
import {compilePhysicalBus,silverRightBus,silverRightRunAt,silverRightPedestrianApproach} from '../../site/city2d-physical-bus.js';
import {streetBusAccess,transitSize} from '../../site/city2d-vehicles.js';
import {streetBusStandingPoint,roadVehicleFootprint,visibleStreetBusBoarding} from '../../site/city2d-traffic.js';
import {pedestrianRoadPlace} from '../../site/city2d-streets.js';
import {clearDriveHull} from '../../site/city2d-drive-ground.js';
const w=region(simulate(0));w.at(...streetStops.home.slice(0,2)).stops=streetStops;expand(w,0,()=>{});
const walkable=(x,y)=>!blocker('street',x,y,w,true);
const road=(x,y)=>pedestrianRoadPlace(w.at(x,y),x,y);
const legacy=silverBusStops.map(n=>{
 const p=stops.get(n),t=w.at(p.i*width,originY(p.j)),[x,y]=t.stops[t.key?'stop'+t.key:'bus'],center=t.y+280+(t.dy||0);
 return {x,y:center+(y<center?-24:24),doorY:y};
});
const current=compilePhysicalBus(w,silverRightBus);assert.ok(current);
const phases=[1,9000+current.legs[0].travel+1];
test('the left-side audit entry is the legacy Silver service; actual R136 uses a different safe eastbound berth',t=>{
 const old=[1,23001].map(p=>silverBusAt(p,legacy));
 assert.deepEqual(old.map(b=>streetBusAccess(b)?.side),[-1,1]);
 const actual=phases.map(p=>silverRightRunAt(p,current));
 const foots=[];
 for(const b of actual){
  const door=streetBusAccess(b);
  assert.equal(door.side,1);
  const foot=streetBusStandingPoint(b,door);
  assert.ok(foot&&walkable(foot.x,foot.y));
  assert.ok(!road(foot.x,foot.y),'outside active road/carriageway and zebra');
  const size=transitSize['公交'].slice(0,2).map(n=>n/2);
  assert.ok(clearDriveHull(w,size,b.x,b.y,b.angle));
  assert.ok(visibleStreetBusBoarding(b,b,foot.x,foot.y,{walkable,bodies:[{...roadVehicleFootprint(b),kind:'bus',route:b.route,level:'surface'}]}));
  const body=roadVehicleFootprint(b);
  assert.equal(visibleStreetBusBoarding(b,b,b.x,b.y,{walkable,bodies:[body]}),false);
  foots.push([b.atStop,w.at(foot.x,foot.y).key,b.x,b.y,b.angle,foot.x,foot.y]);
 }
 const approach=silverRightPedestrianApproach(w);
 assert.ok(approach?.points.length>2);
 assert.deepEqual(approach.points.at(-1),[actual[0].footX,actual[0].footY]);
 assert.notEqual(old[0].y,actual[0].y);
 t.diagnostic(JSON.stringify({legacy:old.map(b=>[b.atStop,b.x,b.y,streetBusAccess(b)?.side]),formal:foots,approachLength:approach.distance}));
});
