import test from 'node:test';
import assert from 'node:assert/strict';
import {probeNativeFixedDrive} from './native-drive-probe.mjs';
import {region,simulate,width,originY} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {coreI,coreJ} from '../../site/city2d-grid.js';
import {clearDriveHull} from '../../site/city2d-drive-ground.js';
import {models} from '../../site/city2d-vehicles.js';
import {createRoadClearance,roadVehicleFootprint} from '../../site/city2d-traffic.js';
const world=region(simulate(0));expand(world,0,()=>{});
const clock={worldMs:1700000000010,revision:3,version:9,rate:50,paused:false};
const actor={cid:'synthetic-role',caravan:{model:1,wearKey:'synthetic-car',purchased:clock.worldMs-20,insuredUntil:clock.worldMs+13000}};
const state={people:{synthetic:actor}};
function verifiedLamp(){
 for(let i=coreI-2;i<=coreI+3;i++)for(let j=coreJ-2;j<=coreJ+3;j++){
  const t=world.at(i*width,originY(j));
  if(t?.key===undefined||t.lake||t.network?.tunnel)continue;
  for(const l of t.streetLights??[]){
   const [lx]=l.base;
   const y=Math.round(t.y+l.y),edge=Math.round(t.x+lx-models.compact[0]);
   if(!clearDriveHull(world,models.compact,edge-11,y,0)||clearDriveHull(world,models.compact,edge,y,0))continue;
   return {zone:t.key,x:edge-11,y,expected:edge-1};
  }
 }
 assert.fail('expected a generated street lamp reachable by a registered compact');
}
test('fixed proof uses the registered native hull, not a centre ray or client presence',()=>{
 const {expected,...start}=verifiedLamp();
 actor.serverDrive={...start,cid:actor.cid,vehicleKey:actor.caravan.wearKey,revision:3,
  worldVersion:9,seq:6,worldMs:clock.worldMs-1,heading:0,speed:15};
 const args={world,state,user:'synthetic',clock,seq:7,input:'coast'};
 const before=JSON.stringify(state);
 assert.deepEqual(probeNativeFixedDrive(args),{kind:'fixed-obstruction',travel:10,stop:{x:expected,y:start.y}});
 assert.deepEqual(probeNativeFixedDrive({...args,seq:8}),{kind:'unverified'});
 assert.deepEqual(probeNativeFixedDrive({...args,clock:{...clock,paused:true}}),{kind:'unverified'});
 assert.deepEqual(probeNativeFixedDrive({...args,clock:{...clock,version:8}}),{kind:'unverified'});
 assert.deepEqual(probeNativeFixedDrive({...args,state:{people:{synthetic:{...actor,serverDrive:null}},
  presence:[{x:start.x,y:start.y,model:1,positionVerified:true}]}}),{kind:'unverified'});
 assert.deepEqual(probeNativeFixedDrive({...args,state:{people:{synthetic:{...actor,caravan:{...actor.caravan,
  wearKey:'not-this-vehicle'}}}}}),{kind:'unverified'});
 assert.equal(JSON.stringify(state),before);
});
test('native static proof rejects unknown surfaces and never treats pedestrian or rider sightings as solid evidence',()=>{
 const invalid={top:0,w:840,h:720,at:()=>({key:'fixture',x:0,y:0,dy:0,lake:true,boxes:[]})};
 actor.serverDrive={...actor.serverDrive,...{zone:'fixture',x:300,y:280}};
 const args={world:invalid,state,user:'synthetic',clock,seq:7,input:'coast'};
 assert.deepEqual(probeNativeFixedDrive(args),{kind:'unverified'});
 const paving={key:'fixture',x:0,y:0,dy:0,boxes:[]};
 const pavement={...invalid,at:()=>paving};
 assert.deepEqual(probeNativeFixedDrive({...args,world:pavement}),{kind:'static-clear',travel:15});
 for(const [kind,halfLength,halfWidth] of [['pedestrian',7,7],['cycle',16,5]]){
  const path=createRoadClearance(),who={x:127,y:125,c:1,s:0,halfLength,halfWidth,kind,level:'surface'};
  const car=x=>({x,y:125,angle:0,shape:'sedan',route:'synthetic-lane'});
  path([car(40)],[who],0);
  const [held]=path([car(180)],[who],500,v=>({...roadVehicleFootprint(v),level:'surface'}));
  assert.equal(held.brake,true);
  assert.ok(held.x<who.x-43-halfLength+.001);
 }
});
