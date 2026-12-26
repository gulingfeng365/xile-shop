import test from 'node:test';
import assert from 'node:assert/strict';
import {region,simulate} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {streetStops} from '../site/city2d-geometry.js';
import {streetTop,localLane} from '../site/city2d-grid.js';
import {installation} from '../site/city2d-junction.js';
import {roadCenter,onRoad} from '../site/city2d-streets.js';
import {flows,junctionTraffic,ordinaryApproachGuard,createRoadClearance,roadVehicleFootprint,stationaryRoadOverlap} from '../site/city2d-traffic.js';
import {createAmbientMotion} from '../site/city2d-ambient-motion.js';

const clockStep=60;
const angle=(a,b)=>Math.atan2(Math.sin(a-b),Math.cos(a-b));
const point=(world,i,j)=>world.at(i*840+420,streetTop(j)+300);
const selected=[
 {i:8349,j:10885,route:'v8349/10885/1',d:1,bend:56},
 {i:10633,j:10691,route:'v10633/10691/-1',d:-1,bend:-46}
];
const footprint=v=>({...roadVehicleFootprint(v),level:'surface'});
const affine=(world,node,i,v)=>{
 const tile=world.at(i*840+420,v.y);
 return tile.x+roadCenter(tile,v.y-tile.y)-v.d*localLane/2
};
function trafficWorld(){
 const w=region(simulate(0));
 w.at(...streetStops.home.slice(0,2)).stops=streetStops;
 expand(w,0,()=>{});
 return w
}
function replay(w,{i,j,route,d,bend}){
 const tile=point(w,i,j),node=installation(tile);
 assert.equal(tile.place.bend,bend);assert.equal(node.signal,true);
 const queue=junctionTraffic(),oldQueue=junctionTraffic(),solve=createAmbientMotion(),lead=createRoadClearance();
 let oldDeviation=0,newDeviation=0,headingError=0,actualDeviation=0,maxStep=0,movingHeading=0,
  previous=null,heldOnRed=0,crossed=0,oppositeBlock=0,observations=0;
 const crossing=body=>(body.y-node.y+node.bars[1]*d)*d+Math.abs(body.s)*body.halfLength+Math.abs(body.c)*body.halfWidth;
 for(let t=0;t<=16000;t+=clockStep){
  const rules=new Map([[node.key,{node,lights:[0,t<6000?0:2],mode:t<6000?'全向停止':'南北放行'}]]);
  const nom=[-1,0,1].flatMap(k=>flows(point(w,i,j+k),t)).filter(v=>v.route===route);
  const fallback=oldQueue(nom,rules,t);
  const target=queue(nom,rules,t,w);
  for(const v of fallback)if(w.at(v.x,v.y)?.key===tile.key)
   oldDeviation=Math.max(oldDeviation,Math.abs(v.x-affine(w,node,i,v)));
  for(const v of target)if(w.at(v.x,v.y)?.key===tile.key){
   const x=affine(w,node,i,v),at=dy=>affine(w,node,i,{...v,y:v.y+dy});
   const yaw=Math.atan2(d*8,d*(at(4)-at(-4)));
   newDeviation=Math.max(newDeviation,Math.abs(v.x-x));
   headingError=Math.max(headingError,Math.abs(angle(v.angle,yaw)));
   if(t<6000&&v.brake&&crossing(footprint(v))<=1e-7)heldOnRed++;
  }
  const occupancy=t>=5600&&t<8200?[{x:tile.x+roadCenter(tile,node.y-tile.y+42*d)-d*36,
   y:node.y+42*d,c:1,s:0,halfLength:7,halfWidth:7,kind:'pedestrian',level:'surface'}]:[];
  const actors=solve(lead(target,occupancy,t,footprint,null,w),t,{world:w,footprint,solid:occupancy,
   resumeGround:(_,v)=>onRoad(w.at(v.x,v.y),v.x,v.y),canAdvance:ordinaryApproachGuard(rules),isVisible:()=>true});
  const visible=actors.find(v=>v.route===route);
  if(!visible)continue;
  const body=footprint(visible);
  assert.equal(body.x,visible.x);assert.equal(body.y,visible.y);
  assert.ok(Math.abs(angle(Math.atan2(body.s,body.c),visible.angle))<1e-8);
  for(const obstacle of occupancy)assert.equal(stationaryRoadOverlap(body,obstacle),false);
  if(w.at(visible.x,visible.y)?.key===tile.key){
   observations++;
   actualDeviation=Math.max(actualDeviation,Math.abs(visible.x-affine(w,node,i,visible)));
  }
  if(previous){
   maxStep=Math.max(maxStep,Math.hypot(visible.x-previous.x,visible.y-previous.y));
   movingHeading=Math.max(movingHeading,Math.abs(angle(previous.angle,visible.angle)));
   if(crossing(footprint(previous))<=0&&crossing(body)>0){
    assert.ok(t>=6000,'body cannot cross stop line on red');
    crossed++
   }
   if(occupancy.length&&visible.brake)oppositeBlock++;
  }
  previous=visible;
 }
 return {oldDeviation,newDeviation,headingError,actualDeviation,maxStep,movingHeading,heldOnRed,crossed,oppositeBlock,observations}
}
test('real north and south bends: queued NPCs stop before red, then render and collide at the same curved pose',t=>{
 const w=trafficWorld();
 for(const s of selected){
  const v=replay(w,s);
  t.diagnostic(s.route+' '+JSON.stringify(v));
  assert.ok(v.oldDeviation>=44,'formal no-world queue travelled a straight segment by more than 44 map units');
  assert.ok(v.newDeviation<1e-7,'same physical lane as the real surveyed curve');
  assert.ok(v.headingError<.001,'car points along the actual lane tangent');
  assert.ok(v.actualDeviation<8,'bounded runtime renderer/collision trajectory, not the old straight projection');
  assert.ok(v.maxStep<=15.6+1e-7&&v.movingHeading<.145,'no teleport or instantaneous steering');
  assert.ok(v.heldOnRed>0&&v.crossed>0&&v.oppositeBlock>0&&v.observations>=30,'same car is held on red then physically clears on green');
 }
});
