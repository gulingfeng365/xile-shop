// A proposal shares existing public road lanes. Check the whole interpolated
// body, including bay reservations, sidewalks, lift walls and the old terrain.
// No new plots, road crossings, owner rights or depot locations are inferred.
import {blockKey,streetRow} from '../../../../../site/city2d-grid.js';
import {onRoad} from '../../../../../site/city2d-streets.js';
import {clip} from '../../../../../site/city2d-rebuild-physics.js';
import {ruralModel} from '../../../../../site/city2d-rebuild-rural-stop.js';
import {stationaryRoadOverlap} from '../../../../../site/city2d-traffic.js';
import {clearDriveHull} from '../../../../../site/city2d-drive-ground.js';
import {measuredTile} from '../../../../../site/city2d-rebuild-world.js';
import {openDistrict} from '../../../../../site/city2d-rebuild-district.js';
import {lane,parkingDepth} from '../../../../../site/city2d-rebuild-block.js';
import {checkedGround} from '../../station-reuse.mjs';
import {roadGrid,districtAt} from '../rural-roads.mjs';

export function roadEnvironment(shard,original,water){
  const view=openDistrict(shard,{cacheLimit:1024}),g=checkedGround(view,original,water);
  const gates=new Map(),cache=new Map();
  for(const line of view.metro?.lines??[])for(const station of line.stations)
    for(const entry of [station,...station.exits??[]])gates.set(entry.id,{line,station,entry});
  for(const passage of view.passages)for(const entry of passage.ends)gates.set(entry.id,{entry,passage});
  const local={around:view.around,metro:{gates}};
  function tile(i,j){
    const key=blockKey(i,j);
    if(cache.has(key))return cache.get(key);
    const info=g.lookup(i,j);
    const value=info.changed?measuredTile(g,local,i,j):info.tile;
    if(cache.size>=4096)cache.clear();
    cache.set(key,value);
    return value;
  }
  const world=Object.assign(Object.create(original),{at:(x,y)=>tile(Math.floor(x/840),streetRow(y))});
  const grid=roadGrid(view,g,water);
  return {view,g,world,tile,grid,water,district:shard.district,gates};
}
const rectangle=([x,y,w,h],inset=0)=>({x:x+w/2,y:y+h/2,c:1,s:0,halfLength:w/2-inset,halfWidth:h/2-inset});

// Enclose an entire linear interpolation and shortest heading arc. The
// perpendicular excursion of the nose is bounded by L*sin(|yaw|/2).
export function envelope(a,b,m){
  const turn=Math.atan2(Math.sin(b[3]-a[3]),Math.cos(b[3]-a[3]));
  const heading=a[3]+turn/2,s=Math.sin(heading),c=Math.cos(heading);
  const dx=(b[1]-a[1])/2,dy=(b[2]-a[2])/2,e=Math.abs(Math.sin(turn/2));
  return {heading,c,s,x:(a[1]+b[1])/2,y:(a[2]+b[2])/2,
    halfLength:m.halfLength+Math.abs(dx*c+dy*s)+e*m.halfWidth+.01,
    halfWidth:m.halfWidth+Math.abs(-dx*s+dy*c)+e*m.halfLength+.01};
}
function occupancy(g,body,from,to){
  const {x,y,c,s,halfLength:l,halfWidth:w}=body;
  const rx=Math.abs(c*l)+Math.abs(s*w),ry=Math.abs(c*w)+Math.abs(s*l);
  const bottom=streetRow(y+ry),right=Math.floor((x+rx)/840);
  for(let j=streetRow(y-ry);j<=bottom;j++)for(let i=Math.floor((x-rx)/840);i<=right;i++){
    for(const b of g.lookup(i,j).blocks){
      const [u,v,width,height]=b.envelope;
      if(clip([u+lane,v+lane,width-2*lane,height-2*lane],from,to,0))return 'retired-lane';
      if(stationaryRoadOverlap(body,rectangle(b.envelope,lane+parkingDepth)))return 'pavement';
      for(const a of b.aprons??[])if(stationaryRoadOverlap(body,rectangle(a)))return 'apron';
      for(const l of b.lots)for(const r of l.bays)
        if(stationaryRoadOverlap(body,rectangle(r)))return 'parking';
    }
  }
  return null;
}
function probe(env,m,a,b){
  const {g,world,district}=env,shape=envelope(a,b,m);
  const {x,y,heading,halfWidth,halfLength}=shape;
  const from=[a[1],a[2]],to=[b[1],b[2]];
  if(districtAt([x,y])!==district)return 'boundary';
  const conflict=occupancy(g,shape,from,to);
  if(conflict)return conflict;
  if(!g.clear(from,to,9))return 'wall-or-water';
  if(!clearDriveHull(world,[halfLength,halfWidth],x,y,heading))return 'drive-hull';
  const count=Math.max(1,Math.ceil(Math.hypot(b[1]-a[1],b[2]-a[2])/8));
  for(let k=0;k<=count;k++){
    const u=a[1]+(b[1]-a[1])*k/count,v=a[2]+(b[2]-a[2])*k/count;
    if(!onRoad(world.at(u,v),u,v))return 'off-road';
  }
  return null;
}
export function obstruction(env,fleet,rows){
  const m=ruralModel(fleet);
  // Keep the full swept rectangle shorter than the narrowest native
  // tile so every intervening tile is seen by the standard hull probe.
  for(let n=1;n<rows.length;n++){
    const a=rows[n-1],b=rows[n],count=Math.max(1,Math.ceil((b[4]-a[4])/384));
    let prev=a;
    for(let k=1;k<=count;k++){
      const p=k===count?b:a.map((u,i)=>u+(b[i]-u)*k/count);
      const reason=probe(env,m,prev,p);
      if(reason)return {reason,point:[prev[1],prev[2]],n};
      prev=p;
    }
  }
  return null;
}
