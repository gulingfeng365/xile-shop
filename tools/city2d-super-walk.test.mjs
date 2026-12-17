import assert from 'node:assert/strict';
import {test} from 'node:test';
import {blocker} from '../site/city2d-geometry.js';
import {pedestrianVehicleBlocked,roadVehicleFootprint} from '../site/city2d-traffic.js';
import {superWalkMultiplier,superWalkPaces,sweepOwnerSteps} from '../site/city2d-super-walk.js';
const eligible={authorized:true,equipped:true,focused:true,land:true,freeFoot:true,sprint:false};

test('only equipped authenticated owner’s ordinary outdoor walking and navigation are exactly +10000%',()=>{
 const normal={active:false,manual:30,navigation:26};
 assert.equal(superWalkMultiplier,101);
 assert.deepEqual(superWalkPaces(30,26),normal);
 assert.deepEqual(superWalkPaces(30,26,eligible),{active:true,manual:3030,navigation:2626});
 for(const field of ['authorized','equipped','focused','land','freeFoot'])
  assert.deepEqual(superWalkPaces(30,26,{...eligible,[field]:false}),normal,field);
 assert.deepEqual(superWalkPaces(30,26,{...eligible,sprint:true}),normal);
});
test('a 101× walking update follows bounded tiny steps and stops on real lamp/building and vehicle hull checks',()=>{
 const travelled=(can,dx=280,dy=0)=>{
  let x=55,y=120;
  const count=sweepOwnerSteps(dx,dy,(u,v)=>{
   assert.ok(Math.hypot(u,v)<=2+1e-10);
   if(!can(x,y,x+u,y+v))return false;
   x+=u;y+=v;return true;
  });
  return {x,y,count};
 };
 const makeWorld=tile=>({top:0,w:1000,h:1000,at:()=>({key:1,x:0,y:0,boxes:[],...tile})});
 const worldOpen=makeWorld({}), worldLamp=makeWorld({streetLights:[{base:[124,116,2,8]}]});
 const worldWall=makeWorld({boxes:[[124,80,2,120]]});
 for(const world of [worldLamp,worldWall]){
  const blocked=travelled((x,y,u,v)=>!blocker('street',u,v,world,true));
  assert.ok(blocked.x>=112&&blocked.x<124,JSON.stringify(blocked));
 }
 const bus=roadVehicleFootprint({bus:true,x:250,y:120,angle:0});
 const beforeBus=travelled((x,y,u,v)=>!pedestrianVehicleBlocked([bus],x,y,u,v));
 assert.ok(beforeBus.x>55&&beforeBus.x<250-bus.halfLength,JSON.stringify(beforeBus));
 const open=travelled((x,y,u,v)=>!blocker('street',u,v,worldOpen,true),80,45);
 assert.ok(Math.abs(open.x-135)<1e-8&&Math.abs(open.y-165)<1e-8);
 assert.equal(sweepOwnerSteps(NaN,80,()=>assert.fail()),0);
 assert.equal(sweepOwnerSteps(1e9,1e9,()=>assert.fail()),0);
});
