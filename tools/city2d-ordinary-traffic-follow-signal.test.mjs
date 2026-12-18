import test from 'node:test';
import assert from 'node:assert/strict';
import {instruction} from '../site/city2d-junction.js';
import {createAmbientMotion} from '../site/city2d-ambient-motion.js';
import {ordinaryApproachGuard,roadVehicleFootprint,stationaryRoadOverlap} from '../site/city2d-traffic.js';

const model='sedan',eps=1e-7;
const car=(route,x)=>({shape:model,route,axis:0,d:1,x,y:36,angle:0,brake:false});
const hull=v=>({...roadVehicleFootprint(v),level:'surface'});
// Synthetic ordinary street coordinates; the clock, signal guard, ground
// projection and swept car motion are production objects. Not a map survey.
const world={},node={key:'street-seam-fixture',signal:true,x:0,y:0,bars:[128,128],widths:[72,72]};

test('the same ordinary body stops on the live red phase and advances on green',()=>{
 const run=createAmbientMotion(),route='h0/54/1',start=6000;
 let previous=-Infinity,redHold=0,greenCross=0;
 for(let t=start;t<=8000;t+=50){
  const light=instruction(node,t*50);
  const canAdvance=ordinaryApproachGuard(new Map([[node.key,{node,...light}]]));
  const wanted=car(route,-192+(t-start)*.084);
  const [seen]=run([wanted],t,{world,footprint:hull,canAdvance});
  assert.equal(seen.route,route);
  assert.ok(seen.x>=previous-eps&&seen.x<=wanted.x+eps);
  if(Number.isFinite(previous))assert.ok(seen.x-previous<=13+eps);
  const nose=hull(seen).x+hull(seen).halfLength;
  if(t<7500){
   assert.equal(light.lights[0],0);
   assert.ok(nose<=-129+eps,'the front bumper must stay before the stop bar');
   if(seen.brake&&seen.x===previous)redHold++;
  }else{
   assert.equal(light.lights[0],2);
   if(nose>-129&&seen.x>previous&&!seen.brake)greenCross++;
  }
  previous=seen.x;
 }
 assert.ok(redHold>0,'the red guard truly stops an advancing car');
 assert.ok(greenCross>0,'the same car really crosses after green');
});

test('ordinary follower keeps a safe gap and resumes after its lead vehicle clears',()=>{
 const run=createAmbientMotion(),lead='h0/54/1',rear='h0/46/1';
 const firstStop=hull(car('parked',90));
 const last=new Map();
 let rearHeld=0,rearResumed=0;
 for(let t=0;t<=3100;t+=50){
  const solid=t<=1500?[firstStop]:[];
  const same=run([car(lead,t*.084),car(rear,-120+t*.084)],t,{world,footprint:hull,solid});
  const front=same.find(v=>v.route===lead),behind=same.find(v=>v.route===rear);
  assert.equal(same.length,2);
  assert.ok(front&&behind);
  assert.equal(stationaryRoadOverlap(hull(front),hull(behind)),false);
  if(solid.length)assert.equal(stationaryRoadOverlap(hull(front),firstStop),false);
  for(const v of same){
   if(last.has(v.route))assert.ok(v.x>=last.get(v.route)-eps&&v.x-last.get(v.route)<=13+eps);
  }
  if(t<=1500&&behind.brake&&behind.x===last.get(rear))rearHeld++;
  if(t>1500&&behind.x>last.get(rear)&&!behind.brake)rearResumed++;
  last.set(lead,front.x);last.set(rear,behind.x);
 }
 assert.ok(rearHeld>0);
 assert.ok(rearResumed>0);
});
