import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {crosstown,lazyCrosstown} from '../site/city2d-crosstown.js';
import {blockKey,streetRow,streetTop,streetInset} from '../site/city2d-grid.js';
import {visibleStreetBusBoarding,roadVehicleFootprint} from '../site/city2d-traffic.js';
import {busSeatScope,confirmedBusResumePhase,armBusClockRetry} from '../site/city2d-bus-continuation.js';
import {rideClockPhase,boardedBusShouldAlight,boardedAlightPoint,persistBoardedRide,readBoardedRide,clearBoardedRide,restoreBoardedRide} from '../site/city2d-bus-ride-resume.js';
const source=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
function section(start,end){const a=source.indexOf(start),b=source.indexOf(end,a+1);assert.ok(a>=0&&b>a);return source.slice(a,b)}
const saveRestore=section('function restorePersistedBusRide(){','const silverCurbWait=');
const routeAccess=section('function cityBusEntry(','function throughCityTrip(');
const advance=section('function continueCityBus(','if(world63OwnerPlay)for(const line of apricotLines)');
const enter=section('function canEnterSilver(','// Android can suspend');
const resumeEvents=section('function refreshBoardedBusClock(){','function updateSilverBus(');
const tick=section('function updateSilverBus(','function matchingBusLine(');
const scope='a'.repeat(64),route='ct329/0|4/1/12',nextRoute='ct329/0|4/1/13',vehicle='ct329/0|4/1/50952';
const before=36687195398.1,after=36687214449.3,following=36687290181.4;
function fixture(){
 const stops=new Map(),net=crosstown({list:[{city:0,number:4,name:'4 路',hub:'银杏路'}]},stops),w={busGroundRevision:()=>0,
  at:(x,y)=>{const i=Math.floor(x/840),j=streetRow(y);return {key:blockKey(i,j),x:i*840,y:streetTop(j),dy:streetInset(j),fourLane:true,
   boxes:[],streetLights:[],streetSection:()=>({half:144})}}};
 return {stops,net,w};
}
function memory(){const m=new Map();return {setItem:(k,v)=>m.set(k,v),getItem:k=>m.get(k)??null,removeItem:k=>m.delete(k)}}
const none=()=>{},absent={owns:()=>false,pendingRoute:()=>false,arrived:()=>null};
function createPage(f,s,phase,wall){
 const {net,w,stops}=f,events={};
 const ctx={Date:{now:()=>ctx.wall},performance:{now:()=>ctx.wall},phase,wall,world:w,world63OwnerPlay:true,
  canvas:{dataset:{}},society:{trafficTime:()=>ctx.phase,visualReturnScope:()=>scope,sessionRejected:()=>false,
   npcWorldTime:()=>ctx.phase*1.5,tradeSnapshot:()=>({associations:{events:[]}}),
   live:()=>true,boardingIssue:()=>null,roadClockPaused:()=>false,refreshResidents:async()=>({me:{},paused:false,visualReturnScope:scope,
    trafficClock:{protocol:'world63-dual-phase-v1',worldMs:Math.floor(ctx.phase*1.5),motionMs:Math.floor(ctx.phase),paused:false,rate:1.5,revision:0}})},
  assemblyBounds:()=>null,busHud:{},busBoard:{},busCancel:{},busCaption:{},autoTrip:null,busWait:null,silverRide:null,
  x:0,y:0,paused:()=>false,car:null,cab:null,cycleRide:null,passage:null,indoor:()=>false,inDetention:()=>false,
  running:false,apricotBus:{key:'other'},silverRightBus:{key:'other'},stampApricotBoarding:()=>null,
  rememberStreetView:none,transitGuide:null,closeNavDialogs:none,stop:none,clearInput:none,setWaypoint:none,closePerspective:none,tell:none,
  document:{hidden:false,addEventListener:(k,fn)=>{events[k]=fn}},addEventListener:(k,fn)=>{events[k]=fn},
  clearTimeout:none,setTimeout:()=>1,resumeMainFrame:none,
  cross:lazyCrosstown({list:[{city:0,number:4,name:'4 路',hub:'银杏路'}]},new Map()),
  silverTraffic:(k,p=ctx.phase)=>ctx.cross.at(w,p,k),oldBusBook:net.book,
  transportStops:stops,silverService:{localState:()=> 'operating'},
  previousApricot:absent,apricotLocal:absent,retiredApricot:absent,qingheBus:absent,regionalBus:absent,campusFederalValidation:absent,xuelinValidation:absent,
  civicFeeder:{key:'civic-other'},busNumber:()=> '4 路',busCompanion:()=>'',npcStreetMobility:[],
  renderedBuses:new Map(),walkable:()=>true,roadBodies:[],arrivedAtTransitPlatform:stop=>{const p=net.point(stop);return ctx.x===p.x&&ctx.y===p.y},
  visibleStreetBusBoarding,busSeatScope,confirmedBusResumePhase,armBusClockRetry,rideClockPhase,boardedBusShouldAlight,boardedAlightPoint,
  persistBoardedRide,readBoardedRide,clearBoardedRide,restoreBoardedRide,sessionStorage:s,updateStationPrompt:none};
 runInNewContext(routeAccess+saveRestore+advance+enter+resumeEvents+tick,ctx);
 return {ctx,events,call:code=>runInNewContext(code,ctx)};
}
function board(f,s,through=true){
 const {net,w,stops}=f,b=net.at(w,before,route),boarding=before-b.legElapsed+1000,leg=net.service(route),bus=net.at(w,boarding,route);
 const page=createPage(f,s,boarding,1000);
 const p=net.point(stops.get(leg.from));
 Object.assign(page.ctx,{busWait:{route,from:leg.from,to:leg.to,line:{...leg.line,...(through?{throughTo:net.service(nextRoute).to}:{})}},x:p.x,y:p.y,roadBodies:[{...roadVehicleFootprint(bus),kind:'bus',route}]});
 page.ctx.renderedBuses.set(route,bus);
 assert.equal(page.call('enterSilverBus()'),true);
 page.ctx.phase=before;page.ctx.wall+=before-boarding;
 // Directly tick the same verified clock to reproduce the in-motion report.
 page.call('updateSilverBus(phase)');
 assert.equal(page.ctx.canvas.dataset.busVehicle,vehicle);
 assert.equal(readBoardedRide(s,scope).vehicleId,vehicle);
 return page;
}
test('R450 measured positions match same timetable instance before reload, after reload and one later leg',()=>{
 const {net,w}=fixture();
 for(const [t,k,x,y] of [[before,route,7845679,8368876],[after,route,7849680,8368876],[following,nextRoute,7861384,8368876]]){
  const b=net.at(w,t,k);assert.equal(b.vehicleId,vehicle);assert.deepEqual([Math.round(b.x),Math.round(b.y)],[x,y])
 }
});
test('real boarding gate, pagehide, cold restore, confirmed clock and later route segment keep the actual vehicle ID',async()=>{
 const f=fixture(),s=memory(),p=board(f,s);
 p.events.pagehide();
 const q=createPage(f,s,after,p.ctx.wall+after-before);
 q.call('restorePersistedBusRide()');
 assert.equal(q.ctx.canvas.dataset.busVehicle,undefined,'unconfirmed cold restore must not display a route as vehicle');
 await new Promise(resolve=>setImmediate(resolve));
 assert.equal(q.ctx.canvas.dataset.busVehicle,vehicle);assert.equal(q.ctx.canvas.dataset.busRoute,route);
 assert.deepEqual([q.ctx.canvas.dataset.x,q.ctx.canvas.dataset.y],[7849680,8368876]);
 q.ctx.document.hidden=true;q.events.visibilitychange();
 q.ctx.phase=following;q.ctx.wall+=following-after;q.ctx.document.hidden=false;q.events.visibilitychange();
 await new Promise(resolve=>setImmediate(resolve));
 assert.equal(q.ctx.canvas.dataset.busVehicle,vehicle);assert.equal(q.ctx.canvas.dataset.busRoute,nextRoute);
 assert.deepEqual([q.ctx.canvas.dataset.x,q.ctx.canvas.dataset.y],[7861384,8368876]);
 q.events.pagehide();
 const saved=readBoardedRide(s,scope);
 assert.equal(saved.key,nextRoute);assert.equal(saved.vehicleId,vehicle);assert.equal(saved.cycle,50952);
 const r=createPage(f,s,following+1000,q.ctx.wall+1000);r.call('restorePersistedBusRide()');
 await new Promise(resolve=>setImmediate(resolve));
 assert.equal(r.ctx.canvas.dataset.busVehicle,vehicle);assert.equal(r.ctx.canvas.dataset.busRoute,nextRoute);
});
test('pre-patch manual save with no vehicle or cycle restores only the exact original arrival stamp',async()=>{
 const f=fixture(),s=memory(),p=board(f,s,false);
 const old=readBoardedRide(s,scope);delete old.vehicleId;delete old.cycle;
 s.setItem('xile.world63.bus-ride.v1:'+scope,JSON.stringify(old));
 const q=createPage(f,s,after,p.ctx.wall+after-before);q.call('restorePersistedBusRide()');
 await new Promise(resolve=>setImmediate(resolve));
 assert.equal(q.ctx.canvas.dataset.busVehicle,vehicle);assert.equal(q.ctx.canvas.dataset.busRoute,route);
 const saved=readBoardedRide(s,scope);assert.equal(saved.vehicleId,vehicle);assert.equal(saved.cycle,50952);
 assert.equal(f.net.rideAt(f.w,after+720000,saved),null,'later bus on same segment is not this passenger vehicle');
 assert.equal(f.net.at(f.w,after+720000,route).vehicleId,'ct329/0|4/1/50953');
 assert.ok(f.net.arrived(f.w,after+720000,saved),'the original valid arrival may still be resolved, not a later vehicle');
 assert.equal(f.net.rideIdentity(f.w,{...saved,serviceRevision:1},[]).vehicleId,vehicle,'global counter mismatch may be revalidated only against same full physical segment');
 for(const wrong of [{vehicleId:route},{vehicleId:'ct329/0|4/1/50953'},{cycle:50953},{arrivalPhase:saved.arrivalPhase+1000},{line:{...saved.line,throughVehicle:'other'}}]){
  const ride={...saved,...wrong};
  assert.equal(f.net.rideIdentity(f.w,ride),null);assert.equal(f.net.rideAt(f.w,after,ride),null);
  assert.equal(f.net.arrived(f.w,after+720000,ride),null);
  s.setItem('xile.world63.bus-ride.v1:'+scope,JSON.stringify(ride));
  const r=createPage(f,s,after,q.ctx.wall);r.call('restorePersistedBusRide()');
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(r.ctx.canvas.dataset.busVehicle,undefined);
  assert.match(r.ctx.busCaption.textContent,/无法核验/);
 }
});

test('same-document tick consumes changing event snapshot, keeps the original seat and recovers without substitution',()=>{
 const f=fixture(),s=memory(),p=board(f,s,false),ride=readBoardedRide(s,scope);
 const a=f.net.point(f.stops.get(ride.from)),b=f.net.point(f.stops.get(ride.to)),
  midpoint=(a.x+b.x)/2,closure={l:midpoint-40,r:midpoint+40,t:a.y-130,b:a.y-20};
 let events=[{bounds:closure}];
 p.ctx.society.tradeSnapshot=()=>({associations:{events}});
 p.ctx.assemblyBounds=e=>e.bounds;
 const tick=()=>{p.ctx.wall+=100;p.ctx.phase+=100;p.call('updateSilverBus(phase)')};
 tick();
 assert.equal(p.ctx.canvas.dataset.busVehicle,undefined);
 assert.equal(p.ctx.silverRide.groundBlocked,true);
 assert.equal(p.ctx.silverRide.vehicleId,vehicle);
 assert.equal(readBoardedRide(s,scope).vehicleId,vehicle);
 assert.equal(readBoardedRide(s,scope).arrivalPhase,ride.arrivalPhase);
 assert.match(p.ctx.busCaption.textContent,/无法核验/);
 events=undefined;tick();
 assert.equal(p.ctx.canvas.dataset.busVehicle,undefined,'missing initial event snapshot must wait, not change vehicles');
 events=[];tick();
 assert.equal(p.ctx.silverRide.groundBlocked,false);
 assert.equal(p.ctx.canvas.dataset.busVehicle,vehicle);
 assert.equal(p.ctx.canvas.dataset.busRoute,route);
 assert.equal(readBoardedRide(s,scope).arrivalPhase,ride.arrivalPhase);
});
