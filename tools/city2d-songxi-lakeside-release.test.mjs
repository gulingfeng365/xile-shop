import test from 'node:test';
import assert from 'node:assert/strict';
import {region,simulate} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {streetStops,blocker} from '../site/city2d-geometry.js';
import {transitSize} from '../site/city2d-vehicles.js';
import {southwestCityBusSpecs} from '../site/city2d-city-bus-southwest.js';
import {compilePhysicalBus} from '../site/city2d-physical-bus.js';
import {regionalCityBuses,regionalFirstRelease,regionalSeparatedRelease} from '../site/city2d-regional-bus.js';
import {interlinedCityBus} from '../site/city2d-interlined-bus.js';
import {roadVehicleFootprint,visibleStreetBusBoarding} from '../site/city2d-traffic.js';

assert.equal(process.env.CITY_NATIONAL,'1');
const makeWorld=()=>{
 const w=region(simulate(0));w.at(...streetStops.home.slice(0,2)).stops=streetStops;expand(w,0,()=>{});
 return w;
};
const makeBuses=specs=>regionalCityBuses({specs,make:o=>interlinedCityBus({...o,now:()=>0})});
const ready=(r,w,p)=>{
 for(let n=0;n<1200&&r.state(w,p.x,p.y)==='validating';n++)r.pump(w,{...p,maxSteps:128});
 return r.state(w,p.x,p.y);
};
test('松溪5 and 鹿鸣5 retain original roads and doors inside separate real vehicle envelopes',()=>{
 const [east,west]=southwestCityBusSpecs;
 const w=makeWorld();
 const old=[{...east,bounds:{...east.bounds,west:6995520}},{...west,bounds:{...west.bounds,east:6994680}}];
 assert.deepEqual(regionalSeparatedRelease(regionalFirstRelease(old)).pending.map(q=>q.name),['松溪湖畔 5 路']);
 const opened=regionalSeparatedRelease(regionalFirstRelease([east,west]));
 assert.equal(opened.primary.length,2);
 assert.deepEqual(opened.pending,[]);
 assert.ok(east.bounds.west-west.bounds.east>=3000);
 const pad=Math.hypot(...transitSize['公交'].slice(0,2).map(n=>n/2))+8;
 const compiled=opened.primary.map(s=>{
  const route=compilePhysicalBus(w,s);
  assert.ok(route);
  assert.deepEqual(route.stations.map(s=>s.name),s.stops.map(s=>s.name));
  assert.ok(route.legs.every(l=>l.poses.every(p=>
   p.x-pad>=s.bounds.west&&p.x+pad<=s.bounds.east&&p.y-pad>=s.bounds.north&&p.y+pad<=s.bounds.south)));
  return route;
 });
 const r=makeBuses(opened.primary);
 const walkable=(x,y)=>!blocker('street',x,y,w,true);
 for(const i of [0,1,0]){
  const [a]=compiled[i].stations,route=compiled[i].key;
  assert.equal(ready(r,w,{x:a.footX,y:a.footY}),'operating');
  const legs=r.services(w);
  assert.equal(legs.length,2);
  assert.ok(legs.every(l=>l.line.route===route),'drops the other route only when the viewer actually changes region');
  for(const leg of legs){
   const p=r.platform(w,leg.from,route);
   const t=r.nextArrival(w,200,route,leg.from),bus=r.at(w,t+1,route);
   assert.equal(bus.atStop,leg.from);assert.equal(bus.nextStop,leg.to);
   const body={...roadVehicleFootprint(bus),kind:'bus',route};
   assert.ok(visibleStreetBusBoarding(bus,bus,p.x,p.y,{walkable,bodies:[body]}));
  }
 }
 const bad={...west,bounds:{...west.bounds,east:6993350}},no=makeBuses([bad]);
 const [p]=compiled[1].stations;
 assert.equal(ready(no,w,{x:p.footX,y:p.footY}),'unavailable','a tighter fabricated envelope is rejected by the complete physical sweep');
 assert.deepEqual(no.services(w),[]);
});
