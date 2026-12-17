#!/usr/bin/env node
// Read-only lower-bound survey: existing painted sidewalk -> candidate facade.
// CITY_NATIONAL=1 node tools/audit-world63-side-door-access.mjs [--full]
import assert from 'node:assert/strict';
import {cityNames,capitals} from '../site/city2d-cities.js';
import {wards,villages} from '../site/city2d-atlas.js';
import {region,simulate,width,originY} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {blocker} from '../site/city2d-geometry.js';
import {layout,localFootwaySpan,parkingBays,pedestrianRoadPlace} from '../site/city2d-streets.js';

assert.equal(process.env.CITY_NATIONAL,'1');
const selected=new Map();
const add=(city,i,j)=>selected.set(i+','+j,{city,i,j});
for(const {city,i,j} of capitals)for(let u=-1;u<=1;u++)for(let v=-1;v<=1;v++)add(city,i+u,j+v);
for(const q of wards)if([0,7,14,21,29].includes(q.n))add(q.city,q.i,q.j);
for(const q of villages)if([0,39].includes(q.n))add(q.city,q.i,q.j);
const world=expand(region(simulate(0)),0,()=>{});
const axes=['north','east','west'];
const metre=24,scanCap=12*metre,step=4,offset=24;
const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const blank=()=>({parcels:0,north:0,east:0,west:0,any:0,originalBlocked:0});
const types={},cities=cityNames.map(name=>({name,...blank()})),totals=blank(),seen=new Set(),distances={},proofs=[];
function inspectTile(tile,city){
 if(!tile?.key||tile.avenue||tile.harbor||tile.lake||tile.terminal||tile.network?.tunnel)return;
 const {end}=layout(tile),bays=parkingBays(tile),ox=tile.x,oy=tile.y,cells=new Map();
 const inTile=([x,y])=>x>=8&&x<=832&&y>=8&&y<=end-8&&world.at(ox+x,oy+y)===tile;
 const safe=(x,y)=>{
  const key=x+','+y;
  if(cells.has(key))return cells.get(key);
  const ok=inTile([x,y])&&!tile.footwayRail?.some(f=>!f(x,y,8))&&
   !bays.some(q=>Math.abs(q.x-x)<=q.length/2+8&&Math.abs(q.y-y)<=30)&&
   pedestrianRoadPlace(tile,ox+x,oy+y)!=='road'&&!blocker('street',ox+x,oy+y,world,true);
  cells.set(key,ok);return ok;
 };
 function edge(a,b){
  const n=Math.max(1,Math.ceil(dist(a,b)/step));
  for(let i=0;i<=n;i++)if(!safe(a[0]+(b[0]-a[0])*i/n,a[1]+(b[1]-a[1])*i/n))return false;
  return true;
 }
 const anchors=[];
 for(const axis of ['horizontal','vertical'])for(const dir of [-1,1]){
  const mid=i=>{
   const s=localFootwaySpan(tile,axis,i,dir,bays);
   if(!s||s[1]-s[0]<14)return null;
   const k=(s[0]+s[1])/2;
   return axis==='horizontal'?[i,k]:[k,i];
  };
  for(let a=36;a<=(axis==='horizontal'?840:end)-36;a+=24){
   const p=mid(a),l=mid(a-12),r=mid(a+12);
   if(p&&l&&r&&edge(l,p)&&edge(p,r))anchors.push({p,l,r,axis});
  }
 }
 for(const lot of tile.lots){
  if(!lot?.use||lot.site||lot.terminal||lot.officeCode||lot.schoolIndex!=null||lot.sector!=null||
     lot.branch!=null||lot.tower||lot.custom||lot.rebuilt||!/^road-[0-9]+$/.test(lot.plotId)||seen.has(lot.plotId)||
     ![lot.u,lot.v,lot.w,lot.footprint].every(Number.isFinite))continue;
  const old=tile.stops[lot.plotId];if(!old)continue;
  seen.add(lot.plotId);
  const kind=types[lot.use]??=blank(),counts=[totals,cities[city],kind];
  for(const q of counts){q.parcels++;q.originalBlocked+=!!blocker('street',old[0],old[1],world,true)}
  const {u,v,w,footprint:d}=lot;
  const doors={north:[u,v-d-offset],east:[u+w/2+offset,v-d/2],west:[u-w/2-offset,v-d/2]};
  const outward={north:(x,y)=>y<=doors.north[1],east:(x,y)=>x>=doors.east[0],west:(x,y)=>x<=doors.west[0]};
  let any=false;
  for(const side of axes){
   const p=doors[side],outside=outward[side];
   if((side==='north'?w:d)<65||!safe(...p))continue;
   let best;
   for(const a of anchors.filter(a=>outside(...a.p)&&dist(a.p,p)<=scanCap).sort((a,b)=>dist(a.p,p)-dist(b.p,p))){
    const direct=dist(a.p,p);
    if(best&&direct>=best.length)break;
    if(edge(p,a.p)){best={path:[p,a.p],length:direct,...a};continue}
    for(const q of [[p[0],a.p[1]],[a.p[0],p[1]]]){
     const length=dist(p,q)+dist(q,a.p);
     if(length>scanCap||best&&length>=best.length||!outside(...q)||!edge(p,q)||!edge(q,a.p))continue;
     best={path:[p,q,a.p],length,...a};
    }
   }
   if(!best)continue;
   for(const q of counts)q[side]++;
   const lengths=distances[lot.use]??=[];
   lengths.push(best.length/metre);any=true;
   const global=([x,y])=>[ox+x,oy+y];
   const item={city:cityNames[city],id:lot.plotId,room:lot.plotId+':1',name:lot.name,type:lot.use,side,old:old.slice(0,2),
    door:global(p),path:best.path.map(global),metres:Math.round(best.length/metre*100)/100,footway:[best.l,best.p,best.r].map(global)};
   proofs.push(item);
  }
  if(any)for(const q of counts)q.any++;
 }
}
for(const {i,j,city} of selected.values()){
 const tile=world.at(i*width,originY(j));inspectTile(tile,tile?.place?.area?.city??city);
}
function quantile(xs,p){return xs&&xs.length?Math.round(xs[Math.floor((xs.length-1)*p)]*100)/100:null}
for(const [type,q] of Object.entries(types)){
 const xs=(distances[type]??[]).slice().sort((a,b)=>a-b);
 const p90=quantile(xs,.9);
 Object.assign(q,{provedSides:xs.length,p50m:quantile(xs,.5),p90m:p90,certificationCapM:12,
  suggestedFirstPassM:xs.length<30?null:Math.min(12,Math.ceil(p90))});
}
const examples=[];
for(const side of axes){
 const used=new Set();
 for(const p of proofs.filter(x=>x.side===side)){
  if(used.has(p.city))continue;
  used.add(p.city);examples.push(p);
  if(used.size>=5)break;
 }
}
console.log(JSON.stringify({scope:{citiesRequested:63,citiesWithOrdinaryParcels:cities.filter(q=>q.parcels).length,
 blocksDeduplicated:selected.size,citiesWithCertifiedAlternative:cities.filter(q=>q.any).length,
 maxWalkMetres:12,crossesUnmarkedRoad:false,mode:'straight or one elbow; both approaches on existing footway'},
 totals,types,examples,...(process.argv.includes('--full')?{cities,proofs}:{})},null,2));
