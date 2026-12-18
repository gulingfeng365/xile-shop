import assert from 'node:assert/strict';
import test from 'node:test';
import {createRoadClearance,roadVehicleFootprint,stationaryRoadOverlap} from '../site/city2d-traffic.js';
import {signalPhase} from '../site/city2d-streets.js';

// The curb and crossing coordinate come from the real Silver Ginkgo tile.
// These are synthetic, non-interacting actors: stop at the preventive gap,
// never play a collision, honk, damage event, or other live game action.
const x=7843394,y=8346716,route='h0/54/1',world={};
const foot={x,y,c:1,s:0,halfLength:7,halfWidth:7,kind:'pedestrian',roadPlace:'zebra',level:'surface'};
const hull=v=>({...roadVehicleFootprint(v),level:'surface'});
function sequence(signal,obstacle=()=>foot){
 const clearance=createRoadClearance(),starts=[],samples=[];
 let prior='';
 for(let t=0;t<=9000;t+=50){
  const wanted={route,shape:'sedan',axis:0,d:1,x:x-100+.084*t,y,angle:0,brake:signal(t)};
  const blocker=obstacle(t),[car]=clearance([wanted],blocker?[blocker]:[],t,hull,null,world);
  assert.equal(car.route,route);
  assert.equal(stationaryRoadOverlap(hull(car),blocker),false);
  if(car.yieldPrompt&&car.yieldPrompt!==prior)starts.push(t);
  if(t>=250)samples.push(car);
  prior=car.yieldPrompt??'';
 }
 return {starts,samples};
}

test('one continuous measured crossing hold with no signal interruption has one courtesy cue',()=>{
 const {starts,samples}=sequence(()=>false);
 assert.deepEqual(starts,[250]);
 assert.ok(samples.every(v=>v.brake&&Math.abs(v.x-(x-80))<.02));
});

test('a red-to-green change alone does not rearm courtesy for the same still-blocking foot',()=>{
 const {starts,samples}=sequence(t=>signalPhase(t)[0]!==2);
 assert.ok(samples.every(v=>v.brake&&Math.abs(v.x-(x-80))<.02));
 assert.deepEqual(starts,[250]);
});

test('a new named foot or genuine clearance rearms courtesy, without body overlap',()=>{
 const named=sequence(()=>false,t=>({...foot,id:t<3000?'walker-a':'walker-b'}));
 assert.deepEqual(named.starts,[250,3000]);
 const returned=sequence(()=>false,t=>t===3000?null:t>3000?{...foot,x:x+20}:foot);
 assert.equal(returned.starts[0],250);
 assert.equal(returned.starts.length,2);
 assert.ok(returned.starts[1]>3000);
});

test('ordinary-road request still appears only once and does not acquire a courtesy cue',()=>{
 const road={...foot,roadPlace:'road'},hold=createRoadClearance();
 const starts=[];let last=null;
 for(let t=0;t<=20000;t+=50){
  const wanted={route:'h0/2/1',shape:'sedan',axis:0,d:1,x:x-100+.084*t,y,angle:0,brake:false};
  const [car]=hold([wanted],[road],t,hull,null,world);
  assert.equal(stationaryRoadOverlap(hull(car),road),false);
  if(car.yieldPrompt&&car.yieldPrompt!==last)starts.push([t,car.yieldPrompt]);
  last=car.yieldPrompt??null;
 }
 assert.deepEqual(starts,[[5350,'请让一下']]);
});
