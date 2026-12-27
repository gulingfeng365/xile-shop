import assert from 'node:assert/strict';
import test from 'node:test';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import {region,simulate,width,originY} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {streetStops,blocker} from '../site/city2d-geometry.js';
import {compileApricotBus,compilePhysicalBus,resolveSurveyedBusCurb} from '../site/city2d-physical-bus.js';
import {civicFeeder,clockedCivicFeeder} from '../site/city2d-apricot-civic-bus.js';
import {civicFeederPhasePolicy} from '../site/city2d-apricot-civic-geometry.js';
import {campusFederalBus} from '../site/city2d-campus-federal-bus.js';
import {federalAvenueBus} from '../site/city2d-federal-bus.js';
import {xuelinBus,xuelinCivicBusRegistry} from '../site/city2d-xuelin-bus.js';
import {planVerifiedPublicTrip,walkingConnectionDistance} from '../site/city2d-traffic-clock.js';
import {visibleStreetBusBoarding,roadVehicleFootprint} from '../site/city2d-traffic.js';

assert.equal(process.env.CITY_NATIONAL,'1');
const world=region(simulate(0));
world.at(...streetStops.home.slice(0,2)).stops=streetStops;expand(world,0,()=>{});
const short=compileApricotBus(world),shared=clockedCivicFeeder(short,compilePhysicalBus(world,civicFeeder),civicFeederPhasePolicy);
const registry=xuelinCivicBusRegistry();
for(let i=0;i<1600&&!registry.services(world).length;i++)registry.pump(world,shared,{x:7900850,y:8353644});
const services=registry.services(world);
assert.equal(services.length,2);
const stations=new Map(xuelinBus.stops.map(s=>[s.name,s]));
const floorPoint=name=>{const s=stations.get(name);return s?resolveSurveyedBusCurb(world,s,world.at(s.i*width,originY(s.j))):null};
const walkable=(x,y)=>!blocker('street',x,y,world,true);
const walk=(from,to)=>walkingConnectionDistance(from,to,{width:world.w,walkable});
const source=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
const actual=name=>{
 const start=source.indexOf('function '+name+'('),end=source.indexOf('\n}',start);
 assert.ok(start>=0&&end>=start,name);
 return source.slice(start,end+2)+'\n'+name;
};
const platformGate=actual('canEnterSilver'),autoRunner=actual('needsCurbApproach')+';'+actual('updateAutoTrip');

test('formal planner finds both Xuelin directions; its actual automatic approach and gate use only the selected physical bus',()=>{
 for(const leg of services){
  const a=floorPoint(leg.from),b=floorPoint(leg.to);
  const adjacent=p=>[[0,-18],[18,0],[-18,0],[0,18],[0,-10]]
   .map(([x,y])=>({x:p.x+x,y:p.y+y})).find(q=>walkable(q.x,q.y)&&Number.isFinite(walk(q,p)));
  const from=adjacent(a),destination=adjacent(b);
  assert.ok(from&&destination);
  const options={services,floorPoint,from,destination,verifiedWalking:walk};
  const plan=planVerifiedPublicTrip({...options,modes:new Set(['公交'])});
  assert.equal(plan.kind,'bus');
  assert.equal(plan.from,leg.from);assert.equal(plan.to,leg.to);assert.equal(plan.line.route,xuelinBus.key);
  assert.notEqual(planVerifiedPublicTrip({...options,modes:new Set()}).kind,'bus');
  assert.notEqual(planVerifiedPublicTrip({...options,services:[],modes:new Set(['公交'])}).kind,'bus');
  const actualLeg=plan.legs[0];
  const autoTrip={state:'approach',leg:actualLeg};
  let here=from;
  const base={document:{hidden:false},canvas:{dataset:{}},autoTrip,
   walkingSheetOpen:()=>false,blockedFootApproach:false,cross:null,apricotLocal:{},campusFederalBus,federalAvenueBus,routeStop:name=>stations.get(name),transportStops:stations,transitPlatformPoint:s=>floorPoint(s?.name),
   arrivedAtTransitPlatform:()=>Math.hypot(here.x-a.x,here.y-a.y)<29,silverService:{wait:q=>q===actualLeg},
   transitGuide:{cancel(){}},tell() {},journeyHud:{hidden:true},journeyStatus:{textContent:''}};
  vm.runInNewContext(autoRunner+'()', {...base,x:a.x+40,y:a.y});
  assert.equal(autoTrip.state,'approach','never initializes formal waiting away from physical curb');
  here=a;
  vm.runInNewContext(autoRunner+'()', {...base,x:a.x,y:a.y});
  assert.equal(autoTrip.state,'wait');
  const phase=registry.nextArrival(world,1000,leg.line.route,leg.from)+10;
  const coach=registry.at(world,phase,leg.line.route);
  assert.equal(coach.atStop,leg.from);
  assert.equal(coach.nextStop,leg.to);
  const mapBody={...roadVehicleFootprint(coach),kind:'bus',route:coach.route};
  const can=vm.runInNewContext(platformGate,{...base,x:a.x,y:a.y,
   renderedBuses:new Map([[coach.route,coach]]),silverRide:null,busWait:{...actualLeg,route:xuelinBus.key},
   society:{live:()=>true,boardingIssue:()=>null},paused:()=>false,car:null,cab:null,cycleRide:null,passage:null,
   indoor:()=>false,inDetention:()=>false,visibleStreetBusBoarding,walkable,roadBodies:[mapBody]});
  assert.equal(can(coach),true);
  assert.equal(can({...coach,nextStop:leg.from}),false);
  assert.equal(can({...coach,vehicleId:coach.vehicleId+'-other'}),false);
  assert.equal(can({...coach,stopped:false}),false);
  const ride={key:xuelinBus.key,to:leg.to,arrivalPhase:coach.arrivalPhase,serviceRevision:coach.groundRevision};
  assert.equal(registry.arrived(world,coach.arrivalPhase-1,ride),null);
  assert.deepEqual(registry.arrived(world,coach.arrivalPhase,ride),{x:b.x,y:b.y});
 }
});
