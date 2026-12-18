
import {width,column,row} from '../../site/city2d-region.js';
import {tramLength} from '../../site/city2d-vehicles.js';
import {trackScene} from '../../site/city2d-boulevard.js';

// Isolated paired renderer/physics candidate. Calling render first in a
// staged Canvas frame is part of the contract; merely sampling a rectangle
// never supplies an obstacle to player movement.
export function stageFlatSurfaceTramFringe({read,standing,x,y,cam,phase,ctx,coverFree}){
 const {avenue:road}=standing??{};
 if(!road?.tram||road.edge||road.bridge||standing.network?.tunnel||
    cam?.a!==0||![x,y,phase,cam.left,cam.right,cam.top,cam.bottom].every(Number.isFinite)||
    phase<0||typeof read!=='function'||typeof coverFree!=='function'||!ctx)return null;
 const u=x-standing.x,reach=tramLength/2+7+4,side=u<reach?-1:u>width-reach?1:0;
 if(!side||u<0||u>=width)return null;
 const target=standing.x+side*width;
 if(side>0?target<=cam.right:target+width>cam.left)return null;
 const tile=read(target,standing.y),next=tile?.avenue;
 if(!next?.tram||next.edge||tile.network?.tunnel||tile.y!==standing.y||
    tile.x!==target||next.city!==road.city||next.road!==road.road||next.n!==road.n+side||
    !coverFree(standing,tile))return null;
 // The neighbor may have a pedestrian overpass, not a raised tram rail.
 // Its authored flat silhouette stays within that entire out-of-view tile.
 // An overpass on the occupied tile remains ineligible above.
 let collecting=true;const nop=()=>{};
 const targetContext=new Proxy(ctx,{
  get(c,k){
   if(collecting)return k==='orbit'?0:nop;
   const v=Reflect.get(c,k,c);return typeof v==='function'?v.bind(c):v
  },
  set(c,k,v){return collecting||Reflect.set(c,k,v,c)}
 });
 const actors=[];
 try{trackScene(targetContext,tile,phase,undefined,actors)}
 finally{collecting=false}
 const staged=actors.filter(({tramBody:b})=>b?.level==='surface'&&
  b.x-b.halfLength<cam.right&&b.x+b.halfLength>cam.left&&
  b.y-b.halfWidth<cam.bottom&&b.y+b.halfWidth>cam.top&&
  Math.abs(b.x-x)<=b.halfLength+11&&Math.abs(b.y-y)<=b.halfWidth+11);
 if(!staged.length)return null;
 let completed=false;
 return {
  // This is called by the flat paint pass after ordinary actors have been
  // collected. The returned snapshot only contains actor objects already
  // selected and painted. A new viewport, phase or context must restage.
  paintAndCommit(normal,frame){
   if(completed||!Array.isArray(normal)||frame?.ctx!==ctx||frame.phase!==phase||frame.cam!==cam)return null;
   completed=true;
   const physicalKey=b=>b&&[b.level,b.x,b.y,b.c,b.s,b.halfLength,b.halfWidth].join(':');
   const keys=new Set(normal.map(a=>physicalKey(a.tramBody)).filter(Boolean));
   for(const a of staged){const key=physicalKey(a.tramBody);if(!keys.has(key)){normal.push(a);keys.add(key);}}
   normal.sort((a,b)=>a.y-b.y);
   for(const a of normal)a.draw();
   return Object.freeze(normal.flatMap(a=>a.tramBody?[a.tramBody]:[]))
  },
 };
}
