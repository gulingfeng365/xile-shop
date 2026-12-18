
import assert from 'node:assert/strict';
import test from 'node:test';
import {region,simulate} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {blocker,streetStops} from '../../site/city2d-geometry.js';
import {activeDepotTitle,ownerVehiclePlate,registeredParkedLocations} from '../../site/city2d-depot-title.js';
import {fleet,fleetPlate} from '../../site/city2d-fleet.js';
import {freightApron,chooseRegisteredDepotBay} from '../../site/city2d-depot-bays.js';
import {clearDriveHull,driveSurface,pickupDoorPoint,vehicleDoor} from '../../site/city2d-drive-ground.js';
import {models} from '../../site/city2d-vehicles.js';
import {motorway,verifiedRoadMouth,roadLabel} from '../../site/city2d-highway.js';
import {nearestSeat} from '../../site/city2d-nation.js';
import {readFileSync} from 'node:fs';
const source=readFileSync(new URL('../../site/city2d.js',import.meta.url),'utf8');
const oldAnchor=" const locateVehicle=button('定位我的车辆',()=>{\n  finder.close();markRegisteredPickup()\n });",nextAnchor=" const locateVehicle=button('定位我的车辆',()=>{\n  finder.close();nextRegisteredRoad=null;markRegisteredPickup()\n });";
assert.equal(source.split(nextAnchor).length,2);
const original=source.replace(nextAnchor,oldAnchor);
const part=(s,a,b)=>{const i=s.indexOf(a),j=s.indexOf(b,i+1);assert.ok(i>=0&&j>i,a);return s.slice(i,j);};
const extract=s=>({
 finder:part(s," const locateVehicle=button('定位我的车辆'"," locateVehicle.id="),
 title:part(s,"function registeredTitle(","function setCar("),
 action:part(s,"function readyOfficialVehicleDoor(","$('vehicle').onclick="),
 begin:part(s,"let nextRegisteredRoad=null;","function leaveRoad("),
 publicSelect:part(s," const select=entry=>{"," let shownMatches=")
});
const program={old:extract(original),next:extract(source)};
const world=region(simulate(0));world.at(...streetStops.home.slice(0,2)).stops=streetStops;expand(world,0,()=>{});
const depot=freightApron(world,0);
const parked={x:depot.x+2,y:depot.y,heading:depot.heading};
assert.equal(world.at(parked.x,parked.y).key,241573312);
assert.ok(clearDriveHull(world,models.sedan,parked.x,parked.y,parked.heading));
assert.equal(nearestSeat(parked.x,parked.y),0);
const route=motorway(parked.x,parked.y,1,{surveyOnly:true});
assert.equal(route?.steps[0]?.id,'T0087');
const streetMouth=verifiedRoadMouth(route,parked,()=>false);
assert.equal(streetMouth.state,'before-entry');
assert.equal(driveSurface(world.at(streetMouth.target.x,streetMouth.target.y),streetMouth.target.x,streetMouth.target.y),'paved');
const cities=['喜乐城','云埠市'];
const entry={city:1,name:'云埠市',key:'city:1',point:()=>[route.point(route.length-80).x,route.point(route.length-80).y]};
const snap={now:15000,me:{caravan:{city:0,model:0,purchased:12000,insuredUntil:50000,plate:fleetPlate(0,41)}}};
function fixture(k){
 const p=program[k],build=new Function('world','parked','snap','entry','activeDepotTitle','ownerVehiclePlate','registeredParkedLocations','cars','chooseRegisteredDepotBay','clearDriveHull','driveSurface','pickupDoorPoint','vehicleDoor','models','blocker','motorway','verifiedRoadMouth','nearestSeat','roadLabel','cityNames','assert',`
 let x=parked.x+80,y=parked.y,heading=0,bodyYaw=0,car=false,roadTrip=null,registeredParked=null,drivingRegistered=null,waypoint=null;
 const world63OwnerPlay=true,national=true,indoor=()=>false,cycleRide=false,cab=false,bridgeRide=false,passage=false,silverRide=false,coastRide=false;
 const garage={selected:0},scope='a'.repeat(64),records={};
 const society={tradeSnapshot:()=>snap,visualReturnScope:()=>scope,canDrive:i=>i===0};
 const parkedLocations=registeredParkedLocations(),messages=[],mouths=[];
 const finder={close(){},querySelector(){return {textContent:''}}};
 const $=k=>k==='motorwayMode'?{checked:true}:k==='travel'?finder:{textContent:'',replaceChildren(){}};
 const button=(text,click)=>({text,click}),tell=s=>messages.push(s),column=x=>Math.floor(x/840);
 const setWaypoint=p=>{waypoint=p};
 const stop=()=>{},clearInput=()=>{},openDestinationFinder=()=>{};
 const pickupGuard=i=>({halfWidth:models[cars[i][4]][1],walkable:(u,v)=>!blocker('street',u,v,world,true),clear:(u,v,a)=>clearRoad(u,v,a)});
 const clearRoad=(u,v,a)=>clearDriveHull(world,models.sedan,u,v,a);
 const blockIndoorFinderRoute=()=>false,resolveMapAccess=(name,point)=>({name,point});
 const selectFormalDestination=()=>{throw Error('expected explicit cross-city driving chooser')};
 const entryGate=(...x)=>{const m=verifiedRoadMouth(...x);mouths.push(m);return m};
 let admissions=0;
 function setCar(on){
  assert.equal(on,true);assert.equal(readyOfficialVehicleDoor(),true);
  const loc=vehicleDoor(registeredParked.spot,x,y,pickupGuard(registeredParked.model));
  assert.ok(loc);x=loc.x;y=loc.y;heading=bodyYaw=loc.heading;car=true;drivingRegistered=registeredParked.key;setWaypoint(null);admissions++
 }
 `+p.title+p.action+p.begin.replace("const mouth=verifiedRoadMouth(","const mouth=entryGate(")+p.publicSelect+p.finder+`
 parkedLocations.put(scope,registeredTitle().key,parked);
 return {select:()=>select(entry),locate:locateVehicle.click,drive:useOfficialMapVehicleAction,
  walkToDoor(){assert.ok(waypoint?.depotKey);[x,y]=[waypoint.x,waypoint.y]},view(){return {car,roadTrip,waypoint,pending:nextRegisteredRoad?.destination,mouths,admissions,messages:[...messages],parked:registeredParked?.spot}}};
 `)(world,parked,snap,entry,activeDepotTitle,ownerVehiclePlate,registeredParkedLocations,fleet,chooseRegisteredDepotBay,clearDriveHull,driveSurface,pickupDoorPoint,vehicleDoor,models,blocker,motorway,verifiedRoadMouth,nearestSeat,roadLabel,cities,assert);
 return build
}
test('existing formal standalone locator cannot silently reactivate a previous cross-city intent',()=>{
 for(const [mode,expect] of [['old',true],['next',false]]){
  const f=fixture(mode);f.select();
  assert.equal(f.view().pending,1);assert.equal(f.view().car,false);
  f.locate();f.walkToDoor();f.drive();
  const q=f.view();assert.equal(q.admissions,1);assert.equal(q.car,true);assert.equal(q.roadTrip,null);
  assert.equal(q.pending,undefined);
  assert.equal(q.mouths.length,expect?1:0);
  assert.equal(q.waypoint?.name,expect?'公路接入参考点':undefined);
  assert.deepEqual(q.parked,parked);
 }
});
test('explicit cross-city selection still attempts the physical entrance after boarding',()=>{
 const f=fixture('next');f.select();f.walkToDoor();f.drive();
 const q=f.view();assert.equal(q.mouths.length,1);assert.equal(q.mouths[0].state,'before-entry');assert.equal(q.waypoint.name,'公路接入参考点');assert.equal(q.roadTrip,null);
});
