import test from 'node:test';
import assert from 'node:assert/strict';
import {region,simulate,originY,width} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {streetStops,blocker} from '../../site/city2d-geometry.js';
import {federalAvenueBus} from '../../site/city2d-federal-bus.js';
import {compilePhysicalBus,compiledPhysicalBusAt,resolveSurveyedBusCurb} from '../../site/city2d-physical-bus.js';
import {streetBusStandingPoint,visibleStreetBusBoarding,roadVehicleFootprint} from '../../site/city2d-traffic.js';
import {streetBusAccess} from '../../site/city2d-vehicles.js';
import {pedestrianRoadPlace} from '../../site/city2d-streets.js';
const w=region(simulate(0));w.at(...streetStops.home.slice(0,2)).stops=streetStops;expand(w,0,()=>{});
test('federal curb safety before accepting any closed-door service',t=>{
 const stations=federalAvenueBus.stops.map(st=>{
  const tile=w.at(st.i*width,originY(st.j));
  const p=resolveSurveyedBusCurb(w,st,tile);
  return {tile:tile.key,name:st.name,curb:p,ground:p&&pedestrianRoadPlace(tile,p.x,p.y)};
 });
 const route=compilePhysicalBus(w,federalAvenueBus);
 const buses=route?[1,9000+route.legs[0].travel+1].map(ms=>compiledPhysicalBusAt(ms,route)):[];
 const apertures=buses.map(b=>({...streetBusAccess(b),name:b.atStop}));
 t.diagnostic(JSON.stringify({stations,compiled:!!route,apertures}));
 assert.ok(route);
 assert.deepEqual(stations.map(s=>[s.tile,s.ground]),[[241385845,null],[241469164,null]]);
 for(let i=0;i<buses.length;i++){
  const bus=buses[i],d=streetBusAccess(bus),foot=streetBusStandingPoint(bus,d);
  assert.equal(d?.side,1);
  assert.deepEqual([foot.x,foot.y],[stations[i].curb.x,stations[i].curb.y]);
  const walkable=(x,y)=>!blocker('street',x,y,w,true);
  const actor={...roadVehicleFootprint(bus),route:bus.route,kind:'bus',level:'surface'};
  assert.ok(visibleStreetBusBoarding(bus,bus,foot.x,foot.y,{walkable,bodies:[actor]}));
  const otherY=bus.y+(bus.y-foot.y);
  assert.equal(visibleStreetBusBoarding(bus,bus,foot.x,otherY,{walkable,bodies:[actor]}),false);
 }
});
