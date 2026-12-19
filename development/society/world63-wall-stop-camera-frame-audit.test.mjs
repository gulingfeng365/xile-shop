import assert from 'node:assert/strict';
import {coreX,coreY} from '../../site/city2d-grid.js';
import {camera,streetBearing} from '../../site/city2d-orbit.js';
import {drivingLookTarget,createDrivingLook} from '../../site/city2d-projection.js';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {region,simulate} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {streetStops} from '../../site/city2d-geometry.js';
import {arterialHalf} from '../../site/city2d-network.js';
import {rail,express,section,laneOffset} from '../../site/city2d-corridors.js';
import {onRoad,roadCenter,throughLane,followLane} from '../../site/city2d-streets.js';
import {clearDriveHull,easingDriveHull,driveSurface,sweptDriveGround,streetDriveBoxes,approachDriveFixture} from '../../site/city2d-drive-ground.js';
import {roadVehicleContact,roadVehicleFootprint,stationaryRoadOverlap} from '../../site/city2d-traffic.js';
import {models} from '../../site/city2d-vehicles.js';
import {chooseRegisteredDepotBay} from '../../site/city2d-depot-bays.js';
import {activeDepotTitle} from '../../site/city2d-depot-title.js';
import {fleetPlate} from '../../site/city2d-fleet.js';

const src=readFileSync(new URL('../../site/city2d.js',import.meta.url),'utf8');
const part=(s,a,b)=>{const i=s.indexOf(a),j=s.indexOf(b,i+a.length);assert.ok(i>=0&&j>i,a);return s.slice(i,j)};
const world=region(simulate(0));world.at(...streetStops.home.slice(0,2)).stops=streetStops;expand(world,0,()=>{});
const title=activeDepotTitle({now:15000,me:{caravan:{city:0,model:0,plate:fleetPlate(0,41),purchased:12000,insuredUntil:50000}}},i=>i===0);
assert.equal(title?.model,0);
const model=models.sedan,hull=(x,y,a)=>({...roadVehicleFootprint({x,y,angle:a,style:'sedan'}),level:'surface'});
const scope=part(src,'function inTunnel(', 'let roadTrip=null');
const movement=part(src,'    const direction=reverse?-1:1;', '    const offset=Math.atan2(Math.sin(tangent-heading)');
const make=(code,followLane)=>new Function('env',`
 const {world,express,rail,arterialHalf,onRoad,models,clearDriveHull,easingDriveHull,driveSurface,followLane,sweptDriveGround,
  approachDriveFixture,roadVehicleContact,hull,title}=env;
 const world63OwnerPlay=true,coastService=false,garage={selected:title.model,distance:0},cars=[[0,0,0,0,'sedan']];
 let x,y,heading,bodyYaw,laneYaw=0;
 `+scope+`
 const now=()=>1,performance={now};
 return (p,dynamic=[])=>{
  ({x,y,heading}=p);bodyYaw=heading;garage.distance=0;
  const reverse=false,dt=1/60,tell=s=>messages.push(s),messages=[],contact=[];
  let throttle=240,tangent=heading,staticContactUntil=0,brakeUntil=0,wheelRoll=0;
  const carContactAt=(u,v,a,prior)=>roadVehicleContact(dynamic,hull(x,y,prior),hull(u,v,a));
  const stopOnVehicleContact=c=>{contact.push(c);throttle=0};
  `+code+`
  return {x,y,heading,messages,contact,throttle,distance:garage.distance,surface:driveSurface(world.at(x,y),x,y)}
 };
 `)({world,express,rail,arterialHalf,onRoad,models,clearDriveHull,easingDriveHull,driveSurface,followLane,sweptDriveGround,
  approachDriveFixture,roadVehicleContact,hull,title});
const base=world.at(7893582,8349356);
const drawCode=part(src,'  const {w,h,d}=size,base=', '  const flatCabin=flatTrainCabin()');
function cameraRun(size){
 return new Function('env',`
  const {size,world,coreX,coreY,camera,angle,createDrivingLook,drivingLookTarget}=env;
  const drivingLook=createDrivingLook(),world63OwnerPlay=true,car=true,indoor=()=>false,roadTrip=null,scene=null,drawingLandscape=false,yaw=0,perspective=false,zoom=1;
  const clamp=(a,b,c)=>Math.min(c,Math.max(b,a));
  return (t,{x,y,heading,throttle},landmark)=>{
  `+drawCode+`
  const q=camera(angle(),x,y,w,h,scale,ox,oy,true);
  const at=(a,b)=>[q.sx+(a-x)*scale,q.sy+(b-y)*q.pitch*scale];
  return {scale,own:at(x,y),target:at(...landmark),lead:[driveLookX,driveLookY],pitch:q.pitch};
  };
 `)({world,coreX,coreY,camera,angle:()=>streetBearing(0),createDrivingLook,drivingLookTarget,size});
}
const move=make(movement,followLane);
test('same fixed wall and sedan: the real stopped frame does not jump the map',t=>{
 const p={x:7894772,y:8347715.5,heading:0,throttle:240},landmark=[7894821,8347715.5];
 const tile=world.at(7894962,8347715.5);
 assert.equal(tile.key,241510824);
 const box=streetDriveBoxes(tile).find(([u,v,w,h])=>tile.x+u===landmark[0]&&tile.y+v+h/2===landmark[1]&&w===282&&h===235);
 assert.ok(box,'real wall taken from original street fixtures');
 assert.ok(clearDriveHull(world,model,p.x,p.y,p.heading));
 const approach=move(p),stop=move(approach);
 assert.deepEqual([approach.distance,approach.throttle,stop.distance,stop.throttle],[4,240,1,0]);
 assert.equal(stop.surface,'paved');
 assert.ok(stop.messages.some(x=>x.includes('固定障碍')));
 for(const [w,h] of [[320,1120],[360,780],[412,915],[667,375]]){
  const run=cameraRun({w,h,d:1});
  for(let k=0;k<60;k++)run(k*1000/60,p,landmark);
  const q=run(1000,approach,landmark);
  const r=run(1016.667,stop,landmark);
  const sceneShift=Math.hypot(r.target[0]-q.target[0],r.target[1]-q.target[1]);
  const carShift=Math.hypot(r.own[0]-q.own[0],r.own[1]-q.own[1]);
  assert.ok(sceneShift<12&&carShift<12);
  assert.ok(Math.abs((carShift-sceneShift)-stop.distance*q.scale)<1e-7);
  t.diagnostic(JSON.stringify({w,h,sceneShift,carShift}));
 }
});
test('verified original registered bay can support a short ordinary gear HUD observation',t=>{
 const bay=chooseRegisteredDepotBay(world,title);
 assert.ok(bay.ok);
 const p=bay.pickup;let q=p;
 for(let i=0;i<6;i++){
  q=move(q);
  assert.equal(q.throttle,240);
  assert.ok(q.distance>=3.99);
 }
 t.diagnostic(JSON.stringify({from:[p.x,p.y,p.heading],to:[q.x,q.y],surface:q.surface,tile:world.at(p.x,p.y).key}));
});
