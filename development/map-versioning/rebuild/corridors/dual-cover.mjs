// A deeper gallery is considered only as a straight link between two
// existing shaft centres. Any extension of a retiring lift is checked
// independently of the horizontal route. The deeper access is
// reviewed here because the normal interchange audit covers the 12 m
// horizon only. Yards are re-planned and checked separately afterwards.
import assert from 'node:assert/strict';
import {metre as m} from '../../../../site/city2d-grid.js';
import {near,clash,rings} from '../regional-clearance.mjs';
import {dist,precision} from '../station-scan.mjs';
import {rules} from '../through-plan.mjs';
import {railCover} from '../through-cover.mjs';
import {surface} from '../land.mjs';

const segments=path=>path.slice(1).map((p,i)=>[path[i],p]);
const equal=(p,q)=>dist(p,q)<1e-8;
const side=7*m;
function contained(a,b,{boundary,water}){
  const area=surface(boundary);
  if([a,b].some(([x,y])=>!area.contains([x-side,y-side,2*side,2*side])))return false;
  if(rings(boundary).flatMap(segments).some(([p,q])=>clash(a,b,p,q,side)))return false;
  const dx=b[0]-a[0],dy=b[1]-a[1],scale=side/Math.hypot(dx,dy);
  const offset=([x,y],k)=>[x-dy*k*scale,y+dx*k*scale];
  return ![-1,0,1].some(k=>water(offset(a,k),offset(b,k)))&&
    ![a,b].some(p=>water(offset(p,-1),offset(p,1)));
}
export function extensionClear(a,from,to,paths){
  // Segments already above the surveyed bottom remain undisturbed.
  // The shaft buffer (7 m) and 12 m bottom separation match the track
  // survey. Opening the old platform is conditional on decommissioning.
  return to<=from||paths.every(q=>from-q.z>=12||q.z-to>=12||
    q.parts.every(([u,v])=>!near(a,u,v,side)));
}
export function clearAtDepth(a,b,z,wells,paths){
  return !wells.some(p=>near(p,a,b,side))&&paths.every(q=>
    Math.abs(z-q.z)>=12||q.parts.every(([u,v])=>!clash(a,b,u,v,q.pad*m)));
}

// Twelve metres of vertical separation from live horizontal structures.
// Keep 7 m around all other shafts even if they terminate above the route.
// Re-use the existing depot foundation model with 3 m plan width and 6 m
// overburden above the gallery floor. Do not pass underneath open water.
export function deepSurvey(shard,lines,links,g,s,prior,ctx){
  const a=g.shaft,b=s.shaft;
  assert(g.id===prior.id&&equal(a,prior.shaft)&&!prior.galleryDepthM);
  assert(g.depthM===s.depthM&&equal(g.platform,s.platform)&&!s.galleryDepthM);
  if(dist(a,b)<8||dist(a,b)>rules.concourseM||!contained(a,b,ctx))return null;
  const limit=s.depthM-12;
  const cover=railCover(shard)([[a,b]]);
  const wells=[],paths=[],index=new Map();
  const reserve=(points,z,pad=8)=>{
    assert(points.length>0&&Number.isFinite(z));
    paths.push({z,pad,parts:segments(points)});
  };
  for(const line of lines){
    for(const track of [line.track,line.returnTrack])if(track)reserve(track,line.depthM,10);
    for(const stop of line.stations){
      index.set(stop.id,stop);
      for(const t of [stop,...stop.exits??[]]){
        if(t===g)continue;
        if(t!==s)wells.push(t.shaft);
        const start=t.access.findIndex(p=>equal(p,t.shaft));
        assert(start>=0);
        if(t.galleryDepthM!=null){
          const end=t.access.at(-2);
          wells.push(end);
          reserve(t.access.slice(start,-1),t.galleryDepthM);
          reserve(t.access.slice(-2),t.depthM);
        }else reserve(t.access.slice(start),t.depthM);
        if(t.returnAccess)reserve(t.returnAccess,t.depthM);
      }
    }
  }
  for(const tube of shard.passages??[]){
    for(const t of tube.ends)wells.push(t.shaft);
    reserve(tube.path.slice(1,-1),tube.depthM);
  }
  for(const {a:x,b:y,via=[],viaM} of links)
    reserve([index.get(x).shaft,...via,index.get(y).shaft],viaM);
  for(let z=30;z<=limit;z+=12){
    if(z<cover||!extensionClear(a,prior.depthM,z,paths)||!clearAtDepth(a,b,z,wells,paths))continue;
    return {gate:g.id,platform:s.id,viaM:z,originalM:prior.depthM,extensionM:Math.max(0,z-prior.depthM),limitM:limit,
      minCoverM:cover,metres:precision(dist(a,b)),otherShafts:wells.length,
      reservedSegments:paths.reduce((n,q)=>n+q.parts.length,0)};
  }
  return null;
}
