import assert from 'node:assert/strict';
import {region,simulate,originY,width} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {streetStops,blocker} from '../site/city2d-geometry.js';
import {stops} from '../site/city2d-transit.js';
import {northeastCivicBusSpecs} from '../site/city2d-northeast-civic-bus-specs.js';
import {southwestCityBusSpecs} from '../site/city2d-city-bus-southwest.js';
import {southCityBusSpecs} from '../site/city2d-city-bus-south.js';
import {westCityBusSpecs} from '../site/city2d-city-bus-west.js';
import {regionalGapCityBusSpecs} from '../site/city2d-city-bus-regional-gap.js';
import {regionalFirstRelease,regionalSeparatedRelease} from '../site/city2d-regional-bus.js';
import {apricotBus,compilePhysicalBus,compiledPhysicalBusAt} from '../site/city2d-physical-bus.js';
import {civicFeeder} from '../site/city2d-apricot-civic-bus.js';
import {apricotShortSpecs} from '../site/city2d-apricot-short-bus.js';
import {qingheSpecs} from '../site/city2d-interlined-bus.js';
import {campusFederalBus} from '../site/city2d-campus-federal-bus.js';
import {federalAvenueBus} from '../site/city2d-federal-bus.js';
import {xuelinBus} from '../site/city2d-xuelin-bus.js';
import {sharedBusVariant} from '../site/city2d-bus-schedule.js';
import {streetBusAccess} from '../site/city2d-vehicles.js';
import {silverBusAt,silverBusStops} from '../site/city2d-traffic-clock.js';

assert.equal(process.env.CITY_NATIONAL,'1');
function world(){
 const w=region(simulate(0));w.at(...streetStops.home.slice(0,2)).stops=streetStops;
 expand(w,0,()=>{});return w;
}
const numbers={right:0,left:0,missing:0},exceptions=[];
function check(w,name,bus){
 const door=streetBusAccess(bus,bus?.mode),kind=door?.side===1?'right':door?.side===-1?'left':'missing';
 numbers[kind]++;
 if(kind!=='right')exceptions.push({name,stop:bus?.atStop,kind,...(door?{approach:bus.angle,walkable:!blocker('street',door.curbX,door.curbY,w,true)}:{})});
}
const specs=[...northeastCivicBusSpecs,...southwestCityBusSpecs,...southCityBusSpecs,...westCityBusSpecs,...regionalGapCityBusSpecs];
const first=regionalFirstRelease(specs,stops),regional=regionalSeparatedRelease(first,stops);
const scope=[...regional.primary,apricotBus,civicFeeder,...apricotShortSpecs,...qingheSpecs,campusFederalBus,xuelinBus,federalAvenueBus];
const unsupported=[];
for(let i=0;i<scope.length;i+=8){
 const w=world();
 for(const spec of scope.slice(i,i+8)){
  const route=compilePhysicalBus(w,sharedBusVariant(spec));
  if(!route){unsupported.push(spec.name);continue}
  const dwell=(route.cycleMs-route.legs[0].travel-route.legs[1].travel)/2;
  for(const phase of [1,dwell+route.legs[0].travel+1])check(w,spec.name,compiledPhysicalBusAt(phase,route));
 }
}
const w=world(),silver=silverBusStops.map(n=>{
 const p=stops.get(n),t=w.at(p.i*width,originY(p.j)),[x,y]=t.stops[t.key?'stop'+t.key:'bus'],center=t.y+280+(t.dy||0);
 return {x,y:center+(y<center?-24:24),doorY:y};
});
for(const phase of [1,23001])check(w,'银杏 1 路现行',silverBusAt(phase,silver));
console.log(JSON.stringify({scope:scope.length+1,compiled:scope.length+1-unsupported.length,regional:regional.primary.length,numbers,exceptions,unsupported},null,2));
