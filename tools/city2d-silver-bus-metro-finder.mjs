import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {posix,resolve} from 'node:path';
import vm from 'node:vm';
// Run: node --experimental-vm-modules tools/city2d-silver-bus-metro-finder.mjs
process.env.CITY_NATIONAL='1';
const sourceRoot=resolve(process.env.CITY2D_ROOT??'site');
const modules=new Map();
function mod(name){
 if(!modules.has(name)){
 const src=readFileSync(resolve(sourceRoot,name.slice(1)),'utf8');
 if(!src)throw Error(name);
 modules.set(name,new vm.SourceTextModule(src,{identifier:name}));
 }
 return modules.get(name)
}
const scenario=new vm.SourceTextModule(`
 import {region,simulate,originY,width} from '/city2d-region.js';
 import {streetStops,blocker} from '/city2d-geometry.js';
 import {expand} from '/city2d-roam.js';
 import {stops} from '/city2d-transit.js';
 import {silverRightBus,compilePhysicalBus,silverRightRunAt,silverRightArrival} from '/city2d-physical-bus.js';
 import {streetBusStandingPoint,visibleStreetBusBoarding} from '/city2d-traffic.js';
 import {installSilverMetro2Entrance,metro2AutoJourney,metro2SampleAtMotion,metro2Name,metro2Gate} from '/city2d-corridors.js';
 import {walkingConnectionDistance,longWalkingConnection,currentTripPlanner,verifyBusConnector} from '/city2d-traffic-clock.js';
 import {pedestrianRoadPlace} from '/city2d-streets.js';
 const world=region(simulate(0));world.at(...streetStops.home.slice(0,2)).stops=streetStops;expand(world,0,()=>{});
 const walkable=(x,y)=>!blocker('street',x,y,world,true);
 const bus=compilePhysicalBus(world,silverRightBus);
 const secondPhase=9000+bus.legs[0].travel+1;
 const boarded=silverRightRunAt(secondPhase,bus,silverRightBus.key);
 const sampleRide={silverStop:true,silverGeometry:bus,boardedPhase:secondPhase,from:boarded.atStop,to:boarded.nextStop,arrivalPhase:boarded.arrivalPhase,serviceRevision:boarded.groundRevision};
 const arriving=silverRightArrival(sampleRide,bus,boarded.arrivalPhase);
 const boardPoint=streetBusStandingPoint(boarded);
 const alightPoint=streetBusStandingPoint(silverRightRunAt(boarded.arrivalPhase+1,bus));
 const gates={};
 gates[boarded.nextStop]=installSilverMetro2Entrance(world,stops.get(boarded.nextStop),walkable);
 const destMeta=stops.get('喜乐市政厅'),tile=world.at(destMeta.i*width,originY(destMeta.j));
 gates['喜乐市政厅']=tile.stops['metro-'+tile.key];
 const gate=name=>gates[name]&&{x:gates[name][0],y:gates[name][1],tile:world.at(gates[name][0],gates[name][1])};
 const feet=name=>name===boarded.atStop?boardPoint:name===boarded.nextStop?alightPoint:null;
 const step=(a,b)=>walkingConnectionDistance(a,b,{width:world.w,walkable});
 const long=()=>{let remain=260000,roadside=200000;return (a,b)=>longWalkingConnection(a,b,{width:world.w,walkable,roadway:(x,y)=>{
   const p=pedestrianRoadPlace(world.at(x,y),x,y);return p==='road'?1:p==='zebra'?.18:0;
 },spend:kind=>kind==='roadside'?roadside-->0:remain-->0})};
 const services=[{from:boarded.atStop,to:boarded.nextStop,line:{name:silverRightBus.name,label:'银杏 1 路',mode:'公交',route:silverRightBus.key}},
  {from:boarded.nextStop,to:boarded.atStop,line:{name:silverRightBus.name,label:'银杏 1 路',mode:'公交',route:silverRightBus.key}}];
 const dest={...gate('喜乐市政厅'),name:'喜乐市政厅'};
 const allModes=new Set(['公交','地铁']);
 const destGate=gate(boarded.nextStop);
 const connect=metro2AutoJourney({from:alightPoint,to:dest,modes:allModes,gate,walk:step,longWalk:long()});
 const starts=[];
 for(const [dx,dy] of [[480,0],[420,-140],[370,120],[640,0],[320,0],[420,40],[400,180],[120,-520]]){
   const from={x:boardPoint.x+dx,y:boardPoint.y+dy};
   if(Math.hypot(from.x-destGate.x,from.y-destGate.y)<=750||!walkable(from.x,from.y))continue;
   const access=step(from,boardPoint);if(!Number.isFinite(access)||access>750)continue;
   const pure=currentTripPlanner(()=>[from.x,from.y],()=>({services,floorPoint:feet,verifiedWalking:step,verifiedLongWalking:long(),verifiedLongAccess:true,maxBoardings:3})).sample(dest,allModes);
   starts.push({from,access,pure:pure.plan.kind});
 }
 export {bus,boarded,sampleRide,arriving,boardPoint,alightPoint,gates,gate,feet,step,long,services,dest,allModes,connect,starts,walkable,world,stops,silverRightBus,silverRightArrival,silverRightRunAt,metro2AutoJourney,metro2SampleAtMotion,metro2Name,metro2Gate,currentTripPlanner,verifyBusConnector,visibleStreetBusBoarding};
`,{identifier:'/real.mjs'});
await scenario.link((spec,ref)=>mod(posix.resolve(posix.dirname(ref.identifier),spec.split('?')[0])));
await scenario.evaluate();
const env=scenario.namespace;
const {bus,boarded,sampleRide,arriving,boardPoint,alightPoint,gates,dest,connect,starts,walkable,visibleStreetBusBoarding,silverRightArrival,metro2SampleAtMotion}=env;
assert.equal(boarded.atStop,'大学路');assert.equal(boarded.nextStop,'银杏路');
assert.ok(arriving&&walkable(alightPoint.x,alightPoint.y));
assert.equal(visibleStreetBusBoarding(boarded,boarded,boardPoint.x,boardPoint.y,{walkable}),true);
assert.equal(visibleStreetBusBoarding(boarded,{...boarded,nextStop:'wrong'},boardPoint.x,boardPoint.y,{walkable}),false);
assert.equal(silverRightArrival(sampleRide,bus,boarded.arrivalPhase-1),null);
const metroTime=Math.ceil(boarded.arrivalPhase/18000)*18000+900;
const train=metro2SampleAtMotion(metroTime);assert.equal(train.from,'银杏路');assert.equal(train.to,'喜乐市政厅');assert.ok(train.doors>=.8);
const fromCase=starts.find(q=>q.pure!=='bus');
console.log(JSON.stringify({starts,boardPoint,alightPoint,alightAt:boarded.arrivalPhase,boardedPhase:sampleRide.boardedPhase,entry:gates['银杏路'].slice(0,2),exit:[dest.x,dest.y],connect:connect&&{from:connect.from,to:connect.to,score:connect.score},train}));
assert.ok(fromCase&&connect);

const candidate=readFileSync(resolve(sourceRoot,'city2d.js'),'utf8');
const start=candidate.indexOf(" const mixed=modes?.has('公交')"),end=candidate.indexOf(' const plan=planCoastAutoTrip',start);
assert.ok(start>0&&end>start);
const old=process.env.CITY2D_BASE_SOURCE?readFileSync(process.env.CITY2D_BASE_SOURCE,'utf8'):candidate.slice(0,start)+candidate.slice(end);

const piece=(s,a,b)=>{const i=s.indexOf(a),j=s.indexOf(b,i+a.length);assert(i>=0&&j>i,a);return s.slice(i,j)};
const startFn=piece(candidate,'function silverMetroTransferPlan','const openTransit=transport');
const updateFn=piece(candidate,'function updateAutoTrip(){','const tripApproval=document');
const metroFn=piece(candidate,'function updateAutomaticMetro(trip){','function silverMetroTransferPlan');
const selectFn=piece(candidate,'function selectFormalDestination(name,point){','function resolveMapAccess(');
const arrival=piece(candidate,'     if(mode===\'地铁\'&&autoTrip?.metro&&autoTrip.state===\'metro-riding\'','     return\n');
const oldAuto=piece(old,'function sampleAutomaticTrip(destination,modes){','const sameAutoPlan=');
const rideSignal=piece(candidate,"   if(autoTrip?.state==='ride'){",'   rememberStreetView(true);');
const harness=new Function('f','origin','assert',`
 const {world,stops:transportStops,feet,step:walkingStationDistance,long:newLongWalkingBudget,silverRightBus,silverRightArrival,silverRightRunAt,metro2AutoJourney,metro2SampleAtMotion,metro2Name,metro2Gate,currentTripPlanner,verifyBusConnector,visibleStreetBusBoarding,walkable}=f;
 let x=origin.x,y=origin.y,waypoint=null,autoTrip=null,path=[];
 let silverRide=null,busWait=null,view=null,time=1,metro=null;
 let reports=[],pathStarts=[],boarded=[],boarding=0,metro2Busy=false,role='trusted-scope',disableClock=false;
 const document={hidden:false,querySelectorAll:()=>[{value:'公交'},{value:'地铁'}]},bridgeRide=null,coastRide=null,car=null,cab=null,cycleRide=null,passage=null,coastService=null;
 const scope='trusted-scope';
 const performance={now:()=>time},phase=()=>time,paused=()=>false,canPlanAtFeet=()=>!view&&!silverRide,indoor=()=>!!view,inMetro=()=>!!view;
 const society={live:()=>true,boardingIssue:()=>false,visualReturnScope:()=>role,sessionRejected:()=>false,trafficTime:()=>time,
  roadClockPaused:()=>disableClock,tradeSnapshot:()=>({me:receipt})};
 const $=name=>({travel:{close(){}},autoPublicTrip:{checked:true}})[name];
 const tripSummary={textContent:''},tripConfirm={},tripWalkInstead={};
 const tripApproval={open:false,showModal(){this.open=true},close(){this.open=false;this.onClose()},addEventListener(n,fn){this.onClose=fn}};
 const regionalBus={planningPending:()=>false,planningServices(){}},campusFederalValidation={planningPending:()=>false,planningServices(){}};
 const silverRightSurvey={relevant:()=>false},apricotSix={relevant:()=>false},xuelinValidation={state:()=>null},civicValidation={compiled:()=>null,settled:()=>true};
 const regionalPlanningAccess=12000,roadBodies=[],journeyStatus={textContent:''},journeyHud={hidden:true},room={exit:[420,550]},canvas={dataset:{}};
 const busHud={},busLastWalk={},busCancel={},busBoard={},busCaption={};
 const busSeatScope=(old,next)=>old===next?'same':'changed',walkingSheetOpen=()=>false,pocketModalOpen=()=>false;
 const pedestrianVehicleBlocked=()=>false,refresh=()=>{},cancelAutoTrip=()=>{autoTrip=null},blockIndoorFinderRoute=()=>false;
 const coastScope=()=>null,planCoastAutoTrip=()=>null,unboardedTripCaption=()=> '全程步行';
 const tell=s=>reports.push(s),kilometres=v=>v/24000,metresFor=v=>v/24,transitGuide={cancel(){}};
 const startAutoWalk=(p,exact)=>{assert(walkable(p.x,p.y));waypoint={p,exact};pathStarts.push([p.name,!!exact]);return true};
 const guideWalkingDestination=(name,u,v)=>startAutoWalk({name,x:u,y:v});
 const metroStreetGate=f.gate,transitPlatformPoint=(m,mode)=>mode==='公交'?feet(m.name):metroStreetGate(m.name);
 const metroIndoorWalk=p=>{view=p.id;return true},subway=tile=>{assert(tile);view='hall';metro={name:tile===metroStreetGate('银杏路').tile?'银杏路':'喜乐市政厅'}};
 const arrivedAtTransitPlatform=(station,mode)=>mode==='公交'?same(feet(station.name)):view==='service';
 const same=p=>p&&Math.hypot(p.x-x,p.y-y)<.15,near=()=>view;
 const interact=()=>{const g=metroStreetGate(metro.name);x=g.x;y=g.y;view=null};
 const tripPlanner=currentTripPlanner(()=>[x,y],()=>({services:f.services,floorPoint:feet,verifiedWalking:walkingStationDistance,
  verifiedLongWalking:newLongWalkingBudget(),verifiedLongAccess:true,maxBoardings:3}));
 const silverService={services:()=>f.services,wait:leg=>{if(!f.services.includes(leg)||!same(feet(leg.from)))return false;busWait=leg;return true}};
 let receipt={},refreshTripPlanning=null;
 const openTransit={boardMetro2:async id=>{
  const unit=metro2SampleAtMotion(time);
  assert.equal(id,'银杏路');assert.equal(unit.from,id);assert.equal(unit.to,'喜乐市政厅');assert(unit.doors>=.8);
  boarding++;receipt={metro2Journey:{id:unit.id}};boarded.push(unit.id);return {ok:true};
 }};
 ${startFn}
 ${metroFn}
 ${updateFn}
 ${selectFn}
 ${oldAuto.replace('function sampleAutomaticTrip','function sampleWithoutTransfer')}
 function boardSilver(){
  const bus=silverRightRunAt(time,f.bus);
  if(!busWait||!same(feet(busWait.from))||bus?.atStop!==busWait.from||bus.nextStop!==busWait.to||
    !visibleStreetBusBoarding(bus,bus,x,y,{walkable}))return false;
  busWait=null;autoTrip.state='ride';silverRide={key:bus.route,from:bus.atStop,to:bus.nextStop,
   silverStop:true,silverGeometry:f.bus,boardedPhase:time,arrivalPhase:bus.arrivalPhase,serviceRevision:bus.groundRevision};
  return true
 }
 function getOffSilver(at,wrong){
  const proof=silverRightArrival(silverRide,f.bus,at);
  if(!proof)return false;
  const actual=feet(silverRide.to);
  assert.equal(silverRide.key,silverRightBus.key);
  const stopName=silverRide.to,completedRoute=wrong?'mismatch':silverRide.key;
  x=actual.x;y=actual.y;silverRide=null;
  ${rideSignal}
  return true
 }
 function metroReceipt(id){
  const mode='地铁',name='喜乐市政厅',tile=f.gate(name).tile;
  receipt={metro2History:{id,to:name}};subway(tile);
  ${arrival}
 }
 return {read:()=>({state:autoTrip?.state,waypoint,pathStarts,boarding,boarded,view,reports,caption:tripSummary.textContent,hidden:tripConfirm.hidden}),
  old:()=>sampleWithoutTransfer(f.dest,f.allModes),sample:modes=>sampleAutomaticTrip(f.dest,modes),
  select:()=>selectFormalDestination(f.dest.name,[f.dest.x,f.dest.y]),approve:()=>tripConfirm.onclick(),
  land:p=>{x=p.x;y=p.y},tick:()=>updateAutoTrip(),at:v=>{time=v},
  boardSilver,getOffSilver,metroReceipt,setScope:s=>{role=s}};
 `);
let x=harness(env,fromCase.from,assert),oldPreview=x.old();
assert.notEqual(oldPreview.plan.kind,'bus');
assert.equal(oldPreview.plan.metroNext,undefined,'baseline cannot join different transport modes');
assert.equal(x.sample(new Set(['公交'])).plan.metroNext,undefined);
const direct=harness(env,env.gate('银杏路'),assert).sample(new Set(['地铁']));
assert.equal(direct.plan.kind,'metro2');assert.equal(direct.plan.from,'银杏路');assert.equal(direct.plan.to,'喜乐市政厅');
assert.equal(x.sample(new Set(['地铁'])).plan.metroNext,undefined);
x.select();assert.match(x.read().caption,/大学路.*银杏 1 路.*银杏路.*喜乐 2 号线.*喜乐市政厅/);
assert.equal(x.read().state,undefined);assert.deepEqual(x.read().pathStarts,[]);
x.approve();assert.equal(x.read().state,'approach');
x.land(env.boardPoint);x.tick();assert.equal(x.read().state,'wait');
x.at(1);assert.equal(x.boardSilver(),false);
x.at(sampleRide.boardedPhase);assert.equal(x.boardSilver(),true);assert.equal(x.read().state,'ride');
assert.equal(x.getOffSilver(boarded.arrivalPhase-1),false);
assert.equal(x.getOffSilver(boarded.arrivalPhase),true);
assert.equal(x.read().state,'resume-connector');x.tick();assert.equal(x.read().state,'metro-approach');
assert.equal(x.read().boarding,0);assert.deepEqual(x.read().pathStarts,[['大学路',true],['银杏路地铁口',true]]);
x.land(env.gate('银杏路'));x.tick();assert.equal(x.read().state,'metro-platform');
x.at(metroTime-900);x.tick();assert.equal(x.read().boarding,0);
x.at(metroTime);x.tick();assert.equal(x.read().state,'metro-boarding');await Promise.resolve();await Promise.resolve();
assert.equal(x.read().state,'metro-riding');assert.deepEqual(x.read().boarded,[train.id]);
x.at(train.until/50);x.metroReceipt('different receipt');assert.equal(x.read().state,'metro-riding');
x.metroReceipt(train.id);assert.equal(x.read().state,'metro-exit');
x.tick();assert.equal(x.read().state,'last');
assert.deepEqual(x.read().pathStarts.at(-1),['喜乐市政厅',false]);x.tick();assert.equal(x.read().state,undefined);
let neg=harness(env,fromCase.from,assert);neg.select();neg.approve();neg.land(env.boardPoint);neg.tick();
neg.at(sampleRide.boardedPhase);assert.equal(neg.boardSilver(),true);
assert.equal(neg.getOffSilver(boarded.arrivalPhase,true),true);neg.tick();
assert.equal(neg.read().state,undefined);assert.equal(neg.read().boarding,0);
console.log(JSON.stringify({finder:x.read().pathStarts,boarded:x.read().boarded,final:x.read().reports.at(-1),wrongBusPrevented:true}));
