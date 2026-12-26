import assert from 'node:assert/strict';
import test from 'node:test';
import {currentTripPlanner,planVerifiedPublicTrip,verifyBusConnector,walkingConnectionDistance} from '../site/city2d-traffic-clock.js';
import {blocker,streetStops} from '../site/city2d-geometry.js';
import {region,simulate,width,originY} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {compilePhysicalBus} from '../site/city2d-physical-bus.js';
import {apricotShortSpecs} from '../site/city2d-apricot-short-bus.js';
import {stops as catalog} from '../site/city2d-transit.js';
const modes=new Set(['公交']);
const leg=(from,to,route)=>({from,to,line:{path:[from,to],mode:'公交',route,label:route}});

test('nearest unreachable curb loses to the actual connected terminal; graph-only alternatives are excluded',()=>{
 const from={x:52,y:200},destination={x:565,y:200};
 const stops={departure:{x:95,y:200},nearWall:{x:520,y:200},connected:{x:665,y:200},fake:{x:600,y:200}};
 const withRoute=[leg('departure','nearWall','closed-exit'),leg('departure','connected','connected-exit'),leg('departure','fake',null)];
 const passable=(x,y)=>x>0&&x<1000&&y>0&&y<500&&!(x>=540&&x<=548);
 const walk=(a,b)=>walkingConnectionDistance(a,b,{width:1050,walkable:passable});
 const opts={services:withRoute,floorPoint:n=>stops[n],verifiedWalking:walk};
 assert.equal(walk(stops.nearWall,destination),null);
 assert.equal(planVerifiedPublicTrip({from,destination,modes,...opts}).to,'connected');
 assert.deepEqual(planVerifiedPublicTrip({from,destination,modes:new Set(['地铁']),...opts}),{kind:'unavailable'});
 assert.deepEqual(planVerifiedPublicTrip({from,destination,modes,...opts,services:withRoute.slice(0,1)}),{kind:'unavailable'});
});
test('only connected transfers are accepted, and the real exit is checked again before continuing',()=>{
 const from={x:80,y:200},destination={name:'河东入口',x:1940,y:200};
 const points={a:{x:80,y:200},b:{x:800,y:200},bad:{x:815,y:200},c:{x:900,y:200},d:{x:1900,y:200}};
 const walk=(a,b)=>b===points.bad||a.x===840?null:Math.hypot(a.x-b.x,a.y-b.y);
 const routes=[leg('a','b','A'),leg('bad','d','fake-link'),leg('c','d','C')];
 const floorPoint=n=>points[n],settings={services:routes,floorPoint,verifiedWalking:walk,maxWalk:500};
 const planner=currentTripPlanner(()=>[from.x,from.y],()=>settings);
 const plan=planner.sample(destination,modes).plan;
 assert.deepEqual(plan.legs.map(r=>r.line.route),['A','C']);
 assert.deepEqual(verifyBusConnector(routes[2],points.b,destination,{floorPoint,walk,serves:()=>true}),{...points.c,name:'c'});
 assert.equal(verifyBusConnector(routes[2],{x:840,y:200},destination,{floorPoint,walk,serves:()=>true}),null);
 assert.equal(verifyBusConnector(routes[2],points.b,destination,{floorPoint,walk,serves:()=>false}),null);
 assert.deepEqual(verifyBusConnector(null,points.d,destination,{floorPoint,walk}),destination);
});

assert.equal(process.env.CITY_NATIONAL,'1');
const world=region(simulate(0));world.at(...streetStops.home.slice(0,2)).stops={...streetStops};expand(world,0,()=>{});
const walk=(a,b)=>walkingConnectionDistance(a,b,{width:world.w,walkable:(x,y)=>!blocker('street',x,y,world,true)});
const floorPoint=name=>{
 const stop=catalog.get(name),tile=stop&&world.at(stop.i*width,originY(stop.j));
 const p=tile?.stops?.[tile.key?'stop'+tile.key:'bus'];
 return p?{x:p[0],y:p[1]}:null;
};

test('existing Silver line connects actual home, bus curbs, and a mapped university-side POI entrance',()=>{
 const [x,y]=streetStops.home;const from={x,y};
 const district=catalog.get('大学路'),tile=world.at(district.i*width,originY(district.j));
 const buses=[leg('银杏路','大学路','silver-bus:01'),leg('大学路','银杏路','silver-bus:01')];
 const destinations=tile.lots.filter(q=>q.name&&!q.site&&q.use==='education').map(q=>tile.stops[q.plotId]).filter(Boolean);
 const [u,v,name]=destinations[0],destination={x:u,y:v,name};
 const chosen=planVerifiedPublicTrip({from,destination,services:buses,modes,floorPoint,verifiedWalking:walk});
 assert.equal(chosen.kind,'bus');assert.equal(chosen.to,'大学路');
 assert.ok(walk(floorPoint('大学路'),destination)>0);
 assert.deepEqual(verifyBusConnector(null,floorPoint('大学路'),destination,{floorPoint,walk}),destination);
});
test('two real certified 杏花北苑 branches connect via the actual interchange curb',()=>{
 const chosen=apricotShortSpecs.filter(s=>/ [45] 路$/.test(s.name));
 const routes=chosen.map(spec=>compilePhysicalBus(world,spec));
 assert.equal(routes.length,2);assert.ok(routes.every(Boolean));
 const physical=[],points=new Map();
 for(const route of routes){
  const [a,b]=route.stations;
  for(const p of [a,b])points.set(p.name,{x:p.footX,y:p.footY});
  physical.push(leg(a.name,b.name,route.key),leg(b.name,a.name,route.key));
 }
 const from=points.get('杏花北苑西站'),destination=points.get('杏花北苑东站');
 const floorPoint=n=>points.get(n);
 const result=planVerifiedPublicTrip({from,destination,services:physical,modes,floorPoint,verifiedWalking:walk});
 assert.deepEqual(result.legs.map(({from,to})=>[from,to]),[
  ['杏花北苑西站','杏花北苑'],['杏花北苑','杏花北苑东站']]);
 assert.equal(verifyBusConnector(result.legs[1],points.get('杏花北苑'),destination,
  {floorPoint,walk,serves:q=>physical.includes(q)}).name,'杏花北苑');
});
test('far destination may use a real, closer terminal without claiming a walk through a barrier',()=>{
 const points={a:{x:100,y:200},b:{x:900,y:200},away:{x:40,y:200}};
 const common={modes,from:points.a,destination:{name:'总统府',x:5000,y:200},floorPoint:n=>points[n],
  verifiedWalking:(a,b)=>Math.hypot(a.x-b.x,a.y-b.y),maxBoardings:1};
 const near=planVerifiedPublicTrip({...common,services:[leg('a','b','real')]});
 assert.equal(near.kind,'bus');assert.equal(near.to,'b');
 assert.deepEqual(planVerifiedPublicTrip({...common,services:[leg('a','away','outbound')]}),{kind:'walk'});
});

test('a short verified direct bus beats spending the UI slice on an all-foot detour',()=>{
 const from={x:0,y:0},destination={x:720,y:0};
 const stops={a:{x:4,y:0},b:{x:718,y:0}};
 const run=(overrides={},blocked=null)=>{
  let spent=false;
  return planVerifiedPublicTrip({from,destination,modes,services:[leg('a','b','direct')],
   floorPoint:n=>stops[n],pathBudget:{exhausted:()=>spent},
   verifiedWalking:(a,b)=>{
    if(a===from&&b===destination)spent=true;
    if(a===blocked||b===blocked)return null;
    return Math.hypot(a.x-b.x,a.y-b.y)
   },...overrides})
 };
 assert.equal(run().kind,'bus');
 assert.equal(run({},stops.a).kind,'walk');
 assert.equal(run({},stops.b).kind,'walk');
 assert.equal(run({modes:new Set()}).kind,'walk');
 assert.equal(run({maxAccess:3}).kind,'walk');
 assert.equal(run({maxWalk:1}).kind,'bus-partial');
 assert.equal(run({pathBudget:{exhausted:()=>true}}).kind,'pending');
});

test('same-platform change is verified before a cross-town walk consumes the UI slice',()=>{
 const from={x:0,y:0},destination={x:720,y:0};
 const stops={a:{x:4,y:0},hub:{x:360,y:0},b:{x:718,y:0}};
 const services=[leg('a','hub','west'),leg('hub','b','east')];
 const run=(options={},blocked=null)=>{
  let spent=false;
  return planVerifiedPublicTrip({from,destination,modes,services,
   floorPoint:n=>stops[n],pathBudget:{exhausted:()=>spent},
   verifiedWalking:(a,b)=>{
    if(a===from&&b===destination)spent=true;
    if(a===blocked||b===blocked)return null;
    return Math.hypot(a.x-b.x,a.y-b.y)
   },...options})
 };
 assert.deepEqual(run().legs,services);
 for(const stop of Object.values(stops))assert.equal(run({},stop).kind,'walk');
 assert.equal(run({maxBoardings:1}).kind,'walk');
 assert.equal(run({maxAccess:2}).kind,'walk');
 assert.equal(run({modes:new Set(['地铁'])}).kind,'walk');
 assert.equal(run({services:[services[0],leg('hub','b','west')]}).kind,'walk');
 assert.equal(run({maxWalks:2}).kind,'unavailable');
});

test('a distant bus stop can be reached from a verified nearby walk before a cross-city search',()=>{
 const from={x:7844220,y:8347161},destination={x:7888670,y:8342284};
 const stops={east:{x:7845380,y:8347164},north:destination};
 const run=(maxAccess=1700,blocked=false)=>{
  let spent=false;
  return planVerifiedPublicTrip({from,destination,modes,maxAccess,services:[leg('east','north','campus-federal:02')],
   floorPoint:n=>stops[n],pathBudget:{exhausted:()=>spent},
   verifiedWalking:(a,b)=>{
    if(a===from&&b===destination)spent=true;
    if(blocked&&b===stops.east)return null;
    return Math.hypot(a.x-b.x,a.y-b.y);
   }});
 };
 assert.equal(run().kind,'bus');
 assert.notEqual(run(750).kind,'bus');
 assert.notEqual(run(1700,true).kind,'bus');
});
