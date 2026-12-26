import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {region,simulate,originY,width} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {developmentEntrance} from '../site/city2d-development.js';
import {blocker} from '../site/city2d-geometry.js';
import {pedestrianRoadPlace,pedestrianWalkingPenalty,surveyedZebraExit} from '../site/city2d-streets.js';
import {flows,roadVehicleFootprint,pedestrianVehicleBlocked,occupiedLanding} from '../site/city2d-traffic.js';

assert.equal(process.env.CITY_NATIONAL,'1');
const world=expand(region(simulate(0)),0,()=>{},false);
world.syncSites({});
const tile=world.at(8348*width,originY(10871)),at=(u,v)=>[tile.x+u,tile.y+v];
const from=at(580,504),centre=at(580,440),north=at(580,279),south=at(580,601);
const target={...developmentEntrance('road-903635414'),mode:'步行'};
const walkable=(x,y)=>!blocker('street',x,y,world,true);
function groundPassable(a,b,x,y){
 const n=Math.max(1,Math.ceil(Math.hypot(x-a,y-b)/2));
 for(let i=1;i<=n;i++)if(!walkable(a+(x-a)*i/n,b+(y-b)*i/n))return false;
 return true;
}
const traffic=t=>flows(tile,t).map(v=>({...roadVehicleFootprint(v),level:'surface'}));
const clear=bodies=>(...a)=>groundPassable(...a)&&!pedestrianVehicleBlocked(bodies,...a);
const exit=(pt,bodies=[],options={})=>surveyedZebraExit(tile,pt,{groundPassable,edgePassable:clear(bodies),...options});
const source=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
const fn=source.slice(source.indexOf('function startFootSegment(target){'),source.indexOf('function updateBridgeApproach(manual){'));
function client(roadBodies=[],roadWalkers=[]){
 const state={x:from[0],y:from[1],watching:false,roadBodies,roadWalkers,world,walkable,
  pedestrianVehicleBlocked,occupiedLanding,surveyedZebraExit,pedestrianRoadPlace,pedestrianWalkingPenalty,
  world63OwnerPlay:true,waypoint:{mode:'步行'},silverRightSurvey:{relevant:()=>false},
  nav:'',path:[],curbEgressPath:null,refresh(){},performance};
 return {state,start:runInNewContext(fn+'\nstartFootSegment',state)};
}

test('茶岭北路 east zebra can finish north from an inner lane while traffic blocks the short exit',()=>{
 assert.equal(tile.key,226450407);
 assert.equal(pedestrianRoadPlace(tile,...from),'zebra');
 assert.ok(target.y<tile.y-320&&walkable(target.x,target.y));
 const bodies=traffic(0);
 assert.ok(!occupiedLanding(bodies,...from)&&!clear(bodies)(...from,...south));
 assert.deepEqual(exit(from,bodies),{point:north,approach:centre,waiting:false});
 const c=client(bodies),proof={points:[[target.x,target.y]]},route={...target,walkingProof:proof};
 const path=c.start(route);
 assert.deepEqual(Array.from(path,p=>Array.from(p)),[centre,north]);
 assert.equal(c.state.curbEgressPath,path);
 assert.deepEqual([c.state.x,c.state.y],from);
 assert.deepEqual(route.walkingProof,{points:[[target.x,target.y]]});
 const walker={x:north[0],y:north[1]+40,c:1,s:0,halfLength:8,halfWidth:8,level:'surface'};
 const blocked=client(bodies,[walker]);
 assert.equal(blocked.start(route),null);
 assert.deepEqual(blocked.state.path,[]);
 assert.deepEqual([blocked.state.x,blocked.state.y],from);
});

test('120s of actual traffic preserve full swept clearance and prefer forward travel only with a free direction',()=>{
 const bins={occupied:0,forwardOnly:0,both:0,nearOnly:0,neither:0};
 for(let t=0;t<120000;t+=125){
  const bodies=traffic(t);
  if(occupiedLanding(bodies,...from)){bins.occupied++;continue}
  const n=!pedestrianVehicleBlocked(bodies,...from,...north),s=!pedestrianVehicleBlocked(bodies,...from,...south);
  bins[n?s?'both':'forwardOnly':s?'nearOnly':'neither']++;
  const result=exit(from,bodies,{target,nearbyRoad:true});
  assert.equal(result.waiting,!n&&!s,'phase '+t);
  assert.deepEqual(result.point,n?north:s?south:null);
  assert.deepEqual(result.approach,n?centre:undefined);
 }
 assert.ok(bins.forwardOnly>0&&bins.both>0&&bins.nearOnly>0);
 assert.equal(Object.values(bins).reduce((a,b)=>a+b),960);
 console.log(bins);
});

test('all four arms and both directions use at most two bounded, straight, marked steps to dry ground',()=>{
 for(const vertical of [false,true])for(const side of [-1,1])for(const dir of [-1,1]){
  const point=d=>at(420+(vertical?d:166*side),440+(vertical?166*side:d));
  const start=point(64*dir),[x,y]=point(-dir*900),o=exit(start,[],{target:{x,y}});
  assert.deepEqual(o,{point:point(-dir*161),approach:point(0),waiting:false});
  assert.equal(pedestrianRoadPlace(tile,...o.point),null);
  for(const [a,b] of [[start,o.approach],[o.approach,o.point]]){
   const d=Math.hypot(b[0]-a[0],b[1]-a[1]);
   assert.ok(d<=192&&groundPassable(...a,...b));
   for(let i=0;i<=d;i+=.5){
    const pt=a.map((u,k)=>u+(b[k]-u)*i/d);
    assert.notEqual(pedestrianRoadPlace(tile,...pt),'road');
   }
  }
 }
});

test('stay on the short escape for outer lanes, offset approaches, parallel travel and existing proofs',()=>{
 const blocked=(a,b,u,v)=>v<b;
 assert.deepEqual(exit(from),{point:south,waiting:false});
 assert.deepEqual(exit(from,[],{target:{...target,walkingProof:{points:[]}}}).point,south);
 assert.deepEqual(exit(from,[],{target:{x:from[0]+1000,y:from[1]-800}}).point,south);
 assert.deepEqual(exit(at(580,530),[],{target,edgePassable:blocked}),{point:null,waiting:true});
 assert.deepEqual(exit(at(570,504),[],{target,nearbyRoad:true,edgePassable:blocked}),{point:null,waiting:true});
 assert.equal(exit(at(565,504),[],{target,nearbyRoad:true}),null);
 for(const [p,q] of [[from,centre],[centre,north]]){
  const pass=(a,b,u,v)=>!(p[1]===b&&q[1]===v);
  assert.deepEqual(exit(from,[],{target,groundPassable:pass}).point,south);
  assert.deepEqual(exit(from,[],{target,edgePassable:pass}).point,south);
 }
 const fence={...tile,footwayRail:[(u,v)=>Math.abs(v-370)>4]};
 assert.deepEqual(surveyedZebraExit(fence,from,{target,groundPassable,edgePassable:groundPassable}).point,south);
});
