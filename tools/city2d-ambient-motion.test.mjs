import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createAmbientMotion} from '../site/city2d-ambient-motion.js';
import {roadVehicleFootprint,stationaryRoadOverlap} from '../site/city2d-traffic.js';
const shape='compact',footprint=roadVehicleFootprint;
const make=(route,x,y,angle=0)=>({shape,route,x,y,angle,spin:0});
const noOverlap=actors=>{
 for(let a=0;a<actors.length;a++)for(let b=a+1;b<actors.length;b++)
  assert.equal(stationaryRoadOverlap(footprint(actors[a]),footprint(actors[b])),false,JSON.stringify(actors));
};
test('ambient crossing is continuous, reciprocal and no two accepted vehicle poses overlap',()=>{
 const world={},advance=createAmbientMotion();
 let a=-180,b=-180,prev=null,stops=0,clear=0;
 for(let now=0;now<=6000;now+=50){
  const wanted=[make('east',a,0),make('south',0,b,Math.PI/2)];
  const actors=advance(wanted,now,{world,footprint,isVisible:()=>true});
  assert.equal(actors.length,2);
  noOverlap(actors);
  if(prev)for(const actor of actors){
   const p=prev.find(q=>q.route===actor.route);
   assert.ok(Math.hypot(actor.x-p.x,actor.y-p.y)<=32+1e-7);
   assert.ok(actor.x>=p.x&&actor.y>=p.y);
  }
  if(actors.some(q=>q.brake))stops++;
  if(actors.every(q=>q.x>130||q.y>130))clear++;
  prev=actors;a+=6.5;b+=6.5;
 }
 assert.ok(stops>0);
 assert.ok(clear>0,'both cars eventually clear after the crossing');
});
test('same-lane following waits at bumper distance and a new overlapping nominal actor is not published',()=>{
 const world={},advance=createAmbientMotion();
 const front=make('front',175,0),rear=make('rear',0,0),solid=make('parked',290,0);
 const frame=(t,rearX)=>{
  const next=advance([front,make('rear',rearX,0),make('not-seen',175,1)],t,{world,footprint,solid:[footprint(solid)]});
  assert.equal(next.length,2);
  noOverlap(next.concat(solid));
  return next.find(q=>q.route==='rear')
 };
 frame(0,0);
 let previous=rear;
 for(let t=50;t<=1000;t+=50){
  const p=frame(t,t*.25);
  assert.ok(p.x>=previous.x);
  previous=p;
 }
 assert.ok(previous.brake);
 assert.ok(previous.x<175-2*footprint(front).halfLength);
});
test('cropped queue targets never pull an already visible actor back or change position during pause',()=>{
 const world={},run=createAmbientMotion();
 const args={world,footprint,isVisible:()=>true};
 const start=run([make('a',180,0)],100,args)[0];
 assert.equal(start.x,180);
 const takenBack=run([make('a',120,0)],150,args)[0];
 assert.equal(takenBack.x,180);
 assert.equal(takenBack.brake,true);
 assert.equal(run([make('a',260,0)],150,args)[0].x,180);
 assert.ok(run([make('a',260,0)],200,args)[0].x<=212);
});
test('underpass projections pass independently of surface vehicles and safe motion is not clamped to a fictitious road edge',()=>{
 const world={},advance=createAmbientMotion();
 const body=v=>({...footprint(v),level:v.route==='underground'?'underpass':'surface'});
 const args={world,footprint:body};
 advance([make('surface',-30,0),make('underground',40,0,Math.PI)],100,args);
 const both=advance([make('surface',-19,0),make('underground',30,0,Math.PI)],150,args);
 assert.equal(both.length,2);assert.equal(both.find(v=>v.route==='surface').x,-19);
 assert.equal(both.find(v=>v.route==='underground').x,30);
});

import {sweptDriveGround} from '../site/city2d-drive-ground.js';
test('drive assists check interior swept samples and the real final orientation with no untested settling move',()=>{
 const p={x:15,y:30,heading:0},q={x:35,y:30,heading:.38};
 const seen=[];
 assert.equal(sweptDriveGround(p,q,(x,y,a)=>{seen.push({x,y,a});return true}),true);
 assert.deepEqual(seen.at(-1),{x:q.x,y:q.y,a:q.heading});
 assert.equal(sweptDriveGround(p,q,x=>!(x>24&&x<26)),false,'endpoint-clear path hits a narrow mid-sweep prop');
 assert.equal(sweptDriveGround(p,q,(x,y,a)=>a<.37),false,'target pose itself must be clear');
 assert.equal(sweptDriveGround(p,{x:180,y:30,heading:0},()=>true),false,'no jump to a distant bay');
 assert.equal(sweptDriveGround({...p,heading:Math.PI-.02},{...p,heading:-Math.PI+.02},()=>true),true,'yaw wraps by shortest movement');
});

test('a rolling car shows the upstream brake signal until released, including an interpolated frame',()=>{
 const world={},advance=createAmbientMotion();
 const frame=(time,x,brake)=>advance([{...make('east',x,0),brake}],time,{world,footprint})[0];
 frame(0,0,false);
 const rolling=frame(50,4,true);
 assert.ok(rolling.x>0&&!rolling.stopped);
 assert.equal(rolling.brake,true);
 const interpolated=frame(100,24,true);
 assert.ok(interpolated.x>rolling.x&&interpolated.x<24);
 assert.equal(interpolated.brake,true);
 assert.equal(frame(150,30,false).brake,false);
});

for(const fps of [15,30,60,120])test('driver checks the pedestrian at the last rendered pose '+fps,()=>{
 const world={},move=createAmbientMotion(),held=new Set(['east']);
 const run=(t,show=true)=>move([...(show?[make('east',t*.1,0)]:[]),make('other',t*.1,190)],t,
  {world,footprint,isVisible:()=>true,aidStops:held});
 const [start]=run(0);
 for(let i=1;i<=fps*9;i++){
  const cars=run(i*1000/fps,i<fps*4||i>fps*6);
  const car=cars.find(v=>v.route==='east');
  assert.ok(car?.stopped&&car.brake&&car.hazard);
  assert.equal(car.x,start.x);assert.equal(car.spin,start.spin);
  assert.ok(cars.find(v=>v.route==='other').x>0);
 }
 held.clear();
 const rolling=run(9000+1000/fps).find(v=>v.route==='east');
 assert.ok(rolling.x>start.x&&rolling.x-start.x<=220/fps);
});

const berth={x:7888670,y:8342284},laneY=berth.y+40;
const blockingFoot={x:berth.x-92,y:laneY,halfLength:8.25,halfWidth:8.25,c:1,s:0,
 level:'surface',kind:'pedestrian',roadPlace:'road'};
const westbound=(dx,route='h11586/9436/-1')=>({...make(route,berth.x+dx,laneY,Math.PI),axis:0,d:-1,shape:'v-coach'});
for(const fps of [15,30,60,120])test('keep the surveyed Northwest berth clear and release after a crossing '+fps,()=>{
 const world={},advance=createAmbientMotion();
 let stopped=false,passed=false;
 for(let i=0;i<fps*16;i++){
  const t=i/fps;
  const [car]=advance([westbound(620-t*110)],t*1000,
   {world,footprint,berths:[berth],solid:t<10?[blockingFoot]:[],isVisible:()=>true});
  assert.ok(car);
  if(t<10){
   assert.ok(car.x-footprint(car).halfLength>=berth.x+270-1e-5);
   stopped||=!!car.brake;
  }else if(car.x<berth.x)passed=true;
 }
 assert.ok(stopped&&passed);
});
test('berth protection preserves existing poses, other lanes, and an unblocked stop',()=>{
 const world={},solid=[blockingFoot],advance=createAmbientMotion(),args={world,solid,footprint,berths:[berth]};
 const atStop=westbound(75);
 assert.equal(advance([atStop],0,args).length,0);
 assert.equal(advance([atStop],40,{...args,solid:[]})[0].x,atStop.x);
 const kept=advance([atStop],80,args);
 assert.equal(kept[0].x,atStop.x);
 const east={...make('h11586/9435/1',berth.x+40,laneY+72),axis:0,d:1};
 assert.ok(createAmbientMotion()([east],0,args).length);
 for(const foot of [{...blockingFoot,level:'underpass'},{...blockingFoot,y:laneY+72},{...blockingFoot,roadPlace:null}])
  assert.ok(createAmbientMotion()([atStop],0,{...args,solid:[foot]}).length);
});
test('a red downstream bar only defers new westbound spawns across the surveyed door',()=>{
 const world={},advance=createAmbientMotion(),args={world,footprint,berths:[berth]};
 const late=westbound(-60);
 const red={...args,canAdvance:(actor,from,to)=>!(actor.d===-1&&from.x>berth.x-140&&to.x<berth.x-140)};
 assert.equal(advance([late],0,red).length,0);
 assert.equal(advance([late],80,args)[0].x,late.x);
 assert.equal(advance([late],160,red)[0].x,late.x);
 for(const other of [westbound(450),{...late,y:laneY+84},{...late,d:1,angle:0}])
  assert.equal(createAmbientMotion()([other],0,red).length,1);
});
test('east approach reserves only new same-lane traffic, existing drivers retain collision and red-light checks',()=>{
 const world={},advance=createAmbientMotion(),rules={world,footprint:v=>({...footprint(v),level:'surface'}),
  isVisible:()=>true,berths:[{...berth,campusEast:true,arriving:true}],resumeGround:()=>true};
 const car=westbound(310);
 assert.equal(advance([car],0,rules).length,0);
 const across={...car,y:car.y+72,d:1,angle:0};
 assert.equal(createAmbientMotion()([across],0,rules).length,1);
 assert.equal(advance([car],100,{...rules,berths:[]})[0].x,car.x);
 const red={...rules,canAdvance:()=>false};
 const held=advance([westbound(270)],200,red)[0];
 assert.equal(held.x,car.x);
 assert.ok(held.brake);
 assert.equal(advance([],300,red)[0].x,car.x);
 assert.equal(advance([],400,{...rules,resumeGround:()=>false})[0].x,car.x);
 const moving=advance([],500,rules)[0];
 assert.ok(moving.x<car.x&&moving.x>=car.x-10);
 assert.equal(moving.route,car.route);
 assert.equal(moving.y,car.y);
});
test('campus right turn holds entering north and east traffic, releases both and lets exiting drivers clear',()=>{
 const rules={world:{},footprint:v=>({...footprint(v),level:'surface'}),isVisible:()=>true,
  berths:[{x:0,y:0,campusEast:true,turn:true}]};
 for(const vertical of [false,true]){
  const advance=createAmbientMotion();
  const car=d=>vertical?{...make('v1',-164,-d,-Math.PI/2),axis:1,d:-1}:
   {...make('h1',d,112),axis:0,d:1};
  const position=v=>vertical?-v.y:v.x;
  const line=vertical?-148:-320;
  assert.equal(advance([car(line+45)],0,rules).length,0);
  assert.equal(advance([car(line-110)],100,rules).length,1);
  let held;
  for(let t=200;t<=2500;t+=100){
   [held]=advance([car(line+90)],t,rules);
   assert.ok(position(held)+footprint(held).halfLength<=line);
  }
  assert.ok(held.brake);
  const [go]=advance([car(line+90)],2600,{...rules,berths:[]});
  assert.ok(position(go)>position(held));
  const exiting=createAmbientMotion();
  exiting([car(line+70)],0,{...rules,berths:[]});
  assert.ok(position(exiting([car(line+100)],100,rules)[0])>line+70);
 }
});
