import assert from 'node:assert/strict';
import test from 'node:test';
import {planVerifiedPublicTrip,verifyBusConnector,longWalkingConnection,walkingConnectionDistance,silverBusStops} from '../site/city2d-traffic-clock.js';
import {blocker,streetStops} from '../site/city2d-geometry.js';
import {region,simulate,width,originY} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {onRoad,pedestrianRoadPlace} from '../site/city2d-streets.js';
import {landmarks} from '../site/city2d-institutions.js';
import {stops} from '../site/city2d-transit.js';
const bus=(from,to)=>({from,to,line:{mode:'公交',route:'silver-bus:01',label:'银杏路公交'}});
const modes=new Set(['公交']);
const gap=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const line=(a,b)=>({distance:gap(a,b),points:[[b.x,b.y]]});
const p=(x,y=240)=>({x,y});

test('2 km egress can be a complete trip only if all actual walking is less',()=>{
 const from=p(72),destination=p(50472),end=p(2472),platforms={a:p(172),b:end};
 const verifiedWalking=(a,b)=>gap(a,b);
 const setup={from,destination,modes,services:[bus('a','b')],floorPoint:n=>platforms[n],verifiedWalking,verifiedLongWalking:line};
 const result=planVerifiedPublicTrip(setup);
 assert.equal(result.kind,'bus');assert.equal(result.longEgress,true);
 assert.equal(result.lastWalkDistance,48000);
 assert.equal(verifyBusConnector(null,end,destination,{floorPoint:setup.floorPoint,walk:verifiedWalking,verifiedLongWalking:line}).walkingProof.distance,48000);
 const expensive=(a,b)=>a===end?{...line(a,b),distance:51000}:line(a,b);
 assert.equal(planVerifiedPublicTrip({...setup,verifiedLongWalking:expensive}).kind,'walk');
 const uncertain=(a,b)=>a===end?null:line(a,b);
 assert.equal(planVerifiedPublicTrip({...setup,verifiedLongWalking:uncertain}).kind,'walk');
 assert.equal(verifyBusConnector(null,end,destination,{walk:verifiedWalking,verifiedLongWalking:uncertain}),null);
 assert.equal(planVerifiedPublicTrip({...setup,verifiedLongWalking:(a,b)=>a===from?null:line(a,b)}).kind,'bus',
  'a route strictly below the direct lower bound also proves less walking');
 assert.equal(planVerifiedPublicTrip({...setup,modes:new Set(['地铁'])}).kind,'walk');
});
test('a barrier is walked around and blocked or exhausted searches are never described as complete',()=>{
 const from=p(96),to=p(2496),legal=(x,y)=>x>0&&x<2600&&y>0&&y<600&&!(x>=950&&x<=1015&&y<350);
 const r=longWalkingConnection(from,to,{width:2700,walkable:legal});
 assert.ok(r?.distance>gap(from,to));
 assert.ok(r.points.some(([x,y])=>x>=950&&x<=1015&&y>=350));
 assert.deepEqual(r.points.at(-1),[to.x,to.y]);
 for(let i=0,start=[from.x,from.y];i<r.points.length;i++){
  const end=r.points[i],n=Math.max(1,Math.ceil(Math.hypot(end[0]-start[0],end[1]-start[1])/3));
  for(let j=1;j<=n;j++)assert.ok(legal(start[0]+(end[0]-start[0])*j/n,start[1]+(end[1]-start[1])*j/n));
  start=end
 }
 assert.equal(longWalkingConnection(from,to,{width:2700,walkable:legal,spend:()=>false}),null);
 assert.equal(longWalkingConnection(from,to,{width:2700,walkable:(x,y)=>legal(x,y)&&!(x>=1848&&x<=1908)}),null);
});
test('real Silver Ginkgo route reaches the President door with a walked last path of around 2 km',{skip:process.env.CITY_NATIONAL!=='1'},()=>{
 const world=region(simulate(0));world.at(...streetStops.home.slice(0,2)).stops={...streetStops};expand(world,0,()=>{});
 const asPoint=([x,y])=>({x,y});
 const open=(x,y)=>!blocker('street',x,y,world,true);
 const floorPoint=name=>{
  const stop=stops.get(name),tile=world.at(stop.i*width,originY(stop.j));
  return asPoint(tile.stops[tile.key?'stop'+tile.key:'bus']);
 };
 const target=landmarks.find(p=>p.code==='president'),targetTile=world.at(target.i*width,originY(target.j));
 const destination={...asPoint(targetTile.stops[target.id]),name:target.name};
 assert.deepEqual([destination.x,destination.y],[7890300,8343720]);
 const from=floorPoint('银杏路'),limit=()=>{let total=260000;return()=>total-->0},
  spend=limit(),walk=(a,b)=>walkingConnectionDistance(a,b,{width:world.w,walkable:open}),
  longWalking=(a,b)=>longWalkingConnection(a,b,{width:world.w,walkable:open,spend});
 const result=planVerifiedPublicTrip({from,destination,modes,services:[bus(...silverBusStops)],
  floorPoint,verifiedWalking:walk,verifiedLongWalking:longWalking});
 assert.equal(result.kind,'bus');assert.equal(result.to,'大学路');assert.equal(result.longEgress,true);
 assert.ok(result.lastWalkDistance/24000>2&&result.lastWalkDistance/24000<2.2);
 const curb=floorPoint(result.to),proof=verifyBusConnector(null,curb,destination,{walk,verifiedLongWalking:longWalking}).walkingProof;
 assert.deepEqual(proof.points.at(-1),[destination.x,destination.y]);
 assert.equal(proof.distance,result.lastWalkDistance);
 assert.ok(proof.distance<longWalking(from,destination).distance);
});

test('a second live obstacle preserves a forward rejoin instead of walking back to older bends',async()=>{
 const {nextProvenWalkingChunk}=await import('../site/city2d-traffic-clock.js');
 const proof={points:[48,96,144,192,240,288,336,384,432,480].map(x=>[x,0])};
 const passable=()=>true;
 let queries=[];
 const edge=(a,b,u,v)=>{queries.push(u);return u===192;};
 const first=nextProvenWalkingChunk(proof,[0,0],{edgePassable:edge,passable,detour:()=>null});
 assert.deepEqual(first,[[192,0]]);assert.equal(proof.rejoinGoal,3);
 // Interrupt before consuming the rejoin point, while rear turns are free.
 const behind=(a,b,u,v)=>{queries.push(u);return u<192};
 queries=[];
 assert.equal(nextProvenWalkingChunk(proof,[120,30],{edgePassable:behind,passable,detour:()=>null}),null);
 assert.ok(queries.length&&queries.every(u=>u>=192));
 assert.equal(proof.rejoinGoal,3);
 // The real detour resumes from current feet, then advances the contour.
 const resumed=nextProvenWalkingChunk(proof,[120,30],{edgePassable:edge,passable,detour:()=>null});
 assert.deepEqual(resumed,[[192,0]]);
 resumed.shift();
 const next=nextProvenWalkingChunk(proof,[192,0],{edgePassable:()=>true,passable,detour:()=>null});
 assert.deepEqual(next[0],[240,0]);assert.equal(proof.cursor,4);
 assert.equal(proof.rejoinGoal,undefined);
});


function exposure(from,points,label){
 let start=[from.x,from.y],road=0,length=0;
 for(const end of points){
  const dx=end[0]-start[0],dy=end[1]-start[1],d=Math.hypot(dx,dy),n=Math.max(1,Math.ceil(d/8));
  for(let i=0;i<n;i++)if(label(start[0]+dx*(i+.5)/n,start[1]+dy*(i+.5)/n))road+=d/n;
  length+=d;start=end
 }
 return {road,length}
}
test('uses available sidewalks along a road yet can cross where pedestrian access needs it',()=>{
 const from={x:120,y:240},to={x:4920,y:240};
 const walkable=(x,y)=>x>=48&&x<=5040&&y>=120&&y<=360;
 const road=(x,y)=>Number(Math.abs(y-240)<25),opts={width:5100,walkable};
 const baseline=longWalkingConnection(from,to,opts);
 const side=longWalkingConnection(from,to,{...opts,roadway:road});
 assert.equal(baseline.distance,4800);
 assert.ok(side.distance>=baseline.distance);
 assert.ok(side.comparisonDistance===baseline.distance);
 const lane=exposure(from,side.points,road);
 assert.ok(lane.road>0&&lane.road<baseline.distance*.2,lane.road);
 assert.ok(Math.abs(lane.length-side.distance)<1e-6);
 const acrossFrom={x:120,y:240},acrossTo={x:4320,y:240},
  perpendicular=(x,y)=>Number(x>2200&&x<2260);
 const crossing=longWalkingConnection(acrossFrom,acrossTo,{...opts,roadway:perpendicular});
 assert.equal(crossing.distance,4200);
 const fallback=longWalkingConnection(from,to,{...opts,roadway:road,spend:k=>k!=='roadside'});
 assert.deepEqual(fallback,baseline);
 assert.ok(exposure(acrossFrom,crossing.points,perpendicular).road>0);
});
test('actual President route no longer walks beside traffic for nearly its entire length',{skip:process.env.CITY_NATIONAL!=='1'},()=>{
 const world=region(simulate(0));world.at(...streetStops.home.slice(0,2)).stops={...streetStops};expand(world,0,()=>{});
 const target=landmarks.find(p=>p.code==='president'),[x,y]=world.at(target.i*width,originY(target.j)).stops[target.id];
 const a={x:7844220,y:8347169},d={x,y},walkable=(x,y)=>!blocker('street',x,y,world,true),
  road=(x,y)=>{const p=pedestrianRoadPlace(world.at(x,y),x,y);return p==='road'?1:p==='zebra'?.18:0};
 const without=longWalkingConnection(a,d,{width:world.w,walkable}),
  withRoad=longWalkingConnection(a,d,{width:world.w,walkable,roadway:road});
 const e=(p)=>exposure(a,p.points,(x,y)=>onRoad(world.at(x,y),x,y));
 const before=e(without),after=e(withRoad);
 assert.ok(before.road/before.length>.9);
 assert.ok(after.road/after.length<.35,JSON.stringify(after));
 assert.ok(withRoad.distance/24000>1.9&&withRoad.distance/24000<2.2);
 assert.deepEqual(withRoad.points.at(-1),[x,y]);
 assert.ok(Math.abs(after.length-withRoad.distance)<1e-5);
 for(const {from,to} of [{from:a,to:d}]){
  let p=[from.x,from.y];
  for(const q of withRoad.points){
   const n=Math.max(1,Math.ceil(Math.hypot(q[0]-p[0],q[1]-p[1])/3));
   for(let i=1;i<=n;i++)assert.ok(walkable(p[0]+(q[0]-p[0])*i/n,p[1]+(q[1]-p[1])*i/n));
   p=q
  }
  assert.deepEqual(p,[to.x,to.y])
 }
});
