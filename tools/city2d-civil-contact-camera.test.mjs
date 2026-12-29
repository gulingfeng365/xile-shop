import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {camera} from '../site/city2d-orbit.js';
import {createDrivingLook} from '../site/city2d-projection.js';
import {roadVehicleContact,roadVehicleFootprint} from '../site/city2d-traffic.js';
import {patchCivilContactCamera} from './city2d-civil-contact-camera-patch.mjs';
const hull=(x,y,heading)=>({...roadVehicleFootprint({x,y,angle:heading,shape:'sedan'}),level:'surface'});
const css=(a,b)=>Math.hypot(a.sx-b.sx,a.sy-b.sy);
const center=(p,offset,w,h,scale)=>camera(Math.PI*2,p.x,p.y,w,h,scale,w/2-(p.x+offset[0])*scale,h/2-(p.y+offset[1])*scale,true);

test('real swept civil collision stops motion and freezes camera lead at impact, then settles without frame jumps',()=>{
 for(const [w,h,scale] of [[412,915,2.3],[1440,900,1.8],[412,915,3.2]])for(const heading of [0,-Math.PI/2,Math.PI/4,Math.PI]){
   const look=createDrivingLook(),base={active:true,heading,speed:660,scale};
   let t=0,offset;
   // Already cruising before first contact: isolate the prior large
   // accumulated lead from physical driver's final lawful microstep.
   for(;t<2200;t+=1000/60)offset=look.sample(t,base);
   let pose={x:7892000,y:8357000},other=hull(pose.x+60*Math.cos(heading),pose.y+60*Math.sin(heading),heading);
   let blocked=false;
   for(let n=0;n<25;n++){
     const next={x:pose.x+4*Math.cos(heading),y:pose.y+4*Math.sin(heading)};
     if(roadVehicleContact([other],hull(pose.x,pose.y,heading),hull(next.x,next.y,heading))){blocked=true;break;}
     pose=next;
   }
   assert.ok(blocked);
   const before=center(pose,offset,w,h,scale),stop={...base,speed:0,contact:true};
   let current=center(pose,look.sample(t,stop),w,h,scale);
   assert.ok(css(current,before)<1e-6,'impact frame reverse camera drift');
   for(let frame=1;frame<360;frame++){
     const next=center(pose,look.sample(t+frame*1000/60,{...stop,contact:frame<33}),w,h,scale);
     assert.ok(css(next,current)<=3.00001,'continued camera jump');
     assert.deepEqual(next.point(next.sx,next.sy).map(Math.round),[pose.x,pose.y].map(Math.round));
     current=next;
   }
   assert.ok(css(current,center(pose,[0,0],w,h,scale))<.21);
 }
});
test('a late contact paint stays pinned; repeated held contact does not snap and departure resets the lead',()=>{
 const p={x:7892000,y:8357000},look=createDrivingLook(),args={active:true,heading:0,speed:660,scale:3};
 let offset;for(let t=0;t<=2200;t+=16)offset=look.sample(t,args);
 const first=look.sample(3100,{...args,speed:0,contact:true});
 assert.deepEqual(first,offset);
 const next=look.sample(3600,{...args,speed:0,contact:true});
 assert.ok(css(center(p,first,412,915,3),center(p,next,412,915,3))<=3.00001);
 assert.deepEqual(look.sample(3600,{...args,speed:0,contact:true}),next);
 look.reset();assert.deepEqual(look.sample(4000,args),[0,0]);
});
test('exact source patch preserves the actual civil stop, notices, event and no coordinate mutations',()=>{
 const source=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8'),patched=source.includes('driveCameraContactUntil=0')?source:patchCivilContactCamera(source);
 assert.match(patched,/contact:t<driveCameraContactUntil/);
 const extract=(code)=>code.slice(code.indexOf('function stopOnVehicleContact(body)'),code.indexOf('function manualLakeFooting()'));
 const fn=extract(patched);
 assert.match(fn,/throttle=0;yawRate=0/);assert.match(fn,/driveCameraContactUntil=now\+550/);
 assert.match(fn,/roadContactEpisodes\.enter\(body\)/);assert.match(fn,/xile:local-vehicle-contact/);
 assert.doesNotMatch(fn,/\b[xy]\s*=|bodyYaw\s*=/);
 assert.match(patched,/if\(movingContact\)stopOnVehicleContact\(movingContact\);/);
 const create=new Function('body','performance','roadContactEpisodes','tell','canvas','CustomEvent',
   'let throttle=660,yawRate=1,brakeUntil=0,driveCameraContactUntil=0,contactUntil=0,trafficContact=null,contactSequence=0;\n'+fn+'\nstopOnVehicleContact(body);return {throttle,yawRate,brakeUntil,driveCameraContactUntil,trafficContact};');
 let notice=0,events=0;
 const state=create({kind:'car',id:'civil-vehicle',x:80,y:40},{now:()=>30},{enter:()=>true},()=>notice++,
  {dispatchEvent:()=>events++},class {});
 assert.deepEqual([state.throttle,state.yawRate,state.brakeUntil,state.driveCameraContactUntil],[0,0,450,580]);
 assert.equal(notice,1);assert.equal(events,1);assert.equal(state.trafficContact.id,'civil-vehicle');
 if(!source.includes('driveCameraContactUntil=0'))assert.throws(()=>patchCivilContactCamera(patched));
});
