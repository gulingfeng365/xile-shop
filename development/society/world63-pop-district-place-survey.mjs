// Independent read-only settlement survey. The design geography is a proposal;
// all physical lots/doors are checked against the existing map generator, not
// fabricated from population or modeled housing counts.
import {districtScenePolygons} from '../../site/city2d-district-infill-polygons.js';
import {wards,villages,areaAt,apartment} from '../../site/city2d-atlas.js';
import {mapCities} from '../../site/city2d-cities.js';
import {seats,routes} from '../../site/city2d-nation-data.js';
import {national,pixelsPerKm,streetTop} from '../../site/city2d-grid.js';
import {column,row,width,originY} from '../../site/city2d-region.js';
import {project,inland,roadTier,urbanFootprint} from '../../site/city2d-nation.js';
import {blocker} from '../../site/city2d-geometry.js';
import {pedestrianRoadPlace} from '../../site/city2d-streets.js';
const cityMap=new Map(mapCities.map((c,i)=>[c.id,i]));
const finite=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite);
const polygons=districtScenePolygons.map(([id,city,type,coords])=>{
 const parts=type==='Polygon'?[coords]:coords,all=parts.flat(2);
 return {id,city,parts,bb:[Math.min(...all.map(x=>x[0])),Math.min(...all.map(x=>x[1])),Math.max(...all.map(x=>x[0])),Math.max(...all.map(x=>x[1]))]};
});
const insideRing=(ring,[x,y])=>{
 let inside=false;
 for(let i=0,j=ring.length-1;i<ring.length;j=i++){
  const [a,b]=ring[j],[u,v]=ring[i];if(a===u&&b===v)continue;
  if(Math.abs((x-a)*(v-b)-(y-b)*(u-a))<1e-9&&x>=Math.min(a,u)-1e-9&&x<=Math.max(a,u)+1e-9&&y>=Math.min(b,v)-1e-9&&y<=Math.max(b,v)+1e-9)return 0;
  if((b>y)!==(v>y)&&x<(u-a)*(y-b)/(v-b)+a)inside=!inside;
 }
 return inside?1:-1;
};
export function districtAtKm(pt){
 if(!finite(pt))return null;
 const hits=[];
 for(const p of polygons){const [a,b,u,v]=p.bb;if(pt[0]<a||pt[0]>u||pt[1]<b||pt[1]>v)continue;
  for(const part of p.parts){const shell=insideRing(part[0],pt);if(!shell)return null;if(shell<0)continue;
   const holes=part.slice(1).map(r=>insideRing(r,pt));if(holes.includes(0))return null;if(holes.includes(1))continue;
   hits.push(p.id);break}
 }
 return hits.length===1?hits[0]:null;
}
const meters=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])/pixelsPerKm*1000;
const center=(i,j)=>[i*width+width/2,originY(j)+220];
function dry(tile){return tile&&!tile.lake&&!tile.water&&!tile.network?.tunnel&&!tile.network?.closed&&!tile.terminal}
function validFoot(map,pt,id){const t=map.at(...pt);return dry(t)&&districtAtKm(project(...pt))===id&&pedestrianRoadPlace(t,...pt)===null&&!blocker('street',...pt,map,true)}
const segment=(map,a,b,id)=>{
 const n=Math.max(1,Math.ceil(Math.hypot(a[0]-b[0],a[1]-b[1])/2));
 for(let i=0;i<=n;i++)if(!validFoot(map,[a[0]+(b[0]-a[0])*i/n,a[1]+(b[1]-a[1])*i/n],id))return false;
 return true;
};
function doorEvidence(map,t,lot,id){
 const p=t.stops?.[lot.plotId];if(!p||!finite(p.slice(0,2))||lot.site||lot.closed||!lot.use)return null;
 const door=p.slice(0,2);if(!validFoot(map,door,id))return null;
 const axes={N:[0,-1],S:[0,1],E:[1,0],W:[-1,0]},axis=axes[lot.facing];
 if(!axis)return null;
 for(const n of [36,24]){const q=[door[0]+axis[0]*n,door[1]+axis[1]*n];if(segment(map,door,q,id))return {plotId:lot.plotId,use:lot.use,door,approach:q,approachM:meters(door,q),levels:Number.isSafeInteger(lot.levels)?lot.levels:null};}
 return null;
}
function surveyTile(map,i,j,id){
 const pt=center(i,j),t=map.at(...pt);if(!dry(t)||districtAtKm(project(...pt))!==id)return null;
 const lots=t.lots??[],evidence=lots.map(l=>doorEvidence(map,t,l,id)).filter(Boolean);
 const residences=evidence.filter(l=>l.use==='residential'),services=evidence.filter(l=>['retail','education','healthcare','civic','office'].includes(l.use));
 const reachable=[];
 for(const h of residences)for(const s of services){
  const a=h.approach,b=s.approach,paths=[[a,b],[a,[a[0],b[1]],b],[a,[b[0],a[1]],b]];
  const path=paths.find(p=>p.slice(1).every((q,k)=>segment(map,p[k],q,id)));
  if(path)reachable.push({from:h.plotId,to:s.plotId,use:s.use,meters:path.slice(1).reduce((n,p,k)=>n+meters(p,path[k]),0)});
 }
 return {tileKey:t.key,i,j,pointKm:project(...pt),wilderness:t.wilderness===true,urbanCity:Number.isInteger(t.urbanCity)?t.urbanCity:null,
  residences,services,reachable,roadTier:t.roadTier??null,localRoad:!t.network?.tunnel&&!t.network?.closed,registeredUnits:null};
}
const routeSegments=routes.flatMap(([tier,,path])=>path.slice(1).map((b,i)=>({tier,a:path[i],b})));
function roadHint(point,district,maxKm=5){
 let best=null;
 for(const {a,b,tier} of routeSegments){
  if(point[0]<Math.min(a[0],b[0])-maxKm||point[0]>Math.max(a[0],b[0])+maxKm||point[1]<Math.min(a[1],b[1])-maxKm||point[1]>Math.max(a[1],b[1])+maxKm)continue;
  const dx=b[0]-a[0],dy=b[1]-a[1],t=Math.max(0,Math.min(1,((point[0]-a[0])*dx+(point[1]-a[1])*dy)/(dx*dx+dy*dy||1)));
  const p=[a[0]+dx*t,a[1]+dy*t],distance=Math.hypot(point[0]-p[0],point[1]-p[1]);
  if(distance>maxKm||best&&distance>=best.distanceKm||districtAtKm(p)!==district||!inland(...p)||roadTier(...p)<0)continue;
  best={pointKm:p,distanceKm:distance,tier,accessNotVerified:true};
 }
 return best;
}
// Audit actual existing ward/village centres, existing listed apartment
// catalog addresses and exactly reported design-hub/top population samples.
// Never convert a model housing capacity or mapped road segment into
// a formal tenancy, title, service eligibility or guaranteed path.
export function surveyDistrictSettlements(map,rows){
 if(!national||pixelsPerKm!==24000||mapCities.length!==63||rows.length!==296||polygons.length!==296)throw Error('wrong-national-map-baseline');
 const report=new Map(rows.map(([district,city,point,population,modelUnits,modelCapacity,plannedCount,hub,places])=>[district,{district,city,point,population,modelUnits,modelCapacity,plannedCount,hub,places,existingAtlasCenters:0,listedUnits:[],actualSamples:[],designExpansion:[]}]));
 for(const a of [...wards,...villages]){
  if(areaAt(a.i,a.j)!==a)continue;
  const id=districtAtKm(project(...center(a.i,a.j))),r=report.get(id);
  if(r&&r.city===mapCities[a.city].id)r.existingAtlasCenters++;
 }
 for(const [i,w] of wards.entries()){
  const address=apartment(i),id=districtAtKm(project(...center(address.i,address.j))),r=report.get(id);
  if(!r||r.city!==mapCities[w.city].id)continue;
  const t=map.at(...center(address.i,address.j)),lot=t?.lots?.find(l=>l.plotId===address.id);
  const e=dry(t)&&lot?.use==='residential'?doorEvidence(map,t,lot,id):null;
  r.listedUnits.push({unit:i,door:address.id,visibleResidential:lot?.use==='residential',approachVerified:!!e});
 }
 for(const r of report.values()){
  const seen=new Set();
  for(const [source,kind,point,modelPopulation] of r.places){
   if(!finite(point)||districtAtKm(point)!==r.district||!inland(...point)){r.designExpansion.push({source,kind,point,modelPopulation,status:'invalid-or-water-candidate'});continue}
   const [x,y]=point.map(v=>v*pixelsPerKm),i=column(x),j=row(y);
   const mapTile=surveyTile(map,i,j,r.district);
   if(mapTile&&!seen.has(mapTile.tileKey)){
    seen.add(mapTile.tileKey);r.actualSamples.push({...mapTile,source,kind});
   }
   const hint=roadHint(point,r.district);
   r.designExpansion.push({source,kind,point,modelPopulation,status:mapTile?.residences.length?'existing-physical-residential-sample-no-tenancy':'proposed-construction-only',
    mapTileKey:mapTile?.tileKey??null,roadHint:hint,proposedHousingCapacity:null});
  }
  delete r.places;
 }
 return {definition:'R530-read-only-map-district-survey-v1',readOnly:true,worldPixelsPerKm:pixelsPerKm,districts:[...report.values()],formalTitleWrites:0,formalPopulationWrites:0};
}
