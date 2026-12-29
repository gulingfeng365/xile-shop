// Bounded anonymous model-route geometry. Not a route or identity authority.
// Only the caller's fully verified existing public-walk route may be split.
// Do not search for new paths or insert shortcuts.
const MAX_LEG=1800,MAX_SEGMENTS=4,MAX_POINTS=64;
function lengths(points){
 if(!Array.isArray(points)||points.length<2||points.length>MAX_POINTS||!points.every(p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite)))return null;
 const len=[0];for(let i=1;i<points.length;i++){
  const d=Math.hypot(points[i][0]-points[i-1][0],points[i][1]-points[i-1][1]);
  if(!(d>0&&d<=MAX_LEG))return null;len.push(len.at(-1)+d);
 }
 return len.at(-1)>=10?len:null;
}
// End indices (inclusive); consecutive legs meet at one identical original
// surveyed point. One leg implies the original legacy path budget.
export function verifiedModelRouteSegments(points){
 const len=lengths(points);if(!len)return null;
 const ends=[];let start=0;
 for(let i=1;i<len.length;i++){
  if(len[i]-len[start]>MAX_LEG){ends.push(i-1);start=i-1;
   if(len[i]-len[start]>MAX_LEG||ends.length>=MAX_SEGMENTS)return null;
  }
 }
 ends.push(len.length-1);
 return ends.length<=MAX_SEGMENTS?ends:null;
}
const cached=new WeakMap();
export function readBoundedModelRoute(points,ends){
 const canCache=Array.isArray(points)&&Object.isFrozen(points)&&points.every(Object.isFrozen)&&(ends===undefined||Object.isFrozen(ends));
 const old=canCache?cached.get(points):null;if(old&&old.ends===ends)return old.geometry;
 const len=lengths(points);if(!len)return null;
 const total=len.at(-1);
 if(ends===undefined){if(total>MAX_LEG)return null}
 else{
  const expected=verifiedModelRouteSegments(points);
  if(!expected||expected.length<2||!Array.isArray(ends)||ends.length!==expected.length||!expected.every((v,i)=>v===ends[i]))return null;
 }
 const geometry={len,total};if(canCache)cached.set(points,{ends,geometry});
 return geometry;
}
