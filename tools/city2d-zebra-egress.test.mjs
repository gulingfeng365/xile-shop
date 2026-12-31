import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {region,simulate,originY,width} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {wards} from '../site/city2d-atlas.js';
import {blocker} from '../site/city2d-geometry.js';
import {pedestrianRoadPlace,pedestrianWalkingPenalty,onRoad,localFootwaySpan,surveyedZebraExit} from '../site/city2d-streets.js';
import {destinationAccess} from '../site/city2d-destination-search.js';
import {roadsideWalkingPath,localMarkedCrossing,findFootPath,preferPedestrianPath,createProgressFootQueue} from '../site/city2d-journey-guide.js';
import {longWalkingConnection,nextProvenWalkingChunk} from '../site/city2d-traffic-clock.js';
import {roadVehicleFootprint,pedestrianVehicleBlocked,occupiedLanding} from '../site/city2d-traffic.js';
import {silverRightBusSurvey,silverRightWalkFor,silverRightBus} from '../site/city2d-physical-bus.js';

const world=expand(region(simulate(0)),0,()=>{});
const from=[7906656,8364655];
const tile=world.at(...from);
const roadPlace=(x,y)=>pedestrianRoadPlace(world.at(x,y),x,y);
const walkable=(x,y)=>!blocker('street',x,y,world,true);
const groundPassable=(a,b,u,v)=>{
 const n=Math.max(1,Math.ceil(Math.hypot(u-a,v-b)/2));
 for(let i=1;i<=n;i++)if(!walkable(a+(u-a)*i/n,b+(v-b)*i/n))return false;
 return true
};
const publicAreaGround=(x,y)=>{const t=world.at(x,y);return !!t&&!t.lake&&!t.network?.tunnel&&!roadPlace(x,y)&&!onRoad(t,x,y)};
const q=wards.find(q=>q.name==='杏花北苑'&&q.city===0),areaTile=world.at(q.i*width,originY(q.j));
const selected=destinationAccess(areaTile.stops[areaTile.key?'stop'+areaTile.key:'bus'],walkable,{approximate:true,safeArea:publicAreaGround});
const targetPoint={x:selected.point[0],y:selected.point[1],name:q.name+'（附近）'};
const proof=()=>longWalkingConnection({x:from[0],y:from[1]},targetPoint,{
 width:world.w,walkable,roadway:(x,y)=>roadPlace(x,y)==='road'?1:roadPlace(x,y)==='zebra'?.18:0,
 walkCost:(x,y)=>pedestrianWalkingPenalty(world.at(x,y),x,y)
});
const source=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
const walkSource=source.slice(source.indexOf('const footEscapeQueue='),source.indexOf('function updateBridgeApproach(manual){'));
function client(bodies=[]){
 const context={x:from[0],y:from[1],watching:false,pedestrianRoadFramePending:false,outerCrossings:[],createProgressFootQueue,roadBodies:bodies,roadWalkers:[],world,walkable,
  pedestrianVehicleBlocked,occupiedLanding,roadsideWalkingPath,localMarkedCrossing,surveyedZebraExit,
  pedestrianRoadPlace,pedestrianWalkingPenalty,world63OwnerPlay:true,
  waypoint:{mode:'步行'},silverRightSurvey:silverRightBusSurvey(),silverRightWalkFor,silverRightBus,
  silverRightPlatform:()=>null,society:{visualReturnScope:()=>'qa'},
  nav:'',path:[],curbEgressPath:null,nextProvenWalkingChunk,preferPedestrianPath,
  refresh:()=>{},performance,UI_PATH_SLICE_MS:14,
  route:(x,y,o)=>findFootPath([context.x,context.y],[x,y],{...o,width:world.w,deadline:null})};
 const start=runInNewContext(walkSource+'\nstartFootSegment',context);
 return {context,start}
}

test('QA5 real Finder district area target is the 327m approximate public anchor, not an invented station',()=>{
 assert.equal(q.i,9403);assert.equal(q.j,11617);
 assert.equal(selected.approximate,true);
 assert.deepEqual(selected.point,[7898803.029437251,8364432.029437251]);
 assert.equal(Math.round(Math.hypot(targetPoint.x-from[0],targetPoint.y-from[1])/24),327);
 assert.equal(tile.key,241989905);assert.equal(roadPlace(...from),'zebra');
 const exit=surveyedZebraExit(tile,from,{groundPassable,edgePassable:groundPassable});
 assert.deepEqual(exit,{point:[7906656,8364681],waiting:false});
 const band=localFootwaySpan(tile,'horizontal',from[0]-tile.x,1);
 assert.ok(band&&exit.point[1]-tile.y>=band[0]&&exit.point[1]-tile.y<=band[1]);
 assert.equal(roadPlace(...exit.point),null);
 assert.ok(groundPassable(...from,...exit.point));
 // Finish the real zebra in the same crossing column: no perpendicular
 // four-lane shortcut, no collision change, no synthetic road.
 assert.equal(exit.point[0],from[0]);assert.equal(exit.point[1]-from[1],26);
 for(let y=from[1]+.5;y<=exit.point[1];y+=.5)assert.ok(walkable(from[0],y));
});

test('QA5 actual startFootSegment exits the zebra, retains old long proof and continues normally from curb',()=>{
 const p=proof();assert.ok(p?.points.length);assert.deepEqual(p.points.at(-1),selected.point);
 const old=structuredClone(p),target={...targetPoint,walkingProof:p};
 const {context,start}=client();
 const exit=start(target);
 assert.deepEqual(Array.from(exit[0]),[7906656,8364681]);
 assert.equal(context.curbEgressPath,exit);
 assert.deepEqual(p,old,'do not replace or mutate the checked whole-route proof during curb exit');
 [context.x,context.y]=exit[0];exit.splice(0);
 const next=start(target);
 assert.ok(next?.length,'resume a real subsequent short chunk from the safe curb');
 const end=next.at(-1),remaining=Math.hypot(end[0]-target.x,end[1]-target.y);
 assert.ok(remaining<Math.hypot(from[0]-target.x,from[1]-target.y)-50);
 const first=[context.x,context.y];
 assert.ok(next.every((q,i)=>groundPassable(...(i?next[i-1]:first),...q)));
 assert.deepEqual(p.points.at(-1),selected.point);
});

test('a real sedan blocking the painted exit holds QA5 without falling into the across-lane fallback',()=>{
 const body={...roadVehicleFootprint({x:7906656,y:8364696,angle:0,shape:'sedan'}),level:'surface'};
 assert.equal(occupiedLanding([body],...from),false);
 const live=(...a)=>groundPassable(...a)&&!pedestrianVehicleBlocked([body],...a);
 assert.equal(live(...from,7906656,8364681),false);
 assert.deepEqual(surveyedZebraExit(tile,from,{groundPassable,edgePassable:live}),{point:null,waiting:true});
 const {context,start}=client([body]),target={...targetPoint,walkingProof:proof()};
 assert.equal(start(target),null);
 assert.deepEqual(context.path,[]);
 context.roadBodies=[];
 const resumed=start(target);
 assert.deepEqual(Array.from(resumed[0]),[7906656,8364681]);
});
