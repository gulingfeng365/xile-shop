// Replays original product transit/clock functions. No browser or server write.
import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {createTrafficClock} from '../site/city2d-traffic-clock.js';
import {metro2SampleAtMotion,metro2Name,metro2Run,metro2Link} from '../site/city2d-corridors.js';

const source=readFileSync(new URL('../site/city2d-transit.js',import.meta.url),'utf8');
const slice=(a,b)=>{
 const i=source.indexOf(a),j=source.indexOf(b,i+1);
 assert.ok(i>=0&&j>i,a);return source.slice(i,j)
};
const draw=slice(' function draw(mode,color,style,update,model,controls){',' function reset(title)');
const resume=slice(' function enterMetro2(auth,resumed){',' open.boardMetro2=async station=>{');
const rideStart=slice('  let start=metroRide?metroRide.depart/50:','  const paintRailPosition=');
const rideFrame=slice('  draw(line.mode,line.color,null,t=>{\n   if(finishing||boardingPending)return;','\n }\n function carsPage(){');
const program=new Function('state','clock','metro2SampleAtMotion','metro2Name','metro2Run','metro2Link',
 (function(){/*
 const departureReady=()=>Number.isFinite(clock()),clockReady=departureReady;
 const open={},verifiedMetro2=new WeakMap(),lines=[{name:metro2Name,mode:'地铁'}];
 let trip,frame,metroRide,progress,tickNo=0,pendingFlight=false,ordinaryPending=false;const observations=[];
 const hud={hidden:true},screen={},dialog={open:true},flightHud=null;
 const requestAnimationFrame=f=>{state.nextFrame=f;return ++tickNo};
 const cancelAnimationFrame=()=>{},vehicleScene=()=>{};
 const bearing=0,transitSize={},wait=0,railTrip=null,finishing=false,boardingPending=false,interfere=null;
 const heading={},paintCabinRest=null,paintCabinInquiry=null,paintCabinWindow=null,phase=null,controls=null;
 const next=()=>{state.arriveAttempt.push(metroRide.id)};
 function ride({resumed}){
  const leg=trip[0],line=leg.line;
  metroRide=verifiedMetro2.get(leg);
  observations.push({id:metroRide.id,from:metroRide.from,to:metroRide.to,resumed});
  progress={value:0,max:line.seconds*1000};
  RIDE_START
  DRAW_FRAME
 }
 DRAW
 RESUME
 return {open,observations,progress:()=>progress?.value,docked:()=>metro2SampleAtMotion(clock())?.docked,routeFraction:()=>metro2SampleAtMotion(clock())?.fraction,service:()=>metroRide?.id};
 */}).toString().split('/*')[1].split('*/')[0]
 .replace('RIDE_START',rideStart).replace('DRAW_FRAME',rideFrame).replace('DRAW',draw).replace('RESUME',resume));

test('Metro 2 foreground below native motion arrival stays in the same registered ride',()=>{
 const native=createTrafficClock(),state={arriveAttempt:[]};
 const service=metro2SampleAtMotion(1000); // actual Silver Ginkgo -> City Hall departure profile
 assert.deepEqual([service.from,service.to,service.depart,service.until],['银杏路','喜乐市政厅',200000,450000]);
 const me={...service,generation:4};
 let perf=1000;
 const packet=(motionMs,worldMs,revision,paused=false)=>({motionMs,worldMs,revision,paused,rate:paused?0:1.5,protocol:'world63-dual-phase-v1'});
 assert.equal(native.observe(packet(5000,80000000,1),perf),true);
 const live=program(state,()=>native.phase(perf),metro2SampleAtMotion,metro2Name,metro2Run,metro2Link);
 assert.equal(live.open.resumeMetro2(me,5),false,'another generation cannot take over the route');
 assert.equal(live.open.resumeMetro2(me,4),true);
 const pulse=()=>state.nextFrame(perf);
 pulse();assert.equal(live.progress(),1000);assert.equal(live.docked(),false);
 // No rendered frames in background. On foreground, the real authority
 // packet's calendar value may leap, but its separate motion is below 9000.
 perf=3200;assert.equal(native.observe(packet(7200,80003300,1),perf),true);
 pulse();assert.equal(live.progress(),3200);assert.equal(live.routeFraction(),.64);
 assert.equal(live.service(),service.id);assert.deepEqual(state.arriveAttempt,[]);
 // Signed clock pause while away stops motion below the endpoint.
 perf=3400;assert.equal(native.observe(packet(7400,80003600,2,true),perf),true);
 perf=12000;pulse();
 assert.equal(live.progress(),3400);assert.equal(live.routeFraction(),.68);
 assert.equal(live.service(),service.id);
 assert.deepEqual(live.observations,[{id:service.id,from:'银杏路',to:'喜乐市政厅',resumed:true}]);
 assert.deepEqual(state.arriveAttempt,[]);
 // A separate stale legacy display-time response must not reset motion.
 assert.equal(native.observe({worldMs:80020000,paused:false},perf),false);
 pulse();assert.equal(live.progress(),3400);assert.deepEqual(state.arriveAttempt,[]);
});
