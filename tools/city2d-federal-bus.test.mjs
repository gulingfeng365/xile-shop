import {test} from 'node:test';
import assert from 'node:assert/strict';
import {region,simulate,originY,width} from '../site/city2d-region.js';
import {streetStops,blocker} from '../site/city2d-geometry.js';
import {expand} from '../site/city2d-roam.js';
import {compilePhysicalBus,compiledPhysicalBusAt,apricotBus,resolveSurveyedBusCurb} from '../site/city2d-physical-bus.js';
import {civicFeeder} from '../site/city2d-apricot-civic-bus.js';
import {qingheSpecs} from '../site/city2d-interlined-bus.js';
import {apricotShortSpecs} from '../site/city2d-apricot-short-bus.js';
import {regionalCityBuses,registerRegionalStops} from '../site/city2d-regional-bus.js';
import {federalAvenueBus as spec} from '../site/city2d-federal-bus.js';
import {pedestrianRoadPlace} from '../site/city2d-streets.js';
import {findFootPath} from '../site/city2d-journey-guide.js';
assert.equal(process.env.CITY_NATIONAL,'1');
const world=region(simulate(0));world.at(...streetStops.home.slice(0,2)).stops=streetStops;expand(world,0,()=>{});
const gates=[[7890300,8343720],[7893290,8346600]];
const tile=s=>world.at(s.i*width,originY(s.j));
const sidewalk=(x,y)=>!blocker('street',x,y,world,true)&&!pedestrianRoadPlace(world.at(x,y),x,y);
const route=compilePhysicalBus(world,spec);
test('both named curbs connect both ways along sidewalks to the actual palace and rail-station doors',()=>{
 assert.ok(route);
 for(const [i,s] of spec.stops.entries()){
  const p=resolveSurveyedBusCurb(world,s,tile(s));
  assert.deepEqual(p.entrance,gates[i]);
  const a=[p.x,p.y],b=gates[i],cfg={width:world.w,maxNodes:2400,passable:sidewalk,cell:2};
  assert.ok(findFootPath(a,b,cfg).length>4,s.name);assert.ok(findFootPath(b,a,cfg).length>4,s.name);
  assert.ok(Math.hypot(p.x-b[0],p.y-b[1])<90);
  assert.ok(Math.hypot(route.stations[i].footX-route.stations[i].doorX,route.stations[i].footY-route.stations[i].doorY)<44);
  assert.notDeepEqual([p.x,p.y],tile(s).stops['stop'+tile(s).key].slice(0,2));
 }
});
test('actual bus reaches both dedicated curbs with no overlap with existing capital bus corridors',()=>{
 assert.ok(route);
 const bounds=[apricotBus,civicFeeder,...qingheSpecs,...apricotShortSpecs].map(s=>s.bounds);
 for(const l of route.legs){
  assert.ok(l.travel>0&&l.poses.length>200);
  for(const p of l.poses)for(const {west,east,north,south} of bounds)
   assert.ok(p.x<west-320||p.x>east+320||p.y<north-320||p.y>south+320);
 }
 assert.equal(compiledPhysicalBusAt(0,route).atStop,'总统府站');
 assert.equal(compiledPhysicalBusAt(9001+route.legs[0].travel,route).atStop,'喜乐西站公交站');
 assert.equal(compiledPhysicalBusAt(route.cycleMs+1,route).atStop,'总统府站');
});
test('without operational proof no service is advertised; validated route offers both directions',()=>{
 const bus=regionalCityBuses({specs:[spec]}),known=new Map();
 registerRegionalStops(known,[spec]);assert.equal(known.get('总统府站').busCurb.entranceName,'总统府');
 assert.deepEqual(bus.services(world),[]);
 const p=gates[0];for(let n=0;n<1800&&!bus.services(world).length;n++)bus.pump(world,{x:p[0],y:p[1]});
 assert.deepEqual(bus.services(world).map(l=>[l.from,l.to]),[spec.stops.map(s=>s.name),spec.stops.map(s=>s.name).reverse()]);
 const broken={...spec,stops:[{...spec.stops[0],busCurb:{...spec.stops[0].busCurb,entrance:'wrong'}},spec.stops[1]]};
 assert.equal(compilePhysicalBus(world,broken),null);
});
