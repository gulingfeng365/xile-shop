// Run again on the isolated, wired copy. These exercises extract the real
// owner entry points. They never replace city2d.js in a working tree.
import test from 'node:test';
import assert from 'node:assert/strict';
import {runInNewContext} from 'node:vm';
import {readFileSync} from 'node:fs';
import {beamFootprint} from '../site/city2d-vehicle-lights.js';
import {roadVehicleFootprint} from '../site/city2d-traffic.js';
import {fleet} from '../site/city2d-fleet.js';
import {models} from '../site/city2d-vehicles.js';
import {catalogItem} from '../site/city2d-gear-catalog.js';
import {combatVehicleFleetIndex,ownedCombatVehicles} from '../site/city2d-combat-vehicles.js';
import {combatParkingKey,combatParkLabel,chooseCombatVehicleBay} from '../site/city2d-combat-parking.js';
import {clearDriveHull,clearDriveStep,clearLakeTunnel,pickupDoorPoint} from '../site/city2d-drive-ground.js';

assert.equal(process.env.CITY_NATIONAL,'1');
const source=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
const integrated={skip:!source.includes('clearLakeTunnel')&&'apply the team3 wiring in an isolated copy'};
function section(start,end){
 const a=source.indexOf(start),b=source.indexOf(end,a+start.length);
 assert.ok(a>=0&&b>a,start+' … '+end);
 return source.slice(a,b);
}

test('only projected light enters the screen before a car or bus, including read-only and hidden frames',integrated,()=>{
 const code=section('function localRoadBody(v){','function drivenStreetStyle()')+
  section('const cos=Math.cos(cam.a),sin=Math.sin(cam.a);\n   const held=busFrame?',
   'if(busFrame)busVisualContinuity.remember(busFrame,renderedBuses.values());');
 function paint(v,{night=true,tunnel=false,held=false,viewer=false}={}){
  const beams=[],bodies=[],full=[],actors=[],renderedBuses=new Map(),dataset={};
  runInNewContext(code,{
   x:0,y:0,w:840,h:680,scale:1,cam:{sx:0,sy:0,a:0,pitch:1},ctx:{},t:0,night,
   actors,moving:held?[]:[v],busFrame:held,busVisualContinuity:{visualOnly:()=>[v]},
   renderedBuses,canvas:{dataset},world63OwnerPlay:!viewer,world63ReadOnly:viewer,
   world:{at:()=>({})},inTunnel:()=>tunnel,roadVehicleFootprint,beamFootprint,
   beams:(c,x,y,a,model,mode)=>beams.push({x,y,a,model,mode}),
   addRoadBody:p=>bodies.push(p),cameraFocus:()=>true,drawTraffic:(c,frames)=>full.push(...frames),
   localBuses:v.bus?[v]:[],busOcclusionBounds:()=>({})
  });
  for(const item of actors)item.draw();
  return {beams,bodies,full,actors,renderedBuses,dataset};
 }
 const car={x:992.85,y:330,angle:Math.PI,shape:'v-box',driver:true};
 const bus={...car,x:1008,bus:true,route:'service'};
 for(const v of [car,bus]){
  const {halfLength,halfWidth}=roadVehicleFootprint(v);
  assert.ok(v.x-beamFootprint('low',halfLength,halfWidth).end<840);
  for(const viewer of [true,false]){
   const frame=paint(v,{viewer});
   assert.equal(frame.beams.length,1);
   const light=frame.beams[0];
   assert.equal(light.mode,'low');assert.equal(light.a,v.angle);
   if(v.bus)assert.deepEqual(Array.from(light.model),[halfLength,halfWidth]);
   else assert.equal(light.model,v.shape);
   assert.equal(frame.actors[0].focus,undefined);
   assert.equal(frame.bodies.length+frame.full.length+frame.renderedBuses.size,0);
   assert.equal(frame.dataset.visibleBus,undefined);
  }
  for(const options of [{night:false},{tunnel:true},{held:true}])assert.equal(paint(v,options).actors.length,0);
  assert.equal(paint({...v,x:2200}).actors.length,0);
  const inside=paint({...v,x:420});
  assert.equal(inside.full.length,1);assert.equal(inside.bodies.length,1);
  assert.equal(inside.beams.length,0);assert.equal(inside.renderedBuses.size,v.bus?1:0);
 }
});

test('owner driving rejects tunnelling through a pole, a lake wall or a submerged turn',integrated,()=>{
 const normal={key:55,x:0,y:0,dy:160,boxes:[[200,120,3,8]]};
 const lake={...normal,lake:true,boxes:[]};
 const state={world63OwnerPlay:true,world:{top:0,w:840,h:720,at:()=>normal},
  clearDriveHull,clearDriveStep,clearLakeTunnel,drivenStreetModel:()=>[6,4],
  x:186,y:124,heading:0,bodyYaw:0,coastService:null};
 const check=runInNewContext(section('function clearRoad(u,v,a,','let roadTrip=null')+'\nclearRoad',state);
 assert.ok(check(214,124,0));
 assert.equal(check(214,124,0,false,true),false);
 Object.assign(state,{x:300,y:440,drivenStreetModel:()=>[76,27]});
 state.world.at=()=>lake;
 assert.ok(check(306,440,0,false,true));
 assert.equal(check(306,488,0),false);
 assert.equal(check(306,440,Math.PI/2),false);
});

test('projecting a saved vehicle twice leaves nearby tiles, their trees and solid feet intact',integrated,()=>{
 const tile={key:12,dy:160,x:0,y:0,area:'东路',stops:{},
  trees:[[270,185]],boxes:[[259,173,22,16],[238,178,5,8]]};
 const id='armored-suv',saved={x:180,y:180,heading:0};
 const snapshot=JSON.stringify(tile),scope='a'.repeat(64);
 const stores=[],records=new Map(),canvas={dataset:{}};
 const state={catalogItem,combatVehicleFleetIndex,combatParkingKey,combatParkLabel,chooseCombatVehicleBay,
  ownedCombatVehicles,models,cars:fleet,world63OwnerPlay:true,pickupDoorPoint,
  pickupGuard:i=>({halfWidth:models[fleet[i][4]][1],walkable:()=>true,clear:()=>true}),
  world:{top:0,w:840,h:720,at:()=>tile},nearestSeat:()=>0,x:300,y:120,canvas,
  society:{visualReturnScope:()=>scope,tradeSnapshot:()=>({me:{armory:{gear:{owned:{[id]:1}}}}})},
  parkedLocations:{get:()=>saved,put:(...args)=>stores.push(args)},
  combatParkedVehicles:records,registeredParked:null,drivingRegistered:null};
 const sync=runInNewContext(section('function combatReservedBays(exceptId){',
  'function combatVehicleBayInfo(modelId){')+'\nsyncOwnedCombatVehicles',state);
 sync();sync();
 assert.equal(records.size,1);
 assert.equal(stores.length,1);
 assert.deepEqual({...records.get(id).spot},saved);
 const [pin]=JSON.parse(canvas.dataset.combatBay);
 assert.equal(pin.x,saved.x);assert.equal(pin.id,id);assert.ok(Number.isFinite(pin.doorX));
 assert.equal(JSON.stringify(tile),snapshot);
});
