import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {region,simulate,width,originY,column,row} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {streetStops,blocker} from '../../site/city2d-geometry.js';
import {federalAvenueBus as spec} from '../../site/city2d-federal-bus.js';
import {regionalCityBuses,registerRegionalStops,regionalFirstRelease,regionalSeparatedRelease} from '../../site/city2d-regional-bus.js';
import {resolveSurveyedBusCurb} from '../../site/city2d-physical-bus.js';
import {streetBusAccess} from '../../site/city2d-vehicles.js';
import {roadVehicleFootprint,streetBusStandingPoint,visibleStreetBusBoarding} from '../../site/city2d-traffic.js';

const world=region(simulate(0));
world.at(...streetStops.home.slice(0,2)).stops=streetStops;expand(world,0,()=>{});
const transitStops=new Map(),release=regionalSeparatedRelease(regionalFirstRelease([spec],transitStops),transitStops);
const adapter=regionalCityBuses({specs:release.primary});
registerRegionalStops(transitStops,release.primary);
const [home,reverse]=spec.stops,key=spec.key;
const tile=world.at(reverse.i*width,originY(reverse.j));
const curb=resolveSurveyedBusCurb(world,reverse,tile);
assert.equal(tile.key,241469164);
for(let n=0;n<400&&adapter.state(world,curb.x,curb.y)==='validating';n++)adapter.pump(world,{x:curb.x,y:curb.y,maxSteps:512,budgetMs:8});
assert.equal(adapter.state(world,curb.x,curb.y),'operating');
const start=adapter.nextArrival(world,0,key,reverse.name),end=start+9000;
assert.ok(Number.isFinite(start)&&start>9000);
const p=adapter.platform(world,reverse.name,key);
const walkable=(x,y)=>!blocker('street',x,y,world,true);

const track=adapter.at(world,start+1,key);
const actualArrival=track.arrivalPhase;
const settle=adapter.at(world,actualArrival+1,key);
const afterDwell=adapter.at(world,actualArrival+9000,key);
const endTile=world.at(home.i*width,originY(home.j));
const endCurb=resolveSurveyedBusCurb(world,home,endTile);
const routeRead={key,to:home.name,from:reverse.name,serviceRevision:track.groundRevision,arrivalPhase:actualArrival};
const point=streetBusStandingPoint(settle);
const doorway=streetBusAccess(settle);
const trace=(a,b,clear)=>{
 const steps=Math.ceil(Math.hypot(b.x-a.x,b.y-a.y)/2);
 assert.ok(steps>0);
 return Array.from({length:steps+1},(_,i)=>{
  const q=i/steps,x=a.x+q*(b.x-a.x),y=a.y+q*(b.y-a.y);
  assert.ok(clear(x,y));return [x,y];
 });
};

test('same federal return coach stops at its original destination, with a real right-door walking connection',t=>{
 assert.equal(endTile.key,241385845);
 assert.equal(settle.atStop,home.name);assert.equal(settle.stopped,true);
 assert.equal(settle.vehicleId,track.vehicleId);
 assert.equal(settle.cycle,track.cycle+1,'return leg reaches original terminal at the next indexed cycle');
 assert.equal(doorway.side,1);
 assert.deepEqual([point.x,point.y],[endCurb.x,endCurb.y]);
 assert.deepEqual(adapter.arrived(world,actualArrival+1,routeRead),point);
 const current={...roadVehicleFootprint(settle),kind:'bus',route:key,level:'surface'};
 assert.ok(visibleStreetBusBoarding(settle,settle,point.x,point.y,{walkable,bodies:[current]}),'same-direction geometric clearance, not an alight entitlement');
 const toFoot=trace({x:doorway.thresholdX,y:doorway.thresholdY},point,walkable);
 const toEntry=trace(point,{x:endCurb.entrance[0],y:endCurb.entrance[1]},walkable);
 assert.equal(afterDwell.stopped,false);
 assert.equal(streetBusAccess(afterDwell),null);
 t.diagnostic(JSON.stringify({actualArrival,stop:home.name,vehicle:settle.vehicleId,cycle:settle.cycle,door:[doorway.thresholdX,doorway.thresholdY],foot:point,entry:endCurb.entrance,samples:[toFoot.length,toEntry.length]}));
});
test('a scheduled-arrival record is not a server exit receipt after the same coach has already left',t=>{
 const late=actualArrival+9000;
 assert.equal(adapter.arrived(world,actualArrival-1,routeRead),null);
 assert.deepEqual(adapter.arrived(world,late,routeRead),point,'bare helper is schedule-only');
 assert.equal(adapter.at(world,late,key).vehicleId,track.vehicleId);
 assert.equal(adapter.at(world,late,key).atStop,null);
 const main=readFileSync(new URL('../../site/city2d.js',import.meta.url),'utf8'),a=main.indexOf('function updateSilverBus('),
  b=main.indexOf('function matchingBusLine(',a);
 assert.ok(a>=0&&b>a);
 const update=main.slice(a,b);
 const check=new Function('env',`
  const {world,adapter,routeRead,walkable}=env;
  const regionalBus=adapter,empty={arrived:()=>null},apricotLocal=empty,qingheBus=empty,campusFederalValidation=empty,xuelinValidation=empty;
  const civicFeeder={key:'civic-other'},silverRightBus={key:'silver-other'},apricotBus={key:'apricot-other'};
  const federalHere=()=>null,federalBoardPrompt={},busCancel={},busBoard={},busHud={hidden:false},busCaption={},canvas={dataset:{}};
  const society={visualReturnScope:()=> 'same-fixture',sessionRejected:()=>false};
  const busSeatScope=(a,b)=>a===b?'same':'changed',document={hidden:false},busWait=null,autoTrip=null,world63OwnerPlay=true;
  const transportStops=new Map(),transitPlatformPoint=()=>null;
  const stop=()=>{},destinations=()=>{},refresh=()=>{},rememberStreetView=()=>{},tell=()=>{};
  let silverRide,x,y;
  const silverTraffic=(key,phase)=>adapter.at(world,phase,key);
  `+update+`
  return (phase)=>{
   const b=silverTraffic(routeRead.key,phase);x=b.x;y=b.y;
   silverRide={...routeRead,scope:'same-fixture',line:{label:'联邦大道 1 路'}};
   updateSilverBus(phase);
   return {after:[x,y],before:[b.x,b.y],cleared:!silverRide};
  };
 `)({world,adapter,routeRead,walkable});
 const alreadyPassed=check(late);
 assert.equal(alreadyPassed.cleared,true,'existing UI clears its local ride on a schedule-only result');
 assert.deepEqual(alreadyPassed.after,[point.x,point.y]);
 assert.notDeepEqual(alreadyPassed.before,alreadyPassed.after);
 t.diagnostic(JSON.stringify({motion:late,chairClearedByClient:alreadyPassed.cleared,from:alreadyPassed.before,to:alreadyPassed.after}));
});
