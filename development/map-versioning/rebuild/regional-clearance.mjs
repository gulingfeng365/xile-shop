// Independent reservations in physical metres. The two terminal centre
// lines are 6.1 m to 10.6 m from the axis through the lift shafts. Keep
// every point of the rails at least 4 m inside the administrative polygon.
// Only the surveyed ferry crossing may pass under open water.
import {metre as m,pixelsPerKm} from '../../../site/city2d-grid.js';
import {surface} from './land.mjs';

const sq=(a,b)=>(a[0]-b[0])**2+(a[1]-b[1])**2;
const det=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
export function near(p,a,b,r){
  const x=b[0]-a[0],y=b[1]-a[1];
  const t=Math.max(0,Math.min(1,((p[0]-a[0])*x+(p[1]-a[1])*y)/(x*x+y*y||1)));
  return (p[0]-a[0]-t*x)**2+(p[1]-a[1]-t*y)**2<=r*r;
}
export function clash(a,b,c,d,r){
  if(Math.min(a[0],b[0])-r>Math.max(c[0],d[0])||Math.max(a[0],b[0])+r<Math.min(c[0],d[0])||
    Math.min(a[1],b[1])-r>Math.max(c[1],d[1])||Math.max(a[1],b[1])+r<Math.min(c[1],d[1]))return false;
  if(det(a,b,c)*det(a,b,d)<0&&det(c,d,a)*det(c,d,b)<0)return true;
  return near(c,a,b,r)||near(d,a,b,r)||near(a,c,d,r)||near(b,c,d,r);
}
const point=([x,y])=>[x*pixelsPerKm,y*pixelsPerKm];
export function rings(geometry){
  const parts=geometry.type==='Polygon'?[geometry.coordinates]:geometry.coordinates;
  return parts.flatMap(group=>group.map(ring=>ring.map(point)));
}
const levels=[18,30,42,54,66,78,90,102];
export function clearance(boundary,base=[]) {
  const limits=rings(boundary),area=surface(boundary);
  // Shallow station shafts must clear a deeper train only when the shaft
  // itself descends to that depth. Include both ends and secondary exits.
  const rail=[],lifts=[];
  function reserve(l){
    for(const path of [l.track,l.returnTrack])if(path){
      for(let i=1;i<path.length;i++)rail.push({a:path[i-1],b:path[i],z:l.depthM});
    }
    for(const s of l.stations)for(const e of [s,...s.exits??[]])lifts.push({p:e.shaft,z:e.depthM});
  }
  for(const line of base)reserve(line);
  function eligible(a,b,marine){
    if(sq(a,b)<(120*m)**2||![a,b].every(([x,y])=>area.contains([x-15*m,y-15*m,30*m,30*m])))return false;
    if(!marine)for(const ring of limits)for(let i=1;i<ring.length;i++)
      if(clash(a,b,ring[i-1],ring[i],15*m))return false;
    return true;
  }
  function depth(a,b,marine=false,maximum=levels.at(-1)){
    if(!eligible(a,b,marine))return null;
    if(lifts.some(l=>Math.min(sq(l.p,a),sq(l.p,b))<(8*m)**2))return null;
    // Use the whole 10.6 m offset envelope as a conservative lower bound.
    let max=maximum,min=marine?54:18;
    const conflicts=new Set();
    for(const r of rail){
      if(!clash(a,b,r.a,r.b,19*m))continue;
      conflicts.add(r.z);
      if(near(a,r.a,r.b,7*m)||near(b,r.a,r.b,7*m))max=Math.min(max,r.z-12);
    }
    for(const {p,z} of lifts)if(near(p,a,b,18*m))min=Math.max(min,z+12);
    return levels.find(z=>z<=max&&z>=min&&!conflicts.has(z))??null;
  }
  // Pedestrian tubes run at -6 m above all tracks. A crossing may
  // not cut a lift, a shallower platform gallery, or another such tube.
  const passages=[];
  function allowTube(a,b){
    if(sq(a,b)<(12*m)**2||![a,b].every(([x,y])=>area.contains([x-5*m,y-5*m,10*m,10*m])))return false;
    for(const ring of limits)for(let i=1;i<ring.length;i++)
      if(clash(a,b,ring[i-1],ring[i],5*m))return false;
    if(lifts.some(({p})=>near(p,a,b,7*m)))return false;
    return passages.every(([c,d])=>!clash(a,b,c,d,8*m));
  }
  function reserveTube(a,b){
    if(!allowTube(a,b))throw Error('occupied pedestrian passage');
    passages.push([a,b]);
  }
  return {reserve,depth,allowTube,reserveTube};
}
