import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {coreI,coreJ,coreX,coreY,national} from '../site/city2d-grid.js';
import {region,simulate} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {streetStops,blocker} from '../site/city2d-geometry.js';
import {pedestrianRoadPlace} from '../site/city2d-streets.js';
import {clearDriveHull} from '../site/city2d-drive-ground.js';
import {visibleStreetBusBoarding} from '../site/city2d-traffic.js';
import {streetBusAccess} from '../site/city2d-vehicles.js';
import {compilePhysicalBus,silverRightBus,silverRightBusSurvey,silverRightPedestrianApproach,
 silverRightRunAt,silverRightNextArrival,silverRightArrival} from '../site/city2d-physical-bus.js';
const newWorld=()=>{
 const world=region(simulate(0));
 world.at(coreX,coreY).stops={...streetStops};expand(world,0,()=>{});return world
};
const sample=(p,q,f)=>[p.x+(q.x-p.x)*f,p.y+(q.y-p.y)*f,
 p.angle+Math.atan2(Math.sin(q.angle-p.angle),Math.cos(q.angle-p.angle))*f];
test('official Silver closed loop keeps both right-hand curbs, the published crossings and the actual bus hull',{skip:!national},()=>{
 const world=newWorld(),route=compilePhysicalBus(world,silverRightBus);
 assert.ok(route,'real route must be statically drivable, not allowed to vanish');
 const survey=silverRightPedestrianApproach(world);
 assert.ok(survey);assert.deepEqual(survey.points[0],streetStops.bus.slice(0,2));
 const curb=route.stations.map(s=>({x:s.footX,y:s.footY}));
 assert.deepEqual(curb,[{x:7843625,y:8346762},{x:7844220,y:8347169}]);
 assert.deepEqual(survey.points.at(-1),[curb[0].x,curb[0].y]);
 assert.ok(survey.distance<650);
 const pz=survey.points[2];assert.equal(pedestrianRoadPlace(world.at(pz[0]-30,pz[1]),pz[0]-30,pz[1]),'zebra');
 assert.ok(!blocker('street',...survey.points.at(-1),world,true));
 const clear=(x,y)=>!blocker('street',x,y,world,true);
 const start=[0,9000+route.legs[0].travel];
 for(const [i,base] of start.entries()){
  const bus=silverRightRunAt(base+.5,route),d=streetBusAccess(bus),name=route.stations[i].name;
  assert.equal(bus.atStop,name);assert.equal(bus.nextStop,route.stations[1-i].name);
  assert.equal(d.side,1);assert.equal(bus.vehicleId,'silver-bus:01');
  assert.equal(d.curbX,curb[i].x);assert.equal(d.curbY,curb[i].y);
  assert.ok(visibleStreetBusBoarding(bus,bus,curb[i].x,curb[i].y,{walkable:clear}));
  assert.equal(visibleStreetBusBoarding(bus,bus,bus.x,2*bus.y-curb[i].y,{walkable:clear}),false);
  if(i===0)assert.equal(visibleStreetBusBoarding(bus,bus,...streetStops.bus.slice(0,2),{walkable:clear}),false);
  const hit={x:d.curbX,y:(d.curbY+d.thresholdY)/2,c:1,s:0,halfLength:3,halfWidth:3,kind:'car',level:'surface'};
  assert.equal(visibleStreetBusBoarding(bus,bus,curb[i].x,curb[i].y,{walkable:clear,bodies:[hit]}),false);
  assert.equal(silverRightRunAt(base+9000.05,route).stopped,false);
  const ride={silverStop:true,silverGeometry:route,boardedPhase:base+.5,from:name,to:bus.nextStop,
   arrivalPhase:bus.arrivalPhase,serviceRevision:bus.groundRevision};
  assert.equal(silverRightNextArrival(base+.5,route,bus.nextStop),ride.arrivalPhase);
  assert.equal(silverRightArrival(ride,route,ride.arrivalPhase-.2),null);
  assert.deepEqual(silverRightArrival(ride,route,ride.arrivalPhase+.2),curb[1-i]);
  assert.deepEqual(silverRightArrival(ride,route,ride.arrivalPhase+route.cycleMs*2),curb[1-i]);
  assert.equal(silverRightArrival(ride,{...route},ride.arrivalPhase+.2),null);
  assert.equal(silverRightArrival({...ride,to:name},route,ride.arrivalPhase+.2),null);
 }
 const [a,b]=route.legs;
 assert.equal(a.poses.at(-1).x,b.poses[0].x);
 assert.equal(a.poses.at(-1).angle,b.poses[0].angle);
 assert.equal(b.poses.at(-1).x,a.poses[0].x);
 assert.equal(b.poses.at(-1).angle,a.poses[0].angle);
 for(const leg of route.legs)for(let i=1;i<leg.poses.length;i++)for(const f of [0,.25,.5,.75,1])
  assert.ok(clearDriveHull(world,[120,30],...sample(leg.poses[i-1],leg.poses[i],f)),'whole hull, including turn and camera bases');
});
test('blocked actual route rejects service; survey runs separately in bounded frames and the UI uses it',{skip:!national},()=>{
 const world=newWorld(),runner=silverRightBusSurvey({timer:()=>0});
 assert.equal(runner.request(world),null);
 assert.equal(runner.pump(world,{maxSteps:2}),false);
 assert.equal(runner.state(world),'validating');
 const blockedWorld=newWorld(),tile=blockedWorld.at(7843625,8346762);tile.boxes.push([540,518,15,14]);
 assert.equal(silverRightPedestrianApproach(blockedWorld),null);
 assert.equal(runner.request(blockedWorld),null);
 assert.equal(runner.pump(blockedWorld,{maxSteps:20}),true);
 assert.equal(runner.state(blockedWorld),'unavailable');assert.equal(runner.request(blockedWorld),null);
 const uiSource=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
 assert.match(uiSource,/world63OwnerPlay\?silverRightRunAt\(phase,getSilverRightRoute\(\),key\):silverBusAt/);
 assert.match(uiSource,/kind==='bus'&&world63OwnerPlay&&silverBusStops.includes\(station.name\)\)return silverRightPlatform/);
 assert.match(uiSource,/silverRightArrival\(silverRide,getSilverRightRoute\(\),phase\)/);
 assert.match(uiSource,/column\(x\)===column\(u\)&&row\(y\)===row\(v\)/);
});
