import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {region,simulate} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {blocker,streetStops} from '../../site/city2d-geometry.js';
import {arterialHalf} from '../../site/city2d-network.js';
import {rail,express,section,laneOffset} from '../../site/city2d-corridors.js';
import {onRoad,roadCenter,throughLane,followLane,pedestrianRoadPlace} from '../../site/city2d-streets.js';
import {clearDriveHull,easingDriveHull,driveSurface,sweptDriveGround,streetDriveBoxes,approachDriveFixture} from '../../site/city2d-drive-ground.js';
import {roadVehicleContact,roadVehicleFootprint,stationaryRoadOverlap} from '../../site/city2d-traffic.js';
import {models} from '../../site/city2d-vehicles.js';
import {activeDepotTitle} from '../../site/city2d-depot-title.js';
import {chooseRegisteredDepotBay} from '../../site/city2d-depot-bays.js';
import {vehicleLights} from '../../site/city2d-vehicle-lights.js';
import {fleetPlate} from '../../site/city2d-fleet.js';

const src=readFileSync(new URL('../../site/city2d.js',import.meta.url),'utf8');
const part=(s,a,b)=>{const i=s.indexOf(a),j=s.indexOf(b,i+a.length);assert.ok(i>=0&&j>i,a);return s.slice(i,j)};
const before="      const [dx,dy]=!world63OwnerPlay||driveSurface(road,x,y)==='paved'\n       ?followLane(road,x-road.x,y-road.y,stepX,stepY):[stepX,stepY];\n      const nx=x+dx,ny=y+dy;\n      const hullAngle=world63OwnerPlay?heading+laneYaw:heading;\n      if(!clearRoad(nx,ny,hullAngle,false,world63OwnerPlay,hullAngle)){",after="      let [dx,dy]=!world63OwnerPlay||driveSurface(road,x,y)==='paved'\n       ?followLane(road,x-road.x,y-road.y,stepX,stepY):[stepX,stepY];\n      let nx=x+dx,ny=y+dy;\n      const hullAngle=world63OwnerPlay?heading+laneYaw:heading;\n      let clear=clearRoad(nx,ny,hullAngle,false,world63OwnerPlay,hullAngle);\n      // A taper's lane assist must not turn a valid manual input into a\n      // false curb stop. Retry only that same short, fully swept input;\n      // the existing moving-vehicle/pedestrian contact check still applies.\n      if(!clear&&world63OwnerPlay&&road.avenue?.edge&&(dx!==stepX||dy!==stepY)&&\n         clearRoad(x,y,hullAngle,false,false,hullAngle)&&sweptDriveGround(\n          {x,y,heading:hullAngle},{x:x+stepX,y:y+stepY,heading:hullAngle},\n          (u,v,a)=>clearRoad(u,v,a,false,false,hullAngle))){\n       dx=stepX;dy=stepY;nx=x+dx;ny=y+dy;clear=true\n      }\n      if(!clear){";
assert.equal(src.split(before).length,2);
const world=region(simulate(0));world.at(...streetStops.home.slice(0,2)).stops=streetStops;expand(world,0,()=>{});
const title=activeDepotTitle({now:15000,me:{caravan:{city:0,model:0,plate:fleetPlate(0,41),purchased:12000,insuredUntil:50000}}},i=>i===0);
assert.equal(title?.model,0);
const model=models.sedan,hull=(x,y,a)=>({...roadVehicleFootprint({x,y,angle:a,style:'sedan'}),level:'surface'});
const scope=part(src,'function inTunnel(', 'let roadTrip=null');
const movement=part(src,'    const direction=reverse?-1:1;', '    const offset=Math.atan2(Math.sin(tangent-heading)');
const make=(code,followLane)=>new Function('env',`
 const {world,express,rail,arterialHalf,onRoad,models,clearDriveHull,easingDriveHull,driveSurface,followLane,sweptDriveGround,
  approachDriveFixture,roadVehicleContact,hull,title,vehicleLights}=env;
 const world63OwnerPlay=true,coastService=false,garage={selected:title.model,distance:0},cars=[[0,0,0,0,'sedan']];
 let x,y,heading,bodyYaw,laneYaw=0;
 `+scope+`
 const now=()=>1,performance={now};
 return (p,dynamic=[])=>{
  ({x,y,heading}=p);bodyYaw=heading;garage.distance=0;
  const reverse=true,dt=1/60,tell=s=>messages.push(s),messages=[],contact=[];
  let throttle=72,tangent=heading,staticContactUntil=0,brakeUntil=0,wheelRoll=0;
  const carContactAt=(u,v,a,prior)=>roadVehicleContact(dynamic,hull(x,y,prior),hull(u,v,a));
  const stopOnVehicleContact=c=>{contact.push(c);throttle=0};
  `+code+`
  return {x,y,heading,messages,contact,throttle,distance:garage.distance,wheelRoll,lights:vehicleLights(3,{driving:true,reverse}),surface:driveSurface(world.at(x,y),x,y)}
 };
 `)({world,express,rail,arterialHalf,onRoad,models,clearDriveHull,easingDriveHull,driveSurface,followLane,sweptDriveGround,
  approachDriveFixture,roadVehicleContact,hull,title,vehicleLights});

const original=make(movement,followLane),fix=make(movement.replace(before,after),followLane);
test('actual original freight bay permits short legal game reverse and retains its hard stop',t=>{
 const candidate=chooseRegisteredDepotBay(world,title);assert.ok(candidate.ok);
 const {x,y,heading}=candidate.pickup;
 assert.deepEqual([world.at(x,y).key,x,y,heading],[241573312,7895433,8349728,0]);
 let current={x,y,heading},stop=null,fwd=null;
 for(let i=1;i<160;i++){
  const a=original(current),b=fix(current);
  assert.deepEqual(a,b);
  assert.equal(a.y,y);assert.equal(a.heading,heading);
  assert.equal(a.lights.beam,'off');assert.equal(a.lights.reversing,true);
  if(a.throttle===0){stop={step:i,x:a.x,last:current.x};break}
  assert.ok(a.x<current.x);assert.ok(a.wheelRoll<0);assert.equal(a.contact.length,0);
  current=a;if(i===8)fwd=a;
 }
 assert.ok(fwd.x<x&&x-fwd.x<10);
 assert.ok(stop&&x-stop.x<192);
 assert.equal(vehicleLights(3,{driving:false,reverse:true}).reversing,false);
 assert.equal(vehicleLights(3,{driving:true,reverse:false}).reversing,false);
 t.diagnostic(JSON.stringify({original:[x,y,heading],at8:[fwd.x,fwd.y],stop,speedKmh:72*3.6/24}));
});
