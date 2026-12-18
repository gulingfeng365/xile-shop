// CITY_NATIONAL=1 node --experimental-default-type=module tools/test-city2d-federal-last-stop-hold.mjs
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {region,simulate,originY,width} from '../site/city2d-region.js';
import {streetStops,blocker} from '../site/city2d-geometry.js';
import {expand} from '../site/city2d-roam.js';
import {regionalCityBuses} from '../site/city2d-regional-bus.js';
import {federalAvenueBus} from '../site/city2d-federal-bus.js';
import {planVerifiedPublicTrip,walkingConnectionDistance,longWalkingConnection,verifyBusContinuation} from '../site/city2d-traffic-clock.js';

assert.equal(process.env.CITY_NATIONAL,'1');
const world=region(simulate(0));world.at(...streetStops.home.slice(0,2)).stops=streetStops;expand(world,0,()=>{});
const spec=federalAvenueBus,service=regionalCityBuses({specs:[spec]}),[A,B]=spec.stops;
const at={x:7890380,y:8343724};
for(let i=0;i<2000&&service.state(world,at.x,at.y)==='validating';i++)service.pump(world,at);
assert.equal(service.state(world,at.x,at.y),'operating');
const [from,last]=[A.name,B.name].map(n=>service.platform(world,n));
const ready=service.nextArrival(world,0,spec.key,A.name);
const bus=service.at(world,ready+.01,spec.key);
assert.ok(bus?.stopped&&bus.atStop===A.name&&bus.nextStop===B.name);
const goal={x:7893680,y:8350740,name:'喜乐城中心医院'};
const walkable=(x,y)=>!blocker('street',x,y,world,true);
assert.ok(walkable(goal.x,goal.y));
assert.ok(Object.values(world.at(goal.x,goal.y).stops).some(p=>p[2]===goal.name&&Math.hypot(p[0]-goal.x,p[1]-goal.y)<16));
const walk=(a,b)=>walkingConnectionDistance(a,b,{width:world.w,walkable});
const long=()=>{let n=260000;return (a,b)=>longWalkingConnection(a,b,{width:world.w,walkable,spend:()=>n-->0})};
const settings={from,destination:goal,services:service.services(world),floorPoint:n=>service.platform(world,n),
 modes:new Set(['公交']),verifiedWalking:walk,verifiedLongWalking:long(),verifiedLongAccess:true};
const proof=planVerifiedPublicTrip(settings);
assert.equal(proof.kind,'bus');assert.equal(proof.to,B.name);assert.equal(proof.longEgress,true);
assert.ok(long()(last,goal).distance<long()(from,goal).distance);
const scope='role-evidence',trip={destination:goal,scope,index:1,legs:proof.legs,state:'resume-connector',longEgress:true,actualAlight:{...last,name:B.name}};
const input={currentScope:scope,floorPoint:settings.floorPoint,walk,serves:()=>true,verifiedLongWalking:long()};
assert.equal(verifyBusContinuation(trip,last,input).kind,'last');
const stopped={...trip},busCaption={},busHud={},busBoard={},busCancel={},busLastWalk={};
let moved=0,cancelled=0;
const src=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
const i=src.indexOf('function updateAutoTrip('),j=src.indexOf('const tripApproval=',i);assert.ok(i>=0&&j>i);
const env={document:{hidden:false},canvas:{dataset:{}},autoTrip:stopped,walkingSheetOpen:()=>false,
 busCaption,busHud,busBoard,busCancel,busLastWalk,
 society:{visualReturnScope:()=>scope,sessionRejected:()=>false,roadClockPaused:()=>false},
 busSeatScope:()=> 'same',canPlanAtFeet:()=>true,verifyBusContinuation,
 x:last.x,y:last.y,transportStops:{get:n=>n},transitPlatformPoint:n=>settings.floorPoint(n),
 walkingStationDistance:()=>null,silverService:{serves:()=>true},campusFederalWalkLimit:(_n,n)=>n,
 newLongWalkingBudget:()=>()=>null,metresFor:x=>x/24,startAutoWalk:()=>++moved,cancelAutoTrip:()=>++cancelled};
const run=Function(...Object.keys(env),src.slice(i,j)+'return updateAutoTrip')(...Object.values(env));run();
assert.equal(stopped.state,'paused-at-stop');assert.equal(stopped.destination,goal);
assert.match(busCaption.textContent,/^已在 喜乐西站公交站 下车.*距目的地 喜乐城中心医院.*直线.*未确认可走/u);
assert.equal(busLastWalk.textContent,'查找剩余步行路线');assert.equal(busLastWalk.hidden,false);
assert.equal(moved,0);assert.equal(cancelled,0);assert.equal(busBoard.hidden,true);
console.log(JSON.stringify({board:bus.atStop,stop:stopped.actualAlight.name,door:[goal.x,goal.y],caption:busCaption.textContent,moved}));
