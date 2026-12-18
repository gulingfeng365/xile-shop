// Deterministic local route, no network, player storage, or game settlement.
// Run from checkout: CITY_NATIONAL=1 node --experimental-default-type=module tools/test-city2d-taxi-passenger-fixture.mjs
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {region,simulate} from '../site/city2d-region.js';
import {streetStops,blocker} from '../site/city2d-geometry.js';
import {expand} from '../site/city2d-roam.js';
import {parkingBays,pedestrianRoadPlace,onRoad} from '../site/city2d-streets.js';
import {walkingConnectionDistance,planVerifiedPublicTrip} from '../site/city2d-traffic-clock.js';
import {clearDriveHull} from '../site/city2d-drive-ground.js';
import {catalog} from '../site/city2d-catalog.js';
import {createTaxiPassengerFixture} from '../development/society/taxi-passenger-fixture.mjs';

const world=region(simulate(0));
world.at(...streetStops.home.slice(0,2)).stops=streetStops;
expand(world,0,()=>{});
const p=(x,y)=>({x,y});
const park=(id,kind,tileKey,x,y)=>{
 const tile=world.at(x,y);
 assert.equal(tile.key,tileKey);
 const bay=parkingBays(tile).find(q=>q.dir===1&&tile.x+q.x===x&&tile.y+q.y===y);
 assert.ok(bay,id+' not the real painted eastbound bay');
 return {id,kind,vehicleStop:p(x,y),foot:p(x,y+34)};
};
const pickup=park('silver-west-east-bound-bay','pickup',241469105,7843741,8346766);
const end=park('silver-east-east-bound-bay','destination',241469106,7844581,8346766);
const feet=p(7843811,8346806);
const spawn=p(7843651,8346718);
const route=[pickup.vehicleStop,p(7843771,8346766),p(7843831,8346718),
 p(7844491,8346718),p(7844551,8346766),end.vehicleStop];
function isPaved(a,b) {
 const n=Math.ceil(Math.hypot(a.x-b.x,a.y-b.y)/2);
 for(let i=0;i<=n;i++){
  const f=i/n,x=a.x+(b.x-a.x)*f,y=a.y+(b.y-a.y)*f,t=world.at(x,y);
  if(!onRoad(t,x,y)||!clearDriveHull(world,taxiModel.model,x,y,0))return false;
 }
 return true;
}
const walkable=(x,y)=>!blocker('street',x,y,world,true);
const exactPassengerPoint=({vehicleStop:s,foot:f})=>{
 const tile=world.at(s.x,s.y);
 return parkingBays(tile).some(q=>q.dir===1&&tile.x+q.x===s.x&&tile.y+q.y===s.y)&&
  f.x===s.x&&f.y>s.y+20&&walkable(f.x,f.y)&&!pedestrianRoadPlace(world.at(f.x,f.y),f.x,f.y);
};
let ms=0;
const taxiModel=catalog['v-sun'];
assert.equal(taxiModel.name,'晨光出租');
assert.equal(taxiModel.kit,'taxi');
const ops={vehicle:{instanceId:'lab-existing-amber-1',modelId:'v-sun',position:spawn},
 places:new Map([[pickup.id,pickup],[end.id,end]]),
 approach:{pickup:pickup.id,path:[spawn,p(7843711,8346766),pickup.vehicleStop]},
 routes:new Map([[end.id,route]]),clock:()=>ms,
 walk:(a,b)=>walkingConnectionDistance(a,b,{width:world.w,walkable}),legalPickup:exactPassengerPoint,paved:isPaved,speed:180};
import {silverRightBus,compilePhysicalBus,silverRightRunAt} from '../site/city2d-physical-bus.js';
import {streetBusStandingPoint} from '../site/city2d-traffic.js';
import {isolatedDispatchChoice} from '../development/society/transit-mode-dispatch-fixture.mjs';

const city=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
const actual=city.match(/allowedModes\?\?new Set\(Array\.from\(document\.querySelectorAll\(('[^']+')\),p=>p\.value\)\)/);
assert.ok(actual,'actual Finder checkbox filter must remain the tested seam');
const actualRead=Function('document','return '+actual[0].replace('allowedModes??',''));
assert.match(city,/const connected=new Set\(\['公交','地铁'\]\)/,'taxi must not be falsely treated as offered by production');
const selected='#publicModeFilters input[value]:checked:enabled';
const compile=compilePhysicalBus(world,silverRightBus);
const first=silverRightRunAt(1,compile,silverRightBus.key);
const second=silverRightRunAt(9001+compile.legs[0].travel,compile,silverRightBus.key);
const busLine={mode:'公交',name:'银杏 1 路',route:silverRightBus.key};
const platforms=new Map([[first.atStop,streetBusStandingPoint(first)],[second.atStop,streetBusStandingPoint(second)]]);
const busData=[{from:first.atStop,to:second.atStop,line:busLine},{from:second.atStop,to:first.atStop,line:busLine}];
const busPlan=(from,to,modes)=>planVerifiedPublicTrip({from,destination:to.foot,
 services:busData,floorPoint:stop=>platforms.get(stop),modes,verifiedWalking:ops.walk});
const proofTaxi=createTaxiPassengerFixture(ops);
// Pick one legal footpoint for which both routes can be proposed. Use genuine
// topology and no spoofed weights; test asserts neither mode wins by fake geometry.
const points=[feet,platforms.get(first.atStop),platforms.get(second.atStop)];
for(const anchor of points.slice())for(const dx of [-120,0,120])for(const dy of [-120,0,120])
 points.push(p(anchor.x+dx,anchor.y+dy));
const from=points.find(f=>walkable(f.x,f.y)&&proofTaxi.preview(f,end.id)&&busPlan(f,end,new Set(['公交'])).kind==='bus');
assert.ok(from,JSON.stringify({points,platforms:[...platforms],near:points.map(f=>[proofTaxi.preview(f,end.id)?.access,busPlan(f,end,new Set(['公交'])).kind])}));

function scene(){
 // This DOM adapter deliberately recognizes only the exact production selector.
 // It models checked/enabled/attached, not a browser login or a formal taxi function.
 const bus={value:'公交',checked:true,enabled:true,attached:true};
 const cab={value:'出租车',checked:true,enabled:true,attached:true};
 const modes=[bus,cab],sampled=[],authorized=[];
 const document={querySelectorAll(selector){assert.equal(selector,selected);return modes.filter(m=>m.checked&&m.enabled&&m.attached)}};
 const taxi=createTaxiPassengerFixture(ops);
 let busLive=true;
 const pilot=isolatedDispatchChoice({
  allow:()=>actualRead(document),readFeet:()=>from,
  sampleBus:(a,b,m)=>{sampled.push('公交');return busLive?busPlan(a,b,m):null},
  sampleTaxi:(a,b)=>{sampled.push('出租车');return taxi.preview(a,b.id)},
  requestBus:(a,b,plan)=>{authorized.push('公交');return {route:plan.legs[0].line.route}},
  requestTaxi:(a,b)=>{authorized.push('出租车');return taxi.request(a,b.id)}
 });
 return {pilot,bus,cab,taxi,sampled,authorized,closeBus(){busLive=false}};
}
const busOnly=scene();busOnly.cab.checked=false;
const busPreview=busOnly.pilot.preview(end);
assert.equal(busPreview.mode,'公交');assert.equal(busOnly.taxi.snapshot(),null);
assert.deepEqual(busOnly.pilot.confirm(busPreview.token),{route:'silver-bus:01'});
assert.deepEqual(busOnly.authorized,['公交']);assert.deepEqual(new Set(busOnly.sampled),new Set(['公交']));
assert.equal(busOnly.taxi.snapshot(),null);

const taxiOnly=scene();taxiOnly.bus.checked=false;
const taxiPreview=taxiOnly.pilot.preview(end);
assert.equal(taxiPreview.mode,'出租车');assert.equal(taxiOnly.taxi.snapshot(),null);
const called=taxiOnly.pilot.confirm(taxiPreview.token);
assert.equal(called.state,'waiting');assert.equal(called.vehicleId,'lab-existing-amber-1');
assert.equal(taxiOnly.pilot.confirm(taxiPreview.token),null);
assert.deepEqual(taxiOnly.authorized,['出租车']);assert.deepEqual(new Set(taxiOnly.sampled),new Set(['出租车']));

const neither=scene();neither.cab.checked=false;neither.bus.checked=false;
assert.equal(neither.pilot.preview(end),null);
assert.equal(neither.pilot.confirm(1),null);
assert.deepEqual(neither.sampled,[]);assert.deepEqual(neither.authorized,[]);assert.equal(neither.taxi.snapshot(),null);

for(const method of ['checked','enabled','attached']){
 const s=scene();s.bus.checked=false;const old=s.pilot.preview(end);
 assert.equal(old.mode,'出租车');
 s.cab[method]=false;
 assert.equal(s.pilot.confirm(old.token),null);assert.equal(s.taxi.snapshot(),null);assert.deepEqual(s.authorized,[]);
}
const noSubstitution=scene();const old=noSubstitution.pilot.preview(end);
assert.equal(old.mode,'公交');noSubstitution.closeBus();
assert.equal(noSubstitution.pilot.confirm(old.token),null);assert.equal(noSubstitution.taxi.snapshot(),null);assert.deepEqual(noSubstitution.authorized,[]);
const updated=noSubstitution.pilot.preview(end);assert.equal(updated.mode,'出租车');
assert.equal(noSubstitution.pilot.confirm(old.token),null);
assert.equal(noSubstitution.pilot.confirm(updated.token).state,'waiting');
console.log(JSON.stringify({from,end:end.foot,bus:busLine.route,taxi:called.vehicleId,wrongDispatches:0,unselected:0,website:false}));
