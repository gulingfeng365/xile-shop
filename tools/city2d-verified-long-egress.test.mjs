import assert from 'node:assert/strict';
import test from 'node:test';
import {planVerifiedPublicTrip,verifyBusConnector,longWalkingConnection,walkingConnectionDistance,silverBusStops} from '../site/city2d-traffic-clock.js';
import {blocker,streetStops} from '../site/city2d-geometry.js';
import {region,simulate,width,originY} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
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
