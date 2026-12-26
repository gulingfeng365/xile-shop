import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
process.env.CITY_NATIONAL='1';
const {busSeatScope}=await import('../site/city2d-bus-continuation.js');
const {streetBusStandingPoint,visibleStreetBusBoarding}=await import('../site/city2d-traffic.js');
const {compilePhysicalBus,silverRightBus,silverRightRunAt}=await import('../site/city2d-physical-bus.js');
const {region,simulate}=await import('../site/city2d-region.js');
const {expand}=await import('../site/city2d-roam.js');
const {streetStops,blocker}=await import('../site/city2d-geometry.js');
const world=region(simulate(0));world.at(...streetStops.home.slice(0,2)).stops=streetStops;expand(world,0,()=>{});
const route=compilePhysicalBus(world,silverRightBus),bus=silverRightRunAt(1000,route);
const start=streetBusStandingPoint(bus),end=streetBusStandingPoint(silverRightRunAt(bus.arrivalPhase,route));
const scope='a'.repeat(64);
const source=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
const handler=source.slice(source.indexOf('function installStreetActions(){'),source.indexOf('\ninstallStreetActions();'));
function run(overrides={}){
 const context={syncStreetActions(){},world63OwnerPlay:true,streetTramRide:null,car:false,indoor:()=>false,sessionStorage:{},
  silverRide:{key:bus.route,scope,from:bus.atStop,to:bus.nextStop,lastPhase:1000,arrivalPhase:bus.arrivalPhase},
  society:{trafficTime:()=>1000,live:()=>true,visualReturnScope:()=>scope,sessionRejected:()=>false},
  silverTraffic:()=>bus,renderedBuses:new Map([[bus.route,bus]]),roadBodies:[],busSeatScope,
  streetBusStandingPoint,visibleStreetBusBoarding,walkable:(x,y)=>!blocker('street',x,y,world,true),
  transportStops:new Map([[bus.atStop,start],[bus.nextStop,end]]),transitPlatformPoint:p=>p,
  x:bus.x,y:bus.y,canvas:{dataset:{passenger:'公交',busPhase:'1000'}},busHud:{},tell:()=>{},
  stop:()=>{},destinations:()=>{},refresh:()=>{},rememberStreetView:()=>{},...overrides};
 return new Function(...Object.keys(context),`
  let cleared=false,cancelled=false;
  const $=()=>button,button={},cancelAutoTrip=()=>{cancelled=!silverRide},
   clearBoardedRide=()=>{cleared=true};
  ${handler}
  installStreetActions();button.onclick();
  return {x,y,cleared,cancelled,riding:!!silverRide};
 `)(...Object.values(context));
}
test('leaving at the origin uses the open door of the current bus, never the future destination',()=>{
 assert.ok(Math.hypot(start.x-end.x,start.y-end.y)>100);
 assert.deepEqual(run(),{...start,cleared:true,cancelled:true,riding:false});
});
test('manual exit holds the seat on missing door, obstructed ground, changed identity or travel',()=>{
 for(const changes of [{renderedBuses:new Map()},{walkable:()=>false},
  {society:{trafficTime:()=>1000,live:()=>true,visualReturnScope:()=>null,sessionRejected:()=>false}},
  {silverTraffic:()=>({...bus,stopped:false})},{silverTraffic:()=>({...bus,arrivalPhase:bus.arrivalPhase+1000})}]){
  assert.deepEqual(run(changes),{x:bus.x,y:bus.y,cleared:false,cancelled:false,riding:true});
 }
});
