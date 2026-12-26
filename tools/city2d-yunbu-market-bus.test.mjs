import assert from 'node:assert/strict';
import test from 'node:test';
import {region,simulate} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {streetStops} from '../site/city2d-geometry.js';
import {compilePhysicalBus} from '../site/city2d-physical-bus.js';
import {streetBusStandingPoint} from '../site/city2d-traffic.js';
import {regionalCityBuses} from '../site/city2d-regional-bus.js';
import {regionalGapCityBusSpecs} from '../site/city2d-city-bus-regional-gap.js';

const key='city-physical-bus:1:10634:10691:10636:10689';
const turnsBefore=[
 [[10633,10691,[-1,0],[0,-1]],[10633,10688,[0,-1],[1,0]],[10637,10688,[1,0],[0,1]],[10637,10689,[0,1],[-1,0]]],
 [[10633,10689,[-1,0],[0,-1]],[10633,10688,[0,-1],[1,0]],[10637,10688,[1,0],[0,1]],[10637,10691,[0,1],[-1,0]]]
];
test('Yunbu market bus rounds the real blocked inner circuit without moving or adding either stop',
 {skip:process.env.CITY_NATIONAL!=='1'},()=>{
  const world=region(simulate(0));world.at(...streetStops.home.slice(0,2)).stops=streetStops;expand(world,0,()=>{});
  const spec=regionalGapCityBusSpecs.find(s=>s.key===key);
  assert.ok(spec);
  const names=['云埠码头','潮生渔市'];
  assert.deepEqual(spec.stops.map(({name,i,j})=>[name,i,j]),[[names[0],10634,10691],[names[1],10636,10689]]);
  assert.equal(compilePhysicalBus(world,{...spec,turns:turnsBefore}),null);
  const route=compilePhysicalBus(world,spec);
  assert.ok(route);
  assert.equal(route.legs.length,2);
  const {west,east,north,south}=spec.bounds;
  assert.ok(route.legs.every(l=>l.poses.length>100&&l.poses.every(p=>
   p.x>=west+70&&p.x<=east-70&&p.y>=north+70&&p.y<=south-70)));
  // Both westbound buses open on their own right (north), aligned to the original two stops.
  assert.ok(route.stations.every(p=>p.d===-1&&p.footX===p.doorX&&p.footY<=p.doorY&&
   p.doorY<p.y&&p.doorY-p.footY<44));
  const a=regionalCityBuses({specs:[spec]});
  const {x,y}=route.stations[0];
  assert.deepEqual(a.services(world),[]);
  for(let i=0;i<160&&a.state(world,x,y)==='validating';i++)a.pump(world,{x,y,maxSteps:128,budgetMs:8});
  assert.equal(a.state(world,x,y),'operating');
  assert.deepEqual(a.services(world).map(s=>[s.from,s.to]),[[names[0],names[1]],[names[1],names[0]]]);
  const t1=a.nextArrival(world,0,key,names[1]);
  const first=a.at(world,0,key);
  const approaching=a.at(world,t1-300,key);
  const second=a.at(world,t1+1,key);
  const next=a.at(world,route.cycleMs+1,key);
  assert.equal(first.atStop,names[0]);
  assert.equal(second.atStop,names[1]);
  assert.equal(next.atStop,names[0]);
  assert.equal(second.vehicleId,key+':vehicle');
  assert.ok([first,approaching,second,next].every(bus=>bus.vehicleId===second.vehicleId));
  assert.ok(Math.hypot(approaching.x-second.x,approaching.y-second.y)<70);
  assert.deepEqual(a.arrived(world,t1+1,{key,to:names[1],arrivalPhase:t1,serviceRevision:second.groundRevision}),
   streetBusStandingPoint(second));
  console.log(JSON.stringify({route:key,metres:route.legs.map(l=>Math.round(l.length/24)),
   movementMs:route.legs.map(l=>Math.round(l.travel)),cycleMs:Math.round(route.cycleMs)}));
});
