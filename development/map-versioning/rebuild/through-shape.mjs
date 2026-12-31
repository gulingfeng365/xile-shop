// A through line gets a continuous pair of running tracks, not a chain
// of virtual transfers. Keep the street lifts exactly at their survey
// positions. Between the rails leave a 3.35 m island, including at the
// points where the old terminus becomes an intermediate stop.
import {metre as m} from '../../../site/city2d-grid.js';
import {routeMetres} from '../../../site/city2d-map-contract.js';
import {dist} from './station-scan.mjs';
import {near,clash,rings} from './regional-clearance.mjs';
import {surface} from './land.mjs';
import {hash} from './artifact.mjs';
import {railCover} from './through-cover.mjs';
import {openDistrict} from '../../../site/city2d-rebuild-district.js';
import {galleryClear} from './rail-link-ground.mjs';

const add=(a,b,d=1)=>[a[0]+b[0]*d,a[1]+b[1]*d];
const move=(a,v,metres)=>add(a,v,m*metres);
const mul=(u,s)=>[u[0]*s,u[1]*s];
const dot=(u,v)=>u[0]*v[0]+u[1]*v[1];
const unit=v=>mul(v,1/Math.hypot(...v));
export const heading=(a,b)=>unit(add(b,a,-1));
const turn=(p,q,r)=>Math.acos(Math.max(-1,Math.min(1,dot(heading(p,q),heading(q,r)))));
const round=p=>p.map(x=>Math.round(x*1000)/1000);
const ease=t=>t*t*(3-2*t);
const straightM=60,throatM=180,spacing=5.6;
const side=(p,v,r)=>round(move(p,[-v[1],v[0]],r));

function gate(s,platform,primary,depthM){
  const {point,shaft,rect,plotId,facing,id,name,district}=s;
  const lift={id,name,district,plotId,point,shaft,rect,facing,platform,depthM};
  if(primary===s)return {...lift,access:[point,shaft,platform]};
  return {...lift,access:[point,shaft,primary.shaft,platform],galleryDepthM:12};
}

// Cubic centreline, with a train-length straight either side of every
// stopping mark. Both offsets follow the analytic normal of the spline.
// Sample the turnouts independently of the length of the open section.
export function alignment(groups){
  const last=groups.length-1,ps=groups.map(g=>g[0].shaft);
  const dirs=ps.slice(1).map((p,i)=>heading(ps[i],p));
  const axis=ps.map((_,i)=>i===0?dirs[0]:i===last?dirs.at(-1):unit(add(dirs[i-1],dirs[i])));
  const platforms=ps.map((p,i)=>round(move(p,axis[i],4)));
  const track=[],back=[],indices=[];
  function node(p,v,ratio){
    track.push(side(p,v,-spacing/2));back.push(side(p,v,spacing*(ratio-.5)));
  }
  for(let i=0;i<=last;i++){
    const p=platforms[i],u=axis[i];
    indices.push(track.length);
    node(p,u,i===0||i===last?0:1);
    if(i===last)break;
    const q=platforms[i+1],v=axis[i+1];
    const a=move(p,u,straightM),b=move(q,v,-straightM);
    const span=dist(a,b);
    if(!(span>Number(i===0)*throatM+Number(i===last-1)*throatM+5))return null;
    if(dot(heading(a,b),u)<.56||dot(heading(a,b),v)<.56)return null;
    const radius=span/3,ctrl=move(a,u,radius),end=move(b,v,-radius);
    const count=Math.min(130,Math.ceil(span/22));
    const cuts=new Set(Array.from({length:count+1},(_,k)=>k/count));
    for(let k=1;k<=15;k++){
      if(!i)cuts.add(k*12/span);
      if(i===last-1)cuts.add(1-k*12/span);
    }
    let lastT=-1;
    for(const t of [...cuts].sort((a,b)=>a-b)){
      if((t-lastT)*span<3&&t!==1)continue;
      if(t!==1&&(1-t)*span<3)continue;
      lastT=t;
      const s=1-t;
      const center=add(add(mul(a,s**3),ctrl,3*s*s*t),add(mul(b,t**3),end,3*s*t*t));
      const dir=unit(add(add(mul(add(ctrl,a,-1),s*s),add(end,ctrl,-1),2*s*t),add(b,end,-1),t*t));
      const f=Math.min(1,!i?t*span/throatM:1,i===last-1?(1-t)*span/throatM:1);
      node(center,dir,ease(f));
    }
  }
  let minRadiusM=Infinity;
  for(const road of [track,back])for(let i=1;i<road.length-1;i++){
    const a=road[i-1],b=road[i],c=road[i+1],theta=turn(a,b,c);
    const radius=(dist(a,b)+dist(b,c))/(2*theta);
    if(!(radius>=220))return null;
    minRadiusM=Math.min(minRadiusM,radius);
  }
  return {track,returnTrack:back,platforms,indices,minRadiusM};
}
export function buildThrough(groups,shape,depthM,headwayMs){
  const {track,returnTrack,platforms,indices}=shape;
  const stations=groups.map(([s,...others],i)=>{
    const stop=gate(s,platforms[i],s,depthM);
    stop.trackIndex=indices[i];
    if(others.length)stop.exits=others.map(e=>gate(e,platforms[i],s,depthM));
    return stop;
  });
  const id='xlr-through-'+hash(groups.map(g=>g.map(s=>s.id))).slice(0,20);
  const name=stations[0].name+'—'+stations.at(-1).name+'贯通线';
  return {id,name,mode:'地铁',district:stations[0].district,stations,track,returnTrack,depthM,
    separationM:spacing,headwayMs,lengthM:routeMetres(track),returnLengthM:routeMetres(returnTrack),
    status:'candidate'};
}
const segments=points=>points.slice(1).map((p,i)=>[points[i],p]);
const envelope=points=>{
  const x=points.map(p=>p[0]),y=points.map(p=>p[1]);
  return [Math.min(...x),Math.min(...y),Math.max(...x),Math.max(...y)];
};
const overlap=([a,b,c,d],[x,y,z,w],pad)=>c+pad>=x&&a-pad<=z&&d+pad>=y&&b-pad<=w;
const inBox=([x,y],[a,b,c,d],r)=>x>=a-r&&x<=c+r&&y>=b-r&&y<=d+r;
const cache=new WeakMap();
function obstructions(l){
  if(cache.has(l))return cache.get(l);
  const rails=[...segments(l.track),...segments(l.returnTrack??[])];
  const lifts=[],galleries=[];
  for(const s of l.stations)for(const g of [s,...s.exits??[]]){
    lifts.push([g.shaft,g.galleryDepthM??g.depthM]);
    if(g.galleryDepthM){
      const end=g.access.at(-2);
      lifts.push([end,g.depthM]);
      galleries.push([g.shaft,end,g.galleryDepthM]);
    }
  }
  const box=envelope([...l.track,...l.returnTrack??[],...lifts.map(q=>q[0])]);
  const data={box,z:l.depthM,lifts,rails,galleries};cache.set(l,data);return data;
}
export function surveyCorridor(boundary,water,shard){
  const minimumCover=railCover(shard),view=openDistrict(shard,{cacheLimit:512});
  const border=rings(boundary).flatMap(segments),area=surface(boundary);
  const inside=(p,r)=>area.contains([p[0]-r*m,p[1]-r*m,2*r*m,2*r*m]);
  return (groups,shape,others)=>{
    const main=groups.map(g=>g[0].shaft);
    const galleries=groups.flatMap(([g,...gates])=>gates.map(q=>[g.shaft,q.shaft]));
    const rail=[...segments(shape.track),...segments(shape.returnTrack)];
    const box=envelope([...shape.track,...shape.returnTrack,...galleries.flat()]);
    const bounds=border.filter(([a,b])=>overlap(box,envelope([a,b]),8*m));
    function valid([a,b]){
      return !water(a,b)&&!bounds.some(([c,d])=>clash(a,b,c,d,7*m));
    }
    if(!main.every(p=>inside(p,8))||!rail.every(valid)||!galleries.every(valid))return null;
    for(const [i,[a,b]] of galleries.entries()){
      if(dist(a,b)<8||!galleryClear(view,a,b)||main.some(p=>p!==a&&near(p,a,b,7*m))||
        galleries.slice(i+1).some(([c,d])=>clash(a,b,c,d,8*m)))return null;
    }
    const blocked=new Set();
    let high=102,low=18;
    for(const line of others){
      const {box:limits,z,rails,lifts,galleries:existing}=obstructions(line);
      if(!overlap(box,limits,16*m))continue;
      for(const [p,h] of lifts){
        if(!inBox(p,box,8*m))continue;
        if(main.some(q=>dist(q,p)<8)||galleries.some(([a,b])=>near(p,a,b,7*m)))return null;
        if(rail.some(([a,b])=>near(p,a,b,7*m)))low=Math.max(low,h+12);
      }
      for(const [p,q,h] of existing){
        if(h===12&&galleries.some(([a,b])=>clash(p,q,a,b,8*m)))return null;
        if(main.some(a=>near(a,p,q,7*m)))high=Math.min(high,h-12);
        if(rail.some(([a,b])=>clash(p,q,a,b,8*m)))blocked.add(h);
      }
      const tracks=rails.filter(([a,b])=>overlap(box,envelope([a,b]),10*m));
      // The new 12 m concourse is also an obstruction to a neighbouring
      // through line already booked at -18 m. Check in both build orders.
      if(z<22&&galleries.some(([p,q])=>tracks.some(([a,b])=>clash(a,b,p,q,8*m))))return null;
      if(tracks.some(([a,b])=>main.some(p=>near(p,a,b,7*m))))high=Math.min(high,z-12);
      if(tracks.some(([a,b])=>rail.some(([c,d])=>clash(a,b,c,d,10*m))))blocked.add(z);
      if(low>high)return null;
    }
    low=Math.max(low,minimumCover([shape.track,shape.returnTrack]));
    const levels=[];
    for(let z=18;z<=high;z+=12){
      if(z>=low&&[...blocked].every(k=>Math.abs(k-z)>=10))levels.push(z);
    }
    return levels.length?levels:null;
  };
}
