import {streetTop,localLane} from './city2d-grid.js';
import {installation} from './city2d-junction.js';
import {roadCenter} from './city2d-streets.js';
import {flows,junctionTraffic,ordinaryApproachGuard,createRoadClearance,roadVehicleFootprint,stationaryRoadOverlap} from './city2d-traffic.js';
import {createAmbientMotion} from './city2d-ambient-motion.js';
{
const assert={equal(a,b){if(a!==b)throw Error(a+' != '+b)},ok(a,m){if(!a)throw Error(m||'check')}};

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
function replay(w,{i,j,route,d,bend}){
 const tile=point(w,i,j),node=installation(tile);
 assert.equal(tile.place.bend,bend);assert.equal(node.signal,true);
 const queue=junctionTraffic(),oldQueue=junctionTraffic(),solve=createAmbientMotion(),lead=createRoadClearance();
 let oldDeviation=0,newDeviation=0,headingError=0,actualDeviation=0,maxStep=0,movingHeading=0,
  trace=[],previous=null,heldOnRed=0,crossed=0,oppositeBlock=0,observations=0;
 const crossing=body=>(body.y-node.y+node.bars[1]*d)*d+Math.abs(body.s)*body.halfLength+Math.abs(body.c)*body.halfWidth;
 for(let t=0;t<=12000;t+=clockStep){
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
   resumeGround:lab.resume356,canAdvance:ordinaryApproachGuard(rules),isVisible:()=>true});
  const visible=actors.find(v=>v.route===route);
  if(!visible)continue;
  const body=footprint(visible);if(t%1200===0)trace.push([t,Math.round(crossing(body)),target.map(a=>Math.round(crossing(footprint(a))))]);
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
 return {trace,oldDeviation,newDeviation,headingError,actualDeviation,maxStep,movingHeading,heldOnRed,crossed,oppositeBlock,observations}
}
window.npc356=()=>selected.map(s=>replay(window.lab.world356(),s));
}
