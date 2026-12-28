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
 silverRightRunAt,silverRightNextArrival,silverRightArrival,silverRightWalkFor} from '../site/city2d-physical-bus.js';
import {journeyGuide} from '../site/city2d-journey-guide.js';
import {nextProvenWalkingChunk} from '../site/city2d-traffic-clock.js';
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
 assert.equal(pedestrianRoadPlace(world.at(curb[1].x,curb[1].y),curb[1].x,curb[1].y),null);
 assert.deepEqual(curb,[{x:7843625,y:8346762},{x:7844220,y:8347161}]);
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
 assert.match(uiSource,/if\(silverBusStops.includes\(station.name\)\)return silverRightPlatform\(station.name\)/);
 assert.match(uiSource,/silverRightArrival\(silverRide,getSilverRightRoute\(\),phase\)/);
 assert.match(uiSource,/column\(x\)===column\(u\)&&row\(y\)===row\(v\)/);
});

test('an actual surveyed zebra path survives the marker wrapper and waits behind a moving vehicle',{skip:!national},()=>{
 const world=newWorld(),scope='a'.repeat(64),s=compilePhysicalBus(world,silverRightBus).stations[0];
 const berth={x:s.footX,y:s.footY},point={...berth,exactBusPoint:true},station={name:s.name,point};
 let pos=streetStops.bus.slice(0,2),now=0,vehicle=false,path,old,tries=0,detours=0;
 const expected=silverRightPedestrianApproach(world).points.slice(1);
 const call=target=>{
  tries++;
  const proof=silverRightWalkFor(target,{world,scope,from:pos,berth});
  assert.ok(proof);
  if(old)assert.equal(proof,old,'retry marker owns the same progress');
  old=proof;
  return path=nextProvenWalkingChunk(proof,pos,{passable:()=>true,preserveWaypoints:true,
   edgePassable:(x,y,u,v)=>!vehicle||u!==expected[1][0]||v!==expected[1][1],
   detour:q=>{detours++;return [q]}});
 };
 const states=[];
 const guide=journeyGuide({atPlatform:()=>false,canWalk:()=>true,currentPosition:()=>pos,
  startWalk:call,continueWalk:call,walkActive:p=>p?.length>0,segmentEnded:p=>p?.length===0,
  stopWalk:()=>{path=null},setMarker(){},clearMarker(){},publish:p=>states.push(p?.state),
  retryWhen:()=>vehicle,blockedRetryDelay:6000,blockedRetryLimit:Infinity,now:()=>now});
 assert.equal(guide.start(station,'步行',point,{retryObstructions:true}),true);
 assert.deepEqual(path,expected);
 // Walk up to the marked crossing and then encounter an actual blocked
 // swept edge. A different unmarked direct route would fit the stub but is
 // never taken. The pending original path remains available to the retry.
 pos=path.shift();vehicle=true;
 assert.equal(guide.obstruct(path,{x:expected[1][0],y:expected[1][1]}),true);assert.equal(path,null);
 now=300;guide.tick();assert.equal(path,null);assert.equal(tries,2);assert.equal(detours,0);
 vehicle=false;now=600;guide.tick();
 assert.deepEqual(path,expected.slice(1));assert.equal(tries,3);assert.equal(detours,0);
 assert.deepEqual(path.at(-1),[berth.x,berth.y]);
 assert.deepEqual(states,['walking','waiting','walking']);
});
test('old zebra coordinates cannot be reused after a replaced destination, character or world',{skip:!national},()=>{
 const world=newWorld(),scope='a'.repeat(64),berth={x:7843625,y:8346762};
 const start=streetStops.bus.slice(0,2),later=[7843573,8347134];
 const point={...berth},marker={...berth,station:{point}};
 const req={world,scope,from:start,berth};
 const valid=silverRightWalkFor(point,req);
 assert.ok(valid);
 assert.equal(silverRightWalkFor(marker,{...req,from:later}),valid);
 assert.equal(silverRightWalkFor({...marker,x:berth.x+200},{...req,from:later}),null);
 assert.equal(silverRightWalkFor(marker,{...req,from:later}),null);
 assert.ok(silverRightWalkFor(point,req));
 assert.equal(silverRightWalkFor(marker,{...req,scope:'b'.repeat(64),from:later}),null);
 assert.ok(silverRightWalkFor(point,req));
 assert.equal(silverRightWalkFor(marker,{...req,world:newWorld(),from:later}),null);
 assert.equal(silverRightWalkFor({...berth},{...req,from:later}),null,'new guide cannot inherit the object owned by a canceled guide');
 assert.equal(silverRightWalkFor(point,{...req,from:'broken'}),null);
});

test('the real metro entrance connects to the Silver curb without stepping into a lane',{skip:!national},async()=>{
 const {installSilverMetro2Entrance,metro2Stops}=await import('../site/city2d-corridors.js');
 const {stops}=await import('../site/city2d-transit.js');
 const world=newWorld();
 const [x,y]=installSilverMetro2Entrance(world,stops.get(metro2Stops[0]),()=>true);
 const approach=silverRightPedestrianApproach(world);
 const points=[...approach.points.slice(2).reverse(),[coreX+493,y],[x,y]];
 for(let i=1;i<points.length;i++){
  const [a,b]=points[i-1],[c,d]=points[i],steps=Math.ceil(Math.hypot(a-c,b-d));
  for(let k=0;k<=steps;k++){
   const u=a+(c-a)*k/steps,v=b+(d-b)*k/steps;
   assert.ok(!blocker('street',u,v,world,true),'blocked at '+[u-coreX,v-coreY]);
   assert.notEqual(pedestrianRoadPlace(world.at(u,v),u,v),'road');
  }
 }
 const lamps=world.at(x,y).streetLights;
 assert.ok(lamps.length>0);
 for(const {x:u,y:v} of lamps)assert.equal(blocker('street',coreX+u,coreY+v,world,true),'metal');
});
