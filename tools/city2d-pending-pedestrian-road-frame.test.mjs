import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const read=name=>readFileSync(new URL('../site/'+name,import.meta.url),'utf8'),city=read('city2d.js'),traffic=read('city2d-traffic.js'),vehicles=read('city2d-vehicles.js'),journey=read('city2d-journey-guide.js');
const patches=[["let roadBodies=[],visibleRoadScenes=[],roadWalkers=[],contactUntil=0,staticContactUntil=0,trafficContact=null,contactSequence=0;","let roadBodies=[],visibleRoadScenes=[],roadWalkers=[],contactUntil=0,staticContactUntil=0,trafficContact=null,contactSequence=0;\n// A deferred outdoor paint has cleared its dynamic hull arrays but has\n// not completed the current ground/frame. Feet must not enter that gap.\nlet pedestrianRoadFramePending=false;"],["  if(bridgeRide){walkBridge(dt);return}\n  const [inputX,inputY]=streetMovementInput(stick,down);","  if(bridgeRide){walkBridge(dt);return}\n  if(pedestrianRoadFramePending&&world63OwnerPlay&&!indoor()&&!car&&!cycleRide&&!cab&&!passage&&!trainRide&&!streetTramRide&&!roadTrip)return;\n  const [inputX,inputY]=streetMovementInput(stick,down);"],["  if(ruralTerrain&&!indoor()&&!ruralRegionReady(x,y,{view:true}))return;","  if(ruralTerrain&&!indoor()&&!ruralRegionReady(x,y,{view:true})){\n   if(world63OwnerPlay&&!drawingLandscape)pedestrianRoadFramePending=true;\n   return\n  }"],["   if(body&&Math.abs(body.x-x)<=body.halfLength+200&&Math.abs(body.y-y)<=200)roadBodies.push(body);\n  }\n  if(!yawAngle)for(const actor of actors.sort((p,q)=>p.y-q.y))actor.draw();","   if(body&&Math.abs(body.x-x)<=body.halfLength+200&&Math.abs(body.y-y)<=200)roadBodies.push(body);\n  }\n  if(world63OwnerPlay&&!indoor()&&!drawingLandscape)pedestrianRoadFramePending=false;\n  if(!yawAngle)for(const actor of actors.sort((p,q)=>p.y-q.y))actor.draw();"],[" suspended:walkingSheetOpen,arrivalHeld:mode=>mode!=='步行'&&pocketModalOpen($),"," suspended:()=>pedestrianRoadFramePending||walkingSheetOpen(),arrivalHeld:mode=>mode!=='步行'&&pocketModalOpen($),"],["function startFootSegment(target){\n if(watching)stopWatching();","function startFootSegment(target){\n if(pedestrianRoadFramePending)return null;\n if(watching)stopWatching();"]];
for(const [before,after] of patches)assert.equal(city.split(after).length,2,'current exact anchor');
const strip=s=>s.replace(/\bexport (const|function)/g,'$1');
const body=strip(traffic.slice(traffic.indexOf('const footHalf='),traffic.indexOf('function rotatingPose(')));
const tram=strip(vehicles.slice(vehicles.indexOf('export const tramSpacing='),vehicles.indexOf('// The shared route supplies')));
const a=city.indexOf('function steer(a,b,manual=false){'),z=city.indexOf('\n}',city.indexOf('canvas.dataset.blockedByVehicle',a))+2;
assert(a>=0&&z>a);const steer=city.slice(a,z);
const reset='roadBodies=[];visibleRoadScenes=[];roadWalkers=[];outerCrossings=[];';
assert.equal(city.split(reset).length,2);
function fixture(newer){
 const pick=i=>patches[i][newer?1:0],update=pick(1).slice(0,pick(1).indexOf('  const [inputX,inputY]')),drawEnd=pick(3).slice(0,pick(3).indexOf('  if(!yawAngle)'));
 const source=`()=>{let x=0,y=-32,dir=1,outerCrossings=[];${pick(0)}
 const world63OwnerPlay=true,world63ScopedPlay=true,indoor=()=>false,car=false,cycleRide=false,cab=false,passage=false,trainRide=false,streetTramRide=false,roadTrip=false,bridgeRide=false,coastRide=false,silverRide=false,drawingLandscape=false,ruralTerrain=true,coastService=null,world={},motionModalActive=()=>false,footRoutePaused=()=>false,walkBridge=()=>{},rotate=(a,b)=>[a,b],angle=()=>0,currentWetVehicle=()=>null,blocker=()=>false,walkable=()=>true,canvas={dataset:{}};
 const transitSize={'有轨电车':[132,46,61]};${tram}${body}${steer}
 let ready=true;const ruralRegionReady=()=>ready;const actors=[];
 function paint(ok,withTram){ready=ok;${reset}${pick(2)};actors.length=0;if(withTram)actors.push({tramBody:tramGroundBody(0,0,1)});
 if(world63OwnerPlay&&!indoor()&&!drawingLandscape)for(const actor of actors){
 const body=actor.tramBody;
 ${drawEnd}}
 function step(manual){${update} steer(0,2,manual)}
 return {paint,step,pos:()=>y,blocked:()=>canvas.dataset.blockedByVehicle}}`;
 return runInNewContext(source)();
}
test('ordinary manual and automatic footsteps cannot traverse a tram when dynamic hull frame is pending',()=>{
 for(const manual of [true,false])for(const newer of [false,true]){
  const g=fixture(newer);g.paint(true,true);g.step(manual);assert.equal(g.pos(),-32);
  g.paint(false,true);for(let i=0;i<40;i++)g.step(manual);assert.equal(g.pos(),newer?-32:48);
  g.paint(true,true);g.step(manual);assert.equal(g.pos(),newer?-32:50);
  g.paint(true,false);g.step(manual);assert.equal(g.pos(),newer?-30:52);
 }
});
test('existing guide is suspended, never drops a route on pending dynamic collision frame',()=>{
 const src=journey.slice(journey.indexOf('export function journeyGuide'),journey.indexOf('// Long travel')).replace('export ','');
 const guide=runInNewContext(src+'\njourneyGuide');
 let stops=0,arrivals=0,pubs=[],walk={path:[[100,0]],active:true},x=0;
 const expr=patches[4][1].slice(patches[4][1].indexOf('suspended:')+10,patches[4][1].indexOf(',arrivalHeld:'));
 const s=runInNewContext('(()=>{let pedestrianRoadFramePending=false;const walkingSheetOpen=()=>false;return {set:v=>pedestrianRoadFramePending=v,suspended:'+expr+'}})()');const suspended=s.suspended;
 const g=guide({atPlatform:()=>x===100,canWalk:()=>true,currentPosition:()=>[x,0],startWalk:()=>walk,walkActive:w=>w.active,stopWalk:()=>stops++,setMarker:()=>{},clearMarker:()=>{},publish:v=>pubs.push(v?.state),suspended});
 g.start({name:'existing destination'},'步行',{x:100,y:0},{onArrival:()=>arrivals++,retryObstructions:true});
 s.set(true);for(let i=0;i<40;i++)g.tick();assert.equal(stops,0);assert.equal(arrivals,0);assert.equal(pubs.join(),'walking');
 s.set(false);x=100;g.tick();assert.equal(stops,1);assert.equal(arrivals,1);assert.equal(pubs.join(),'walking,arrived');
});
