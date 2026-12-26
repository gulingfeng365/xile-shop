import {test} from 'node:test';
import assert from 'node:assert/strict';
import {region,simulate} from '../site/city2d-region.js';
import {streetStops,blocker} from '../site/city2d-geometry.js';
import {expand} from '../site/city2d-roam.js';
import {compilePhysicalBus} from '../site/city2d-physical-bus.js';
import {federalAvenueBus} from '../site/city2d-federal-bus.js';
import {campusFederalBus as spec,campusFederalWalkLimit} from '../site/city2d-campus-federal-bus.js';
import {stationaryRoadOverlap} from '../site/city2d-traffic.js';
import {transitSize} from '../site/city2d-vehicles.js';
import {findFootPath} from '../site/city2d-journey-guide.js';
import {interlinedCityBus} from '../site/city2d-interlined-bus.js';
import {longWalkingConnection,planVerifiedPublicTrip,verifyBusConnector,walkingConnectionDistance} from '../site/city2d-traffic-clock.js';
assert.equal(process.env.CITY_NATIONAL,'1');
const world=region(simulate(0));world.at(...streetStops.home.slice(0,2)).stops=streetStops;expand(world,0,()=>{});
const route=compilePhysicalBus(world,spec),federal=compilePhysicalBus(world,federalAvenueBus);
const foot=p=>[p.footX,p.footY];
test('both long bus sections physically compile and join walking from the old University curb to the mapped palace entrance',()=>{
 assert.ok(route);assert.ok(federal);
 assert.ok(route.legs.every(l=>l.length>=47000&&l.length<59000&&l.poses.length>5000));
 assert.ok(route.stations.every(p=>Math.hypot(p.footX-p.doorX,p.footY-p.doorY)<44));
 const [campus,north]=route.stations;
 const configs={width:world.w,maxNodes:70000,passable:(u,v)=>!blocker('street',u,v,world,true)};
 for(const [i,a,b] of [[0,[7844220,8347161],foot(campus)],[1,foot(north),[7890300,8343720]]]){
  for(const [from,to] of [[a,b],[b,a]]){
   const path=findFootPath(from,to,configs);
   assert.ok(path.length>20&&path.length<500);
   assert.ok(Math.hypot(path.at(-1)[0]-to[0],path.at(-1)[1]-to[1])<16);
   assert.ok(path.every(([x,y])=>configs.passable(x,y)),String(i))
  }
 }
});
test('full-size swept routes give both existing lines their own space regardless of shared departure phase',()=>{
 assert.ok(route&&federal);
 const model=transitSize['公交'],make=p=>({x:p.x,y:p.y,c:Math.cos(p.angle),s:Math.sin(p.angle),halfLength:model[0]/2+10,halfWidth:model[1]/2+10});
 const a=route.legs.flatMap(l=>l.poses),b=federal.legs.flatMap(l=>l.poses).filter(p=>p.x<7891000).map(make);
 // Silver bus never has its centre farther east than its existing University sign.
 assert.ok(a.every(p=>p.x-model[0]/2-10>7844220+model[0]/2+10));
 for(const p of a)if(p.x>7889350)for(const q of b)
  if(Math.abs(p.x-q.x)<300&&Math.abs(p.y-q.y)<300)assert.equal(stationaryRoadOverlap(make(p),q),false)
});
test('near either physical stop the shared adapter remains hidden until it validates; both directions and scheduled arrival are real',()=>{
 const adapter=interlinedCityBus({specs:[spec],vehicleId:spec.key+':vehicle'});
 const p=route.stations[0];
 assert.deepEqual(adapter.services(world),[]);
 for(let n=0;n<2000&&!adapter.services(world).length;n++)adapter.pump(world,{x:p.footX,y:p.footY});
 assert.deepEqual(adapter.services(world).map(l=>[l.from,l.to]),[spec.stops.map(s=>s.name),spec.stops.map(s=>s.name).reverse()]);
 const a=adapter.at(world,0,spec.key);
 assert.equal(a.atStop,'大学路东站');
 assert.equal(a.vehicleId,spec.key+':vehicle');
 const ride={key:spec.key,to:a.nextStop,arrivalPhase:a.arrivalPhase,serviceRevision:a.groundRevision};
 assert.equal(adapter.arrived(world,a.arrivalPhase-1,ride),null);
 assert.deepEqual(adapter.arrived(world,a.arrivalPhase+50000,ride),{x:route.stations[1].footX,y:route.stations[1].footY});
});

test('destination search from the public University sign offers the proved ride with a real final walk to the Palace',()=>{
 const [a,b]=route.stations,names=[a.name,b.name],line={route:spec.key,mode:'公交',path:names};
 const stops=new Map(route.stations.map(p=>[p.name,{x:p.footX,y:p.footY}]));
 const old={x:7844220,y:8347161},palace={name:'总统府',x:7890300,y:8343720};
 const mode=new Set(['公交']), walkable=(x,y)=>!blocker('street',x,y,world,true);
 const cfg={width:world.w,walkable};
 const walk=(a,b)=>walkingConnectionDistance(a,b,cfg);
 const long=(a,b)=>{let budget=260000;return longWalkingConnection(a,b,{...cfg,spend:()=>budget-->0})};
 const two=names.map((from,i)=>({from,to:names[1-i],line}));
 const opts={floorPoint:n=>stops.get(n),verifiedWalking:walk,verifiedLongWalking:long,modes:mode,stopWalkLimit:campusFederalWalkLimit};
 assert.ok(walk(old,stops.get(a.name))>750);
 const plan=planVerifiedPublicTrip({...opts,from:old,destination:palace,services:two});
 assert.equal(plan.kind,'bus');assert.equal(plan.line.route,spec.key);assert.equal(plan.to,b.name);assert.equal(plan.longEgress,true);
 const last=verifyBusConnector(null,stops.get(b.name),palace,{floorPoint:opts.floorPoint,walk,verifiedLongWalking:long});
 assert.deepEqual({x:last.x,y:last.y,name:last.name},palace);
 assert.ok(last.walkingProof.distance>=2000&&last.walkingProof.distance<4000);
 const rev=planVerifiedPublicTrip({...opts,from:palace,destination:old,services:two});
 assert.equal(rev.kind,'bus');assert.equal(rev.from,b.name);assert.equal(rev.to,a.name);
 assert.equal(campusFederalWalkLimit('银杏路',750),750);
});

import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {regionalCityBuses} from '../site/city2d-regional-bus.js';

test('return queue waits for its own campus bus while Federal 1 already operates nearby',()=>{
 const {footX:x,footY:y}=route.stations[1];
 const regionalBus=regionalCityBuses({specs:[federalAvenueBus]});
 const campusFederalValidation=regionalCityBuses({specs:[spec]});
 const pump=adapter=>{
  for(let i=0;i<2000&&adapter.state(world,x,y)==='validating';i++)adapter.pump(world,{x,y});
  assert.equal(adapter.state(world,x,y),'operating');
 };
 pump(regionalBus);
 assert.equal(campusFederalValidation.state(world,x,y),'validating');
 const js=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
 const service=js.slice(js.indexOf('function matchingBusLine('),js.indexOf('let autoTrip=null;'));
 const tick=js.slice(js.indexOf('function needsCurbApproach('),js.indexOf('const tripApproval=document'));
 const empty={pendingRoute:()=>false,owns:()=>false,state:()=> 'out-of-area',services:()=>[],relevant:()=>false};
 const leg={from:spec.stops[1].name,to:spec.stops[0].name,line:{mode:'公交',name:spec.name,route:spec.key}};
 const ctx={busNumber:l=>l.name,busCaption:{},cross:null,world,x,y,federalAvenueBus,transitPlatformPoint:()=>({x,y}),regionalBus,campusFederalValidation,campusFederalBus:spec,world63OwnerPlay:true,
  apricotLocal:empty,qingheBus:empty,apricotSix:empty,silverRightSurvey:empty,xuelinValidation:empty,
  civicValidation:{compiled:()=>null,settled:()=>true},silverBusStops:[],apricotLine:{},civicLine:{},civicFeeder:{},
  autoTrip:{state:'verify-wait',scope:'role',leg},canvas:{dataset:{}},walkingSheetOpen:()=>false,
  society:{sessionRejected:()=>false,visualReturnScope:()=> 'role',live:()=>true,roadClockPaused:()=>false},
  document:{hidden:false},canPlanAtFeet:()=>true,cancelAutoTrip:()=>{ctx.autoTrip=null},tell:()=>{},
  silverRide:null,transportStops:new Map([[leg.from,spec.stops[1]]]),arrivedAtTransitPlatform:p=>p===spec.stops[1],
  busLastWalk:{},busHud:{},updateSilverBus:()=>{},busWait:null};
 const run=()=>runInNewContext('{' + service+tick+';updateAutoTrip()}',ctx);
 run();
 assert.equal(ctx.autoTrip?.state,'verify-wait');
 assert.equal(ctx.busWait,null);
 pump(campusFederalValidation);
 run();
 assert.equal(ctx.autoTrip.state,'wait');
 assert.equal(ctx.busWait.route,spec.key);
 assert.equal(ctx.busWait.to,leg.to);
});

import {compiledPhysicalBusAt} from '../site/city2d-physical-bus.js';
import {vehiclePersonOverlap,knockbackPerson} from '../site/city2d-vehicle-impact.js';
import {roadVehicleFootprint} from '../site/city2d-traffic.js';
import {pedestrianRoadPlace} from '../site/city2d-streets.js';
const js=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
function decide(spec,p,x,y){
 const start=js.indexOf(" if(autoTrip.state==='approach'){"),end=js.indexOf("}else if(autoTrip.state==='last')",start);
 assert.ok(start>0&&end>start);
 return new Function('campusFederalBus','federalAvenueBus','spec','p','x','y',`
 const blockedFootApproach=false,cross=null,apricotLocal={},autoTrip={state:'approach',leg:{from:p.name,line:{route:spec.key}}},transportStops=new Map([[p.name,p]]),
  transitPlatformPoint=()=>({x:p.footX,y:p.footY}),arrivedAtTransitPlatform=()=>Math.hypot(x-p.footX,y-p.footY)<29,
  silverService={wait:()=>true},transitGuide={cancel(){}},tell=()=>{};
 ${js.slice(js.indexOf('function needsCurbApproach('),js.indexOf('function updateAutoTrip('))}
 ${js.slice(start,end)}}
 return autoTrip.state;`)(campusRoute,federalAvenueBus,spec,p,x,y);
}
const campusRoute=spec;
for(const [service,line] of [[spec,route],[federalAvenueBus,federal]])for(const p of line.stations){
 test(p.name+' continues to its surveyed waiting point before releasing the walking guide',()=>{
  assert.equal(decide(service,p,p.footX,p.footY),'wait');
  for(const [dx,dy] of [[-25,8],[0,15],[14,0],[0,-9]])
   assert.equal(decide(service,p,p.footX+dx,p.footY+dy),'approach');
 });
}
test('an early Northwest wait can be pushed out of range by the actual inbound bus',()=>{
 const p=route.stations[1],person={x:p.footX-26,y:p.footY+8};
 const gap=q=>Math.hypot(q.x-p.footX,q.y-p.footY);
 assert.ok(gap(person)<29);
 assert.equal(pedestrianRoadPlace(world.at(person.x,person.y),person.x,person.y),'road');
 let displaced=false;
 for(let ms=1800;ms>0;ms-=16){
  const t=9000+route.legs[0].travel-ms,bus=compiledPhysicalBusAt(t,route),prior=compiledPhysicalBusAt(t-16,route);
  const body=roadVehicleFootprint(bus),speed=Math.hypot(bus.x-prior.x,bus.y-prior.y)/.016;
  assert.ok(!vehiclePersonOverlap(body,{x:p.footX,y:p.footY}));
  if(speed>28&&vehiclePersonOverlap(body,person)){
   const pushed=knockbackPerson(body,person,{speed,walkable:(u,v)=>!blocker('street',u,v,world,true)});
   displaced=gap(pushed)>=29;
   break;
  }
 }
 assert.ok(displaced);
});

import {visibleStreetBusBoarding} from '../site/city2d-traffic.js';
const stopTime=route.legs[0].travel+9001;
const waitingBus=compiledPhysicalBusAt(stopTime,route);
function streetOffer({bus=waitingBus,wait=null,block=false,paused=false}={}){
 const x=waitingBus.footX,y=waitingBus.footY;
 const roadBodies=[{...roadVehicleFootprint(waitingBus),kind:'bus',route:waitingBus.route}];
 if(block)roadBodies.push({x,y:y+14,c:1,s:0,halfLength:28,halfWidth:18,kind:'car'});
 const env={x,y,renderedBuses:new Map([[bus.route,bus]]),silverTraffic:()=>waitingBus,roadBodies,
  visibleStreetBusBoarding,walkable:(u,v)=>!blocker('street',u,v,world,true),document:{hidden:false},
  autoTrip:wait?{state:'wait'}:null,busWait:wait,silverRide:null,society:{live:()=>true,boardingIssue:()=>null},
  car:false,cab:false,cycleRide:false,passage:false,paused:()=>paused,indoor:()=>false,inDetention:()=>false,
  transportStops:new Map([[waitingBus.atStop,waitingBus]]),arrivedAtTransitPlatform:p=>p===waitingBus};
 return new Function(...Object.keys(env),
  js.slice(js.indexOf('function canEnterSilver('),js.indexOf('function enterSilverBus('))+
  js.slice(js.indexOf('function nearbyBoardableBus('),js.indexOf('function nearbyBoardableTram('))+
  'return nearbyBoardableBus()')(...Object.values(env));
}
test('street action agrees with the actual bus doorway and selected queue',()=>{
 const wait={from:waitingBus.atStop,to:waitingBus.nextStop,route:waitingBus.route};
 assert.ok(streetOffer());
 assert.ok(streetOffer({wait}));
 for(const opt of [{block:true},{block:true,wait},{paused:true},{wait:{...wait,to:'另一站'}},
  {bus:{...waitingBus,cycle:12}},{bus:{...waitingBus,stopped:false}},{bus:{...waitingBus,alightOnly:true}}]){
  assert.equal(streetOffer(opt),null);
 }
});

import {installation,instruction} from '../site/city2d-junction.js';
import {createRoadClearance,ordinaryApproachGuard,junctionTraffic,flows} from '../site/city2d-traffic.js';
import {createTransitPriority,createAmbientMotion} from '../site/city2d-ambient-motion.js';
const campusCycles=Number(process.env.XL32_CAMPUS_CYCLES??0);
const firstCycle=Number(process.env.XL32_FIRST_CYCLE??1);
assert.ok(Number.isSafeInteger(campusCycles)&&campusCycles>=0&&campusCycles<=1000);
assert.ok(Number.isSafeInteger(firstCycle)&&firstCycle>=1);
// Reproduce each conflicting phase found during the 800-cycle sweeps.
const conflicts=[[263,270,451,483,499,514,605,636,666,683,727,759],[180,280,333,478,608,661,692,710,772]];
const replayConflicts=process.env.XL32_CONFLICTS==='1';
const samples=replayConflicts?conflicts.flatMap((cycles,index)=>cycles.map(cycle=>
 [index,cycle,'reported conflict '+cycle])):campusCycles?Array.from({length:campusCycles},(_,i)=>[0,1].map(index=>
 [index,i+firstCycle,'extended cycle '+(i+firstCycle)])).flat():
 [[1,0,'pedestrian queue'],[1,1,'northwest return queue'],[1,10,'initial curb dwell'],
  [1,180,'westbound coach lane change'],[1,280,'wide vehicle at stop bar'],[1,478,'truck queue at stop bar'],
  [0,263,'northbound turning conflict'],[0,1,'delayed red-light spawn'],[0,2,'long bus crossing']];
for(const [index,cycle,scenario] of samples)
test(spec.stops[index].name+' keeps the door and departure clear during '+scenario,()=>{
 const {footX:x,footY:y}=route.stations[index];
 const api=regionalCityBuses({specs:[spec]});
 api.state(world,x,y);
 for(let i=0;i<2000&&api.state(world,x,y)==='validating';i++)api.pump(world,{x,y});
 const phase=api.nextArrival(world,0,spec.key,spec.stops[index].name)+cycle*route.cycleMs;
 assert.ok(Number.isFinite(phase));
 const tiles=[];
 for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)tiles.push(world.at(x+i*840,y+j*720));
 const wideBlocks=new Set(tiles.filter(t=>t.fourLane).map(t=>t.key));
 const feet={x,y,c:1,s:0,halfLength:8.25,halfWidth:8.25,kind:'pedestrian',level:'surface',roadPlace:null};
 const foot={...feet,x:x-92,y:y+40,roadPlace:'road'};
 const footprint=v=>({...roadVehicleFootprint(v),kind:v.bus?'bus':'car',level:'surface',route:v.route});
 const visible=v=>Math.abs(v.x-x)<=720&&Math.abs(v.y-y)<=660;
 const q=junctionTraffic(),clear=createRoadClearance(),priority=createTransitPriority(),move=createAmbientMotion();
 const {reserveCampusBerths,resumeGround}=new Function('world','campusFederalBus','campusFederalValidation','clearDriveHull','sweptDriveGround',
  js.slice(js.indexOf('function reserveCampusBerths('),js.indexOf('function localRoadBody('))+
  'return {reserveCampusBerths,resumeGround:resumeAmbientGround}')(world,spec,api,clearDriveHull,sweptDriveGround);
 const moving=new Set();
 let doors=0,braked=null,resumed=false;
 for(let elapsed=0;elapsed<=135000;elapsed+=80){
  const time=phase-120000+elapsed,rules=new Map();
  for(const tile of tiles){
   const node=installation(tile);
   if(node?.signal)rules.set(tile,{node,...instruction(node,time*50)});
  }
  const actors=q(tiles.flatMap(item=>flows(item,time,undefined,wideBlocks)),rules,time,world,visible);
  const buses=api.nearby(world,time,x,y),solid=[feet,...(index&&!cycle?[foot]:[]),...buses.map(footprint)];
  const busPriority=priority(buses,time,{world,sample:(_,t)=>api.at(world,t,spec.key),footprint});
  const berths=[{x,y,campusEast:index===0,campusNorthwest:index===1}];
  reserveCampusBerths(berths,time);
  const traffic=move(clear(actors,solid,time,footprint,null,world,berths),time,
   {world,footprint,solid,busPriority,berths,resumeGround,canAdvance:ordinaryApproachGuard(rules),isVisible:visible}).concat(buses);
  if(index&&cycle){
   assert.equal(berths[0].arriving,elapsed>=96000&&elapsed<129000);
   const bus=buses.find(v=>v.route===spec.key);
   if(bus&&elapsed>=(!campusCycles&&cycle===10?120000:114000)&&elapsed<129000)for(const v of traffic){
    if(v.route!==spec.key)assert.ok(!stationaryRoadOverlap(footprint(v),footprint(bus)),v.route+' '+elapsed);
   }
  }
  if(!index){
   assert.equal(berths[0].turn,elapsed>=117000&&elapsed<132000);
   const actual=buses.find(v=>v.route===spec.key);
   for(const v of traffic){
    if(v.route===spec.key)continue;
    if(cycle===2&&v.axis===0&&v.d===-1&&Math.abs(v.y-y-40)<18&&elapsed>130000){
     if(v.brake&&v.x>=x-35&&v.x<x+120)braked??=v.route;
     if(braked===v.route&&!v.brake&&v.x<x-30)resumed=true;
    }
    if(visible(v)&&v.axis===0&&v.d===-1&&!v.stopped&&Math.abs(v.y-y-40)<18)moving.add(v.route);
    if(actual&&elapsed>=114000&&elapsed<(replayConflicts||campusCycles||cycle===2||cycle===263?135000:132000))assert.ok(!stationaryRoadOverlap(footprint(v),footprint(actual)),v.route+' '+elapsed);
   }
  }
  const shown=buses.find(v=>v.route===spec.key&&v.atStop===spec.stops[index].name);
  if(!shown)continue;
  const bodies=traffic.filter(v=>Math.abs(v.x-x)<=410&&Math.abs(v.y-y)<=410).map(footprint);
  assert.ok(visibleStreetBusBoarding(api.at(world,time,spec.key),shown,x,y,
   {walkable:(u,v)=>!blocker('street',u,v,world,true),bodies}));
  doors++;
 }
 // A fractional cycle can put the first sample just before the door opens.
 const openAtStart=api.at(world,phase,spec.key)?.atStop===spec.stops[index].name;
 assert.equal(doors,openAtStart?113:112);
 if(!index)assert.ok(moving.size>=10);
 if(!index&&cycle===2)assert.ok(braked&&resumed);
});

import {destinationSearchTerm,busFinderIdentity,searchDestinations} from '../site/city2d-destination-search.js';
import {cityNames} from '../site/city2d-cities.js';
test('far campus stop searches verify the operating line without creating a local vehicle',()=>{
 const js=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
 const make=new Function('regionalCityBuses','campusFederalBus','cityNames','destinationSearchTerm','world',
 js.slice(js.indexOf('const campusFederalValidation='),js.indexOf('\n',js.indexOf('const campusFederalValidation=')))+
 js.slice(js.indexOf('function requestCampusFinder('),js.indexOf('function installDestinationSearch('))+
 'return {api:campusFederalValidation,request:requestCampusFinder}');
 const {api,request}=make(regionalCityBuses,spec,cityNames,destinationSearchTerm,world);
 assert.equal(api.state(world,7898800,8330032),'out-of-area');
 for(const q of ['总统府西北站','喜乐城 总统府西北站','大学路东站牌','学苑联邦 2 路']){
  request(destinationSearchTerm(q));
  for(let i=0;i<2000&&api.finderStatus(world)==='validating';i++)api.pumpFinder(world);
  const services=api.finderServices(world);
  assert.equal(services.length,2);
  const rows=spec.stops.map(s=>({name:s.name+'牌',key:s.name,...busFinderIdentity(s.name,cityNames[0],services)}));
  assert.ok(searchDestinations(rows,q).length);
  assert.equal(api.at(world,1000,spec.key),null);
 }
 for(const q of ['云埠市总统府西北站','总统府','']){
  request(destinationSearchTerm(q));assert.deepEqual(api.finderServices(world),[]);
 }
});
import {regionalGapCityBusSpecs} from '../site/city2d-city-bus-regional-gap.js';
import {regionalFirstRelease,regionalSeparatedRelease} from '../site/city2d-regional-bus.js';
import {northeastCivicBusSpecs} from '../site/city2d-northeast-civic-bus-specs.js';
import {southwestCityBusSpecs} from '../site/city2d-city-bus-southwest.js';
import {southCityBusSpecs} from '../site/city2d-city-bus-south.js';
import {westCityBusSpecs} from '../site/city2d-city-bus-west.js';
const allRegional=regionalSeparatedRelease(regionalFirstRelease([federalAvenueBus,...northeastCivicBusSpecs,
 ...southwestCityBusSpecs,...southCityBusSpecs,...westCityBusSpecs,...regionalGapCityBusSpecs])).primary;
test('regional finder accepts exact unique signs and never guesses an ambiguous name',()=>{
 const api=regionalCityBuses({specs:allRegional,cityName:i=>cityNames[i]});
 const missing=[];
 for(const s of allRegional)for(const p of s.stops){
  for(const name of [p.name,p.name.endsWith('站')?p.name+'牌':p.name+'站牌',cityNames[p.city]+p.name]){
   if(api.requestFinder(world,name)!=='validating')missing.push(name);
  }
 }
 assert.equal(missing.length,0,JSON.stringify(missing.slice(0,4)));
 const other={...federalAvenueBus,key:'another',stops:federalAvenueBus.stops.map(p=>({...p,city:1}))};
 const ambiguous=regionalCityBuses({specs:[federalAvenueBus,other],cityName:i=>cityNames[i]});
 assert.equal(ambiguous.requestFinder(world,'总统府站'),null);
 assert.equal(ambiguous.requestFinder(world,'总统府'),null);
 assert.equal(ambiguous.requestFinder(world,'喜乐城总统府站'),'validating');
});
test('regional names only expose verified pairs of physical stops',{skip:process.env.CITY_NATIONAL!=='1'},()=>{
 const api=regionalCityBuses({specs:allRegional,cityName:i=>cityNames[i]});
 const rejected=[];
 let checked=0;
 for(const spec of allRegional){
  api.requestFinder(world,spec.stops[0].name);
  for(let i=0;i<2500&&api.finderStatus(world)==='validating';i++)api.pumpFinder(world);
  const lines=api.finderServices(world);
  if(!lines.length){
   assert.equal(api.finderStatus(world),'unavailable');
   rejected.push(spec.name);continue;
  }
  assert.equal(lines.length,2);
  for(const p of spec.stops){
   assert.ok(lines.some(l=>l.line.route===spec.key&&l.from===p.name&&l.to!==p.name));
   assert.ok(api.platform(world,p.name,spec.key));checked++;
  }
 }
 console.log({checked,rejected});
 assert.deepEqual(rejected,[]);assert.equal(checked,2*allRegional.length);
 assert.equal(api.services(world).length,0);
});
import {clearDriveHull,sweptDriveGround} from '../site/city2d-drive-ground.js';
import {onRoad} from '../site/city2d-streets.js';
test('Baixi route 5 keeps both turns and the whole bus inside the original service area',()=>{
 const line=allRegional.find(s=>s.name==='白溪老城 5 路');
 const route=compilePhysicalBus(world,line);
 assert.ok(route);
 const model=transitSize['公交'].slice(0,2).map(v=>v/2);
 const {west,east,north,south}=line.bounds;
 for(const {poses} of route.legs)for(let i=1;i<poses.length;i++){
  const a=poses[i-1],b=poses[i],turn=Math.atan2(Math.sin(b.angle-a.angle),Math.cos(b.angle-a.angle));
  for(let j=0;j<=8;j++){
   const f=j/8,x=a.x+(b.x-a.x)*f,y=a.y+(b.y-a.y)*f;
   assert.ok(x-132>=west&&x+132<=east&&y-132>=north&&y+132<=south,[x,y].join());
   assert.ok(onRoad(world.at(x,y),x,y)&&clearDriveHull(world,model,x,y,a.angle+turn*f),[x,y].join());
  }
 }
});

import {surveyStopNetwork} from '../site/city2d-regional-bus.js';
import {districtBusNetwork,districtCircuit} from '../site/city2d-city-bus-regional-gap.js';
import {width,originY} from '../site/city2d-region.js';
import {placeBlock} from '../site/city2d-grid.js';
import {wards,villages} from '../site/city2d-atlas.js';
import {capitals} from '../site/city2d-cities.js';
import {districts} from '../site/city2d-roam.js';
import {terminals,connections} from '../site/city2d-hubs.js';
import {railways,stations} from '../site/city2d-corridors.js';
const source=readFileSync(new URL('../site/city2d-transit.js',import.meta.url),'utf8');
const registry=new Function('national','districts','placeBlock','capitals','stations','terminals','railways','connections','wards','villages',
 source.slice(source.indexOf('export const stops='),source.indexOf('// A graph edge')).replaceAll('export const','const')+
 'return {lines,stops}')(true,districts,placeBlock,capitals,stations,terminals,railways,connections,wards,villages);
const additions=districtBusNetwork(registry.lines,registry.stops,width,originY);
const released=regionalSeparatedRelease({primary:allRegional,pending:additions},registry.stops);
test('nationwide stop inventory excludes coaches, confirms curb geometry and discards obsolete scans',()=>{
 const bus=registry.lines.filter(l=>l.mode==='公交');
 const names=new Set(bus.flatMap(l=>l.path));
 const work=surveyStopNetwork(world,bus,registry.stops);
 let step;do{step=work.next()}while(!step.done);
 const {nodes,links,rejected}=step.value;
 console.log({records:bus.length,names:names.size,berths:nodes.size,linked:links.length});
 assert.equal(nodes.size+rejected.size,names.size);
 assert.ok(nodes.size>16000&&links.length>16000);
 for(const s of additions)for(const p of s.stops)assert.ok(nodes.has(p.name),p.name);
 for(const p of villages)assert.ok(!nodes.has(p.name));
 let rev=0;
 const stale=surveyStopNetwork({busGroundRevision:()=>rev},bus,registry.stops);
 assert.equal(stale.next().done,false);rev++;assert.equal(stale.next().value,null);
});
test('physical expansion retains every prior bus and excludes conflicting envelopes and rural coaches',()=>{
 assert.deepEqual(released.primary.slice(0,allRegional.length),allRegional);
 const original=regionalSeparatedRelease({primary:allRegional,pending:additions.slice(0,1638)},registry.stops);
 assert.equal(original.primary.length,1368);
 assert.deepEqual(released.primary.slice(0,1368),original.primary);
 assert.equal(released.primary.length,1495);
 assert.ok(released.primary.slice(1368).some(s=>s.name==='白沙船埠 5 路'));
 assert.equal(new Set(released.primary.flatMap(s=>s.stops.map(p=>p.name))).size,2990);
 for(const [i,s] of released.primary.entries()){
  if(i<allRegional.length)continue;
  const a=s.bounds;
  for(const q of released.primary.slice(0,i)){
   const b=q.bounds;
   assert.ok(Math.max(b.west-a.east,a.west-b.east,b.north-a.south,a.north-b.south)>=2400);
  }
 }
});
test('each district vehicle runs both directions with its own doors, continuous identity and arrival',()=>{
 const api=regionalCityBuses({specs:released.primary,cityName:i=>cityNames[i]});
 let checked=0;
 for(const s of released.primary.slice(allRegional.length)){
  if(process.env.STOP_SHARD!==undefined&&s.stops[0].city%5!==Number(process.env.STOP_SHARD))continue;
  const key=s.key;
  api.requestFinder(world,s.name);
  for(let k=0;k<1000&&api.finderStatus(world)==='validating';k++)api.pumpFinder(world);
  assert.equal(api.finderStatus(world),'ready',s.name);
  for(const [i,station] of s.stops.entries()){
   const p=api.platform(world,station.name,key),to=s.stops[1-i].name;
   assert.ok(p,station.name);
   assert.equal(api.state(world,p.x,p.y),'operating',station.name);
   const t=api.nextArrival(world,0,key,station.name);
   assert.ok(Number.isFinite(t));
   const b=api.at(world,t+1,key);
   assert.equal(b.atStop,station.name);
   assert.equal(b.nextStop,to);
   const shown=api.nearby(world,t+1,p.x,p.y)[0];
   assert.ok(visibleStreetBusBoarding(b,shown,p.x,p.y,{walkable:(x,y)=>!blocker('street',x,y,world,true),
    bodies:[{...roadVehicleFootprint(b),kind:'bus',route:key}]}),station.name);
   const mid=api.at(world,(t+9000+b.arrivalPhase)/2,key);
   assert.ok(!mid.stopped&&mid.vehicleId===b.vehicleId);
   const ride={key,to,arrivalPhase:b.arrivalPhase,serviceRevision:b.groundRevision};
   assert.equal(api.arrived(world,b.arrivalPhase-1,ride),null);
   assert.equal(api.at(world,b.arrivalPhase+1,key).atStop,to);
   assert.ok(api.arrived(world,b.arrivalPhase+1,ride));
   checked++;
  }
 }
 console.log({checked});
 assert.equal(checked,process.env.STOP_SHARD===undefined?2846:2*released.primary.slice(allRegional.length).filter(s=>s.stops[0].city%5===Number(process.env.STOP_SHARD)).length);
});

// Rebuild the compact table after a terrain or catalogue change. Run
// REBUILD_DISTRICT_LOOPS=1 CITY_NATIONAL=1 node --test --test-name-pattern='regenerate district' ...
if(process.env.REBUILD_DISTRICT_LOOPS==='1')test('regenerate district loop choices',()=>{
 const table=cityNames.map(()=>Array(30).fill(0));
 const known=new Set();
 for(const delta of [1,2,3])for(const line of registry.lines){
  if(line.mode!=='公交'||line.path.length!==2)continue;
  const [a,b]=line.path.map(n=>registry.stops.get(n));
  if(!a?.city||a.city!==b?.city||a.j!==b.j||Math.abs(a.i-b.i)!==4||known.has(a.name))continue;
  const candidate=districtCircuit(line,a,b,delta,width,originY);
  const api=regionalCityBuses({specs:[candidate],cityName:i=>cityNames[i]});
  api.requestFinder(world,a.name);
  for(let n=0;n<500&&api.finderStatus(world)==='validating';n++)api.pumpFinder(world);
  if(api.finderStatus(world)!=='ready')continue;
  known.add(a.name);
  table[a.city][a.n]=delta+(a.i<b.i?3:0);
 }
 const rebuilt=table.map(row=>row.join(''));
 console.log(JSON.stringify(rebuilt));
 const code=readFileSync(new URL('../site/city2d-city-bus-regional-gap.js',import.meta.url),'utf8');
 assert.deepEqual(rebuilt,[...code.matchAll(/'([0-6]{30})'/g)].map(m=>m[1]));
});

test('regional directory groups by city, pages six routes and only launches a lookup on selection',()=>{
 const doc={createElement:()=>({children:[],append(...items){this.children.push(...items)},
  replaceChildren(...items){this.children=items},setAttribute(){}})};
 const make=new Function('document','button','cityNames',js.slice(js.indexOf('function regionalDirectory('),js.indexOf('function installDestinationSearch('))+';return regionalDirectory');
 const directory=make(doc,(textContent,onclick)=>({textContent,onclick}),['甲','乙']);
 const picked=[],routes=Array.from({length:8},(_,i)=>({name:'线路'+i,stops:[{city:i===7?0:1,name:'西'},{name:'东'}]}));
 const {box,reset}=directory(routes,name=>picked.push(name));
 const [,city,,rows,prev,next]=box.children;
 reset(1);box.open=true;box.ontoggle();
 assert.equal(rows.children.length,6);assert.ok(prev.disabled);
 next.onclick();assert.equal(rows.children.length,1);assert.ok(next.disabled);
 assert.deepEqual(picked,[]);
 rows.children[0].onclick();assert.deepEqual(picked,['线路6']);assert.equal(box.open,false);
 city.value='0';city.onchange();assert.ok(prev.disabled&&next.disabled);
 assert.equal(rows.children[0].textContent,'线路7 · 西 ↔ 东');
 reset(1);box.open=true;box.ontoggle();assert.ok(prev.disabled);
});

import {districtSpokes} from '../site/city2d-city-bus-regional-gap.js';
import {interlineDistricts} from '../site/city2d-regional-bus.js';
import {certifiedCityBusSpecs} from '../site/city2d-city-bus-certified.js';
import {silverRightBus,apricotBus} from '../site/city2d-physical-bus.js';
import {scheduledBusRiders} from '../site/city2d-npc-street-mobility.js';
test('regional shared curbs rotate a single vehicle through surveyed spokes in both directions',()=>{
 const extra=districtSpokes(registry.lines,registry.stops,width,originY);
 const spaced=interlineDistricts(released,extra);
 const parallel=interlineDistricts({primary:spaced.primary,pending:[]},spaced.pending,true);
 const fresh=districtSpokes(registry.lines,registry.stops,width,originY,true);
 const {primary}=interlineDistricts(parallel,fresh,true);
 const previous=parallel.primary.flatMap(g=>g.runs??[g]);
 assert.equal(previous.length,6979);
 const routes=primary.flatMap(g=>g.runs??[g]),keys=new Set(routes.map(s=>s.key));
 assert.equal(keys.size,routes.length);assert.equal(routes.length,12350);
 assert.equal(new Set(routes.flatMap(s=>s.stops.map(p=>p.name))).size,14158);
 for(const s of previous)assert.ok(keys.has(s.key));
 const api=regionalCityBuses({specs:primary,cityName:i=>cityNames[i]});
 let checked=0;
 for(const [i,g] of primary.entries()){
  if(process.env.STOP_SHARD!==undefined&&g.stops[0].city%6!==Number(process.env.STOP_SHARD))continue;
  const a=g.bounds;
  for(const q of primary.slice(0,i)){
   const b=q.bounds;
   assert.ok(Math.max(b.west-a.east,a.west-b.east,b.north-a.south,a.north-b.south)>=(g.surveyedEnvelope&&q.surveyedEnvelope?0:2400),g.name);
  }
  if(g.stops[0].city===0&&i>=released.primary.length){
   const protectedAreas=[spec,apricotBus,silverRightBus,...certifiedCityBusSpecs].map(s=>s.bounds);
   // Civic feeder and Xuelin have separate schedule owners.
   protectedAreas.push({west:7891800,east:7901040,north:8348240,south:8365520},
    {west:9402*width,east:9408*width,north:originY(11596),south:originY(11604)});
   for(const b of protectedAreas)assert.ok(Math.max(b.west-a.east,a.west-b.east,b.north-a.south,a.north-b.south)>=200,g.name);
  }

  const runs=g.runs??[g];
  api.requestFinder(world,runs.at(-1).name);
  for(let j=0;j<10000&&api.finderStatus(world)==='validating';j++)api.pumpFinder(world);
  assert.equal(api.finderStatus(world),'ready',g.name);
  assert.equal(api.finderServices(world).length,runs.length*2);
  let vehicle,previous=0;
  for(const s of runs){
   for(const [idx,p] of s.stops.entries()){
    const key=s.key,to=s.stops[1-idx].name,at=api.platform(world,p.name,key);
    assert.ok(at,p.name);
    for(let j=0;j<10000&&api.state(world,at.x,at.y)==='validating';j++)api.pump(world,at);
    assert.equal(api.state(world,at.x,at.y),'operating',s.name);
    const t=api.nextArrival(world,0,key,p.name);
    assert.ok(Number.isFinite(t)&&Math.abs(t-previous)<.001,s.name);
    const bus=api.at(world,t+1,key);
    assert.equal(bus.atStop,p.name);assert.equal(bus.nextStop,to);
    vehicle??=bus.vehicleId;assert.equal(bus.vehicleId,vehicle);
    const nearby=api.nearby(world,t+1,at.x,at.y);
    assert.equal(nearby.filter(b=>b.vehicleId===vehicle).length,1);
    const visible=nearby.find(b=>b.route===key);assert.ok(visible);
    assert.ok(visibleStreetBusBoarding(bus,visible,at.x,at.y,{walkable:(x,y)=>!blocker('street',x,y,world,true),
     bodies:[{...roadVehicleFootprint(bus),kind:'bus',route:key}]}));
    const ride={key,to,arrivalPhase:bus.arrivalPhase,serviceRevision:bus.groundRevision};
    const mid=api.at(world,(t+9000+bus.arrivalPhase)/2,key);
    assert.equal(mid.vehicleId,vehicle);assert.ok(!mid.stopped);
    assert.equal(api.arrived(world,bus.arrivalPhase-1,ride),null);
    assert.ok(api.arrived(world,bus.arrivalPhase+1,ride));
    const leaving=scheduledBusRiders([api.at(world,t+5200,key)],t+5200).people[0];
    assert.equal(leaving?.travel,'上车',s.name);
    assert.equal(scheduledBusRiders([mid],(t+9000+bus.arrivalPhase)/2).onboard[0]?.id,leaving.id,s.name);
    const end=bus.arrivalPhase+1000,dest=api.platform(world,to,key);
    const arriving=scheduledBusRiders(api.nearby(world,end,dest.x,dest.y),end).people.find(q=>q.id===leaving.id);
    assert.equal(arriving?.travel,'下车',s.name);
    assert.equal(arriving.stop,to);
    previous=bus.arrivalPhase;checked++;
   }
  }
  assert.equal(api.at(world,previous+1,g.key).atStop,g.stops[0].name);
 }
 console.log({interlinedDirections:checked});
});

test('separate adjacent circuits stay visible together and never share an arrival',()=>{
 const specs=[0,1].map(i=>({key:'bus'+i,surveyedEnvelope:true,stops:[],
  bounds:{west:i*1100,east:i*1100+1000,north:0,south:900}}));
 const make=({specs:[s]})=>{
  let ready=false;
  return {state:()=>ready?'operating':'validating',pump:()=>{ready=true;return 1},
   nearby:()=>ready?[s.key]:[],at:()=>ready?s.key:null,services:()=>ready?[s.key]:[],
   nextArrival:()=>ready?s.bounds.east:null};
 };
 const api=regionalCityBuses({specs,make}),point={x:1050,y:400};
 api.pump(world,point);assert.equal(api.nearby(world,1,point.x,point.y).length,1);
 api.pump(world,point);assert.deepEqual(api.nearby(world,1,point.x,point.y),['bus0','bus1']);
 assert.equal(api.nextArrival(world,1,'bus0','a'),1000);
 assert.equal(api.nextArrival(world,1,'bus1','a'),2100);
 assert.equal(api.at(world,1,'bus1'),'bus1');
 api.state(world,-500,400);assert.equal(api.at(world,1,'bus1'),null);
 assert.equal(api.at(world,1,'bus0'),'bus0');
});
