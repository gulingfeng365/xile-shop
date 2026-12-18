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

const candidate=readFileSync(resolve(sourceRoot,'city2d.js'),'utf8');
const i=candidate.indexOf('function verifiedSilverMetroTransfer('),j=candidate.indexOf('function sampleAutomaticTrip(',i);
assert(i>=0&&j>i);
const f=env;
const verify=Function('silverRightBus','verifyBusConnector',candidate.slice(i,j)+'\nreturn verifiedSilverMetroTransfer')(f.silverRightBus,f.verifyBusConnector);
const {silverTransferDoorAfterWake}=await import('../development/society/silver-transfer-wake-fixture.mjs');
const scope='a'.repeat(64),other='b'.repeat(64),routeKey=boarded.route;
const ride={...sampleRide,key:routeKey,scope,vehicleId:boarded.vehicleId,boardingCycle:boarded.cycle,
 lastPhase:Math.ceil(sampleRide.boardedPhase),wallAt:10000};
const officialWall=phase=>ride.wallAt+Math.max(0,phase-ride.lastPhase);
const atDoor=Math.ceil(ride.arrivalPhase)+1,doorClosed=atDoor+9000,late=Math.ceil(ride.arrivalPhase+bus.cycleMs)+1;
const frame=t=>({...f.silverRightRunAt(t,bus,routeKey),phase:t});
const obs=(phase,{paused=false,rate=1.5,...overrides}={})=>({
 scope,hidden:false,paused,wallAt:officialWall(phase),
 clock:{worldMs:Math.floor(123456000+phase*rate),protocol:'world63-dual-phase-v1',motionMs:phase,rate:paused?0:rate,revision:3,paused},
 frame:frame(phase),...overrides
});
const accepted=key=>({...key,state:'confirmed-alight'});
const trip=proof=>({state:proof?'resume-connector':'ride',legs:[f.services[0]],index:proof?1:0,scope,
 actualAlight:proof,metroNext:{from:'银杏路',to:'喜乐市政厅'}});
const step=proof=>verify(trip(proof),proof??boardPoint,{currentScope:scope,gate:f.gate,walk:f.step});

// Replicate the old in-page projection's route-only handoff after a long real-wall gap.
const old=phase=>{const p=silverRightArrival(ride,bus,phase);return p&&step({...p,name:ride.to,route:routeKey})};
assert.equal(frame(atDoor).atStop,'银杏路');
assert.equal(frame(late).atStop,'银杏路');
assert.equal(frame(late).vehicleId,frame(atDoor).vehicleId);
assert.notEqual(frame(late).cycle,frame(atDoor).cycle);
assert.equal(old(late)?.name,'银杏路地铁口','old route-only stamp can wrongly walk into the next train leg');
for(const [label,o,reader] of [
 ['too early',obs(atDoor-3),accepted],['paused with a frame',obs(atDoor,{paused:true}),accepted],
 ['wrong proxy wall time',obs(atDoor,{wallAt:ride.wallAt}),accepted],
 ['hidden tab',obs(atDoor,{hidden:true}),accepted],['uncertain identity',obs(atDoor,{scope:null}),accepted],
 ['changed identity',obs(atDoor,{scope:other}),accepted],
 ['door closed',obs(doorClosed),accepted],['same bus and stop on next cycle',obs(late),accepted],
 ['unknown visible instance',obs(atDoor,{frame:{...frame(atDoor),vehicleId:'another-instance'}}),accepted],
 ['no receipt',obs(atDoor),()=>null],
 ['different receipt cycle',obs(atDoor),key=>({...accepted(key),arrivalCycle:key.arrivalCycle+1})],
 ['different receipt scope',obs(atDoor),key=>({...accepted(key),scope:other})]
]){
 const result=silverTransferDoorAfterWake(ride,bus,o,reader);
 assert.equal(result,null,label);assert.equal(step(result),null,label);
}
for(const rate of [1.5,50]){
 const stayed=silverTransferDoorAfterWake(ride,bus,obs(atDoor,{paused:true,rate}),accepted);
 assert.equal(stayed,null);
 const recovered=silverTransferDoorAfterWake(ride,bus,obs(atDoor,{rate}),accepted);
 assert.equal(recovered.name,'银杏路');assert.equal(step(recovered).name,'银杏路地铁口');
}
console.log(JSON.stringify({oldProjectionAcceptsLaterCycle:true,vehicle:boarded.vehicleId,phase:atDoor,latePhase:late,negativeCases:12,
 nextStep:'walk to 银杏路地铁口 only',nativeReceipt:false,production:false}));
