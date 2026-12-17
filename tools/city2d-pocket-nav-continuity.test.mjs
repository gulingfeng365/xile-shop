import test from 'node:test';
import assert from 'node:assert/strict';
import {walkingOverlaySuspends,pocketModalOpen,streetTripWalkStage,journeyGuide} from '../site/city2d-journey-guide.js';
test('backpack or phone continue a walking route across a path-chunk boundary without canceling',()=>{
 const sheets=new Set(),lookup=id=>({open:sheets.has(id)}); let hidden=false,position=[0,0],token,finished=null;
 const views=[];
 const g=journeyGuide({atPlatform:()=>position[0]===120,canWalk:()=>!hidden,suspended:()=>walkingOverlaySuspends(lookup,hidden),
  currentPosition:()=>position,startWalk:()=>token=[[30,0]],continueWalk:()=>token=[[120,0]],walkActive:t=>token===t&&t.length>0,
  segmentEnded:t=>t===token&&t.length===0,stopWalk:()=>token=null,setMarker:()=>{},clearMarker:()=>{},
  publish:value=>views.push(value?.state)});
 g.start({name:'实际站点'},'步行',{x:120,y:0},{onArrival:()=>finished=[...position]});
 const first=token;
 sheets.add('inventory');assert.ok(pocketModalOpen(lookup));assert.equal(walkingOverlaySuspends(lookup,false),false);
 position=[30,0];first.length=0;g.tick();assert.notEqual(token,first);
 const second=token;
 hidden=true;g.tick();assert.equal(token,second);assert.equal(finished,null);
 hidden=false;sheets.delete('inventory');sheets.add('streetPhoneDialog');g.tick();
 assert.equal(token,second);assert.equal(views.at(-1),'walking');
 position=[120,0];g.tick();assert.deepEqual(finished,[120,0]);assert.equal(views.at(-1),'arrived');
 sheets.add('photo');assert.equal(walkingOverlaySuspends(lookup,false),true);
});
test('arriving at a non-walking boarding point while phone open defers any callback',()=>{
 let open=true,arrivals=0;
 const g=journeyGuide({atPlatform:()=>true,canWalk:()=>true,canDepart:()=>true,
  arrivalHeld:mode=>open&&mode!=='步行',currentPosition:()=>[1,1],startWalk:()=>null,
  setMarker:()=>{},clearMarker:()=>{},publish:()=>{}});
 g.start({name:'站台'},'公交',{x:1,y:1},{onArrival:()=>arrivals++});g.tick();
 assert.equal(arrivals,0);open=false;g.tick();assert.equal(arrivals,1);
});

test('indoor errands do not cancel an obstructed street approach or plan from room coordinates',()=>{
 const states=[], planned=[], sheets=new Set();
 let indoor=false, walk, blocker=false, position=[600,100],time=0,arrivals=0,indoorWalkStops=0;
 const plan=()=>{planned.push([...position]);return blocker?null:(walk=[[position[0]+10,position[1]]])};
 const g=journeyGuide({suspended:()=>walkingOverlaySuspends(id=>({open:sheets.has(id)}),false),
  offStreet:()=>indoor,atPlatform:()=>!indoor&&position[0]===850,canWalk:()=>!indoor,
  currentPosition:()=>position,startWalk:plan,continueWalk:plan,walkActive:t=>t===walk&&t?.length>0,
  stopWalk:t=>{if(t===walk)walk=null;else indoorWalkStops++},setMarker:()=>{},clearMarker:()=>{},
  publish:v=>states.push(v?.state),now:()=>time,blockedRetryDelay:6000,retryWhen:()=>true});
 g.start({name:'真实公交站'},'步行',{x:850,y:100},{retryObstructions:true,onArrival:()=>arrivals++});
 blocker=true;assert.ok(g.obstruct(walk,{x:610,y:100}));assert.equal(states.at(-1),'waiting');
 indoor=true;position=[420,490];walk=[[420,300]];sheets.add('inventory');time=300;g.tick({manual:true});g.tick();
 assert.equal(states.at(-1),'waiting');assert.equal(indoorWalkStops,0);
 assert.deepEqual(planned,[[600,100]]);
 indoor=false;position=[625,101];blocker=false;time=500;g.tick();
 assert.deepEqual(planned.at(-1),[625,101]);assert.equal(states.at(-1),'walking');
 position=[850,100];g.tick();assert.equal(states.at(-1),'arrived');
 assert.equal(arrivals,0,'returning from an indoor detour must not replay an old boarding callback');
 assert.deepEqual(['approach','last','resume-connector','paused-at-stop','wait','ride','metro-exit'].filter(streetTripWalkStage),
  ['approach','last','resume-connector','paused-at-stop']);
});
