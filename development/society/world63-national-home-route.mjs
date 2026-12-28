// Physical return plan for one authorized assignment. No identity, grant,
// clock or movement is created here. Always recheck the next sweep at commit.
import {bridgePoint} from '../../site/city2d-boulevard.js';
import {width,height} from '../../site/city2d-region.js';
import {findFootPath} from '../../site/city2d-journey-guide.js';
import {pedestrianRoadPlace} from '../../site/city2d-streets.js';
import {blocker} from '../../site/city2d-geometry.js';
import {residentialUnits} from '../../site/city2d-residential-units.js';
import {address} from '../../site/city2d-jobs.js';
import {workplaceSpace} from './world63-workplace-space.mjs';

const xy=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isSafeInteger);
const equal=(a,b)=>xy(a)&&xy(b)&&a[0]===b[0]&&a[1]===b[1];
const distance=(a,b)=>Math.abs(a[0]-b[0])+Math.abs(a[1]-b[1]);
const vertical=[630,450],landing=[420,490];
const limit=4096;
export function sweptFeet(a,b){
 if(!xy(a)||!xy(b)||a[0]!==b[0]&&a[1]!==b[1]||distance(a,b)>32)return null;
 const n=Math.max(1,Math.ceil(distance(a,b)/2));
 return Array.from({length:n+1},(_,i)=>a.map((x,k)=>x+(b[k]-x)*i/n));
}
function accessible(map,city,room,x,y){
 if(room!=='street')return !blocker(room,x,y,map,true);
 const tile=map.at(x,y);
 return !!tile&&(tile.place?.area?.city??tile.place?.city??tile.urbanCity)===city&&
  !tile.lake&&!tile.water&&!tile.network?.tunnel&&!blocker(room,x,y,map,true)&&
  pedestrianRoadPlace(tile,x,y)!=='road';
}
export function clearHomeFooting(map,city,room,sweep){
 return sweep?.length>0&&sweep.every(([x,y])=>accessible(map,city,room,x,y));
}

// Retain every corner. No diagonal interpolation across furniture or a
// building, even when a start/end grid snap returns a diagonal segment.
export function walkToDoor(map,city,from,to,room='street',maxNodes=50000){
 if(!xy(from)||!xy(to)||distance(from,to)>32*limit)return null;
 const can=(x,y)=>accessible(map,city,room,x,y);
 const edge=(x,y,u,v)=>{
  if(x!==u&&y!==v)return false;
  const n=Math.max(1,Math.ceil((Math.abs(u-x)+Math.abs(v-y))/2));
  for(let i=0;i<=n;i++)if(!can(x+(u-x)*i/n,y+(v-y)*i/n))return false;
  return true;
 };
 if(!can(...from)||!can(...to))return null;
 const elbow=(a,b)=>[[a[0],b[1]],[b[0],a[1]]].find(p=>edge(...a,...p)&&edge(...p,...b));
 const turn=elbow(from,to);
 const raw=turn?[turn]:findFootPath(from,to,{width:room==='street'?map.w:840,cell:12,
  maxNodes:room==='street'?maxNodes:5000,passable:can,edgePassable:edge});
 if(!raw?.length)return null;
 const corners=[from];
 function add(p){
  const [x,y]=corners.at(-1);
  if(x===p[0]&&y===p[1])return;
  const prev=corners.at(-2);
  if(prev&&(prev[0]===x&&x===p[0]&&(y-prev[1])*(p[1]-y)>0||
    prev[1]===y&&y===p[1]&&(x-prev[0])*(p[0]-x)>0))corners.pop();
  corners.push(p);
 }
 for(const p of [...raw,to]){
  const a=corners.at(-1);
  if(!xy(p))return null;
  if(a[0]!==p[0]&&a[1]!==p[1]){
   const bend=elbow(a,p);
   if(!bend)return null;
   add(bend);
  }
  add(p);
 }
 const path=[];
 let p=from;
 for(const q of corners.slice(1))while(!equal(p,q)){
  const next=p.map((v,i)=>v+Math.max(-32,Math.min(32,q[i]-v)));
  if(path.length>=limit||!clearHomeFooting(map,city,room,sweptFeet(p,next)))return null;
  path.push(next);p=next;
 }
 return path;
}

function bridgeStep(tile,offset){
 const span=320+bridgePoint(tile,1).y-bridgePoint(tile,0).y;
 const p=bridgePoint(tile,offset/span);
 return {position:[Math.round(p.x),Math.round(p.y)],bridge:{key:tile.key,span,offset,lift:p.lift}};
}
export function onFootbridge(map,city,from,step){
 const b=step.bridge;
 if(!b||!xy(from)||!xy(step.position))return false;
 const t=map.at(...from);
 if(!t?.avenue?.bridge||t.avenue.city!==city||t.network?.tunnel||t.key!==b.key||
    !Number.isSafeInteger(b.offset)||!Number.isSafeInteger(b.before))return false;
 const a=bridgeStep(t,b.before),end=bridgeStep(t,b.offset),span=a.bridge.span;
 if(![b.before,b.offset].every(x=>x>=0&&x<=span)||b.before===b.offset||
    Math.abs(b.before-b.offset)>32||distance(from,step.position)!==Math.abs(b.before-b.offset)||
    !equal(a.position,from)||!equal(end.position,step.position)||
    b.lift!==end.bridge.lift||b.span!==span)return false;
 return ['skyN-','skyS-'].every((prefix,i)=>{
  const gate=bridgeStep(t,i*span).position;
  return equal(t.stops?.[prefix+t.key]?.slice(0,2),gate)&&accessible(map,city,'street',...gate);
 });
}
function crossBridge(map,city,t,dir){
 const span=bridgeStep(t,0).bridge.span,points=[];
 let off=dir>0?0:span;
 const first=bridgeStep(t,off).position;
 for(const end of (dir>0?[160,span-160,span]:[span-160,160,0])){
  while(off!==end){
   const next=off+dir*Math.min(32,Math.abs(end-off)),s=bridgeStep(t,next);
   s.bridge.before=off;
   if(!onFootbridge(map,city,points.at(-1)?.position??first,s))return null;
   points.push(s);off=next;
  }
 }
 return {first,points,last:points.at(-1).position};
}
// Search only surveyed bridge gates. Reject a half crossing of a divided
// avenue. An unresolved leg cannot be replaced by a straight connection.
function streetPath(map,city,from,to){
 const steps=path=>path.map(position=>({position}));
 if(distance(from,to)>32*limit)return null;
 const dir=Math.sign(to[1]-from[1]);
 const gates=[];
 const target=map.at(...to);
 if(!target)return null;
 // Look near the destination first. Each leg has a separate bounded search.
 for(let y=target.y;y>=Math.min(from[1],to[1])-height&&y<=Math.max(from[1],to[1])&&dir;y-=dir*height){
  for(const i of [0,1,-1,2,-2,3,-3,4,-4]){
   const t=map.at(target.x+i*width+width/2,y+height/2);
   if(!t?.avenue?.bridge||t.avenue.city!==city||t.network?.tunnel)continue;
   const gate=crossBridge(map,city,t,dir);
   if(gate&&dir*(gate.first[1]-from[1])>=0&&dir*(to[1]-gate.last[1])>=0)gates.push(gate);
  }
  if(gates.length)break;
 }
 for(const {first,points,last} of gates.slice(0,4)){
  const tail=walkToDoor(map,city,last,to,'street',60000);
  if(!tail?.length)continue;
  const start=walkToDoor(map,city,from,first,'street',190000);
  if(start)return [...steps(start),...points,...steps(tail)];
 }
 const direct=walkToDoor(map,city,from,to,'street',150000);
 return direct&&steps(direct);
}

// A building's street entrance, public lobby and residential floor are three
// different places. A verified floor still does not authorize a movement.
export function planHomeRoute(map,scope){
 const {landing:start,residence:r,firmKey}=scope;
 const city=(Number(firmKey)-6)/12;
 if(!map?.at||!Number.isInteger(city)||city<0||city>=63||String(city*12+6)!==firmKey||
  !r?.verified||r.interior!=null||r.city!==city||r.homeId!==scope.homeId||!xy(r.door)||
  r.room!==r.doorId+':'+r.floor||r.floorKey!==r.room||r.entryRoom!==r.doorId+':1'||
  !equal(r.entry,landing)||!equal(r.inside,landing))return null;
 const tile=map.at(...r.door),lot=tile?.lots?.find(l=>l.plotId===r.doorId);
 if(!lot||!equal(tile.stops?.[r.doorId]?.slice(0,2),r.door)||
  r.access!==(lot.tower?'elevator':'stairs')||![...residentialUnits(lot)].some(x=>
   x.home===r.homeId&&x.floor===r.floor&&x.room===r.unitRoom))return null;
 const space=workplaceSpace(map,address(city,6).id,1);
 if(!space||!equal(space.landing,[start?.x,start?.y]))return null;
 const entrance=space.entrance.position;
 const path=streetPath(map,city,entrance,r.door);
 if(!path?.length)return null;
 const plan=[];
 function push(phase,position,floor,action){
  const room=floor?r.doorId+':'+floor:'street';
  plan.push({phase,position:[...position],floor,room,action});
 }
 push('street',entrance,0,'exit');
 for(const {position:p,bridge} of path){
  push(equal(p,r.door)?'door':'street',p,0,bridge?'bridge':'walk');
  if(bridge)plan.at(-1).bridge=bridge;
 }
 if(r.floor===1)push('inside',r.inside,1,'enter');
 else{
  push('lobby',r.entry,1,'enter');
  for(let floor=1;floor<r.floor;){
   const inside=walkToDoor(map,city,landing,vertical,r.doorId+':'+floor);
   if(!inside?.length)return null;
   for(const p of inside)push('floor',p,floor,'walk');
   floor=r.access==='elevator'?r.floor:floor+1;
   push('floor',landing,floor,r.access);
   if(plan.length>=limit)return null;
  }
  push('inside',r.inside,r.floor,'arrive');
 }
 return plan.length<=limit?plan:null;
}
