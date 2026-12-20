import assert from 'node:assert/strict';
import test from 'node:test';
process.env.CITY_NATIONAL='1';
const {region,simulate,width,originY}=await import('../site/city2d-region.js');
const {expand,districts}=await import('../site/city2d-roam.js');
const {streetStops,blocker}=await import('../site/city2d-geometry.js');
const {placeBlock}=await import('../site/city2d-grid.js');
const {compilePhysicalBus,compiledPhysicalBusAt,silverRightBus,silverRightRunAt,silverRightArrival,apricotBus}=await import('../site/city2d-physical-bus.js');
const {streetBusAccess,transitSize}=await import('../site/city2d-vehicles.js');
const {streetBusStandingPoint,visibleStreetBusBoarding,roadVehicleFootprint,drawTraffic,pedestrianVehicleBlocked}=await import('../site/city2d-traffic.js');
const {silverBusAt}=await import('../site/city2d-traffic-clock.js');
const {certifiedCityBusSpecs}=await import('../site/city2d-city-bus-certified.js');
const {southwestCityBusSpecs}=await import('../site/city2d-city-bus-southwest.js');
const {southCityBusSpecs}=await import('../site/city2d-city-bus-south.js');
const {westCityBusSpecs}=await import('../site/city2d-city-bus-west.js');
const {northeastCivicBusSpecs}=await import('../site/city2d-northeast-civic-bus-specs.js');
const {regionalGapCityBusSpecs}=await import('../site/city2d-city-bus-regional-gap.js');
const {federalAvenueBus}=await import('../site/city2d-federal-bus.js');
const {campusFederalBus}=await import('../site/city2d-campus-federal-bus.js');
const {xuelinBus}=await import('../site/city2d-xuelin-bus.js');
const {civicFeeder}=await import('../site/city2d-apricot-civic-geometry.js');

const world=region(simulate(0));
world.at(...streetStops.home.slice(0,2)).stops=streetStops;
expand(world,0,()=>{});
const walkable=(x,y)=>!blocker('street',x,y,world,true);
const specs=[
 silverRightBus,apricotBus,federalAvenueBus,campusFederalBus,xuelinBus,civicFeeder,
 ...certifiedCityBusSpecs,...southwestCityBusSpecs,...southCityBusSpecs,...westCityBusSpecs,
 ...northeastCivicBusSpecs,...regionalGapCityBusSpecs
];

function headingRight(bus,px,py){
 const c=Math.cos(bus.angle),s=Math.sin(bus.angle);
 return -(px-bus.x)*s+(py-bus.y)*c;
}
function canvas(orbit){
 const fills=[],labels=[],groundTrails=[];
 let path=[];const noop=()=>{};
 const c=new Proxy({orbit,fillStyle:null,strokeStyle:null,beginPath:()=>{path=[]},
  moveTo:(x,y)=>path.push([x,y]),lineTo:(x,y)=>path.push([x,y]),
  fill(){fills.push(this.fillStyle)},stroke(){if(this.strokeStyle==='#fbcd76')groundTrails.push(path)},
  fillText:s=>labels.push(s)},
  {get(o,key){return key in o?o[key]:noop}});
 return {c,fills,labels,groundTrails}
}
function sampleRoute(spec,route,i){
 const t=i?9000+route.legs[0].travel+.5:.5;
 return spec===silverRightBus?silverRightRunAt(t,route):compiledPhysicalBusAt(t,route);
}
function assertFiveInvariants(bus,route,mode='公交'){
 const door=streetBusAccess(bus,mode);
 const stand=streetBusStandingPoint(bus,door);
 const own={...roadVehicleFootprint(bus),kind:'bus',level:'surface',route:bus.route};
 const half=transitSize[mode][1]/2;
 assert.ok(door,bus.atStop+' door');
 assert.equal(door.side,1,bus.atStop+' interaction side');
 assert.ok(headingRight(bus,door.thresholdX,door.thresholdY)>=half-.5,bus.atStop+' threshold on vehicle right');
 assert.ok(headingRight(bus,door.curbX,door.curbY)>0,bus.atStop+' waiting curb on vehicle right');
 assert.ok(stand&&headingRight(bus,stand.x,stand.y)>0,bus.atStop+' standing point on vehicle right');
 assert.ok(walkable(stand.x,stand.y),bus.atStop+' standing point walkable');
 const along=Math.abs((stand.x-bus.x)*Math.cos(bus.angle)+(stand.y-bus.y)*Math.sin(bus.angle));
 const lat=Math.abs((stand.y-bus.y)*Math.cos(bus.angle)-(stand.x-bus.x)*Math.sin(bus.angle));
 assert.ok(along>own.halfLength||lat>own.halfWidth,bus.atStop+' standing point outside body');
 const inward=headingRight(bus,stand.x,stand.y)-headingRight(bus,door.thresholdX,door.thresholdY);
 assert.ok(inward>0,bus.atStop+' boarding heading approaches from the waiting side');
 assert.equal(visibleStreetBusBoarding(bus,bus,stand.x,stand.y,{walkable,bodies:[own]}),true,bus.atStop+' right-side boarding');
 const oppX=2*bus.x-stand.x,oppY=2*bus.y-stand.y;
 assert.equal(visibleStreetBusBoarding(bus,bus,oppX,oppY,{walkable,bodies:[own]}),false,bus.atStop+' opposite side cannot board');
 assert.equal(pedestrianVehicleBlocked([own],stand.x,stand.y,oppX,oppY),true,bus.atStop+' crossing the body is blocked');
 if(route){
  const drop=specDrop(bus,route);
  assert.ok(drop&&headingRight(bus,drop.x,drop.y)>0,bus.atStop+' alighting drop on vehicle right');
  const dropAlong=Math.abs((drop.x-bus.x)*Math.cos(bus.angle)+(drop.y-bus.y)*Math.sin(bus.angle));
  const dropLat=Math.abs((drop.y-bus.y)*Math.cos(bus.angle)-(drop.x-bus.x)*Math.sin(bus.angle));
  assert.ok(dropAlong>own.halfLength||dropLat>own.halfWidth,bus.atStop+' alighting drop outside body');
 }
 const seen=canvas(0),hidden=canvas(Math.PI);
 drawTraffic(seen.c,[bus],0);drawTraffic(hidden.c,[bus],0);
 assert.equal(seen.fills.includes('#1b322c')||seen.fills.includes('#efbd68'),true,bus.atStop+' right door remains visible');
 assert.equal(hidden.fills.includes('#1b322c')||hidden.fills.includes('#efbd68'),true,bus.atStop+' reverse orbit still shows the right door');
 assert.deepEqual(seen.labels,['车门侧']);
 assert.deepEqual(hidden.labels,['车门侧']);
 assert.deepEqual(seen.groundTrails,[[[door.thresholdX-bus.x,door.thresholdY-bus.y],[stand.x-bus.x,stand.y-bus.y]]]);
 assert.deepEqual(hidden.groundTrails,seen.groundTrails);
}
function specDrop(bus,route){
 const stop=route.stations.find(s=>s.name===bus.atStop);
 return stop?{x:stop.footX,y:stop.footY}:streetBusStandingPoint(bus);
}

test('compilable road buses keep right-side door render, interaction, waiting, boarding heading and alighting drop',()=>{
 const seen=new Set();
 let compiled=0,endpoints=0;
 const skipped=[];
 for(const spec of specs){
  if(seen.has(spec.key))continue;
  seen.add(spec.key);
  const route=compilePhysicalBus(world,spec);
  if(!route){skipped.push(spec.name);continue}
  compiled++;
  for(const i of [0,1]){
   const bus=sampleRoute(spec,route,i);
   assert.equal(bus.atStop,route.stations[i].name);
   assert.equal(bus.nextStop,route.stations[1-i].name);
   assert.ok(Number.isFinite(bus.angle));
   assertFiveInvariants(bus,route,spec.mode||'公交');
   endpoints++;
  }
 }
 assert.ok(compiled>=90,'most certified circuits still compile');
 assert.equal(endpoints,compiled*2);
 assert.ok(!skipped.includes('银杏 1 路'));
});

test('银杏 1 路 eastbound uses the north-street south berth and alights on the same right curb',()=>{
 const route=compilePhysicalBus(world,silverRightBus);
 assert.ok(route);
 const east=silverRightRunAt(.5,route),west=silverRightRunAt(9000+route.legs[0].travel+.5,route);
 assert.equal(east.atStop,'银杏路');
 assert.equal(west.atStop,'大学路');
 assert.ok(Math.abs(east.angle)<.2,'eastbound heading');
 assert.ok(Math.abs(Math.abs(west.angle)-Math.PI)<.2,'westbound heading');
 assert.deepEqual(route.stations.map(s=>[s.footX,s.footY]),[[7843625,8346762],[7844220,8347161]]);
 const ride={silverStop:true,silverGeometry:route,boardedPhase:.5,from:'银杏路',to:'大学路',
  arrivalPhase:east.arrivalPhase,serviceRevision:east.groundRevision};
 assert.deepEqual(silverRightArrival(ride,route,ride.arrivalPhase+.2),{x:7844220,y:8347161});
 const back={...ride,boardedPhase:9000+route.legs[0].travel+.5,from:'大学路',to:'银杏路',
  arrivalPhase:west.arrivalPhase,serviceRevision:west.groundRevision};
 assert.deepEqual(silverRightArrival(back,route,back.arrivalPhase+.2),{x:7843625,y:8346762});
 assertFiveInvariants(east,route);
 assertFiveInvariants(west,route);
});

test('legacy shared north-curb eastbound sample is no longer a passenger door',()=>{
 const stops=[districts.find(q=>q[0]==='银杏路'),['大学路',...placeBlock(0,1,0)]].map(([,i,j])=>{
  const t=world.at(i*width,originY(j)),[x,y]=t.key?t.stops['stop'+t.key]:streetStops.bus;
  const center=t.y+280+(t.dy||0);
  return {x,y:center+(y<center?-24:24),doorY:y}
 });
 const east=silverBusAt(0,stops),west=silverBusAt(23000,stops);
 assert.equal(east.atStop,'银杏路');
 assert.equal(streetBusAccess(east),null);
 assert.equal(streetBusAccess(west)?.side,1);
});

test('standard coaches reject a left passenger door and keep rail platforms out of this gate',()=>{
 const coach={bus:true,atStop:'竖街',stopped:true,x:0,y:0,angle:Math.PI/2,doorX:-30,doorY:40,footX:-40,footY:40,mode:'大巴',color:'#25836c'};
 assert.equal(streetBusAccess(coach,'大巴').side,1);
 assert.equal(streetBusAccess({...coach,doorX:30,footX:40},'大巴'),null);
 const rail={...coach,doorX:30,footX:40,mode:'地铁'};
 assert.equal(streetBusAccess(rail,'地铁')?.side,-1);
});
