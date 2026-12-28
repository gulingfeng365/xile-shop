// Candidate only: fill existing unoccupied *map* parcels, never creates
// residents, household rights, tenancy, price, jobs, title or legal service.
import {national,pixelsPerKm,blockKey} from '../../site/city2d-grid.js';
import {project,inland,roadTier} from '../../site/city2d-nation.js';
import {column,row,width,originY} from '../../site/city2d-region.js';
import {pedestrianRoadPlace,pedestrianWalkingPenalty,onRoad} from '../../site/city2d-streets.js';
import {blocker} from '../../site/city2d-geometry.js';
import {findFootPath} from '../../site/city2d-journey-guide.js';
import {districtAtKm} from './world63-pop-district-place-survey.mjs';
const labels={residential:'住宅',retail:'便利店',healthcare:'卫生站',education:'学校',civic:'社区服务站',office:'工作用房'};
const center=(i,j)=>[i*width+width/2,originY(j)+220];
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const roadShape=t=>({key:t.key,x:t.x,y:t.y,dy:t.dy,roadTier:t.roadTier??null,fourLane:!!t.fourLane,network:t.network??null,avenue:t.avenue??null,busCourt:!!t.busCourt});
const roadOK=t=>!!(t&&t.wilderness&&!t.water&&!t.lake&&!t.harbor&&!t.portBasin&&!t.terminal&&!t.avenue&&!t.network&&!t.roadWorks&&!t.busCourt&&t.lots?.length===4&&t.lots.every(l=>!l.use&&!l.site&&!l.rebuilt&&!l.firm&&!l.officeCode));
function clearRect(t,rect){
 const [x,y,w,h]=rect;
 if(x<18||y<18||x+w>822||y+h>542+t.dy)return false;
 for(let u=x;u<=x+w;u+=12)for(let v=y;v<=y+h;v+=12)if(onRoad(t,t.x+u,t.y+v))return false;
 return [[x,y],[x+w,y],[x,y+h],[x+w,y+h]].every(([u,v])=>!onRoad(t,t.x+u,t.y+v));
}
function overlap(a,b){return a[0]<b[0]+b[2]&&a[0]+a[2]>b[0]&&a[1]<b[1]+b[3]&&a[1]+a[3]>b[1]}
const clone=t=>Object.create(Object.getPrototypeOf(t),Object.getOwnPropertyDescriptors(t));
const offsets={N:[0,-1],S:[0,1],E:[1,0],W:[-1,0]};
function portal(l,f){return f==='N'?[l.u,l.v-l.footprint-30]:f==='S'?[l.u,l.v+30]:f==='E'?[l.u+l.w/2+30,l.v-l.footprint/2]:[l.u-l.w/2-30,l.v-l.footprint/2]}
function clearFoot(map,pt,district,zebra=false){
 const t=map.at(...pt),kind=t&&pedestrianRoadPlace(t,...pt);
 return !!t&&!t.lake&&!t.water&&!t.network?.tunnel&&districtAtKm(project(...pt))===district&&(kind===null||zebra&&kind==='zebra')&&!blocker('street',...pt,map,true);
}
function line(map,a,b,district,zebra=false){
 const n=Math.max(1,Math.ceil(Math.hypot(a[0]-b[0],a[1]-b[1])/3));
 for(let i=0;i<=n;i++)if(!clearFoot(map,[a[0]+(b[0]-a[0])*i/n,a[1]+(b[1]-a[1])*i/n],district,zebra))return false;return true;
}
const useAt=(dx,dy,slot)=>slot>1?null:slot===0?dx===0&&dy===0?'civic':dx===-1&&dy===0?'education':dx===1&&dy===0?'healthcare':dx===0&&dy===1?'office':'retail':'residential';
export function candidateDistrictInfillTile(original,spec,offset,base){
 if(!roadOK(original)||districtAtKm(project(...center(spec.i+offset[0],spec.j+offset[1])))!==spec.district)return null;
 const t=clone(original),geometry=roadShape(original);
 t.lots=original.lots.map(l=>({...l}));t.boxes=original.boxes.map(b=>[...b]);t.trees=original.trees.map(p=>[...p]);t.stops={...original.stops};t.rural=false;t.wilderness=false;t.zone='urban';t.area=spec.name+' · 新建聚居街区';
 t.districtSettlement={id:spec.source,district:spec.district,modelOnlyGeometry:false,rightsAssigned:false};
 const buildings=[];
 for(const [slot,l] of t.lots.entries()){
  const use=useAt(...offset,slot);if(!use)continue;const w=Math.min(Math.floor(l.w),188),depth=Math.min(Math.floor(l.footprint),180);
  if(!Number.isFinite(w)||!Number.isFinite(depth)||w<90||depth<90)return null;
  const box=[l.u-w/2-9,l.v-depth,w+18,depth+7];
  if(!clearRect(original,box)||buildings.some(b=>overlap(box,b)))return null;
  Object.assign(l,{use,name:spec.name+labels[use]+(use==='residential'?' '+(slot+1)+'号':''),w,footprint:depth,h:use==='residential'?150:120,levels:use==='residential'?2:1,terrain:'urban'});
  // New map-only residences are not yet admitted to the address/lease catalogue.
  if(use==='residential')l.units=0;
  buildings[slot]=box;t.boxes.push(box);
 }
 // Construction may clear vegetation *only inside* the new parcel, never
 // traffic equipment, road signals, public stops or other neighboring assets.
 const vegetation=original.trees.map(([u,v])=>[u-11,v-12,22,16]);
 const insideNew=p=>buildings.some(b=>overlap(p,b));
 const removed=vegetation.filter(insideNew);
 t.trees=t.trees.filter(([u,v])=>!insideNew([u-11,v-12,22,16]));
 t.boxes=t.boxes.filter(b=>!removed.some(v=>same(b,v)));
 const view={w:base.w,h:base.h,top:base.top,at:(x,y)=>x>=t.x&&x<t.x+840&&y>=t.y&&y<t.y+560+t.dy?t:base.at(x,y)};
 for(const [slot,l] of t.lots.entries()){
  if(!l.use)continue;let p=null;
  for(const f of ['S','N','E','W']){
   const door=portal(l,f),a=[t.x+door[0],t.y+door[1]],axis=offsets[f],b=[a[0]+axis[0]*24,a[1]+axis[1]*24];
   if(line(view,a,b,spec.district)){p={f,a,b};break}
  }
  if(!p)return null;
  l.facing=p.f;l.districtSettlement=spec.source;
  t.stops[l.plotId]=[...p.a,l.name,'进入'+l.name,[t.x+buildings[slot][0],t.y+buildings[slot][1],buildings[slot][2],buildings[slot][3]]];
  l.verifiedApproach=p.b;
 }
 if(!same(geometry,roadShape(t)))return null;
 return t;
}
export function prepareDistrictInfill(map,spec){
 if(!national||pixelsPerKm!==24000||!spec||districtAtKm(spec.point)!==spec.district||!inland(...spec.point)||roadTier(...spec.point)!==0)return null;
 const [x,y]=spec.point.map(v=>v*pixelsPerKm),i=column(x),j=row(y);
 if(spec.i!==i||spec.j!==j)return null;
 const tiles=new Map();
 for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
  const original=map.at(...center(i+dx,j+dy)),key=blockKey(i+dx,j+dy);
  if(original?.key!==key||!inland(...project(...center(i+dx,j+dy))))return null;
  const tile=candidateDistrictInfillTile(original,spec,[dx,dy],map);if(!tile)return null;
  tiles.set(key,tile);
 }
 return tiles;
}
export function districtInfillView(base,tiles){
 return {w:base.w,h:base.h,top:base.top,at:(x,y)=>tiles.get(blockKey(column(x),row(y)))??base.at(x,y)};
}
export function verifyDistrictInfill(base,tiles,spec){
 const map=districtInfillView(base,tiles),facility=new Map(),houses=[];
 for(const t of tiles.values())for(const l of t.lots){
  if(!l.use)continue;const p=t.stops[l.plotId],a=p?.slice(0,2),b=l.verifiedApproach;
  if(!a||!b||!line(map,a,b,spec.district))return null;
  const v={plotId:l.plotId,use:l.use,a,b,tileKey:t.key};
  if(l.use==='residential')houses.push(v);else if(!facility.has(l.use))facility.set(l.use,v);
 }
 // A genuinely executable pedestrian path, with static zebras only. It
 // does not claim live traffic yielding, authorized tenancy, or attendance.
 const path=(a,b)=>{
  const passable=(x,y)=>clearFoot(map,[x,y],spec.district,true);
  const edgePassable=(x,y,u,v)=>line(map,[x,y],[u,v],spec.district,true);
  const raw=findFootPath(a,b,{width:map.w,cell:16,maxNodes:12000,passable,edgePassable,costAt:(x,y)=>pedestrianWalkingPenalty(map.at(x,y),x,y)});
  const p=raw&&[a,...raw,b];return p?.length>=2&&p.slice(1).every((q,i)=>line(map,p[i],q,spec.district,true))?p:null;
 };
 const receipts=[];
 for(const [use,dest] of facility){let found;
  for(const h of [...houses].sort((a,b)=>Math.hypot(a.b[0]-dest.b[0],a.b[1]-dest.b[1])-Math.hypot(b.b[0]-dest.b[0],b.b[1]-dest.b[1])).slice(0,6)){
   const p=path(h.b,dest.b);if(p){found={use,from:h.plotId,to:dest.plotId,points:p.length,meters:p.slice(1).reduce((n,q,i)=>n+Math.hypot(q[0]-p[i][0],q[1]-p[i][1])/24,0)};break}
  }
  if(!found)return null;receipts.push(found);
 }
 if(receipts.length!==5)return null;
 const anchor=tiles.get(blockKey(spec.i,spec.j)),old=base.at(...center(spec.i,spec.j));
 if(!same(roadShape(anchor),roadShape(old))||old.roadTier!==0)return null;
 // The existing anchor is actually a tier-0 country-road map tile. Check
 // an unchanged carriageway along its connected local grid, beyond the
 // proposed 3x3 footprint to an existing outer tier-0 tile.
 const roadArms=[];
 const c=[anchor.x+420,anchor.y+anchor.dy+280];
 const roadLink=(a,b)=>{
  const n=Math.ceil(Math.hypot(a[0]-b[0],a[1]-b[1])/12);
  return Array.from({length:n+1},(_,i)=>[a[0]+(b[0]-a[0])*i/Math.max(n,1),a[1]+(b[1]-a[1])*i/Math.max(n,1)]).every(p=>districtAtKm(project(...p))===spec.district&&onRoad(base.at(...p),...p)&&onRoad(map.at(...p),...p)&&!blocker('street',...p,map,false));
 };
 for(let dx=-2;dx<=2;dx++)for(let dy=-2;dy<=2;dy++){
  if(Math.max(Math.abs(dx),Math.abs(dy))!==2)continue;
  const outer=base.at(...center(spec.i+dx,spec.j+dy));if(outer?.roadTier!==0)continue;
  const d=[outer.x+420,outer.y+outer.dy+280];
  if([[c,d],[c,[c[0],d[1]],d],[c,[d[0],c[1]],d]].some(points=>points.slice(1).every((p,k)=>roadLink(points[k],p))))roadArms.push([dx,dy]);
 }
 if(!roadArms.length)return null;
 return {district:spec.district,source:spec.source,tiles:tiles.size,residentialBuildings:houses.length,facilityBuildings:[...tiles.values()].flatMap(t=>t.lots.filter(l=>l.use)).length-houses.length,approachesVerified:houses.length+[...tiles.values()].flatMap(t=>t.lots.filter(l=>l.use)).length-houses.length,paths:receipts,unmodifiedConnectedCountryRoadArms:roadArms,actualHousingUnits:null,formalPopulationWrites:0,formalTitleWrites:0};
}
