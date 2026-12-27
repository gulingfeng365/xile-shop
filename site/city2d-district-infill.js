// Candidate only: fill existing unoccupied *map* parcels, never creates
// residents, household rights, tenancy, price, jobs, title or legal service.
import {national,pixelsPerKm,blockKey} from './city2d-grid.js';
import {project,inland,roadTier} from './city2d-nation.js';
import {column,row,width,originY} from './city2d-region.js';
import {pedestrianRoadPlace,onRoad} from './city2d-streets.js';
import {blocker} from './city2d-geometry.js';
import {districtAtKm} from './city2d-district-infill-geography.js';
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
 t.lots=original.lots.map(l=>({...l}));t.boxes=original.boxes.map(b=>[...b]);t.trees=original.trees.map(p=>[...p]);t.stops={...original.stops};t.rural=false;t.wilderness=false;t.streetMarker=true;t.zone='urban';t.area=spec.name+' · 新建聚居街区';
 t.districtSettlement={id:spec.source,district:spec.district,modelOnlyGeometry:false,rightsAssigned:false};
 const buildings=[];
 for(const [slot,l] of t.lots.entries()){
  const use=useAt(...offset,slot);if(!use)continue;const w=Math.min(Math.floor(l.w),188),depth=Math.min(Math.floor(l.footprint),180);
  if(!Number.isFinite(w)||!Number.isFinite(depth)||w<90||depth<90)return null;
  const box=[l.u-w/2-9,l.v-depth,w+18,depth+7];
  if(!clearRect(original,box)||buildings.some(b=>overlap(box,b)))return null;
  const isTree=b=>original.trees.some(([u,v])=>same(b,[u-11,v-12,22,16]));
  if(original.boxes.some(b=>!isTree(b)&&overlap(box,b))||
     original.streetLights?.some(q=>overlap(box,q.base)))return null;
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

// A sparse immutable index. Exactly one existing tile is transformed per
// map.at call, never creates the full catalogue eagerly.
import {districtInfillSites} from './city2d-district-infill-manifest.js?v=housing-45779db10936';
const byKey=new Map();
if(national)for(const spec of districtInfillSites){
 if(!spec||districtAtKm(spec.point)!==spec.district||!inland(...spec.point)||roadTier(...spec.point)!==0)throw Error('invalid verified infill site');
 for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
  const key=blockKey(spec.i+dx,spec.j+dy);if(byKey.has(key))throw Error('overlap in district infill plan');
  byKey.set(key,{spec,offset:[dx,dy]});
 }
}
export function districtInfillCount(){return byKey.size}
// Road-preserving first construction tranche: verified existing surveyed
// road connections only; no merged blocks, no road realignment, no title.
const residentialSites=[{"district":"YD-BC-01-D02","source":"YD-BC-01/satellite/0002","i":16144,"j":7838,"levels":6},{"district":"YD-BC-01-D06","source":"YD-BC-01/satellite/0001","i":17024,"j":8230,"levels":6},{"district":"YD-CG-01-D02","source":"YD-CG-01/satellite/0003","i":14126,"j":3624,"levels":6},{"district":"YD-CG-01-D03","source":"YD-CG-01/satellite/0002","i":14168,"j":2649,"levels":6},{"district":"YD-CG-01-D05","source":"YD-CG-01/satellite/0004","i":14966,"j":3598,"levels":6},{"district":"YD-CG-03-D02","source":"YD-CG-03/satellite/0001","i":15990,"j":3440,"levels":6},{"district":"YD-FY-01-D05","source":"YD-FY-01/satellite/0001","i":11689,"j":17649,"levels":6},{"district":"YD-FY-01-D06","source":"YD-FY-01/satellite/0002","i":12122,"j":18599,"levels":6},{"district":"YD-HT-01-D04","source":"YD-HT-01/satellite/0004","i":8042,"j":870,"levels":6},{"district":"YD-HT-01-D05","source":"YD-HT-01/satellite/0002","i":8076,"j":2295,"levels":6},{"district":"YD-HT-01-D06","source":"YD-HT-01/satellite/0001","i":8742,"j":1979,"levels":6},{"district":"YD-JC-01-D05","source":"YD-JC-01/satellite/0002","i":17387,"j":17699,"levels":6},{"district":"YD-JC-03-D03","source":"YD-JC-03/satellite/0001","i":19415,"j":15201,"levels":6},{"district":"YD-JH-01-D03","source":"YD-JH-01/satellite/0001","i":14214,"j":12480,"levels":6},{"district":"YD-JH-01-D04","source":"YD-JH-01/satellite/0002","i":14776,"j":12038,"levels":6},{"district":"YD-JH-01-D05","source":"YD-JH-01/satellite/0004","i":13903,"j":12511,"levels":6},{"district":"YD-JH-02-D03","source":"YD-JH-02/satellite/0001","i":13089,"j":10114,"levels":6},{"district":"YD-QL-01-D05","source":"YD-QL-01/satellite/0001","i":5275,"j":7922,"levels":6},{"district":"YD-QL-02-D04","source":"YD-QL-02/satellite/0001","i":3528,"j":7474,"levels":6},{"district":"YD-SY-01-D04","source":"YD-SY-01/satellite/0002","i":4226,"j":11902,"levels":6},{"district":"YD-SY-01-D05","source":"YD-SY-01/satellite/0001","i":4424,"j":13359,"levels":6},{"district":"YD-XL-02-D02","source":"YD-XL-02/satellite/0001","i":10001,"j":10035,"levels":6},{"district":"YD-XL-XLC-D05","source":"YD-XL-XLC/satellite/0005","i":8856,"j":12054,"levels":6},{"district":"YD-XL-XLC-D06","source":"YD-XL-XLC/satellite/0006","i":9218,"j":12555,"levels":6},{"district":"YD-XL-XLC-NW","source":"YD-XL-XLC/satellite/0003","i":9858,"j":11882,"levels":6},{"district":"YD-XL2-01-D02","source":"YD-XL2-01/satellite/0002","i":7076,"j":15217,"levels":6},{"district":"YD-XL2-01-D03","source":"YD-XL2-01/satellite/0001","i":7484,"j":16268,"levels":6},{"district":"YD-YJ-01-D03","source":"YD-YJ-01/satellite/0001","i":1926,"j":3764,"levels":6},{"district":"YD-YJ-02-D04","source":"YD-YJ-02/satellite/0001","i":3515,"j":3512,"levels":6},{"district":"YD-YL-01-D04","source":"YD-YL-01/satellite/0002","i":9629,"j":6716,"levels":6},{"district":"YD-YL-01-D06","source":"YD-YL-01/satellite/0001","i":10465,"j":6397,"levels":6},{"district":"YD-HT-01-D01","source":"YD-HT-01/satellite/0003","i":7808,"j":1250,"levels":6},{"district":"YD-HT-03-D01","source":"YD-HT-03/satellite/0001","i":8937,"j":2964,"levels":6},{"district":"YD-HT-04-D01","source":"YD-HT-04/town/0005","i":5884,"j":3458,"levels":6},{"district":"YD-YL-01-D01","source":"YD-YL-01/town/0002","i":10001,"j":7089,"levels":6},{"district":"YD-JH-05-D01","source":"YD-JH-05/town/0002","i":13659,"j":12940,"levels":6},{"district":"YD-YJ-01-D01","source":"YD-YJ-01/satellite/0002","i":2229,"j":4082,"levels":6},{"district":"YD-YJ-04-D01","source":"YD-YJ-04/town/0003","i":1754,"j":4378,"levels":6},{"district":"YD-CG-03-D01","source":"YD-CG-03/town/0005","i":15790,"j":2614,"levels":6},{"district":"YD-XL2-02-D01","source":"YD-XL2-02/satellite/0001","i":5636,"j":16123,"levels":6}];
const residentialByKey=new Map();
if(national)for(const spec of residentialSites)for(let k=0;k<4;k++){
 const key=blockKey(spec.i+k%2,spec.j+Math.floor(k/2));
 if(byKey.has(key)||residentialByKey.has(key))throw Error('residence expansion conflict');
 residentialByKey.set(key,{spec,index:k});
}
export function roadPreservedHousingSites(){return residentialSites.map(s=>({...s}))}
export function roadPreservedHousingTile(original,spec,index,base){
 if(!roadOK(original)||original.roadTier!=null||original.center||original.lots.some(l=>l.tower||l.terminal||l.officeCode||l.terrain==='wetland'||l.terrain==='waterfront')||districtAtKm(project(...center(spec.i+index%2,spec.j+Math.floor(index/2))))!==spec.district)return null;
 const geometry=roadShape(original),vegetation=original.trees.map(([u,v])=>[u-11,v-12,22,16]);
 const notTree=b=>!vegetation.some(v=>same(v,b));
 // Choose only an existing empty cadastral parcel; no road or neighboring
 // property is moved. Wider/deeper original envelope is not assumed free.
 for(const slot of [index,0,1,2,3].filter((n,i,a)=>a.indexOf(n)===i)){
  const source=original.lots[slot],w=Math.min(Math.floor(source.w),188),depth=Math.min(Math.floor(source.footprint),216);
  if(w<156||depth<144)continue;
  const box=[source.u-w/2-9,source.v-depth,w+18,depth+7];
  if(!clearRect(original,box)||original.boxes.some(b=>notTree(b)&&overlap(b,box))||original.streetLights?.some(q=>overlap(q.base,box)))continue;
  const t=clone(original);t.lots=original.lots.map(l=>({...l}));t.boxes=original.boxes.map(b=>[...b]);t.trees=original.trees.map(p=>[...p]);t.stops={...original.stops};
  const l=t.lots[slot],levels=spec.levels;
  Object.assign(l,{use:'residential',name:'沿线公寓 '+(index+1)+'号',w,footprint:depth,h:levels*68,levels,units:0,roadPreservedHousing:spec.source,housingRegistryPending:true});
  const removed=vegetation.filter(b=>overlap(b,box));t.trees=t.trees.filter(([u,v])=>!removed.some(b=>same(b,[u-11,v-12,22,16])));
  t.boxes=t.boxes.filter(b=>!removed.some(v=>same(v,b)));t.boxes.push(box);
  const view={w:base.w,h:base.h,top:base.top,at:(x,y)=>x>=t.x&&x<t.x+840&&y>=t.y&&y<t.y+560+t.dy?t:base.at(x,y)};
  // The original public road shoulder remains usable. A short straight
  // pedestrian approach connects each new entrance to it, not to a road lane.
  let access=null;
  for(const f of ['N','S','E','W']){
   const door=portal(l,f),a=[t.x+door[0],t.y+door[1]],axis=offsets[f];
   for(let distance=0;distance<=240;distance+=3){
    const b=[a[0]+axis[0]*distance,a[1]+axis[1]*distance],ahead=[b[0]+axis[0]*18,b[1]+axis[1]*18];
    if(!line(view,a,b,spec.district))break;
    if(onRoad(original,...ahead)&&!onRoad(original,...b)){access={f,a,b};break}
   }
   if(access)break;
  }
  if(!access)continue;
  l.facing=access.f;l.verifiedApproach=access.b;
  t.stops[l.plotId]=[...access.a,l.name,'进入'+l.name,[t.x+box[0],t.y+box[1],box[2],box[3]]];
  t.roadPreservedHousing={district:spec.district,source:spec.source,rightsAssigned:false,registeredUnits:0,roadReconfiguration:false};
  // Preserve rural/wilderness/zone flags to avoid altering pre-existing
  // country road classification, traffic, crops and scene boundaries.
  if(!same(geometry,roadShape(t)))return null;
  return t;
 }
 return null;
}
export function mountVerifiedDistrictInfill(original,world){
 const row=byKey.get(original?.key),residence=residentialByKey.get(original?.key);
 if((!row&&!residence)||!world?.venues||!roadOK(original)||original.lots.some(l=>world.venues.has(l.plotId)))return original;
 const tile=row?candidateDistrictInfillTile(original,row.spec,row.offset,world):roadPreservedHousingTile(original,residence.spec,residence.index,world);if(!tile)return original;
 // Same cadastral plot IDs. Existing venue entries are never overwritten.
 for(const lot of tile.lots)if(lot.use){if(world.venues.has(lot.plotId))return original}
 for(const lot of tile.lots)if(lot.use)world.venues.set(lot.plotId,lot);
 return tile;
}
