// A public pedestrian underpass is a walking route with two accessible lifts.
// XY coordinates are in world units. Depth, length and speed are metric.
// Waiting for the doors and the two vertical trips are part of elapsed time.
import {requireId,routeMetres} from './city2d-map-contract.js';

export const walkingMps=1.4;
export const liftMps=2;
export const doorMs=4000;
export const isPassage=id=>typeof id==='string'&&id.startsWith('xlp-');
const eq=(a,b)=>a?.length===2&&b?.length===2&&a.every((v,i)=>Number.isFinite(v)&&v===b[i]);
const check=(ok,msg)=>{if(!ok)throw Error(msg)};

export function passageGeometry({district,settlement,name,from,to,ends}){
  const id='xlp-'+requireId(from)+'-'+requireId(to);
  requireId(id);requireId(district);requireId(settlement);requireId(name);
  check(from!==to&&ends?.length===2,'invalid passage endpoints');
  for(const [i,e] of ends.entries()){
    check(e.district===district&&e.id===id+(i?'-b':'-a')&&
      Array.isArray(e.rect)&&e.rect.length===4&&e.rect.every(Number.isFinite)&&
      e.rect[2]>0&&e.rect[3]>0&&eq(e.shaft,[e.rect[0]+e.rect[2]/2,e.rect[1]+e.rect[3]/2])&&
      ['N','E','S','W'].includes(e.facing)&&eq(e.point,e.point)&&routeMetres([e.point,e.shaft])===2.25,
      'invalid passage lift');
    requireId(e.name);requireId(e.plotId);
  }
  const [a,b]=ends,depthM=6;
  const path=[a.point,a.shaft,b.shaft,b.point],walkM=routeMetres(path);
  const distanceM=walkM+2*depthM;
  const durationMs=Math.ceil((walkM/walkingMps+2*depthM/liftMps)*1000+2*doorMs);
  return {id,district,settlement,name,from,to,ends,depthM,path,distanceM,durationMs};
}
export function compilePassage(record){
  const p=passageGeometry(record);
  check(p.id===record.id&&p.durationMs===record.durationMs&&p.distanceM===record.distanceM&&p.depthM===record.depthM&&
    record.path?.length===4&&p.path.every((q,i)=>eq(q,record.path[i])),'changed pedestrian passage');
  return p;
}
