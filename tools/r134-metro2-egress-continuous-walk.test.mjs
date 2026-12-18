import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';

process.env.CITY_NATIONAL='1';
const {region,simulate,originY,width}=await import('../site/city2d-region.js');
const {expand}=await import('../site/city2d-roam.js');
const {blocker}=await import('../site/city2d-geometry.js');
const {pedestrianRoadPlace}=await import('../site/city2d-streets.js');
const {pedestrianVehicleBlocked}=await import('../site/city2d-traffic.js');
const {findFootPath,journeyGuide,nextFootSegment,roadsideWalkingPath,outwardFootSegment}=await import('../site/city2d-journey-guide.js');
const {verifyBusConnector,walkingConnectionDistance,nextProvenWalkingChunk}=await import('../site/city2d-traffic-clock.js');

const city=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
const slice=(a,b)=>{const i=city.indexOf(a),j=city.indexOf(b,i+1);assert.ok(i>=0&&j>i,a);return city.slice(i,j)};
const chunks=[
 slice('function route(tx,ty,','function plan(k,'),
 slice('function steer(a,b,manual=false){','let walkingMarch='),
 slice('function startFootSegment(target){','function updateBridgeApproach('),
 slice('function updateAutoTrip(){','const tripApproval='),
 slice('function updateAutomaticMetro(trip){','function sampleAutomaticTrip('),
];
const walk=slice('    // The navigation route chooses direction, not speed or stamina.','  }else{phase=0;return}');
const runtime=new Function('c','world','door','dest','b',
 (function(){/*
 const {blocker,findFootPath,journeyGuide,nextFootSegment,nextProvenWalkingChunk,roadsideWalkingPath,outwardFootSegment,verifyBusConnector,walkingConnectionDistance,pedestrianRoadPlace,pedestrianVehicleBlocked}=b;
 const notes=[],canvas={dataset:{}},document={hidden:false},journeyHud={hidden:true},journeyStatus={textContent:''};
 let orderedService='old',path=[],nav='',x=420,y=499,dir=0,room=true,waypoint=null,curbEgressPath=null,walkCount=0;
 let autoTrip={state:'metro-exit',metro:true,scope:'confirmed-fixture',to:'喜乐市政厅',service:'actual-test-service',destination:dest};
 const society={visualReturnScope:()=>autoTrip?.scope,tradeSnapshot:()=>({me:{metro2History:{id:orderedService,to:'喜乐市政厅'}}})};
 const metro={name:'喜乐市政厅'},inMetro=()=>room,near=()=>room?'exit':'';
 const paused=()=>false,indoor=()=>room,world63OwnerPlay=true,world63ScopedPlay=false,walkingSheetOpen=()=>false,pocketModalOpen=()=>false,$=()=>null;
 const coastService=null,roadBodies=[],roadWalkers=[],watching=false,silverRightSurvey={relevant:()=>false};
 const rotate=(a,b)=>[a,b],angle=()=>0,walkable=(u,v)=>!blocker('street',u,v,world,true);
 const canPlanAtFeet=()=>!room,walkingStationDistance=(from,to)=>walkingConnectionDistance(from,to,{width:world.w,walkable});
 const refresh=()=>{},noteStep=()=>{},tell=s=>notes.push(s),stop=()=>{path=[]};
 const surveyedCurbExit=()=>null;
 function interact(){room=false;[x,y]=door}
 function cancelAutoTrip(){autoTrip=null;transitGuide.cancel();return true}
 const transitGuide=journeyGuide({
  atPlatform:q=>!room&&Math.hypot(x-q.point.x,y-q.point.y)<16&&!pedestrianVehicleBlocked(roadBodies,x,y,q.point.x,q.point.y),
  canWalk:canPlanAtFeet,currentPosition:()=>[x,y],startWalk:startFootSegment,continueWalk:startFootSegment,
  segmentEnded:p=>path===p&&p.length===0,walkActive:p=>path===p&&p.length>0,
  stopWalk:p=>{if(path===p)stop()},setMarker:m=>{waypoint=m},clearMarker:()=>{waypoint=null},
  publish:s=>{journeyHud.hidden=!s;journeyStatus.textContent=s?.state??''}
 });
 function startAutoWalk(point){return transitGuide.start({name:point.name,point},'步行',point,{retryObstructions:true})}
 CODE_CHUNKS
 function frame(){
  updateAutoTrip();
  transitGuide.tick();
  if(path.length){
   const dt=.016, fast={active:false,navigation:185};
   WALK_BODY
  }
  return {xy:[x,y],state:autoTrip?.state,status:notes.at(-1),stage:canvas.dataset.autoTrip,path:path.length}
 }
 return {frame,correctReceipt:()=>{orderedService='actual-test-service'},measured:()=>walkingStationDistance({x:door[0],y:door[1]},dest)};
 */}).toString().split('/*')[1].split('*/')[0].replace('CODE_CHUNKS',chunks.join('\n')).replace('WALK_BODY',walk));

test('Metro2 actual City Hall exit walks a swept footpath to its distinct destination',()=>{
 const world=region(simulate(0));expand(world,0,()=>{});
 const tile=world.at(9397*width,originY(11597));
 const door=tile.stops['metro-'+tile.key].slice(0,2),cityHall=tile.stops['district-0-0'];
 assert.deepEqual(door,[7894120,8350068]);assert.deepEqual(cityHall.slice(0,2),[7893670,8350040]);
 const dest={x:cityHall[0],y:cityHall[1],name:cityHall[2]};
 const r=runtime(city,world,door,dest,{blocker,findFootPath,journeyGuide,nextFootSegment,nextProvenWalkingChunk,roadsideWalkingPath,outwardFootSegment,verifyBusConnector,walkingConnectionDistance,pedestrianRoadPlace,pedestrianVehicleBlocked});
 const wrong=r.frame();
 assert.deepEqual(wrong.xy,[420,499]);assert.equal(wrong.state,'metro-exit');
 const planned=r.measured();assert.ok(planned>=Math.hypot(dest.x-door[0],dest.y-door[1])-1e-6&&planned<1700,planned);
 r.correctReceipt();
 const first=r.frame();
 assert.equal(first.state,'last');assert.ok(Math.hypot(first.xy[0]-door[0],first.xy[1]-door[1])<=2.97);
 assert.notEqual(first.stage,'arrived');
 let before=first,distance=0,maxStep=0,moving=0,final;
 for(let i=0;i<1100;i++){
  const after=r.frame(),step=Math.hypot(after.xy[0]-before.xy[0],after.xy[1]-before.xy[1]);distance+=step;
  maxStep=Math.max(maxStep,step);if(step>0)moving++;
  assert.ok(step<=2.960001,'step must stay bounded by ordinary pace');
  assert.equal(!!blocker('street',...after.xy,world,true),false,'actual rendered footpoint must be walkable');
  if(after.stage==='arrived'){final=after;break}
  assert.notEqual(after.status,'已到目的地：'+dest.name);
  before=after;
 }
 assert.ok(moving>100&&distance>400&&final,JSON.stringify({moving,distance,before}));
 assert.ok(Math.hypot(final.xy[0]-dest.x,final.xy[1]-dest.y)<16);
 assert.equal(final.status,'已到目的地：'+dest.name);
 console.log({planned,walkingFrames:moving,walkedWorldUnits:distance,maxStep,remaining:Math.hypot(final.xy[0]-dest.x,final.xy[1]-dest.y)});
});
