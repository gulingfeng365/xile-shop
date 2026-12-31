import assert from 'node:assert/strict';
import test from 'node:test';
import {simulate,region} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {compilePhysicalBus} from '../site/city2d-physical-bus.js';
import {transferSpec,transferTable} from '../site/city2d-apricot-transfer.js';
import {civicFeeder,civicFeederAt,civicFeederRideProof} from '../site/city2d-apricot-civic-bus.js';
import * as saved from '../site/city2d-bus-ride-resume.js';
import * as clocks from '../site/city2d-bus-continuation.js';
import * as progress from '../site/city2d-auto-nav-progress.js';
import {streetBusStandingPoint,visibleStreetBusBoarding,roadVehicleFootprint,occupiedLanding} from '../site/city2d-traffic.js';
import {blocker} from '../site/city2d-geometry.js';
const world=expand(region(simulate(0)),0,()=>{});
const route=compilePhysicalBus(world,transferSpec),table=transferTable(route);
assert.ok(table);
const scope='a'.repeat(64),other='b'.repeat(64),dry=(x,y)=>!blocker('street',x,y,world,true);
const ctor=new Function('e','with(e){'+globalThis.hostCode+';return {enterSilverBus,canEnterSilver,updateSilverBus,refreshBoardedBusClock,pumpAutoNavBackground,syncAutoNavBackground}}');
const make=(origin,old=false)=>{
 const cycle=5,depart=cycle*table.period-table.offset+table.hold+(origin?9000+route.legs[0].travel:0);
 const board=depart+1000,bus=civicFeederAt(board,table),from=route.stations[origin],to=route.stations[1-origin],access={standing:streetBusStandingPoint(bus)};
 assert.ok(access.standing);assert.ok(dry(access.standing.x,access.standing.y));
 const mem=new Map(),storage={setItem:(k,v)=>mem.set(k,v),getItem:k=>mem.get(k),removeItem:k=>mem.delete(k)};
 const handlers=[],stop=()=>{},no=()=>false,empty={owns:no,pendingRoute:no,arrived:()=>null},leg={from:from.name,to:to.name,line:{route:route.key,mode:'公交',label:'接驳'}},trip={scope,state:'wait',index:0,legs:[leg],leg,destination:{x:to.footX,y:to.footY,name:to.name}};
 const e={...saved,...clocks,...progress,visibleStreetBusBoarding,occupiedLanding,
 world,world63OwnerPlay:true,civicFeeder,civicFeederRideProof,civicValidation:{compiled:()=>e.table},table,phase:board,wall:100000,now:100000,role:scope,
 document:{hidden:false,addEventListener:(n,f)=>{if(n==='visibilitychange')handlers.push(f)}},addEventListener:stop,
 performance:{now:()=>e.now},Date:{now:()=>e.wall},setInterval:()=>1,clearInterval:stop,setTimeout:()=>2,clearTimeout:stop,last:0,
 society:{trafficTime:()=>e.phase,visualReturnScope:()=>e.role,sessionRejected:no,visualReturnPending:no,live:()=>true,boardingIssue:no,roadClockPaused:no,
 refreshResidents:async()=>({visualReturnScope:e.role,me:{},paused:false,trafficClock:{worldMs:Math.round(e.phase*50),paused:false,rate:50,protocol:'world63-dual-phase-v1',motionMs:Math.floor(e.phase),revision:1}}),
 npcWorldTime:()=>1,tradeSnapshot:()=>({associations:{events:[]}})},
 silverTraffic:(key,p=e.phase)=>e.overrideBus??civicFeederAt(p,e.table),mapEntryPainted:true,visualScope:scope,visualReturn:{locked:no},ruralTerrain:null,
 autoNavKeepsMoving:()=>!!e.autoTrip||!!e.silverRide,footRoutePaused:no,car:null,cab:null,cycleRide:null,passage:null,roadTrip:null,coastService:null,waypoint:null,
 paused:no,indoor:no,inDetention:no,arrivedAtTransitPlatform:()=>true,routeStop:n=>route.stations.find(s=>s.name===n),transitPlatformPoint:p=>({x:p.footX,y:p.footY}),
 walkable:dry,roadBodies:[{...roadVehicleFootprint(bus),kind:'bus',route:bus.route}],renderedBuses:new Map([[bus.route,bus]]),x:access.standing.x,y:access.standing.y,
 busWait:{...leg,route:route.key,planned:leg},silverRide:null,autoTrip:trip,canvas:{dataset:{}},sessionStorage:storage,transitGuide:{cancel:stop,tick:stop},running:false,
 cross:null,apricotLocal:empty,previousApricot:empty,retiredApricot:empty,qingheBus:empty,regionalBus:empty,campusFederalValidation:empty,xuelinValidation:empty,
 apricotBus:{key:'other'},silverRightBus:{key:'other'},updateStationPrompt:stop,busCancel:{},busBoard:{},busHud:{},busCaption:{textContent:''},
 tell:v=>e.notice=v,rememberStreetView:stop,resumeMainFrame:stop,closeNavDialogs:stop,stop,clearInput:stop,setWaypoint:stop,closePerspective:stop,
 busNumber:()=> '接驳',busCompanion:()=>'',npcStreetMobility:{},destinations:stop,refresh:stop,setFootRunning:stop,update:()=>{throw Error('walking while seated')},
 updateAutoTrip:stop,updateMetro2:stop,stationWaitText:()=>'',pocketModalOpen:no,$:{},metresFor:()=>0,destinationDistanceLabel:()=>''};
 const host=ctor(e);
 const advance=p=>{e.wall+=p-e.phase;e.now+=p-e.phase;e.phase=p;};
 const vis=async hidden=>{e.document.hidden=hidden;for(const h of handlers)h();await Promise.resolve();await Promise.resolve();await Promise.resolve()};
 if(old){const ride={scope,key:route.key,from:from.name,to:to.name,line:leg.line,arrivalPhase:bus.arrivalPhase,lastPhase:board,wallAt:e.wall};assert(saved.persistBoardedRide(storage,scope,ride,trip));e.silverRide=saved.restoreBoardedRide(saved.readBoardedRide(storage,scope),scope);e.busWait=null;e.autoTrip.state='ride';e.silverRide.waitingClock=false}
 return {host,e,bus,cycle,board,from,to,advance,vis,storage,mem};
};
test('combined R838 exact host + real civic feeder door, hidden same ride, signed clock resume, original curb once',async()=>{
 for(const origin of [0,1]){
  const f=make(origin),{host,e,bus,cycle,board,to,advance,vis,storage,mem}=f;
  assert(host.canEnterSilver(bus),'actual R838 street gate should accept clear right-side curb');
  e.document.hidden=true;assert(!host.canEnterSilver(bus),'hidden old painted door cannot board');e.document.hidden=false;
  assert(host.enterSilverBus());const ride=e.silverRide;assert.equal(ride.cycle,cycle);assert.equal(ride.boardedPhase,board);assert.equal(e.autoTrip.state,'ride');assert.equal(mem.size,1);
  const first=JSON.stringify(saved.readBoardedRide(storage,scope));await vis(true);assert.equal(e.renderedBuses.size,0);
  advance(ride.arrivalPhase-5000);host.pumpAutoNavBackground();assert.equal(e.silverRide,ride);assert.equal(e.autoTrip.index,0);
  await vis(false);assert.equal(e.silverRide,ride);assert.equal(ride.cycle,cycle);assert.equal(e.autoTrip.index,0);
  // A later live bus can never be an accepted replacement before original arrival.
  e.overrideBus={...civicFeederAt(e.phase,table),cycle:cycle+1};host.updateSilverBus(e.phase);assert.equal(e.silverRide,ride);
  e.overrideBus=null;await vis(true);advance(Math.ceil(ride.arrivalPhase)+1000);e.roadBodies=[];await vis(false);
  assert.equal(e.silverRide,null);assert.equal(e.autoTrip.index,1);assert.equal(e.autoTrip.state,'resume-connector');assert.equal(e.x,to.footX);assert.equal(e.y,to.footY);assert.equal(mem.size,0);
  host.updateSilverBus();assert.equal(e.autoTrip.index,1);assert.equal(mem.size,0);
 }
});
test('combined source refuses changed role, absent timetable and wrong original cycle while allowing valid legacy original',async()=>{
 for(const origin of [0,1]){
  const f=make(origin,true),{host,e,cycle,advance,vis,to,mem}=f;const ride=e.silverRide;
  await vis(true);advance(Math.ceil(ride.arrivalPhase)+table.period+1000);e.table=null;await vis(false);
  assert.equal(e.silverRide,ride);assert.equal(e.autoTrip.index,0);assert.ok(ride.groundBlocked);
  e.table=table;ride.cycle=cycle+1;host.updateSilverBus(e.phase);assert.equal(e.silverRide,ride);
  ride.cycle=null;e.roadBodies=[];host.updateSilverBus(e.phase);assert.equal(e.silverRide,null);assert.equal(e.autoTrip.index,1);assert.equal(e.x,to.footX);assert.equal(e.y,to.footY);assert.equal(mem.size,0);
  const r=make(origin,true);await r.vis(true);r.advance(Math.ceil(r.e.silverRide.arrivalPhase)+1000);r.e.role=other;await r.vis(false);assert.ok(r.e.silverRide);assert.equal(r.e.autoTrip.index,0);assert.ok(r.e.silverRide.scopeChanged);
 }
});
