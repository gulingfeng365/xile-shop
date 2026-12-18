// R134 static camera, actual ordinary-car schedule. The network transition
// injects the existing society catch's observe(null,0), not an official outage.
import assert from 'node:assert/strict';
import test from 'node:test';
import {region,simulate,column,row,originY} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {streetStops} from '../../site/city2d-geometry.js';
import {camera} from '../../site/city2d-orbit.js';
import {createTrafficClock} from '../../site/city2d-traffic-clock.js';
import {flows,junctionTraffic,ordinaryApproachGuard,roadVehicleFootprint,createRoadClearance} from '../../site/city2d-traffic.js';
import {createAmbientMotion} from '../../site/city2d-ambient-motion.js';
import {installation,instruction} from '../../site/city2d-junction.js';

assert.equal(process.env.CITY_NATIONAL,'1');
const w=region(simulate(0));w.at(...streetStops.home.slice(0,2)).stops=streetStops;expand(w,0,()=>{});

test('one ordinary NPC remains scheduled on one visible tile across a clock read failure, but is unpainted until the next sample',()=>{
 const seed=w.at(7899683,8364556),phase=30600,watch='h11617/9401/1';
 const anchor=flows(seed,phase).find(v=>v.route===watch);
 const box=roadVehicleFootprint(anchor);
 assert.equal(anchor.bus,false);assert.equal(seed.key,241989897);
 const [x,y]=[anchor.x,anchor.y],width=840,height=560;
 const fixed=camera(0,x,y,width,height,1,width/2-x,height/2-y,true);
 assert.ok(box.x-box.halfLength>fixed.left&&box.x+box.halfLength<fixed.right);
 assert.ok(box.y-box.halfWidth>fixed.top&&box.y+box.halfWidth<fixed.bottom);
 const clock=createTrafficClock(),queue=junctionTraffic(),ambient=createAmbientMotion(),keep=createRoadClearance();
 const clockAt=p=>({worldMs:1802480205842+p,protocol:'world63-dual-phase-v1',motionMs:p,rate:1.5,paused:false,revision:3});
 const fp=v=>{const b=roadVehicleFootprint(v);return b?{...b,level:'surface'}:null};
 const show=t=>{
  const authoritative=clock.phase(t),visual=clock.visualPhase(t)??authoritative;
  const tiles=[];
  for(let j=row(fixed.top);j<=row(fixed.bottom);j++)
   for(let i=column(fixed.left);i<=column(fixed.right);i++)tiles.push(w.at(i*840,originY(j)));
  const rules=new Map();
  for(const q of tiles){
   const node=installation(q),rule=authoritative!==null&&node?.signal&&instruction(node,authoritative*50);
   if(rule)rules.set(q,{...rule,node});
  }
  const nominal=visual===null?[]:tiles.flatMap(q=>flows(q,visual));
  return ambient(keep(queue(nominal,rules,visual??0,w),[],visual,fp,null,w),
   visual,{world:w,footprint:fp,canAdvance:ordinaryApproachGuard(rules)}).find(v=>v.route===watch)??null;
 };
 assert.equal(clock.observe(clockAt(phase),200),true);
 const before=show(200);assert.equal(before?.route,watch);
 // Exact existing ordinary GET catch reset: not an intentional view/zone move.
 clock.observe(null,0);
 assert.equal(clock.visualPhase(217),null);
 const off=show(217);assert.equal(off,null);
 const during=flows(seed,phase+17).find(v=>v.route===watch);
 assert.ok(during); assert.equal(during.shape,anchor.shape);assert.equal(during.color,anchor.color);
 assert.ok(during.x-box.halfLength>fixed.left&&during.x+box.halfLength<fixed.right);
 assert.ok(during.y-box.halfWidth>fixed.top&&during.y+box.halfWidth<fixed.bottom);
 assert.equal(w.at(during.x,during.y).key,seed.key);
 assert.equal(clock.observe(clockAt(phase+34),234),true);
 const restored=show(234);assert.equal(restored?.route,watch);assert.equal(restored.shape,before.shape);
 assert.equal(restored.color,before.color);
});
