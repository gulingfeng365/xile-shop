import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {region,simulate,originY} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {blocker,streetStops} from '../../site/city2d-geometry.js';
import {arterialHalf} from '../../site/city2d-network.js';
import {rail,express,section,laneOffset,avenues} from '../../site/city2d-corridors.js';
import {onRoad,roadCenter,throughLane,followLane,pedestrianRoadPlace} from '../../site/city2d-streets.js';
import {clearDriveHull,easingDriveHull,driveSurface,sweptDriveGround,streetDriveBoxes,approachDriveFixture} from '../../site/city2d-drive-ground.js';
import {roadVehicleContact,roadVehicleFootprint,stationaryRoadOverlap} from '../../site/city2d-traffic.js';
import {models} from '../../site/city2d-vehicles.js';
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
  let throttle=120,tangent=heading,staticContactUntil=0,brakeUntil=0,wheelRoll=0;
  const carContactAt=(u,v,a,prior)=>roadVehicleContact(dynamic,hull(x,y,prior),hull(u,v,a));
  const stopOnVehicleContact=c=>{contact.push(c);throttle=0};
  `+code+`
  return {x,y,heading,messages,contact,throttle,distance:garage.distance,surface:driveSurface(world.at(x,y),x,y)}
 };
 `)({world,express,rail,arterialHalf,onRoad,models,clearDriveHull,easingDriveHull,driveSurface,followLane,sweptDriveGround,
  approachDriveFixture,roadVehicleContact,hull,title});

const testDrive=make(movement,followLane);
let bridge;
for(const avenue of avenues.filter(a=>a.city===1&&!a.tram)){
 for(let i=avenue.left+2;i<avenue.left+9;i++){
  const tile=world.at(i*840,originY(avenue.j));
  if(tile?.avenue?.bridge&&!tile.network?.tunnel&&!tile.avenue.edge){bridge=tile;break}
 }
}
assert.ok(bridge);
test('actual port-city outer lanes stay passable across a bridge landing in both directions',t=>{
 const samples=[];
 for(const d of [1,-1]){
  const x=bridge.x+(d===1?132:438),
   y=bridge.y+rail.mid+d*express.lanes.at(-1),
   heading=d===1?0:Math.PI;
  let p={x,y,heading};
  assert.ok(clearDriveHull(world,model,x,y,heading));
  for(let i=0;i<153;i++){
   const q=testDrive(p);
   assert.equal(q.contact.length,0);
   assert.equal(q.throttle,120,`stop at ${i} direction ${d}: ${p.x},${p.y}`);
   assert.ok(Math.abs(q.distance-2)<1e-6);
   assert.equal(q.y,y);
   p=q;
  }
  assert.ok(Math.abs(p.x-(x+d*306))<1e-6);
  samples.push({d,x,y,to:p.x});
 }
 t.diagnostic(JSON.stringify({tile:bridge.key,name:bridge.avenue.road,speed:120*3.6/24,samples}));
});