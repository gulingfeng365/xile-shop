import test from 'node:test';
import assert from 'node:assert/strict';
import {DriveSteps,driverAnchor,drivingChannel,vehicleFrame} from '../src/driving.mjs';
import {isolated,member} from '../fixtures/connection.mjs';
import {roads,sampler,startPoint,hull} from '../fixtures/road.mjs';
import {flows,responseTraffic,pedestrianVehicleBlocked,roadVehicleFootprint} from '../../../site/city2d-traffic.js';
import {streetTrafficPace} from '../../../site/city2d-grid.js';

const car=(seat='driver')=>member(seat,{...startPoint(),seat,trip:'opaque',seatVersion:1,vehicle:true,canRide:true});
function run({fast=false,bodies=()=>[],contact=()=>{},reconcile=null}={}){
 const p={...car(),fast},seat=car('passenger'),after=[],urgent=[],events=[],frames=[];
 let allowed=true,f;
 const sample=sampler({world:roads(),bodies,contact});
 const canRead=(c,q)=>q.trip===c.actor.trip&&allowed;
 const transfer=()=>false;
 const drive=new DriveSteps({reconcile,current:()=>allowed,step(c,q,ms,at){
  const frame=sample(c,q,ms,at);
  frames.push(frame);return frame;
 },canRead,transfer,release:(c,trip)=>after.push(trip),urgent:(c,kind,at)=>urgent.push([kind,at])});
 f=isolated(p,{accept:(...args)=>drive.accept(f.region,...args),release:c=>drive.remove(c)});
 const c=f.join(p),passenger=f.join(seat),walker=f.join(member('foot',{x:p.x+20,y:p.y+20}));
 const send=(c,q)=>f.send(c,{type:'input',generation:c.generation,seq:c.sequence+1,last:c.number,...q});
 const remote=drivingChannel({now:f.now,send:q=>{events.push({at:f.now(),...q});return send(c,q)}});
 const tick=ms=>{
  f.advance(ms);
  if(!drive.tick(f.region))return;
  if(frames.length&&!c.closed){
   const latest=frames.at(-1);
   if(!passenger.closed)assert.equal(vehicleFrame(passenger,latest,f.region,{canRead,transfer}),true);
   assert.equal(vehicleFrame(passenger,latest,f.region,{canRead,transfer}),false);
  }
  for(const peer of f.region.members.values())peer.seen=peer.number;
  f.region.broadcast();
 };
 return {...f,tick,c,passenger,walker,events,frames,remote,drive,urgent,after,input:send,revoke:()=>allowed=false};
}
const gas={throttle:1,steer:0,brake:false};
test('original street and vehicle rules: driver and passenger track the same turn, emergency brake and standstill',t=>{
 for(const fast of [false,true]){
  const r=run({fast});
  for(let i=0;i<80;i++){
   r.remote.write(gas);r.tick(10);
  }
  const p=r.c.actor;
  assert.ok(p.speed>100&&p.y>startPoint().y+50);
  assert.ok(r.frames.every((q,i)=>!i||q.at>r.frames[i-1].at));
  const flow=r.events.map(q=>q.at),gaps=flow.slice(1).map((v,i)=>v-flow[i]);
  assert.ok(gaps.length>=8&&Math.max(...gaps)<=100);
  const brakeAt=r.now();r.remote.cancel();assert.deepEqual(r.urgent,[['brake',brakeAt]]);
  for(let j=0;j<100;j++)r.tick(10);
  assert.equal(r.c.actor.speed,0);
  assert.equal(r.c.actor.brake,true);
  assert.equal(r.drive.active.size,0);
  for(const k of ['x','y','angle','brake','speed','vehicleFrame'])assert.equal(r.passenger.actor[k],r.c.actor[k]);
  assert.equal(r.walker.views.size,1);assert.ok(!r.passenger.views.has('driver'));
  const publicVehicle=r.walker.views.get('driver');
  assert.equal(publicVehicle.y,r.c.actor.y);assert.equal(publicVehicle.brake,true);
  assert.doesNotMatch(JSON.stringify(publicVehicle),/trip|lease|seat|opaque|licence/);
  assert.equal(r.input(r.passenger,gas),false);assert.ok(r.passenger.closed);
  const max=Math.max(...r.frames.slice(1).map((q,i)=>q.at-r.frames[i].at));
  assert.ok(max<=(fast?25:40));
  t.diagnostic(JSON.stringify({fast,count:r.frames.length,maxStep:max,heldInputMax:Math.max(...gaps),brakeDistance:r.c.actor.y-p.y}));
 }
});
test('a real road footprint stops substeps, stale control recovers without new parking and wrong seats cannot move',()=>{
 const body=hull({...startPoint(),y:startPoint().y+148});
 const hits=[],r=run({bodies:()=>[body],contact:(c,p)=>hits.push(p)});
 for(let i=0;i<120&&!hits.length;i++){r.remote.write(gas);r.tick(10)}
 assert.ok(hits.length);assert.equal(r.c.actor.speed,0);
 assert.ok(r.c.actor.y<body.y-60);
 const at=r.c.actor.y;
 r.tick(510);
 assert.equal(r.c.actor.y,at);assert.ok(r.c.closed);
 assert.deepEqual(r.after,['opaque']);
 const f=run();f.remote.write(gas);f.revoke();f.tick(40);
 assert.ok(f.c.closed);assert.equal(f.frames.length,0);
 assert.equal(f.drive.active.size,0);
});
test('anchors require original driving stage and current receipt, no fresh start or stale seat after a park',()=>{
 const pose={x:4,y:8,angle:0},view={verifiedVehicleResume:pose,caravan:{vehicleParking:{status:'driving'}}};
 const verify=()=>true,options={verify,expected:7};
 assert.deepEqual(driverAnchor(view,options),pose);
 assert.equal(driverAnchor(view,{...options,verify:()=>false}),null);
 view.caravan.vehicleParking.status='parked';assert.equal(driverAnchor(view,options),null);
 const family={stage:'driving',sequence:7,pose};
 assert.deepEqual(driverAnchor(family,{family:true,...options}),pose);
 assert.equal(driverAnchor(family,{family:true,verify,expected:8}),null);
 const r=run();r.remote.write(gas);r.tick(40);
 const last=r.frames[0];
 for(const change of [{epoch:'prev'},{trip:'another'},{seatVersion:0},{number:3,at:last.at+500}]){
  assert.equal(vehicleFrame(r.c,{...last,...change},r.region,{canRead:()=>true}),false);
 }
 r.c.actor.seatVersion++;r.tick(20);assert.ok(r.c.closed);
});
test('queue collision at current R849 street time and on a moving occupied road',t=>{
 const tile={x:0,y:0,dy:160,lake:false};
 const at=3750/streetTrafficPace;
 const [vehicle]=flows(tile,at).filter(v=>v.axis===0);
 assert.ok(vehicle);
 const d=Math.sign(Math.cos(vehicle.angle));
 const [queued]=responseTraffic([vehicle],[],[{l:vehicle.x-25,r:vehicle.x+25,t:vehicle.y-15,b:vehicle.y+15}]);
 assert.equal(queued.brake,true);assert.ok((queued.x-vehicle.x)*d< -70);
 const blocked=x=>pedestrianVehicleBlocked([roadVehicleFootprint(queued)],x,vehicle.y-60,x,vehicle.y+60);
 assert.equal(blocked(queued.x),true);assert.equal(blocked(vehicle.x),false);
 t.diagnostic(JSON.stringify({at,legacy:flows(tile,3750).filter(v=>v.axis===0).length,deltaX:queued.x-vehicle.x}));
});

test('driver input after a scheduler stall releases once and can reauthorize without replaying throttle',()=>{
 for(const next of ['input','tick']){
  const r=run(),before=r.c.actor.y;
  assert.equal(r.input(r.c,gas),true);
  if(next==='input'){
   r.advance(310);
   assert.equal(r.input(r.c,gas),false);
  }else r.tick(310);
  assert.equal(r.c.wire.reason,'unavailable');assert.equal(r.drive.stats.late,1);
  assert.equal(r.c.actor.y,before);assert.equal(r.frames.length,0);
  assert.deepEqual(r.after,['opaque']);
  assert.equal(r.drive.active.size,0);
  const fresh=r.join({...r.c.actor,owner:2,version:2});
  assert.equal(fresh.processed,0);
  assert.equal(r.input(fresh,{...gas,throttle:0,brake:true}),true);
  assert.equal(r.drive.active.get(fresh).control.brake,true);
 }
 const denied=run();denied.input(denied.c,gas);denied.revoke();denied.advance(310);
 assert.equal(denied.input(denied.c,gas),false);
 assert.equal(denied.c.wire.reason,'denied');assert.equal(denied.drive.stats.late,0);
});

test('only the current traffic owner can resume a late driver, with no stale acceleration or regenerated motion',()=>{
 const refresh=(c,at)=>{
  const p=c.actor;
  return {world:p.world,epoch:p.epoch,trip:p.trip,seatVersion:p.seatVersion,number:(p.vehicleFrame??0)+1,
   pose:{x:p.x,y:p.y,angle:0},speed:0,brake:true,at};
 };
 for(const tickFirst of [true,false]){
  const r=run({reconcile:refresh}),a=r.c.actor;
  r.input(r.c,gas);r.advance(380);
  if(tickFirst)r.drive.tick(r.region);
  assert.ok(r.input(r.c,{...gas,throttle:0,brake:true}));
  assert.equal(r.c.actor.y,a.y);assert.equal(r.c.actor.x,a.x);
  assert.equal(r.c.actor.speed,0);assert.equal(r.c.actor.brake,true);
  assert.equal(r.frames.length,0);assert.equal(r.after.length,0);
  assert.equal(r.drive.stats.late,1);assert.equal(r.drive.stats.reanchored,1);
 }
 for(const bad of [{seatVersion:2},{trip:'changed'},{at:0},{number:0},{pose:{x:-1,y:-1,angle:0}}]){
  const r=run({reconcile:(c,at)=>({...refresh(c,at),...bad})});
  r.input(r.c,gas);r.advance(380);assert.equal(r.input(r.c,gas),false);
  assert.equal(r.c.wire.reason,'unavailable');assert.equal(r.drive.stats.reanchored,0);
 }
});

test('changes accepted just before the timer dirty the next broadcast exactly once',()=>{
 for(const fast of [false,true]){
  const r=run({fast});
  assert.equal(r.input(r.c,gas),true);
  r.advance(39);assert.equal(r.input(r.c,gas),true);
  r.advance(39);assert.equal(r.input(r.c,gas),true);
  const frame=r.c.actor.vehicleFrame,n=r.frames.length;
  assert.ok(n>=2);
  r.advance(2);
  assert.equal(r.drive.tick(r.region),true);
  assert.equal(r.c.actor.vehicleFrame,frame);
  assert.equal(r.frames.length,n);
  assert.equal(r.drive.tick(r.region),false);
  assert.equal(r.input(r.c,gas),true);
  assert.equal(r.drive.tick(r.region),true);
  assert.equal(r.input(r.c,gas),true);
  assert.equal(r.drive.tick(r.region),false);
 }
});
