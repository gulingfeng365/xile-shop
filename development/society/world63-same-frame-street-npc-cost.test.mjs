import assert from 'node:assert/strict';
import test from 'node:test';
import {region,simulate} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {streetStops} from '../../site/city2d-geometry.js';
import {routineScene} from '../../site/city2d-routine.js';
import {pedestrianRoadPlace} from '../../site/city2d-streets.js';
import {flows,roadVehicleFootprint,roadVehicleContact,stationaryRoadOverlap,createRoadClearance,streetCrowdAffectsCar} from '../../site/city2d-traffic.js';
const w=region(simulate(0));w.at(...streetStops.home.slice(0,2)).stops=streetStops;expand(w,0,()=>{});
const tiles=[w.at(7894104,8347136),w.at(7894489,8347136)];
const hull=c=>({...roadVehicleFootprint(c),level:'surface'});
import {createAmbientMotion} from '../../site/city2d-ambient-motion.js';
import {readFileSync} from 'node:fs';
const s=readFileSync(new URL('../../site/city2d.js',import.meta.url),'utf8');
const motion=295741,key='h11593/9427/-1',p=routineScene(w,tiles,'street',[],437500,{}).find(p=>p.id==='local-9397-11593-1');
const tile=w.at(p.x,p.y),place=pedestrianRoadPlace(tile,p.x,p.y);
const foot={x:p.x,y:p.y,c:1,s:0,halfLength:7,halfWidth:7,id:p.id,kind:'pedestrian',level:'surface',roadPlace:place};
const car=ms=>flows(tile,ms).find(v=>v.route===key&&!v.bus);
const prior=car(motion-25),next=car(motion);
assert.ok(prior&&next);
const fixture=(level='surface',counter={visits:0})=>{
 const keep=createRoadClearance(),move=createAmbientMotion();
 const footprint=v=>{counter.visits++;return {...hull(v),level}};
 return (v,t,feet)=>move(keep([v],[],t,footprint,null,w,feet),t,{world:w,footprint,solid:[],streetFeet:feet})[0];
};

import {compilePhysicalBus,silverRightBus,silverRightRunAt} from '../../site/city2d-physical-bus.js';
import {blocker} from '../../site/city2d-geometry.js';
import {performance} from 'node:perf_hooks';
const begin=s.indexOf('   const finishRoadFrame=(walkers=[])=>{');
const end=s.indexOf('   if(world63OwnerPlay)paintRoadFrame=finishRoadFrame;',begin);
const loop=s.slice(begin,end);
assert.ok(begin>=0&&end>begin);
const sampleWorld=437500,station=compilePhysicalBus(w,silverRightBus);
assert.ok(station);
const controls=new Map(),remember=[];
const world=w;
const localRoadBody=v=>({...roadVehicleFootprint(v),level:'surface'});
const sceneBus=(phase)=>silverRightRunAt(phase,station);
function render(phase,walkers,nearbyTraffic=[],dt=0){
 const bus=sceneBus(phase),localBuses=[bus],solid=localBuses.map(localRoadBody);
 const id=bus.route, actors=[{id:'existing-ground'}], insertRoadActors=1;
 const renderedBuses=controls,busFrame={phase},canvas={dataset:{}},world63OwnerPlay=true,world63ReadOnly=false,night=false;
 const busVisualContinuity={visualOnly:()=>[],remember(frame,values){remember.push([frame.phase,[...values].map(v=>[v.route,v.vehicleId,v.cycle,v.atStop])])}};
 const t=phase,{x,y}=bus,w=390,h=844,scale=1,cam={a:0,sx:195,sy:410,pitch:1,left:x-195,right:x+195,top:y-410,bottom:y+434};
 const drawTraffic=()=>{},addRoadBody=()=>{},busOcclusionBounds=()=>({}),cameraFocus=()=>{};
 const scheduled=nearbyTraffic,ambientTime=phase,busPriority=[],rules=new Map(),forcedStop=null,ctx={};
 const keepRoadClear=createRoadClearance(), moveAmbientTraffic=createAmbientMotion(),ordinaryApproachGuard=()=>()=>true;
 const finish=eval(loop+';finishRoadFrame');
 finish(walkers);
 return {id,view:renderedBuses.get(id),count:renderedBuses.size,visible:canvas.dataset.visibleBus,actors:actors.length};
}
test('actual bus first and next frame index stays original with ordinary traffic using same-frame NPCs',()=>{
 remember.length=0;
 const before=render(1,[]),after=render(26,[foot]);
 assert.equal(before.count,1);assert.equal(after.count,1);
 assert.equal(before.id,after.id);assert.equal(before.visible,after.visible);
 assert.deepEqual(before.view,sceneBus(1));assert.deepEqual(after.view,sceneBus(26));
 assert.deepEqual(remember,[[1,[[before.id,before.id,0,'银杏路']]],[26,[[before.id,before.id,0,'银杏路']]]]);
});
function slice(){
 const fp=[foot.x,foot.y],seen=new Set();
 const nearbyTiles=[];
 for(const dx of [-350,0,350])for(const dy of [-350,0,350]){
  const tile=w.at(fp[0]+dx,fp[1]+dy);
  if(tile&&!seen.has(tile.key)){seen.add(tile.key);nearbyTiles.push(tile);}
 }
 const pcs=routineScene(w,nearbyTiles,'street',[],sampleWorld,{}).filter(p=>Math.abs(p.x-fp[0])<225&&Math.abs(p.y-fp[1])<225);
 const feet=pcs.map(p=>({...foot,x:p.x,y:p.y,id:p.id,roadPlace:pedestrianRoadPlace(w.at(p.x,p.y),p.x,p.y)})).filter(b=>b.roadPlace==='road'||b.roadPlace==='zebra');
 const tick=ms=>nearbyTiles.flatMap(tile=>flows(tile,ms)).filter(v=>!v.bus&&Math.abs(v.x-fp[0])<650&&Math.abs(v.y-fp[1])<650);
 return {nearbyTiles,pcs,feet,tick};
}
test('one real local multi-NPC slice: report bounded body growth separately from whole-page frame time',t=>{
 const {nearbyTiles,pcs,feet,tick}=slice();
 assert.ok(pcs.length>=2,'real same-clock local scenes contain multiple residents');
 assert.ok(feet.some(f=>f.id===foot.id),'fixed road contact NPC is among these real local bodies');
 function work(group){
  const sim=fixture(),count={visits:0},keep=createRoadClearance(),move=createAmbientMotion();
  const mark=v=>{count.visits++;return localRoadBody(v)};
  for(let i=0;i<130;i++){
   const ms=motion-25+25*i, cars=tick(ms),pre=keep(cars,[],ms,mark,null,w,group);
   move(pre,ms,{world:w,footprint:mark,solid:[],streetFeet:group});
  }
  return count.visits;
 }
 const a=performance.now(),blank=work([]),b=performance.now(),dense=work(feet),c=performance.now();
 assert.ok(blank>0&&dense>0);
 t.diagnostic(JSON.stringify({tiles:nearbyTiles.length,visibleLocalResidents:pcs.length,roadFeet:feet.length,initialOrdinaryCars:tick(motion).length,steps:130,baselineFootprints:blank,crowdFootprints:dense,baselineNodeMs:b-a,crowdNodeMs:c-b}));
});