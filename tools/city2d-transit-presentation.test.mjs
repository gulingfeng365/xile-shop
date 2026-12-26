import {catalogFixture} from '../tests/xl32-catalog.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {officialTransitPresentation,reachableOperatingStops,officialFirstGatedRun,canBoardTransitLeg,boardableTransitLegs,itinerary,stops,lines} from '../site/city2d-transit.js';
import {planSilverTrip} from '../site/city2d-traffic-clock.js';
const live=l=>l.line?.mode==='公交'&&l.from!==l.to&&[l.from,l.to].every(n=>['银杏路','大学路'].includes(n));
test('the exact Android screenshot route is entirely planning, while both actual Silver directions are visible',()=>{
 const listed=lines.find(q=>q.name==='杏花北苑 6 路');
 const l=listed??catalogFixture('杏花北苑 6 路');assert.deepEqual(l.path,['杏花北苑','杏花北苑西南站']);
 assert.deepEqual((l.stations??l.path.map(n=>stops.get(n))).map(s=>[s.i,s.j]),[[9403,11617],[9399,11621]]);
 const legs=listed?itinerary('杏花北苑西南站','银杏路'):
  [{from:l.path[1],to:l.path[0],line:l},...itinerary(l.path[0],'银杏路')];
 if(!listed)assert.equal(stops.has(l.path[1]),false);
 const p=officialTransitPresentation(legs,live);
 assert.equal(p.first,null);
 assert.deepEqual(p.itinerary.map(({leg,operating})=>[leg.line.name,operating]),
  [['杏花北苑 6 路',false],['杏花北苑社区接驳',false],['喜乐 2 号线',false]]);
 assert.deepEqual(p.operating.map(l=>[l.from,l.to]),[['银杏路','大学路'],['大学路','银杏路']]);
 const available=officialTransitPresentation(itinerary('大学路','银杏路'),live);
 assert.equal(available.wholeTrip,true);assert.equal(available.first.to,'银杏路');
});
test('an operating first leg is preserved without inventing or auto-boarding the graph continuation',()=>{
 const leg=itinerary('银杏路','大学路')[0];
 const pretend={from:'大学路',to:'湖畔公园',line:{mode:'公交',name:'待接入线路'}};
 const p=officialTransitPresentation([leg,pretend],live);
 assert.equal(p.first,leg);assert.equal(p.wholeTrip,false);assert.equal(p.itinerary[1].operating,false);
});
test('partial travel gets measurably closer without claiming a guaranteed last-mile path',()=>{
 const stops=[{x:100,y:0},{x:950,y:0}],from={x:20,y:0};
 const make=(x,modes)=>planSilverTrip({from,destination:{x,y:0},stops,modes:new Set(modes)});
 const partial=make(2100,['公交']);
 assert.deepEqual(partial,{kind:'bus-partial',from:'银杏路',to:'大学路',remaining:1150,walkCandidate:true});
 assert.equal(make(2700,['公交']).walkCandidate,false);
 assert.equal(make(2100,['出租车']).kind,'unavailable');
 assert.equal(make(80,['公交']).kind,'walk');
});
test('rail retains its physical gate while unauthorised scheduled airport supply remains hidden',()=>{
 for(const mode of ['高铁','航空']){
  const line=lines.find(x=>x.mode===mode&&x.path.length>1&&stops.get(x.path[0])?.mode===mode);
  assert.ok(line,'expected actual registered '+mode+' service');
  const first={line,from:line.path[0],to:line.path[1]};
  const later={line:{mode:'公交',path:[first.to,'未知地']},from:first.to,to:'未知地'};
  const p=officialTransitPresentation([first,later],live);
  assert.deepEqual(p.gated,mode==='航空'?[]:[first]);assert.equal(p.first,null);
  assert.deepEqual(officialFirstGatedRun([{...first,from:'虚构车站'}]),[]);
  assert.deepEqual(officialFirstGatedRun([{...first,line:{...first.line}}]),[]);
  assert.equal(canBoardTransitLeg(first,stops.get(first.from),()=>false),false);
  assert.equal(canBoardTransitLeg(first,stops.get(first.from),(station,requested)=>station.name===first.from&&requested===mode),true);
  assert.equal(canBoardTransitLeg(first,stops.get(first.to),()=>true),false);
  if(mode==='航空'){
   assert.deepEqual(boardableTransitLegs(p.gated,()=>false),[]);
   assert.deepEqual(boardableTransitLegs(p.gated,n=>n===first.from),[]);
   assert.equal(p.airUnavailable,true);
  }
 }
});

test('generic stop fallback uses verified walk distance from current feet and no synthetic route',()=>{
 const from={x:9,y:12},service=(station,name)=>({from:station,to:'连通另一站',line:{name}});
 const legs=[service('围墙后','A'),service('校门口','B'),service('校门口','C'),service('遥远','X'),service('未登记站','Y')];
 const points={'围墙后':{x:10,y:12},'校门口':{x:40,y:12},'遥远':{x:5000,y:12}};
 const audited=[];
 const found=reachableOperatingStops(legs,from,n=>points[n],(origin,point)=>{
  assert.equal(origin,from);audited.push(point);
  return point.x===40?80:null;
 });
 assert.deepEqual(audited,[points['围墙后'],points['校门口']]);
 assert.deepEqual(found,[{station:'校门口',point:points['校门口'],distance:80,lines:['B','C']}]);
});
