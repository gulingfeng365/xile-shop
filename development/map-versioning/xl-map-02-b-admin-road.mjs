// B: actual national path corridor intersections with A's exact administrative
// seams, then real static map road/footway probes. Administrative geometry
// alone NEVER proves a street, grant, gate or transport route.
import {createHash} from 'node:crypto';
import {territories} from '../../site/city2d-territories.js';
import {routes} from '../../site/city2d-nation-data.js';
import {districtAtKm} from '../../site/city2d-district-infill-geography.js';
import {inland,roadTier} from '../../site/city2d-nation.js';
import {pixelsPerKm} from '../../site/city2d-grid.js';
import {onRoad,localFootwaySpan,pedestrianRoadPlace,pedestrianWalkingPenalty} from '../../site/city2d-streets.js';
import {blocker} from '../../site/city2d-geometry.js';
import {clearDriveHull} from '../../site/city2d-drive-ground.js';
import {transitSize} from '../../site/city2d-vehicles.js';
const ids=new Set(territories.filter(t=>t.tier==='district').map(t=>t.id));
const digest=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const point=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite);
const cross=(a,b)=>a[0]*b[1]-a[1]*b[0],sub=(a,b)=>[a[0]-b[0],a[1]-b[1]];
const km=p=>p.map(v=>v/pixelsPerKm),worldPoint=p=>p.map(v=>v*pixelsPerKm),length=a=>Math.hypot(...a);
const model=transitSize['公交'].slice(0,2).map(v=>v/2);
function intersection(a,b,c,d){
 const r=sub(b,a),s=sub(d,c),den=cross(r,s);
 if(Math.abs(den)<1e-12)return null;
 const t=cross(sub(c,a),s)/den,u=cross(sub(c,a),r)/den;
 return t>=0&&t<=1&&u>=0&&u<=1?{point:a.map((x,i)=>x+t*r[i]),t}:null;
}
function validSeam(seam){
 const ds=seam?.districtIds;
 return Array.isArray(ds)&&ds.length===2&&ds[0]<ds[1]&&ds.every(id=>ids.has(id))&&seam.seamId===JSON.stringify(ds)&&seam.scope==='candidate-administrative-exact-edges'&&
   Array.isArray(seam.segments)&&seam.segments.length&&seam.segments.every(x=>Array.isArray(x)&&x.length===2&&x.every(point)&&length(sub(x[1],x[0]))>0)&&seam.revision===digest(seam.segments);
}
function corridorHits([a,b]){
 const out=[];
 for(const [tier,bb,path,routeId] of routes){
  if(Math.max(a[0],b[0])<bb[0]||Math.min(a[0],b[0])>bb[2]||Math.max(a[1],b[1])<bb[1]||Math.min(a[1],b[1])>bb[3])continue;
  for(let i=1;i<path.length;i++){
   const c=path[i-1],d=path[i],hit=intersection(a,b,c,d);
   if(hit)out.push({...hit,tier,routeId,routeSegment:[c,d]});
  }
 }
 return out.sort((a,b)=>a.routeId.localeCompare(b.routeId)||a.t-b.t);
}
function nearSource(p,hit){
 const q=km(p),[a,b]=hit.routeSegment,step=sub(b,a),d=step[0]**2+step[1]**2;
 const t=d?Math.max(0,Math.min(1,((q[0]-a[0])*step[0]+(q[1]-a[1])*step[1])/d)):0;
 return length(sub(q,a.map((v,i)=>v+t*step[i])))<(.03+hit.tier*.008)&&roadTier(...q)>=0;
}
export function isOriginalPaintedFootway(world,p){
 const t=world.at(...p),type=pedestrianRoadPlace(t,...p);
 if(!t||blocker('street',...p,world,true)||type==='road')return false;
 if(type==='zebra')return true;
 const u=p[0]-t.x,v=p[1]-t.y;
 for(const [axis,a,b] of [['horizontal',u,v],['vertical',v,u]])for(const side of [-1,1]){
  const span=localFootwaySpan(t,axis,a,side);
  if(span&&b>=span[0]&&b<=span[1]&&pedestrianWalkingPenalty(t,...p)===0&&
     !t.footwayRail?.some(f=>!f(u,v,8)))return true;
 }
 return false;
}
// Short symmetric segment must actually move between the two named
// administrative districts once, with no third district or offshore sample.
function checkPath(world,seam,segment,hit,anchor,angle,mode){
 const dir=[Math.cos(angle),Math.sin(angle)],a=anchor.map((x,i)=>x-dir[i]*72),b=anchor.map((x,i)=>x+dir[i]*72);
 const da=districtAtKm(km(a)),db=districtAtKm(km(b));
 if(!da||!db||da===db||!seam.districtIds.includes(da)||!seam.districtIds.includes(db))return null;
 const [c,d]=segment.map(worldPoint),tangent=sub(d,c),norm=length(tangent);
 const check=(p,k,full)=>{
  const q=km(p),district=districtAtKm(q);
  if(!inland(...q)||!nearSource(p,hit))return false;
  // Only the exact shared boundary may have no unique administrative ID.
  if(district===null){if(Math.abs(cross(sub(p,c),tangent)/norm)>1e-4)return false}
  else if(!seam.districtIds.includes(district)||district!==(k<72?da:db)&&k!==72)return false;
  const tile=world.at(...p);
  if(mode==='walk')return isOriginalPaintedFootway(world,p);
  return tile&&onRoad(tile,...p)&&(!full||clearDriveHull(world,model,...p,angle));
 };
 for(const k of [0,36,72,108,144]){
  const p=a.map((x,i)=>x+k*dir[i]);
  if(!check(p,k,false))return null;
 }
 for(let k=0;k<=144;k++){
  const p=a.map((x,i)=>x+k*dir[i]);
  if(!check(p,k,mode==='road'&&k%2===0))return null;
 }
 return {routeId:hit.routeId,sourceRouteTier:hit.tier,sourceIntersectionKm:hit.point,anchor,path:[a,b],heading:angle,
   fromDistrict:da,toDistrict:db,mode:mode==='walk'?'painted-footway':'bus-hull-static',doorConnectionVerified:null,operatingTransit:null,activationEligible:false};
}
export function surveyAdministrativeRoads(world,seams,{maxHits=8}={}){
 if(!Array.isArray(seams)||!Number.isSafeInteger(maxHits)||maxHits<1||maxHits>16)throw new Error('invalid seam survey input');
 if(seams.some(s=>!validSeam(s))||new Set(seams.map(s=>s.seamId)).size!==seams.length)throw new Error('unverified or duplicate A seam');
 return seams.flatMap(seam=>seam.segments.map((segment,index)=>{
  const base={seamId:seam.seamId,boundaryRevision:seam.revision,districtIds:seam.districtIds,segmentIndex:index,segment,formalArrival:false,activationEligible:false};
  const hits=corridorHits(segment);
  if(!hits.length)return {...base,status:'unverified',reason:'no-existing-source-road-intersection',hits:0,road:null,footway:null};
  const [a,b]=segment.map(worldPoint),r=sub(b,a),n=length(r),unit=r.map(v=>v/n);
  let road=null,footway=null;
  for(const hit of hits.slice(0,maxHits)){
   for(const shift of [0,-48,48,-96,96,-192,192,-288,288,-480,480]){
    const k=hit.t*n+shift;
    if(k<72||k>n-72)continue;
    const anchor=a.map((x,i)=>x+k*unit[i]);
    const trend=sub(hit.routeSegment[1],hit.routeSegment[0]);
    for(const angle of [Math.atan2(trend[1],trend[0]),0,Math.PI/2]){
     if(!road)road=checkPath(world,seam,segment,hit,anchor,angle,'road');
     if(!footway)footway=checkPath(world,seam,segment,hit,anchor,angle,'walk');
     if(road&&footway)break;
    }
    if(road&&footway)break;
   }
   if(road&&footway)break;
  }
  return {...base,status:road||footway?'static-crossing-dependency-review-required':'unverified',reason:road||footway?null:'source-intersection-no-proved-ground-or-water-clearance',hits:hits.length,road,footway};
 }));
}
// Reference both exact A shard pins. Admin-only geometry/navRevision=null
// cannot activate road or navigation; new physical proof and nav owner needed.
export function pinCrossBoundaryDependency(row,manifestIndex){
 if(!Array.isArray(row?.districtIds)||row.districtIds.length!==2||new Set(row.districtIds).size!==2||!manifestIndex?.pin||manifestIndex.world!=='YD'||!Array.isArray(manifestIndex.shards))return null;
 const pins=manifestIndex.pin;
 if(typeof pins.sourceRevision!=='string'||typeof pins.manifestDigest!=='string'||new Set(manifestIndex.shards.map(s=>s.districtId)).size!==manifestIndex.shards.length)return null;
 const shards=row.districtIds.map(id=>manifestIndex.shards.find(s=>s.districtId===id));
 if(shards.some(s=>!s||typeof s.digest!=='string'||typeof s.geometryRevision!=='string'||!s.seamDependencies?.some(d=>d.seamId===row.seamId&&d.revision===row.boundaryRevision)))return null;
 return {schema:'xl-map-02-b-cross-boundary-dependency-v1',seamId:row.seamId,boundaryRevision:row.boundaryRevision,segmentIndex:row.segmentIndex,
  sourceRevision:manifestIndex.pin.sourceRevision,manifestDigest:manifestIndex.pin.manifestDigest,shards:shards.map(s=>({districtId:s.districtId,digest:s.digest,geometryRevision:s.geometryRevision,navRevision:s.navRevision})),
  staticStatus:row.status,candidateRoadId:row.road?.routeId??null,activationEligible:false};
}
