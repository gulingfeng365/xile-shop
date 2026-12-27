import test from 'node:test';
import assert from 'node:assert/strict';
import {destinationAccess,resolveSafeDestination,unreachableDestinationCaption,unboardedTripCaption,partialTripCaption} from '../site/city2d-destination-search.js';
import {planVerifiedPublicTrip,walkingConnectionDistance,longWalkingConnection,silverBusStops} from '../site/city2d-traffic-clock.js';
import {blocker,streetStops} from '../site/city2d-geometry.js';
import {region,simulate,width,originY} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {landmarks} from '../site/city2d-institutions.js';
import {schools} from '../site/city2d-schools.js';
import {stops} from '../site/city2d-transit.js';
import {compilePhysicalBus} from '../site/city2d-physical-bus.js';
import {federalAvenueBus} from '../site/city2d-federal-bus.js';
import {southwestCityBusSpecs} from '../site/city2d-city-bus-southwest.js';
import {regionalCityBuses} from '../site/city2d-regional-bus.js';
import {interlinedCityBus} from '../site/city2d-interlined-bus.js';

assert.equal(process.env.CITY_NATIONAL,'1');
const world=region(simulate(0));
world.at(...streetStops.home.slice(0,2)).stops={...streetStops};
expand(world,0,()=>{});
const walkable=(x,y)=>!blocker('street',x,y,world,true);
const walk=(a,b)=>walkingConnectionDistance(a,b,{width:world.w,walkable});
const long=(a,b)=>longWalkingConnection(a,b,{width:world.w,walkable});
const palace=landmarks.find(p=>p.code==='president');
const palaceDoor=world.at(palace.i*width,originY(palace.j)).stops[palace.id];
const palaceDest={name:'总统府',x:palaceDoor[0],y:palaceDoor[1]};
const floorPoint=name=>{
 const stop=stops.get(name),tile=stop&&world.at(stop.i*width,originY(stop.j));
 const p=tile?.stops?.[tile.key?'stop'+tile.key:'bus'];
 return p?{x:p[0],y:p[1]}:null;
};

test('presidential palace resolves to the real walkable entrance, not a fabricated pin',()=>{
 assert.deepEqual([palaceDest.x,palaceDest.y],[7890300,8343720]);
 assert.equal(walkable(palaceDest.x,palaceDest.y),true);
 assert.deepEqual(resolveSafeDestination('总统府',palaceDoor,walkable),{name:'总统府',point:[7890300,8343720],approximate:false});
 assert.equal(resolveSafeDestination('空白处',null,walkable),null);
 assert.match(unreachableDestinationCaption('空白处'),/不会生成新地点/);
});

test('silver bus still walks the long last mile to the real palace entrance',()=>{
 const from=floorPoint('银杏路');
 const services=[{from:'银杏路',to:'大学路',line:{mode:'公交',route:'silver-bus:01',label:'银杏 1 路'}},
  {from:'大学路',to:'银杏路',line:{mode:'公交',route:'silver-bus:01',label:'银杏 1 路'}}];
 const plan=planVerifiedPublicTrip({from,destination:palaceDest,modes:new Set(['公交']),services,
  floorPoint,verifiedWalking:walk,verifiedLongWalking:long,verifiedLongAccess:true});
 assert.equal(plan.kind,'bus');
 assert.equal(plan.to,'大学路');
 assert.equal(plan.longEgress,true);
 assert.ok(plan.lastWalkDistance/24000>2&&plan.lastWalkDistance/24000<2.2);
 const proof=long(floorPoint('大学路'),palaceDest);
 assert.deepEqual(proof.points.at(-1),[palaceDest.x,palaceDest.y]);
 assert.ok(proof.distance<long(from,palaceDest).distance);
});

test('federal avenue reaches the palace real entrance with a short verified last walk',()=>{
 const route=compilePhysicalBus(world,federalAvenueBus);
 assert.ok(route);
 const curb=Object.fromEntries(route.stations.map(s=>[s.name,{x:s.footX,y:s.footY}]));
 const from=curb['喜乐西站公交站'];
 const services=[{from:'喜乐西站公交站',to:'总统府站',line:{mode:'公交',route:federalAvenueBus.key,label:federalAvenueBus.name}},
  {from:'总统府站',to:'喜乐西站公交站',line:{mode:'公交',route:federalAvenueBus.key,label:federalAvenueBus.name}}];
 const plan=planVerifiedPublicTrip({from,destination:palaceDest,modes:new Set(['公交']),services,
  floorPoint:n=>curb[n],verifiedWalking:walk,verifiedLongWalking:long,verifiedLongAccess:true});
 assert.equal(plan.kind,'bus');
 assert.equal(plan.to,'总统府站');
 const last=walk(curb['总统府站'],palaceDest);
 assert.ok(last>0&&last<200);
 assert.deepEqual(resolveSafeDestination('总统府',[palaceDest.x,palaceDest.y],walkable).point,[7890300,8343720]);
});

test('blocked real school doors fall back to a nearby walkable entrance without inventing a campus',()=>{
 const school=schools.find(q=>q.name==='松泽市·鹿鸣山居高级中学');
 const door=world.at(school.i*width,originY(school.j)).stops[school.id];
 if(walkable(door[0],door[1])){
  assert.deepEqual(destinationAccess(door,walkable),{point:[door[0],door[1]],approximate:false});
  assert.deepEqual(resolveSafeDestination(school.name,door,walkable),{name:school.name,point:[door[0],door[1]],approximate:false});
 }
 // Keep the fallback contract even when the surveyed door itself is open:
 // block only the exact pin and require a nearby real walkable point.
 const blockedDoor=(x,y)=>walkable(x,y)&&!(x===door[0]&&y===door[1]);
 assert.equal(destinationAccess(door,blockedDoor),null);
 const access=destinationAccess(door,blockedDoor,{approximate:true});
 assert.equal(access.approximate,true);
 assert.equal(walkable(...access.point),true);
 assert.notDeepEqual(access.point,[door[0],door[1]]);
 assert.ok(Math.hypot(access.point[0]-door[0],access.point[1]-door[1])<=432);
 const live=resolveSafeDestination(school.name,door,blockedDoor);
 assert.equal(live.name,school.name+'（附近）');
 assert.equal(destinationAccess(null,walkable,{approximate:true}),null);
});

test('regional planning discovers an operating bus from a long first mile beyond the old 500 m cap',()=>{
 const spec=southwestCityBusSpecs.find(s=>s.name==='鹿鸣湖畔 5 路');
 const from={x:spec.bounds.west-36000,y:(spec.bounds.north+spec.bounds.south)/2};
 const dest={x:(spec.bounds.west+spec.bounds.east)/2,y:(spec.bounds.north+spec.bounds.south)/2};
 const registry=regionalCityBuses({specs:[spec],make:opts=>interlinedCityBus({...opts,now:()=>0})});
 assert.deepEqual(registry.planningServices(world,{from,to:dest,accessUnits:12000}),[]);
 registry.planningServices(world,{from,to:dest,accessUnits:48000});
 for(let n=0;n<800&&registry.planningPending(world);n++)registry.pumpPlanning(world);
 const legs=registry.planningServices(world,{from,to:dest,accessUnits:48000});
 assert.equal(legs.length,2);
 assert.equal(legs[0].line.route,spec.key);
});

test('unreachable or restricted destinations stay explicit and do not invent a last stop',()=>{
 const blocked=planVerifiedPublicTrip({from:{x:0,y:0},destination:{name:'湖心',x:5000,y:0},
  modes:new Set(['公交']),services:[],floorPoint:()=>null,verifiedWalking:()=>null,verifiedLongWalking:()=>null});
 assert.equal(blocked.kind,'unavailable');
 assert.match(unboardedTripCaption('湖心','unavailable',true),/路线无解/);
 assert.match(partialTripCaption('湖心',{to:'鹿鸣湖畔',remaining:24000,walkable:false}),/最后一站是 鹿鸣湖畔/);
 assert.match(partialTripCaption('湖心',{to:'鹿鸣湖畔',remaining:24000,walkable:false}),/没有确认可走/);
 assert.equal(silverBusStops.includes('银杏路'),true);
});

import {readFileSync} from 'node:fs';
import {findFootPath} from '../site/city2d-journey-guide.js';
import {pedestrianRoadPlace,pedestrianWalkingPenalty,onRoad} from '../site/city2d-streets.js';

const client=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
function between(start,end){
 const u=client.indexOf(start),v=client.indexOf(end,u);
 assert.ok(u>=0&&v>u);
 return client.slice(u,v);
}

test('a partial trip uses the last confirmed leg and never promotes a distance guess',()=>{
 const cue=partialTripCaption('终点',{to:'未到站',lastStop:'旧站',remaining:2400,
  legs:[{to:'甲站'},{to:'乙站'}],walkCandidate:true});
 assert.match(cue,/最后一站是 乙站.*100 米（直线）.*再核对.*没有确认可走的路就留在站边/);
 assert.doesNotMatch(cue,/旧站|未到站|已经抵达/);
 assert.match(partialTripCaption('终点',{}),/没有可确认的最后一站/);
});

test('Finder re-evaluates the current point and never substitutes an adjacent block or disabled platform',()=>{
 const tile={},neighbour={};
 let place=neighbour;
 const finder=Function('world','walkable','publicAreaGround','resolveSafeDestination',
  between('function resolveMapAccess(','function openCivicRoute(')+'return finderEntrance')(
  {at:(x,y)=>x===500&&y===500?tile:place},(x,y,f)=>f===0&&(x!==500||y!==500),()=>true,resolveSafeDestination);
 const entry={key:'door:road-1',name:'门口',point:()=>[500,500]};
 assert.equal(finder(entry),null);
 place=tile;
 const result=finder(entry);
 assert.equal(result.approximate,true);
 assert.match(result.name,/（附近）/);
 for(const key of ['bus:route-1','door:bus','door:stop42','door:metro-1','door:tram-1']){
  assert.equal(finder({...entry,key}),null,key);
 }
 assert.equal(finder({...entry,busSide:'e'}),null);
 tile.lake=true;assert.equal(finder(entry),null);
 tile.lake=false;tile.network={tunnel:true};assert.equal(finder(entry),null);
 entry.point=()=>null;assert.equal(finder(entry),null);
});

test('the browser boarding survey sweeps the actual long walk and limits roadway exposure',()=>{
 const survey=Function('findFootPath',
  between('function* surveyBoardingWalk(','function* surveyBusWalks(')+'return surveyBoardingWalk')(findFootPath);
 const start={x:7844220,y:8347169};
 const proof=survey(start,palaceDest,{width:world.w,passable:walkable,
  roadway:(x,y)=>pedestrianRoadPlace(world.at(x,y),x,y)==='road'?1:0,
  walkCost:(x,y)=>pedestrianWalkingPenalty(world.at(x,y),x,y)});
 let progress;
 do progress=proof.next();while(!progress.done);
 const {distance,points}=progress.value;
 assert.deepEqual(points.at(-1),[palaceDest.x,palaceDest.y]);
 let last=[start.x,start.y],travelled=0,road=0;
 for(const point of points){
  const dx=point[0]-last[0],dy=point[1]-last[1],length=Math.hypot(dx,dy);
  const n=Math.max(1,Math.ceil(length/3));
  for(let j=1;j<=n;j++){
   const u=last[0]+dx*j/n,v=last[1]+dy*j/n;
   assert.ok(walkable(u,v));
   if(onRoad(world.at(u,v),u,v))road+=length/n;
  }
  travelled+=length;last=point;
 }
 assert.ok(Math.abs(distance-travelled)<1e-6);
 assert.ok(distance>48000&&distance<52800&&road/distance<.35);
});
