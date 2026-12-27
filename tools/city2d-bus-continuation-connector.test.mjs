import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {verifyBusContinuation,walkingConnectionDistance} from '../site/city2d-traffic-clock.js';
import {apricotShortSpecs} from '../site/city2d-apricot-short-bus.js';
import {compilePhysicalBus} from '../site/city2d-physical-bus.js';
import {bindCertifiedBusSchedule} from '../site/city2d-bus-schedule.js';
import {region,simulate} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {blocker} from '../site/city2d-geometry.js';
import {national} from '../site/city2d-grid.js';
const scope='a'.repeat(64),line={mode:'公交',route:'observed-fixture'};
const boarded={scope,index:1,legs:[{line,from:'真上车站',to:'真实下车站'}],actualAlight:{name:'真实下车站',x:10,y:20}};
test('an actual 杏花 4→5 interchange and last walking segment start at the real curb',{skip:!national},()=>{
 const world=region(simulate(0));expand(world,0,()=>{});
 const west=bindCertifiedBusSchedule(compilePhysicalBus(world,apricotShortSpecs.find(s=>s.name.endsWith(' 4 路'))));
 const east=bindCertifiedBusSchedule(compilePhysicalBus(world,apricotShortSpecs.find(s=>s.name.endsWith(' 5 路'))));
 assert.ok(west&&east);
 const legs=[west,east].map(({route},i)=>({line:{mode:'公交',route:route.key},from:route.stations[1-i].name,to:route.stations[i].name}));
 const floorPoint=name=>{
  const p=[...west.route.stations,...east.route.stations].find(q=>q.name===name);
  return p&&{x:p.footX,y:p.footY};
 };
 const {x,y}=floorPoint(legs[0].to),arrival={x,y,name:legs[0].to},end=floorPoint(legs[1].to);
 const deps={currentScope:scope,floorPoint,serves:l=>l===legs[1],
  walk:(a,b)=>walkingConnectionDistance(a,b,{width:world.w,walkable:(x,y)=>!blocker('street',x,y,world,true)})};
 const trip={scope,legs,index:1,actualAlight:arrival,destination:{...end,name:'目的地'}};
 assert.deepEqual(verifyBusContinuation(trip,arrival,deps),{kind:'transfer',next:legs[1],point:{...floorPoint(legs[1].from),name:legs[1].from}});
 assert.deepEqual(verifyBusContinuation(trip,arrival,{...deps,serves:()=>false}),{kind:'hold',next:legs[1]});
 const atEnd={...end,name:legs[1].to};
 assert.deepEqual(verifyBusContinuation({...trip,index:2,actualAlight:atEnd},end,deps),
  {kind:'last',next:null,point:trip.destination});
});
test('actual final curb revalidates a partial walking connector or holds without an invented ride',()=>{
 const {actualAlight:from}=boarded;
 const destination={x:2210,y:20,name:'非交通站目的地'};
 const plan={...boarded,partial:true,destination};
 let searched=0;
 const opts={currentScope:scope,walk:()=>null,verifiedLongWalking:(a,b)=>{
  searched++;assert.equal(a,from);assert.equal(b,destination);
  return {distance:2200,points:[[200,20],[b.x,b.y]]};
 }};
 const result=verifyBusContinuation(plan,from,opts);
 assert.equal(result.kind,'last');
 assert.deepEqual(result.point.walkingProof.points.at(-1),[destination.x,destination.y]);
 assert.equal(searched,1);
 assert.deepEqual(verifyBusContinuation(plan,from,{...opts,verifiedLongWalking:()=>null}),{kind:'hold',next:null});
 assert.deepEqual(verifyBusContinuation(plan,from,{...opts,verifiedLongWalking:()=>({distance:2200,points:[[200,20]]})}),{kind:'hold',next:null});
 // The former 48,000-unit cap is now an explicit caller option. Both
 // policies must hold without a proof, but only the default can search.
 const distant={...plan,destination:{...destination,x:48100}};
 assert.deepEqual(verifyBusContinuation(distant,from,{...opts,maxLongWalk:48000}),{kind:'hold',next:null});
 let probes=0;
 const unbounded={...opts,verifiedLongWalking:(a,b)=>{
  probes++;assert.equal(a,from);assert.equal(b,distant.destination);return null
 }};
 assert.deepEqual(verifyBusContinuation(distant,from,unbounded),{kind:'hold',next:null});
 assert.equal(probes,1);
 assert.deepEqual(verifyBusContinuation(plan,{x:100,y:100},opts),{kind:'invalid'});
 assert.deepEqual(verifyBusContinuation(plan,from,{...opts,currentScope:'b'.repeat(64)}),{kind:'invalid'});
 assert.deepEqual(verifyBusContinuation({...plan,actualAlight:null},from,opts),{kind:'invalid'});
 assert.deepEqual(verifyBusContinuation({...plan,actualAlight:{...from,name:'另一站'}},from,opts),{kind:'invalid'});
 assert.equal(searched,1,'Rejected contexts must not even ask for a walking proof');
 const ui=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
 assert.match(ui,/autoTrip.actualAlight=\{name:stopName,x,y\}/);
 assert.match(ui,/autoTrip\.state='paused-at-stop';busHud\.hidden=false/);
 assert.match(ui,/startAutoWalk\(continuation\.point,continuation\.kind==='transfer'\)/);
});

test('a walk around a wall cannot certify a transfer or final door inside it',()=>{
 const from={x:120,y:200},destination={name:'门口',x:170,y:200};
 const walkable=(x,y)=>x>=0&&y>=0&&x<400&&y<400&&!(x>=150&&x<=174&&y<300);
 const walk=(a,b)=>walkingConnectionDistance(a,b,{width:410,walkable});
 const trip={...boarded,actualAlight:{...boarded.actualAlight,...from},destination};
 const config={currentScope:scope,walk,floorPoint:()=>destination,serves:()=>true,maxTransfer:400,maxWalk:400};
 const follow=legs=>verifyBusContinuation({...trip,legs},from,config).kind;
 const transfer=[...trip.legs,{line,from:'换乘点',to:'下一站'}];
 assert.equal(follow(transfer),'hold');
 assert.equal(follow(trip.legs),'hold');
 destination.x=195;
 assert.equal(follow(transfer),'transfer');
 assert.equal(follow(trip.legs),'last');
 assert.ok(walk({x:-6,y:200},destination)>0,'keep origin recovery');
});
