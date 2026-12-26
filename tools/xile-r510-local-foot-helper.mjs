// Narrow local footway repair for a screened ordinary destination. Never
// changes the target, collision hull, existing marked crossing or fares.
// Only a bounded dog-leg around a short fixed prop; no open-road shortcuts.
export function localFootObstacleDetour(from,to,{roadPlace,groundPassable,edgePassable}){
 if(!Array.isArray(from)||!Array.isArray(to)||from.length!==2||to.length!==2||![...from,...to].every(Number.isFinite)||
  typeof roadPlace!=='function'||typeof groundPassable!=='function'||typeof edgePassable!=='function')return null;
 if(groundPassable(...from,...to))return null;
 const dx=to[0]-from[0],dy=to[1]-from[1],span=Math.hypot(dx,dy),horizontal=Math.abs(dx)>=Math.abs(dy);
 const major=horizontal?dx:dy,minor=horizontal?dy:dx,length=Math.abs(major),direction=Math.sign(major);
 if(span<24||span>420||Math.abs(minor)>24||!direction||roadPlace(...from)!=null||roadPlace(...to)!=null)return null;
 const point=(along,off=0)=>horizontal?[from[0]+along*direction,from[1]+off]:[from[0]+off,from[1]+along*direction];
 const lineEnd=point(length);
 // The original frontage itself must be on the same walkable surface,
 // except for a compact physical obstacle. Never use this on a crossing.
 let first=null,last=null,ended=false;
 for(let d=0;d<=length;d+=2){
  const p=point(d);if(roadPlace(...p)!=null)return null;
  if(!groundPassable(...p,...p)){if(ended)return null;first??=d;last=d}
  else if(first!==null)ended=true;
 }
 if(roadPlace(...lineEnd)!=null||!groundPassable(...from,...from)||!groundPassable(...lineEnd,...lineEnd)||
    !groundPassable(...lineEnd,...to)||first===null||!ended||last-first>84)return null;
 const approach=point(Math.max(0,first-2)),leave=point(Math.min(length,last+2));
 // Refuse detours that start inside a wall, or permit an ordinary lane as
 // a new route. The curb excursion is measured and limited to 112 units (under five metres).
 function clean(points){const out=[];let a=from;for(const p of points)if(Math.hypot(p[0]-a[0],p[1]-a[1])>.001){out.push(p);a=p}return out}
 function exposure(path,start=from){
  let road=0,a=start;
  for(const b of path){const d=Math.hypot(b[0]-a[0],b[1]-a[1]),n=Math.max(1,Math.ceil(d/2));
   for(let i=0;i<n;i++){const t=(i+.5)/n,kind=roadPlace(a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t);if(kind==='zebra')return Infinity;if(kind==='road')road+=d/n}
   a=b;
  }
  return road
 }
 const clear=(path,edge,start=from)=>path.every((p,i)=>edge(...(i?path[i-1]:start),...p));
 const a=Math.max(0,first-2),b=Math.min(length,last+2);
 if(!groundPassable(...from,...approach)||!groundPassable(...leave,...lineEnd))return null;
 const sharedClear=edgePassable(...from,...approach)&&edgePassable(...leave,...lineEnd)&&edgePassable(...lineEnd,...to);
 // The common front/back legs stay fixed. Sweep only the short bypass for
 // each candidate instead of repeatedly tracing the entire destination.
 const commonRoad=exposure([lineEnd,to],leave)+exposure([approach]);
 if(commonRoad!==0)return null;
 let best=null,score=Infinity,proved=false;
 for(const reach of [8,12,16,20,24,28,30,32,36,40,48])for(const sign of [-1,1]){
  const off=reach*sign,bypass=[point(a,off),point(b,off),leave];
  if(!clear(bypass,groundPassable,approach))continue;
  const road=exposure(bypass,approach);
  if(road>112)continue;
  proved=true;
  if(!sharedClear||!clear(bypass,edgePassable,approach))continue;
  const path=clean([approach,...bypass,lineEnd,to]);
  const value=road*8+2*reach;
  if(value<score){score=value;best=path}
  if(road===0)return {path,waiting:false};
 }
 return best?{path:best,waiting:false}:proved?{path:null,waiting:true}:null
}
