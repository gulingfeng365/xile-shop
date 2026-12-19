// CITY_NATIONAL=1 node --experimental-default-type=module tools/test-city2d-apricot-southwest-footway.mjs
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {region,simulate,originY,width} from '../site/city2d-region.js';
import {streetStops,blocker} from '../site/city2d-geometry.js';
import {expand} from '../site/city2d-roam.js';
import {pedestrianRoadPlace} from '../site/city2d-streets.js';
import {apricotBus,apricotBusAt,compileApricotBus} from '../site/city2d-physical-bus.js';
import {streetBusStandingPoint,pedestrianVehicleBlocked} from '../site/city2d-traffic.js';
import {roadsideWalkingPath,findFootPath,nextFootSegment,outwardFootSegment} from '../site/city2d-journey-guide.js';
const world=region(simulate(0));world.at(...streetStops.home.slice(0,2)).stops=streetStops;expand(world,0,()=>{});
const rr=compileApricotBus(world);
const read=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
const slice=read.slice(read.indexOf('function startFootSegment('),read.indexOf('function updateBridgeApproach('));
const walkable=(x,y)=>!blocker('street',x,y,world,true);
const d={world,walkable,pedestrianVehicleBlocked,pedestrianRoadPlace,roadsideWalkingPath,findFootPath,nextFootSegment,outwardFootSegment};
const build=(s,bodies=[])=>Function(...Object.keys(d),'bodies',`let x,y,nav='',path=[],watching=false,roadBodies=bodies,roadWalkers=[],world63OwnerPlay=true;
 const silverRightSurvey={relevant:()=>false},refresh=()=>{};
 function route(tx,ty,{maxNodes=Infinity,costAt=null,passable=walkable,cell=10,edgePassable=null}={}){
  return findFootPath([x,y],[tx,ty],{width:world.w,maxNodes,costAt,passable,cell,edgePassable});
 }`+s+`return (a,b,prefer=false)=>{[x,y]=a;return startFootSegment({...b,exactBusPoint:true,apricotCurbFootway:prefer});}`)(...Object.values(d),bodies);
const move=build(slice);
const metrics=(a,path)=>{let total=0,road=0,steady=0,longest=0;
 for(const b of path??[]){
 const n=Math.max(1,Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/2)),d=Math.hypot(b[0]-a[0],b[1]-a[1])/n;
 for(let i=1;i<=n;i++){const u=a[0]+(b[0]-a[0])*i/n,v=a[1]+(b[1]-a[1])*i/n;
 if(pedestrianRoadPlace(world.at(u,v),u,v)==='road'){road+=d;steady+=d;longest=Math.max(longest,steady)}
 else steady=0;total+=d;
 } a=b;}
 return {road:Math.round(road),longest:Math.round(longest),total:Math.round(total),tail:path?.at(-1)}
};

const stop=apricotBus.stops[1],phase=Math.ceil(rr.legs[0].travel+9000)+1;
const bus=apricotBusAt(phase,rr),target=streetBusStandingPoint(bus);
assert.equal(bus.atStop,stop.name);assert.equal(bus.stopped,true);
assert.deepEqual(target,{x:7895460,y:8367325});
const place=world.at(7895327.5,8366920).stops['road-968209518'];
assert.equal(place[2],'杏花人家');
const p=place.slice(0,2);assert.deepEqual(p,[7895327.5,8366920]);
const chooser=read.match(/const apricotCurbFootway=[^\n]+;/)?.[0];
assert.ok(chooser&&read.includes('apricotCurbFootway:apricotCurbFootway(plan)')&&
 read.includes('apricotCurbFootway(continuation.next)?{...continuation.point,apricotCurbFootway:true}'));
const allows=Function('apricotBus',chooser+'return apricotCurbFootway')(apricotBus);
assert.equal(allows({line:{route:apricotBus.key},from:stop.name}),true);
assert.equal(allows({line:{route:apricotBus.key},from:'杏花北苑'}),false);
assert.equal(allows({line:{route:'metro'},from:stop.name}),false);
const base=metrics(p,move(p,target)),safe=metrics(p,move(p,target,true));
assert.ok(base.longest>=300&&safe.longest===0);
for(const q of [base,safe])assert.deepEqual(q.tail,[target.x,target.y]);
assert.ok(safe.total<base.total+300,'modest safe detour; same exact curb');
const obstructed=build(slice,[{x:target.x,y:target.y,c:1,s:0,halfLength:12,halfWidth:12}]);
const stopped=obstructed(p,target,true);
assert.notDeepEqual(stopped?.at(-1),[target.x,target.y],'real occupied curb cannot be completed by preferring the sidewalk');
console.log(JSON.stringify({source:'杏花人家',station:stop.name,phase,base,safe,blockedTail:stopped?.at(-1)??null,boarded:false}));
