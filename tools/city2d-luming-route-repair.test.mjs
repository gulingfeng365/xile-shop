import test from 'node:test';
import assert from 'node:assert/strict';
import {southwestCityBusSpecs} from '../site/city2d-city-bus-southwest.js';
import {region,simulate,width,originY} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {streetStops,blocker} from '../site/city2d-geometry.js';
import {compilePhysicalBus} from '../site/city2d-physical-bus.js';
import {regionalCityBuses,regionalFirstRelease} from '../site/city2d-regional-bus.js';
import {streetBusStandingPoint,visibleStreetBusBoarding,roadVehicleFootprint} from '../site/city2d-traffic.js';

assert.equal(process.env.CITY_NATIONAL,'1');
test('鹿鸣湖畔5路 detour reopens both exact north-side boarding points, only for the actual door and direction',()=>{
 const w=region(simulate(0));w.at(...streetStops.home.slice(0,2)).stops=streetStops;expand(w,0,()=>{});
 const s=southwestCityBusSpecs.find(q=>q.name==='鹿鸣湖畔 5 路');
 assert.ok(regionalFirstRelease(southwestCityBusSpecs).primary.includes(s));
 const prior={...s,turns:s.turns.map(leg=>leg.map(([i,...rest])=>[i===8337?8336:i,...rest]))};
 assert.equal(compilePhysicalBus(w,prior),null,'previous seam is not silently exempted');
 const route=compilePhysicalBus(w,s);
 assert.ok(route);
 assert.deepEqual(route.stations.map(q=>q.name),['鹿鸣湖畔','鹿鸣湖畔东站']);
 const reg=regionalCityBuses({specs:[s]});
 const [first]=route.stations,view={x:first.footX,y:first.footY,maxSteps:512,budgetMs:20};
 for(let i=0;i<500&&!reg.services(w).length;i++)reg.pump(w,view);
 const legs=reg.services(w);
 assert.equal(legs.length,2);
 const walkable=(x,y)=>!blocker('street',x,y,w,true);
 for(const leg of legs){
  const at=reg.nextArrival(w,100,s.key,leg.from),v=reg.at(w,at+.1,s.key);
  assert.equal(v.atStop,leg.from);
  assert.equal(v.nextStop,leg.to);
  const p=streetBusStandingPoint(v),body={...roadVehicleFootprint(v),kind:'bus',route:v.route};
  assert.ok(p&&p.y<v.y&&walkable(p.x,p.y));
  assert.ok(visibleStreetBusBoarding(v,v,p.x,p.y,{walkable,bodies:[body]}));
  assert.equal(visibleStreetBusBoarding(v,v,p.x,v.y+(v.y-p.y),{walkable,bodies:[body]}),false);
  assert.equal(visibleStreetBusBoarding(v,{...v,nextStop:leg.from},p.x,p.y,{walkable,bodies:[body]}),false);
 }
});
