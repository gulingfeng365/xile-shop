import assert from 'node:assert/strict';import fs from 'node:fs';import vm from 'node:vm';
import test from 'node:test';
import {setImmediate as flush} from 'node:timers/promises';
import {region,simulate,column,row} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {streetStops,blocker} from '../site/city2d-geometry.js';
import {compileApricotBus,apricotBusAt,apricotBusNextArrival,apricotBus} from '../site/city2d-physical-bus.js';
import {createTrafficClock} from '../site/city2d-traffic-clock.js';
import {roadVehicleFootprint,visibleStreetBusBoarding,streetBusStandingPoint} from '../site/city2d-traffic.js';
import {stampApricotBoarding,busSeatScope,createBusWaitingWake} from '../site/city2d-bus-continuation.js';
const source=fs.readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
const slice=(a,b)=>{
 const start=source.indexOf('function '+a+'('),end=source.indexOf(b,start);
 assert.ok(start>=0&&end>start,'Missing '+a+' source section');
 return source.slice(start,end)
};
const fn=slice('arrivedAtTransitPlatform','const journeyHud=')+slice('canEnterSilver','// Android can suspend this document')+slice('invalidateWaitingBus','if(world63OwnerPlay){')+
 slice('refreshWaitingBusClock','function updateSilverBus(')+slice('updateSilverBus','function matchingBusLine(');
const national=process.env.CITY_NATIONAL==='1',scope='f'.repeat(64),before=8500;
let world,route,parked,boarding;
function actualRoute(){
 if(route)return;
 world=region(simulate(0));world.at(...streetStops.home.slice(0,2)).stops=streetStops;expand(world,0,()=>{});
 route=compileApricotBus(world);assert.ok(route);
 parked=apricotBusAt(before,route);boarding=streetBusStandingPoint(parked);assert.ok(boarding);
}
const moment=(raw,phase)=>({protocol:'world63-dual-phase-v1',rate:1.5,paused:false,revision:30,motionMs:phase,worldMs:1800000000000+raw});
const walkable=(x,y)=>!blocker('street',x,y,world,true),empty={arrived:()=>null,nextArrival:()=>null};
function scene(){
 actualRoute();
 const clock=createTrafficClock(),plan={};assert.ok(clock.observe(moment(0,before),1000));
 const trip={state:'wait',leg:plan};
 const ctx={
  world,document:{hidden:true},silverRide:null,autoTrip:trip,
  busWait:{route:apricotBus.key,from:parked.atStop,to:parked.nextStop,line:{label:apricotBus.name},planned:plan,scope,wake:createBusWaitingWake(scope)},
  renderedBuses:new Map([[apricotBus.key,parked]]),society:null,phaseNow:1000,
  apricotBus,apricotBusNextArrival,stampApricotBoarding,busSeatScope,silverRightBus:{key:'other-right'},silverLine:{route:'other-route'},
  civicFeeder:{key:'other'},apricotLocal:empty,qingheBus:empty,campusFederalValidation:empty,xuelinValidation:empty,regionalBus:empty,
  canvas:{dataset:{}},busHud:{},busCancel:{},busBoard:{},busCaption:{},federalBoardPrompt:{},federalHere:()=>null,
  lastPaint:'before wake',resumes:0,resumeMainFrame:()=>{ctx.resumes++},visualTrips:0,rememberStreetView:()=>{ctx.visualTrips++},tell:()=>{},stop:()=>{},clearInput:()=>{},setWaypoint:()=>{},closePerspective:()=>{},
  world63OwnerPlay:true,transportStops:new Map([[parked.atStop,{name:parked.atStop}]]),
  getApricotRoute:()=>route,silverTraffic:(key,p=clock.phase(ctx.phaseNow))=>apricotBusAt(p,route),
  transitPlatformPoint:s=>s?.name===parked.atStop?boarding:null,visibleStreetBusBoarding,
  walkable,roadBodies:[{...roadVehicleFootprint(parked),kind:'bus',level:'surface',route:parked.route}],
  x:boarding.x,y:boarding.y,pocketModalOpen:()=>false,$:()=>null,column,row,
  paused:()=>false,inDetention:()=>false,indoor:()=>false,car:null,cab:null,cycleRide:null,passage:null,bridgeRide:null,transitGuide:{cancel:()=>{}}
 };
 const requests=[];
 ctx.performance={now:()=>ctx.phaseNow};
 ctx.society={trafficTime:()=>clock.phase(ctx.phaseNow),visualReturnScope:()=>scope,sessionRejected:()=>false,boardingIssue:()=>'',live:()=>true,
  tradeSnapshot:()=>ctx.lastReply,refreshResidents:options=>new Promise(resolve=>{assert.equal(options.fresh,true);requests.push(resolve)})};
 ctx.reply=(phase,worldDelta)=>{
  assert.ok(clock.observe(moment(worldDelta,phase),ctx.phaseNow));
  const response={me:{},visualReturnScope:scope,trafficClock:moment(worldDelta,phase),paused:false};
  ctx.lastReply=response;requests.shift()(response);
 };
 vm.runInNewContext(fn,ctx);
 return {ctx,clock,trip,requests}
}

test('sleep through Apricot 6 departure: stale old dock cannot become a seat; next actual visible cycle may board',{skip:!national},async()=>{
 const {ctx,trip,requests}=scene();
 ctx.invalidateWaitingBus();
 ctx.updateSilverBus();assert.equal(ctx.silverRide,null);assert.equal(requests.length,0);
 ctx.phaseNow=1050;ctx.document.hidden=false;ctx.invalidateWaitingBus();
 ctx.renderedBuses.set(parked.route,parked); // a stale draw while the network response is still pending
 ctx.updateSilverBus();assert.equal(ctx.society.trafficTime(),8550);
 assert.equal(ctx.silverRide,null);assert.equal(requests.length,1);assert.equal(trip.state,'wait');
 ctx.updateSilverBus();assert.equal(requests.length,1);
 ctx.reply(10000,2250);await flush();
 assert.equal(ctx.renderedBuses.size,0);assert.equal(ctx.busWait.wake.held(),false);
 ctx.updateSilverBus();assert.equal(ctx.silverRide,null);assert.equal(trip.state,'wait');
 assert.deepEqual([ctx.x,ctx.y],[boarding.x,boarding.y]);
 const next=Math.floor(route.cycleMs)+100;ctx.phaseNow+=next-10000;
 ctx.updateSilverBus();assert.equal(ctx.silverRide,null);
 ctx.renderedBuses.set(parked.route,apricotBusAt(next,route));ctx.updateSilverBus();
 assert.equal(trip.state,'ride');assert.equal(ctx.silverRide.apricotStamp.cycle,1);
 assert.equal(ctx.visualTrips,1);
});
test('resume in the same genuine dock window needs only a current packet and fresh draw, not a whole extra cycle',{skip:!national},async()=>{
 const {ctx,trip}=scene();
 ctx.invalidateWaitingBus();ctx.document.hidden=false;ctx.phaseNow=1030;ctx.invalidateWaitingBus();ctx.updateSilverBus();
 ctx.renderedBuses.set(parked.route,parked);
 ctx.reply(8600,150);await flush();
 assert.equal(ctx.renderedBuses.size,0);ctx.updateSilverBus();assert.equal(trip.state,'wait');
 ctx.renderedBuses.set(parked.route,apricotBusAt(8600,route));ctx.updateSilverBus();
 assert.equal(trip.state,'ride');assert.equal(ctx.silverRide.apricotStamp.cycle,0);assert.equal(ctx.visualTrips,1);
});
test('a second background cycle or changed scope prevents stale read reuse; retry is bounded',()=>{
 const wake=createBusWaitingWake(scope);
 const frame={sample:{me:{},visualReturnScope:scope,paused:false,trafficClock:moment(150,8600)},scope,phase:8600};
 wake.invalidate();const first=wake.begin(0);
 assert.equal(wake.begin(1),null);wake.invalidate();const second=wake.begin(20);
 assert.equal(wake.accept(first,frame),false);wake.finish(first,32);
 assert.equal(wake.accept(second,{...frame,scope:'a'.repeat(64)}),false);
 assert.equal(wake.accept(second,{...frame,phase:9100}),false);
 assert.equal(wake.accept(second,{...frame,sample:{...frame.sample,paused:true}}),false);
 wake.finish(second,30);
 assert.equal(wake.begin(1529),null);
 const third=wake.begin(1530);
 assert.equal(wake.accept(third,frame),true);
 assert.equal(wake.held(),false);
});
