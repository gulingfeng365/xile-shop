import test from 'node:test';
import assert from 'node:assert/strict';
import {region,simulate,originY,width} from '../site/city2d-region.js';
import {streetStops,blocker} from '../site/city2d-geometry.js';
import {expand} from '../site/city2d-roam.js';
import {campusFederalBus,campusFederalWalkLimit} from '../site/city2d-campus-federal-bus.js';
import {federalAvenueBus} from '../site/city2d-federal-bus.js';
import {regionalCityBuses} from '../site/city2d-regional-bus.js';
import {pedestrianRoadPlace} from '../site/city2d-streets.js';
import {createPathBudget} from '../site/city2d-path-budget.js';
import {longWalkingConnection,walkingConnectionDistance,planVerifiedPublicTrip,verifyBusContinuation} from '../site/city2d-traffic-clock.js';

const world=region(simulate(0));
world.at(...streetStops.home.slice(0,2)).stops=streetStops;
expand(world,0,()=>{});
const old={x:7844220,y:8347161,name:'大学路站牌'};
const terminal=federalAvenueBus.stops[1],tile=world.at(terminal.i*width,originY(terminal.j));
const [x,y,name]=tile.stops['metro-'+tile.key],west={x,y,name};
assert.equal(name,'喜乐西站');
const request={from:old,to:west,accessUnits:240000},points=new Map();
const services=[campusFederalBus,federalAvenueBus].flatMap(spec=>{
 const api=regionalCityBuses({specs:[spec]});
 api.planningServices(world,request);
 for(let i=0;i<2000&&api.planningPending(world);i++)api.pumpPlanning(world);
 for(const stop of spec.stops){
  const p=api.platform(world,stop.name);
  assert.ok(p);
  points.set(stop.name,{x:p.x,y:p.y,name:stop.name});
 }
 return api.planningServices(world,request);
});
assert.equal(services.length,4);
const floorPoint=n=>points.get(n);
const walkable=(x,y)=>!blocker('street',x,y,world,true);
const roadway=(x,y)=>{
 const place=pedestrianRoadPlace(world.at(x,y),x,y);
 return place==='road'?1:place==='zebra'?.18:0;
};
function options(from,destination){
 const budget=createPathBudget({sliceMs:1000,maxProbes:7000});
 let ordinary=18000,weighted=8000;
 const spend=kind=>kind==='roadside'?weighted-->0:ordinary-->0;
 return {from,destination,services,floorPoint,modes:new Set(['公交']),stopWalkLimit:campusFederalWalkLimit,
  pathBudget:budget,maxWalks:36,
  verifiedWalking:(a,b)=>walkingConnectionDistance(a,b,{width:world.w,walkable,budget}),
  verifiedLongWalking:(a,b)=>longWalkingConnection(a,b,{width:world.w,walkable,roadway,budget,spend})};
}
const scope='isolated-life';
const check={currentScope:scope,floorPoint,serves:leg=>services.includes(leg),
 walk:(a,b)=>walkingConnectionDistance(a,b,{width:world.w,walkable}),
 verifiedLongWalking:(a,b)=>longWalkingConnection(a,b,{width:world.w,walkable,roadway})};
for(const [from,to,first,last] of [[old,west,campusFederalBus,federalAvenueBus],[west,old,federalAvenueBus,campusFederalBus]]){
 test(from.name+' to '+to.name+' proves access, two physical legs and egress before a city-wide search',()=>{
  const cfg=options(from,to),query=cfg.verifiedLongWalking;
  cfg.verifiedLongWalking=(a,b)=>{
   assert.ok(Math.hypot(a.x-b.x,a.y-b.y)<4000);
   return query(a,b);
  };
  const plan=planVerifiedPublicTrip(cfg);
  assert.equal(plan.kind,'bus');
  assert.deepEqual(plan.legs.map(l=>l.line.route),[first.key,last.key]);
  const stop=floorPoint(plan.legs[1].to);
  const final=verifyBusContinuation({...plan,destination:to,scope,index:2,actualAlight:stop},stop,check);
  assert.equal(final.kind,'last');
  assert.deepEqual([final.point.x,final.point.y],[to.x,to.y]);
 });
 test('recheck '+first.name+' actual curb to '+last.name+' after alighting',()=>{
  const outbound=first===campusFederalBus;
  const legs=[first,last].map(l=>services.find(s=>s.line.route===l.key&&s.from===l.stops[outbound?0:1].name));
  const stop=floorPoint(legs[0].to),target=floorPoint(legs[1].from);
  const trip={scope,index:1,legs,destination:to,actualAlight:stop,longEgress:true};
  const verify=(patch={})=>verifyBusContinuation(trip,stop,{...check,...patch});
  const ok=verify();
  assert.equal(ok.kind,'transfer');
  assert.equal(ok.point.name,target.name);
  const proof=ok.point.walkingProof;
  assert.deepEqual(proof.points.at(-1),[target.x,target.y]);
  let [u,v]=[stop.x,stop.y];
  for(const [a,b] of proof.points){
   const n=Math.ceil(Math.hypot(a-u,b-v)/2);
   for(let j=1;j<=n;j++)assert.ok(walkable(u+(a-u)*j/n,v+(b-v)*j/n));
   [u,v]=[a,b];
  }
  assert.equal(verify({currentScope:'different'}).kind,'invalid');
  for(const patch of [{serves:()=>false},{maxTransfer:2500},{verifiedLongWalking:()=>null},
   {verifiedLongWalking:()=>({distance:3300,points:[[target.x-1,target.y]]})}])
   assert.equal(verify(patch).kind,'hold');
 });
}

test('respect direct service, excluded modes, shared route identity and boarding cap',()=>{
 const cfg=options(old,west);
 const through={from:'大学路东站',to:'喜乐西站公交站',line:{route:'fixture-direct',mode:'公交'}};
 const direct=planVerifiedPublicTrip({...cfg,services:[...services,through]});
 assert.deepEqual(direct.legs,[through]);
 for(const patch of [{maxBoardings:1},{modes:new Set(['地铁'])},
  {services:services.map(l=>({...l,line:{...l.line,route:'same'}}))}]){
  const plan=planVerifiedPublicTrip({...options(old,west),...patch});
  assert.ok(!plan.legs||plan.legs.length<2);
 }
});
