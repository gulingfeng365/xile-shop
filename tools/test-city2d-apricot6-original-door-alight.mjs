// CITY_NATIONAL=1 node --experimental-default-type=module tools/test-city2d-apricot6-original-door-alight.mjs
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {region,simulate} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {blocker,streetStops} from '../site/city2d-geometry.js';
import {apricotBus,compileApricotBus,apricotBusAt} from '../site/city2d-physical-bus.js';
import {stampApricotBoarding,apricotBoardingState,observedApricotArrival,busSeatScope} from '../site/city2d-bus-continuation.js';
const world=region(simulate(0));world.at(...streetStops.home.slice(0,2)).stops=streetStops;expand(world,0,()=>{});
const route=compileApricotBus(world);
const source=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
const lo=source.indexOf('function updateSilverBus('),hi=source.indexOf(' const leg=busWait;',lo);
assert.ok(lo>=0&&hi>lo);
const scope='a'.repeat(64),ground=(x,y)=>!blocker('street',x,y,world,true);
function scenario(phase,seen,stamp){
 let effects=[],board={hidden:false},cancel={hidden:false},hud={hidden:false},caption={},view={dataset:{}},
  start=apricotBusAt(stamp.boardedPhase,route);
 const nothing=()=>assert.fail('Apricot must not pass through a different line or generic arrival');
 const deps={effects,silverRide:{key:route.key,to:stamp.to,from:stamp.from,scope,line:{label:apricotBus.name},
  arrivalPhase:stamp.arrivalPhase,apricotStamp:stamp},apricotBus,getApricotRoute:()=>route,federalHere:()=>null,
  federalBoardPrompt:{},renderedBuses:new Map(seen?[[route.key,seen]]:[]),silverTraffic:(_key,p)=>apricotBusAt(p,route),
  busCaption:caption,busBoard:board,busCancel:cancel,busHud:hud,canvas:view,document:{hidden:false},
  society:{trafficTime:()=>phase,visualReturnScope:()=>scope,sessionRejected:()=>false},
  busSeatScope,refreshBoardedBusClock:nothing,apricotBoardingState,observedApricotArrival,
  silverRightBus:{key:'silver'},civicFeeder:{key:'civic'},world63OwnerPlay:true,
  silverRightArrival:nothing,apricotLocal:{arrived:nothing,owns:()=>false},qingheBus:{arrived:nothing},regionalBus:{arrived:nothing},
  campusFederalValidation:{arrived:nothing},xuelinValidation:{arrived:nothing},start,
  transportStops:new Map([[stamp.to,{name:stamp.to}]]),transitPlatformPoint:()=>({...stamp.curb}),walkable:ground,
  stop:()=>effects.push('stop'),tell:t=>effects.push(t),destinations:()=>{},refresh:()=>{},rememberStreetView:()=>effects.push('save')};
 const factory=Function(...Object.keys(deps),'let x=start.x,y=start.y,busWait=null,autoTrip={state:"ride",index:0};'
  +source.slice(lo,hi)+'}return {run:()=>{updateSilverBus();return {ride:silverRide,autoTrip,x,y,effects}}};');
 const result=factory(...Object.values(deps)).run();
 return {result,hud,caption,initial:start};
}
for(const time of [100,Math.ceil(route.legs[0].travel+9000)+100]){
 const boarded=apricotBusAt(time,route);
 const stamp=stampApricotBoarding({phase:time,route,from:boarded.atStop,to:boarded.nextStop,observed:boarded});
 const actualDock=Math.ceil(stamp.arrivalPhase)+120,bus=apricotBusAt(actualDock,route);
 assert.equal(bus.atStop,stamp.to);assert.equal(bus.nextStop,stamp.from);assert.equal(bus.stopped,true);
 const ok=scenario(actualDock,bus,stamp).result;
 assert.equal(ok.ride,null);assert.equal(ok.autoTrip.state,'resume-connector');assert.equal(ok.autoTrip.index,1);
 assert.deepEqual(ok.autoTrip.actualAlight,{name:stamp.to,...stamp.curb});
 assert.equal(ok.effects.filter(s=>s==='save').length,1);
 const late=actualDock+9000,past=apricotBusAt(late,route);assert.equal(past.stopped,false);
 assert.equal(apricotBoardingState(stamp,route,late).state,'arrived','old timeline-only code prematurely reported arrival');
 const next=actualDock+route.cycleMs,nextBus=apricotBusAt(next,route);
 assert.equal(nextBus.atStop,stamp.to);assert.equal(nextBus.cycle,bus.cycle+1);
 for(const [t,f] of [[actualDock,null],[actualDock,{...bus,vehicleId:'other'}],[actualDock,{...bus,nextStop:stamp.to}],
  [actualDock,{...bus,doorX:bus.doorX+10}],[late,past],[next,nextBus]]){
  const c=scenario(t,f,stamp);
  assert.ok(c.result.ride);assert.equal(c.result.autoTrip.state,'ride');assert.equal(c.result.autoTrip.index,0);
  assert.deepEqual([c.result.x,c.result.y],[c.initial.x,c.initial.y]);assert.deepEqual(c.result.effects,[]);
  assert.match(c.caption.textContent,/未下车/);
 }
}
console.log('Apricot 6, both original directions; physical dock positive, after-stop/next-cycle/no-paint/wrong door negatives; synthetic paint only');
