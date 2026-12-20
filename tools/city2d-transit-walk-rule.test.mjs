import test from 'node:test';
import assert from 'node:assert/strict';
import {planVerifiedPublicTrip} from '../site/city2d-traffic-clock.js';
import {pixelsPerKm} from '../site/city2d-grid.js';

const km=n=>n*pixelsPerKm;
const modes=new Set(['公交','地铁']);
const walk=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const line=(a,b)=>({distance:walk(a,b),points:[[b.x,b.y]]});
const leg=(from,to,route,mode='公交')=>({from,to,line:{path:[from,to],mode,route,label:route}});

test('a stop 3 km away is used when riding then walking is shorter than walking the whole 10 km trip',()=>{
 const from={x:0,y:0};
 const destination={name:'东城终点',x:km(10),y:0};
 const stops={
  nearBoard:{x:km(3),y:0},
  farAlight:{x:km(9.2),y:0}
 };
 const plan=planVerifiedPublicTrip({
  from,destination,modes,verifiedWalking:walk,verifiedLongWalking:line,verifiedLongAccess:true,
  floorPoint:n=>stops[n],
  services:[leg('nearBoard','farAlight','east-3km'),leg('farAlight','nearBoard','east-3km')]
 });
 assert.equal(plan.kind,'bus');
 assert.equal(plan.from,'nearBoard');
 assert.equal(plan.to,'farAlight');
 const access=walk(from,stops.nearBoard),egress=walk(stops.farAlight,destination);
 assert.ok(access>=km(3)-1e-6);
 assert.ok(access+egress<walk(from,destination));
});

test('direct walking wins when walking to the stop and from the stop is not shorter',()=>{
 const from={x:0,y:0};
 const destination={name:'附近终点',x:km(1.2),y:0};
 const stops={board:{x:km(3),y:0},alight:{x:km(3.4),y:0}};
 const plan=planVerifiedPublicTrip({
  from,destination,modes,verifiedWalking:walk,verifiedLongWalking:line,verifiedLongAccess:true,
  floorPoint:n=>stops[n],
  services:[leg('board','alight','short-hop')]
 });
 assert.equal(plan.kind,'walk');
 assert.ok(walk(from,stops.board)+walk(stops.alight,destination)>=walk(from,destination));
});

test('enabled bus and metro legs can transfer when that walk is shorter than the direct walk',()=>{
 const from={x:0,y:0};
 const destination={name:'换乘终点',x:km(12),y:0};
 const stops={
  busBoard:{x:km(3),y:0},
  busAlight:{x:km(6),y:0},
  metroBoard:{x:km(6.1),y:0},
  metroAlight:{x:km(11.4),y:0}
 };
 const plan=planVerifiedPublicTrip({
  from,destination,modes,verifiedWalking:walk,verifiedLongWalking:line,verifiedLongAccess:true,
  floorPoint:n=>stops[n],
  services:[
   leg('busBoard','busAlight','bus-a'),
   leg('metroBoard','metroAlight','metro-b','地铁')
  ]
 });
 assert.equal(plan.kind,'bus');
 assert.deepEqual(plan.legs.map(item=>[item.from,item.to,item.line.mode]),[
  ['busBoard','busAlight','公交'],
  ['metroBoard','metroAlight','地铁']
 ]);
});

test('same-name metro gate and bus curb need a separate walking proof in both directions',()=>{
 const city={x:7894120,y:8350068},gate={x:7843645,y:8347164};
 const curb={x:7843625,y:8346762},university={x:7844220,y:8347165};
 const floorPoint=(name,mode)=>name==='市政厅'?city:name==='大学路'?university:mode==='地铁'?gate:curb;
 for(const reverse of [false,true]){
  const services=reverse?[leg('大学路','银杏路','bus'),leg('银杏路','市政厅','metro','地铁')]:
    [leg('市政厅','银杏路','metro','地铁'),leg('银杏路','大学路','bus')];
  const from=reverse?university:city,destination=reverse?city:university;
  const plan=(ok,options={})=>planVerifiedPublicTrip({from,destination,modes,services,floorPoint,
   pathBudget:{exhausted:()=>false},verifiedWalking:(a,b)=>a===b?0:
    ok&&a===(reverse?curb:gate)&&b===(reverse?gate:curb)?walk(a,b):null,...options});
  assert.deepEqual(plan(true).legs,services);
  assert.equal(plan(false).kind,'unavailable');
  assert.equal(plan(true,{maxTransfer:390}).kind,'unavailable');
  assert.equal(plan(true,{maxBoardings:1}).kind,'unavailable');
  assert.equal(plan(true,{modes:new Set(['公交'])}).kind,'unavailable');
  assert.equal(plan(true,{modes:new Set(['地铁'])}).kind,'unavailable');
 }
});
