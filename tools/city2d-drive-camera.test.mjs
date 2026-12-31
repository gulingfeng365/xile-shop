import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {runInNewContext} from 'node:vm';
import {camera} from '../site/city2d-orbit.js';
import {cars} from '../site/city2d-transit.js';
import {createDrivingLook,drivingLookTarget} from '../site/city2d-projection.js';
import {clearDriveHull} from '../site/city2d-drive-ground.js';
import {roadVehicleContact,roadVehicleFootprint} from '../site/city2d-traffic.js';
import {models} from '../site/city2d-vehicles.js';
import {isSpecialStreetShape} from '../site/city2d-npc-street-mobility.js';

const pose=[7848812,8348120],cssMove=(a,b)=>Math.hypot(a.sx-b.sx,a.sy-b.sy);
const viewport=(w,h,zoom=1)=>({w,h,scale:Math.max(Math.min(2.15,Math.max(w/840,h/560,.93))*zoom,Math.max(w/1280,h/960))});
function projected([a,b],{w,h,scale},angle=Math.PI*2){
 const [x,y]=pose;
 // Same non-clamped local street coordinates and rendered camera as draw().
 // The viewport is away from edge framing and world bounds.
 return camera(angle,x,y,w,h,scale,w/2-(x+a)*scale,h/2-(y+b)*scale,angle===Math.PI*2);
}
const converge=(look,args,until=2000)=> {
 let last;
 for(let time=0;time<=until;time+=1000/60)last=look.sample(time,args);
 return last;
};

test('with the same stopped vehicle pose, the actual north camera eases previously abrupt shifts on phone and desktop',()=>{
 const coastSpeed=cars.find(([name])=>name==='海蓝轿车')[1];
 assert.equal(coastSpeed,660);
 for(const screen of [viewport(412,915),viewport(1440,900),viewport(412,915,1.35)]){
  for(const heading of [0,Math.PI/2,Math.PI/4,Math.PI]){
   const look=createDrivingLook(),args={active:true,heading,speed:coastSpeed,scale:screen.scale};
   const before=projected(converge(look,args),screen),target=projected(drivingLookTarget(heading,0),screen);
   const old=cssMove(projected(drivingLookTarget(heading,coastSpeed),screen),target);
   assert.ok(old>100,[screen,heading,old].join());
   const stopped={...args,speed:0};
   let paint=before,delta=Infinity,largest=0,first;
   for(let frame=1;frame<=75;frame++){
    const next=projected(look.sample(2000+frame*1000/60,stopped),screen);
    const distance=cssMove(next,target),step=cssMove(next,paint);
    if(frame===1)first=step;
    assert.ok(distance<=delta+1e-7);
    assert.ok(step<=12.000001);
    largest=Math.max(largest,step);paint=next;delta=distance;
   }
   assert.ok(first<old*.12);
   assert.ok(largest<=12.000001);
   assert.ok(cssMove(paint,target)<.21);
   assert.deepEqual(paint.point(paint.sx,paint.sy),pose);
  }
 }
});

test('one slow/background frame never consumes the whole offset; same timestamp cannot advance it twice',()=>{
 const screen=viewport(428,900,2);
 const look=createDrivingLook(),args={active:true,heading:0,speed:660,scale:screen.scale};
 const before=projected(converge(look,args),screen),target=projected([0,0],screen);
 const stopped={...args,speed:0};
 const background=35_000;
 const shown=projected(look.sample(background,stopped),screen);
 assert.ok(cssMove(before,shown)>1);
 assert.ok(cssMove(before,shown)<=12.000001);
 assert.ok(cssMove(shown,target)>200);
 assert.equal(cssMove(shown,projected(look.sample(background,stopped),screen)),0);
 const lowFPS=projected(look.sample(background+160,stopped),screen);
 assert.ok(cssMove(shown,lowFPS)<=12.000001);
});

test('leaving the street driver camera resets its look (dismount, interior, orbit, rail or first-person)',()=>{
 const screen=viewport(412,915),look=createDrivingLook();
 const args={active:true,heading:0,speed:660,scale:screen.scale};
 const previous=converge(look,args);
 assert.ok(previous[0]>90);
 assert.deepEqual(look.sample(2010,{...args,active:false}),[0,0]);
 assert.deepEqual(look.sample(2015,args),[0,0]);
 assert.ok(look.sample(2065,args)[0]>0);
 look.reset(); // Enter a different car; no transfer of the old lead.
 assert.deepEqual(look.sample(2070,args),[0,0]);
 // Non-north projection does not consume either origin for its centre.
 const angle=Math.PI/4;
 assert.equal(cssMove(projected(previous,screen,angle),projected([0,0],screen,angle)),0);
});

test('street driving camera always samples the eased look, never instantaneous throttle',async()=>{
 const source=await readFile(new URL('../site/city2d.js',import.meta.url),'utf8');
 const start=source.indexOf('const [driveLookX,driveLookY]='),end=source.indexOf('\n  const ox=',start);
 assert.ok(start>=0&&end>start,'street camera samples the driving look before framing');
 const drawLook=source.slice(start,end);
 function sample(overrides={}){
  const calls=[];
  runInNewContext(drawLook,{
   t:1000,car:true,indoor:()=>false,roadTrip:false,scene:null,drawingLandscape:false,yaw:0,perspective:false,
   world63OwnerPlay:true,reverse:false,drivingRegistered:'civil:27',heading:Math.PI/4,throttle:300,scale:1.5,
   driveCameraContactUntil:0,drivenStreetStyle:()=>'sedan',isSpecialStreetShape,
   drivingLook:{sample(time,input){calls.push({time,...input});return [0,0]}},...overrides
  });
  assert.equal(calls.length,1);
  return calls[0];
 }
 const moving={time:1000,active:true,heading:Math.PI/4,speed:300,scale:1.5,contact:false};
 assert.deepEqual(sample(),moving);
 assert.deepEqual(sample({reverse:true}),{...moving,heading:moving.heading+Math.PI});
 assert.deepEqual(sample({reverse:true,world63OwnerPlay:false}),moving);
 assert.deepEqual(sample({reverse:true,drivingRegistered:'combat:27'}),moving);
 assert.deepEqual(sample({reverse:true,drivenStreetStyle:()=>'v-city'}),moving);
 assert.deepEqual(sample({throttle:0,driveCameraContactUntil:1050}),{...moving,speed:0,contact:true});
 for(const mode of [{car:false},{indoor:()=>true},{roadTrip:true},{scene:{}},{drawingLandscape:true},{yaw:1},{perspective:true}])
  assert.equal(sample(mode).active,false);
 assert.doesNotMatch(source,/drivingLookTarget\(heading,throttle\)/);
 assert.doesNotMatch(source,/car\?Math\.cos\(heading\)\*throttle/);
});

const sedan=models.sedan,north=-Math.PI/2;
const hull=(x,y,heading)=>({...roadVehicleFootprint({x,y,angle:heading,shape:'sedan'}),level:'surface'});
function driveUntilStop({x,y,heading,speed,blocked}){
 const trail=[];
 for(let frame=0;frame<180;frame++){
  let throttle=speed;
  for(let left=throttle/60;left>0;left-=4){
   const len=Math.min(left,4),nx=x+len*Math.cos(heading),ny=y+len*Math.sin(heading);
   if(blocked(x,y,nx,ny,heading)){throttle=0;break}
   x=nx;y=ny;
  }
  trail.push({x,y,speed:throttle,heading});
  if(!throttle){
   const stop={x,y,heading};
   for(let hold=0;hold<75;hold++)trail.push({...stop,speed:0});
   return {trail,stop,contacted:true};
  }
 }
 return {trail,stop:{x,y,heading},contacted:false};
}
function cameraAfterStop(trail,screen){
 const look=createDrivingLook();
 const frames=[];
 for(let i=0;i<trail.length;i++){
  const pose=trail[i],t=i*1000/60;
  const offset=look.sample(t,{active:true,heading:pose.heading,speed:pose.speed,scale:screen.scale});
  frames.push({pose,offset,view:projected(offset,screen)});
 }
 return frames;
}

test('northbound and other headings keep a continuous camera after an instantaneous collision stop',()=>{
 const coastSpeed=cars.find(([name])=>name==='海蓝轿车')[1];
 const headings=[north,0,Math.PI/2,Math.PI,-Math.PI/4,Math.PI/4];
 for(const screen of [viewport(412,915),viewport(1440,900),viewport(412,915,1.35)]){
  for(const heading of headings){
   const other=hull(420+220*Math.cos(heading),420+220*Math.sin(heading),heading);
   const run=driveUntilStop({
    x:420,y:420,heading,speed:coastSpeed,
    blocked:(x,y,nx,ny,a)=>!!roadVehicleContact([other],hull(x,y,a),hull(nx,ny,a))
   });
   assert.equal(run.contacted,true,[heading,run.stop]);
   assert.ok(run.trail.some(p=>p.speed===coastSpeed));
   const frames=cameraAfterStop(run.trail,screen);
   const cruise=frames.find(f=>f.pose.speed===coastSpeed&&Math.hypot(...f.offset)>20);
   assert.ok(cruise,'look-ahead never reached cruise');
   const stopIndex=frames.findIndex(f=>f.pose.speed===0);
   assert.ok(stopIndex>0);
   const before=frames[stopIndex-1],target=projected(drivingLookTarget(heading,0),screen);
   const oldJump=cssMove(projected(drivingLookTarget(heading,coastSpeed),screen),target);
   assert.ok(oldJump>80,[screen.w,heading,oldJump].join());
   let paint=before.view,largest=0;
   for(let i=stopIndex;i<frames.length;i++){
    const step=cssMove(frames[i].view,paint);
    assert.ok(step<=12.000001,[heading,i,step].join());
    largest=Math.max(largest,step);paint=frames[i].view;
    assert.equal(frames[i].pose.x,run.stop.x);
    assert.equal(frames[i].pose.y,run.stop.y);
    assert.equal(frames[i].pose.heading,run.stop.heading);
    assert.equal(frames[i].pose.speed,0);
   }
   assert.ok(largest<=12.000001);
   assert.ok(cssMove(before.view,frames[stopIndex].view)<oldJump*.2);
   assert.deepEqual(frames.at(-1).view.point(frames.at(-1).view.sx,frames.at(-1).view.sy),pose);
  }
 }
});

test('fixed-fixture collision stop keeps the real hull pose while the north camera eases',()=>{
 const tile={key:'camera-stop',x:0,y:0,dy:0,trees:[],boxes:[[400,168,40,18]]};
 const world={top:0,w:840,h:720,at:(x,y)=>x>=0&&x<840&&y>=0&&y<720?tile:null};
 const coastSpeed=cars.find(([name])=>name==='海蓝轿车')[1];
 const start={x:420,y:360,heading:north};
 assert.equal(clearDriveHull(world,sedan,start.x,start.y,start.heading),true);
 const run=driveUntilStop({
  ...start,speed:coastSpeed,
  blocked:(x,y,nx,ny,heading)=>!clearDriveHull(world,sedan,nx,ny,heading)
 });
 assert.equal(run.contacted,true);
 assert.equal(clearDriveHull(world,sedan,run.stop.x,run.stop.y,run.stop.heading),true);
 const nextX=run.stop.x+4*Math.cos(north),nextY=run.stop.y+4*Math.sin(north);
 assert.equal(clearDriveHull(world,sedan,nextX,nextY,north),false);
 const screen=viewport(412,915,1.35),frames=cameraAfterStop(run.trail,screen);
 const stopIndex=frames.findIndex(f=>f.pose.speed===0);
 const target=projected([0,0],screen);
 let paint=frames[stopIndex-1].view;
 for(let i=stopIndex;i<frames.length;i++){
  assert.equal(frames[i].pose.x,run.stop.x);
  assert.equal(frames[i].pose.y,run.stop.y);
  assert.ok(cssMove(frames[i].view,paint)<=12.000001);
  paint=frames[i].view;
 }
 assert.ok(cssMove(paint,target)<.21);
 assert.ok(run.stop.y>168+18);
});
