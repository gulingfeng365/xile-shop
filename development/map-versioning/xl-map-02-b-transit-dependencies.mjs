// Read-only transport source path -> A district/shard/seam dependencies.
// Source catalogue and sampled original rail alignments are not operations.
import {createHash} from 'node:crypto';
import {lines,stops} from '../../site/city2d-transit.js';
import {roads,routes} from '../../site/city2d-nation-data.js';
import {railAxes,ordinaryRail,coveredAt,railProfile} from '../../site/city2d-hubs.js';
import {territories} from '../../site/city2d-territories.js';
import {width,originY} from '../../site/city2d-region.js';
import {pixelsPerKm} from '../../site/city2d-grid.js';
import {districtAtKm} from '../../site/city2d-district-infill-geography.js';
import {blocker} from '../../site/city2d-geometry.js';
import {pedestrianRoadPlace} from '../../site/city2d-streets.js';
const digest=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>[a[0]-b[0],a[1]-b[1]],cross=(a,b)=>a[0]*b[1]-a[1]*b[0];
const point=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite);
const km=p=>p.map(v=>v/pixelsPerKm),wu=p=>p.map(v=>v*pixelsPerKm);
const cities=territories.filter(t=>t.tier==='city'),districtCities=new Map(territories.filter(t=>t.tier==='district').map(t=>[t.id,t.parentId]));
const pathByRoad=new Map(routes.map(r=>[r[3],r[2]])),axisByName=new Map(railAxes.map(r=>[r.name,r]));
const supported=new Set(['公交','城际','大巴','高铁','普通铁路']);
function stopCity(name){
 const s=stops.get(name);
 return Number.isSafeInteger(s?.city)?cities[s.city]?.id:s?districtCities.get(districtAtKm(km([s.i*width+300,originY(s.j)+200]))):null;
}
function lineId(l){return JSON.stringify([l.mode,l.name,l.path])}
export function crossCitySourceCatalogue(){
 const out=[],other={local:0,unverifiedCity:0,excludedMode:0};
 const railPaths=new Map(),cityCache=new Map();
 for(const l of lines){
  if(!supported.has(l.mode)){other.excludedMode++;continue}
  const cityIds=l.path.map(n=>{if(!cityCache.has(n))cityCache.set(n,stopCity(n));return cityCache.get(n)});
  const crossCity=new Set(cityIds.filter(Boolean)).size>1||l.mode==='高铁'||l.mode==='普通铁路'||l.mode==='城际'||l.name.startsWith('城际 ');
  if(!crossCity){other[cityIds.some(c=>!c)?'unverifiedCity':'local']++;continue}
  let path=null,source='catalogue-no-exact-path',physicalId=null,railAxis=null;
  if(l.mode==='大巴'&&l.name.startsWith('城际 ')){
   const id=l.name.slice(3);
   if(roads.some(r=>r[3]===id)&&pathByRoad.has(id)){path=pathByRoad.get(id);source='runtime-national-road-polyline';physicalId=id}
  }else if(l.mode==='高铁'||l.mode==='普通铁路'){
   const axis=axisByName.get(l.mode==='普通铁路'&&l.name===ordinaryRail?.name?ordinaryRail.alignment:l.name);
   if(axis){
    physicalId=axis.name;railAxis=axis.name;source='runtime-rail-alignment-sampled-at-10m-or-less';
    if(!railPaths.has(axis.name)){
     const n=Math.ceil(axis.length/240),points=[];
     for(let k=0;k<=n;k++){const p=axis.at(axis.length*k/n);points.push(km([p.x,p.y]))}
     railPaths.set(axis.name,points);
    }
    path=railPaths.get(axis.name);
   }
  }
  out.push({lineId:lineId(l),name:l.name,mode:l.mode,stopNames:l.path.slice(),cityIds,source,physicalId,railAxis,path,pathDigest:path?digest(path):null});
 }
 return {lines:out,other};
}
function ordered(a,b){return a[0]<b[0]||a[0]===b[0]&&a[1]<=b[1]?[a,b]:[b,a]}
function bounds([a,b]){return [Math.min(a[0],b[0]),Math.min(a[1],b[1]),Math.max(a[0],b[0]),Math.max(a[1],b[1])]}
function overlaps(a,b){return !(a[2]<b[0]||b[2]<a[0]||a[3]<b[1]||b[3]<a[1])}
function bins(bb){const out=[];for(let i=Math.floor(bb[0]/16);i<=Math.floor(bb[2]/16);i++)for(let j=Math.floor(bb[1]/16);j<=Math.floor(bb[3]/16);j++)out.push(i+','+j);return out}
function boundaryIndex(boundaries,seams){
 if(boundaries.localFrame!=='XL-KM-SE-1')throw new Error('boundary frame mismatch');
 const map=new Map();
 for(const f of boundaries.features.filter(f=>f.properties.tier==='district')){
  const parts=f.geometry.type==='Polygon'?[f.geometry.coordinates]:f.geometry.coordinates;
  for(const poly of parts)for(const ring of poly)for(let k=1;k<ring.length;k++){
   const segment=ordered(ring[k-1],ring[k]),key=JSON.stringify(segment);
   if(!map.has(key))map.set(key,{key,segment,bbox:bounds(segment),seam:null});
  }
 }
 for(const seam of seams)for(const [i,s] of seam.segments.entries()){
  const edge=map.get(JSON.stringify(s));
  if(!edge||edge.seam)throw new Error('A shared seam missing from source boundary');
  edge.seam={id:seam.seamId,revision:seam.revision,index:i,districtIds:seam.districtIds};
 }
 const grid=new Map();
 for(const edge of map.values())for(const key of bins(edge.bbox)){
  if(!grid.has(key))grid.set(key,[]);
  grid.get(key).push(edge);
 }
 return {query(a,b){
  const bb=bounds([a,b]),set=new Set();
  for(const key of bins(bb))for(const edge of grid.get(key)??[])if(overlaps(edge.bbox,bb))set.add(edge);
  return [...set];
 }};
}
function cut(a,b,c,d){
 const r=sub(b,a),s=sub(d,c),den=cross(r,s),x=sub(c,a);
 if(Math.abs(den)<1e-12)return null;
 const t=cross(x,s)/den,u=cross(x,r)/den;
 return t>=0&&t<=1&&u>=0&&u<=1?t:null;
}
function tracePath(path,index){
 const districts=new Set(),transitions=[],unknown=[];
 let previous=null,hasPrevious=false;
 for(let i=1;i<path.length;i++){
  const [a,b]=[path[i-1],path[i]];
  if(!point(a)||!point(b))throw new Error('invalid original path');
  if(a[0]===b[0]&&a[1]===b[1])continue;
  const cuts=[{t:0,seams:[]},{t:1,seams:[]}];
  for(const edge of index.query(a,b)){
   const t=cut(a,b,...edge.segment);
   if(t==null)continue;
   let c=cuts.find(x=>Math.abs(x.t-t)<1e-10);
   if(!c)cuts.push(c={t,seams:[]});
   if(edge.seam)c.seams.push(edge.seam);
  }
  cuts.sort((u,v)=>u.t-v.t);
  for(let j=1;j<cuts.length;j++){
   const l=cuts[j-1],r=cuts[j],t=(l.t+r.t)/2;
   const district=districtAtKm(a.map((v,k)=>v+(b[k]-v)*t));
   if(district)districts.add(district);
   if(!district&&unknown.at(-1)?.segment!==i-1)unknown.push({segment:i-1,reason:'outside-or-ambiguous-district'});
   if(hasPrevious&&district!==previous){
    const point=a.map((v,k)=>v+(b[k]-v)*l.t),seam=l.seams.find(s=>s.districtIds.includes(previous)&&s.districtIds.includes(district))??null;
    transitions.push({from:previous,to:district,point,segment:i-1,seamId:seam?.id??null,seamRevision:seam?.revision??null,segmentIndex:seam?.index??null});
   }
   previous=district;hasPrevious=true;
  }
 }
 return {districtIds:[...districts].sort(),transitions,unknown};
}
function station(world,name,mode){
 const s=stops.get(name),cityId=stopCity(name);
 if(!s)return {name,cityId,status:'unknown-station',point:null};
 const tile=world.at(s.i*width+300,originY(s.j)+200),rail=mode==='高铁'||mode==='普通铁路';
 const id=rail?'metro-'+tile?.key:'stop'+tile?.key,p=tile?.stops?.[id]?.slice(0,2);
 if(!point(p)||world.at(...p)?.key!==tile.key||rail&&(tile.terminal?.name!==name||tile.terminal?.mode!=='高铁'))return {name,cityId,status:'unknown-original-station-door',point:null};
 return {name,cityId,id,point:p,districtId:districtAtKm(km(p)),status:blocker('street',...p,world,true)?'mapped-stop-obstructed':'mapped-stop-static-only',roadPlace:pedestrianRoadPlace(tile,...p),boardingPermission:null};
}
function annotateTransition(world,line,t,evidence){
 if(!t.seamId)return {...t,status:'district-transition-without-exact-shared-edge',physicalProof:null};
 if(line.railAxis){
  const axis=axisByName.get(line.railAxis),p=axis.project(...wu(t.point)),tile=world.at(p.x,p.y);
  if(!tile||Math.abs(p.cross)>240||p.at<0||p.at>axis.length)return {...t,status:'rail-profile-unverified',physicalProof:null};
  const profile=railProfile(axis,[tile],Math.max(0,p.at-240),Math.min(axis.length,p.at+240));
  return {...t,status:'local-original-rail-profile',physicalProof:{alignment:axis.name,chainage:p.at,covered:coveredAt(axis,p.at),grade:axis.grade(p.at).type,
   surface:profile.surface.some(([a,b])=>a<=p.at&&p.at<=b),underground:profile.underground.some(([a,b])=>a<=p.at&&p.at<=b),continuousPhysicalTrackVerified:false}};
 }
 const row=evidence.get(JSON.stringify([t.seamId,t.segmentIndex]));
 const p=row?.road;
 if(!p||p.routeId!==line.physicalId||Math.hypot(p.sourceIntersectionKm[0]-t.point[0],p.sourceIntersectionKm[1]-t.point[1])>1e-5)return {...t,status:'exact-source-intersection-no-matching-local-hull',physicalProof:null};
 return {...t,status:'matching-local-road-hull-candidate',physicalProof:{routeId:p.routeId,anchor:p.anchor,shortPath:p.path,doorConnectionVerified:null}};
}
function bind(traced,index){
 const by=new Map(index.shards.map(s=>[s.districtId,s]));
 const pins=traced.districtIds.map(id=>{
  const s=by.get(id);if(!s)throw new Error('missing A shard');
  return {districtId:id,digest:s.digest,geometryRevision:s.geometryRevision,navRevision:s.navRevision};
 });
 const seamPins=new Map();
 for(const t of traced.transitions)if(t.seamId&&!seamPins.has(t.seamId)){
  const s=t.seamId,d=t.seamRevision,ids=JSON.parse(s);
  if(!ids.every(id=>by.get(id)?.seamDependencies?.some(p=>p.seamId===s&&p.revision===d)))throw new Error('stale A seam');
  seamPins.set(s,{seamId:s,revision:d});
 }
 return {shardPins:pins,seamPins:[...seamPins.values()].sort((a,b)=>a.seamId.localeCompare(b.seamId))};
}
export function buildTransitDependencies(world,{boundaries,seams,index,roadEvidence,designNetwork=null}){
 if(index?.world!=='YD'||index.shards?.length!==296||!index.pin)throw new Error('complete A index required');
 const declared=new Map(index.shards.map(s=>[s.districtId,s]));
 if(declared.size!==296||new Set(seams.map(s=>s.seamId)).size!==seams.length)throw new Error('duplicate or incomplete A dependencies');
 for(const seam of seams){
  if(digest(seam.segments)!==seam.revision||!seam.districtIds.every(id=>declared.get(id)?.seamDependencies?.some(s=>s.seamId===seam.seamId&&s.revision===seam.revision)))throw new Error('stale A dependency');
 }
 const geo=boundaryIndex(boundaries,seams),byEvidence=new Map();
 const bySeam=new Map(seams.map(s=>[s.seamId,s]));
 for(const row of roadEvidence){
  const seam=bySeam.get(row.seamId),key=JSON.stringify([row.seamId,row.segmentIndex]);
  if(!seam||row.boundaryRevision!==seam.revision||JSON.stringify(row.segment)!==JSON.stringify(seam.segments[row.segmentIndex])||byEvidence.has(key))throw new Error('stale or duplicate B evidence');
  byEvidence.set(key,row);
 }
 const catalogue=crossCitySourceCatalogue(),cache=new Map(),result=[];
 for(const l of catalogue.lines){
  const stops=l.stopNames.map(n=>station(world,n,l.mode));
  const base={lineId:l.lineId,name:l.name,mode:l.mode,cityIds:l.cityIds,source:l.source,physicalId:l.physicalId,pathDigest:l.pathDigest,stationDigest:digest(stops),stops,
   operatingTransit:null,fares:null,seatAvailability:null,activationEligible:false};
  if(!l.path){result.push({...base,status:'unverified-path',districtIds:[...new Set(stops.flatMap(s=>s.districtId?[s.districtId]:[]))].sort(),transitions:[],unknown:[{reason:'no-existing-exact-path'}],...bind({districtIds:[...new Set(stops.flatMap(s=>s.districtId?[s.districtId]:[]))].sort(),transitions:[]},index)});continue}
  let traced=cache.get(l.physicalId);
  if(!traced){const raw=tracePath(l.path,geo);traced={...raw,transitions:raw.transitions.map(t=>annotateTransition(world,l,t,byEvidence))};cache.set(l.physicalId,traced)}
  const unique=[...new Set([...traced.districtIds,...stops.flatMap(s=>s.districtId?[s.districtId]:[])])].sort(),bound={...traced,districtIds:unique};
  result.push({...base,status:'source-path-dependencies-only',...bound,...bind(bound,index),unverifiedTransitionCount:bound.transitions.filter(t=>!t.physicalProof).length});
 }
 const designRail=[];
 if(designNetwork!==null){
  if(designNetwork.frame!=='XL-KM-SE-1'||designNetwork.status!=='candidate'||!Array.isArray(designNetwork.routes))throw new Error('invalid separate design catalogue');
  const seen=new Set();
  for(const r of designNetwork.routes.filter(r=>['高速铁路','普通客运铁路','货运铁路'].includes(r.mode))){
   if(typeof r.id!=='string'||seen.has(r.id)||!Array.isArray(r.path)||r.path.length<2||!r.path.every(point))throw new Error('invalid design line');
   seen.add(r.id);
   const traced=tracePath(r.path,geo);
   designRail.push({lineId:r.id,mode:r.mode,source:'separate-design-rail-only',status:'design-path-dependencies-only',physicalId:null,cityIds:[r.origin,r.destination],
     pathDigest:digest(r.path),stationDigest:null,...traced,...bind(traced,index),operatingTransit:null,fares:null,seatAvailability:null,activationEligible:false});
  }
 }
 return {schema:'xl-map-02-b-transit-dependencies-v1',snapshot:index.pin,coverage:catalogue.other,lines:result,designRail,activationEligible:false};

}
// Compare independently rebuilt former/current route dependencies; global
// manifest version alone doesn't force unchanged exact local dependencies
// stale. Unknown path never passes as preserved. Geometry/owner changed => recheck.
export function compareTransitDependencies(before,after){
 const next=new Map(after.lines.map(l=>[l.lineId,l])),changed=[],preserved=[],unknown=[];
 if(next.size!==after.lines.length||new Set(before.lines.map(l=>l.lineId)).size!==before.lines.length)throw new Error('duplicate line identity');
 for(const a of before.lines){
  const b=next.get(a.lineId);next.delete(a.lineId);
  if(!b){changed.push({lineId:a.lineId,reason:'source-line-removed'});continue}
  if(!['source-path-dependencies-only','design-path-dependencies-only'].includes(a.status)||b.status!==a.status){unknown.push(a.lineId);continue}
  const beforePin=digest([a.source,a.physicalId,a.cityIds,a.pathDigest,a.stationDigest,a.shardPins,a.seamPins,a.transitions,a.unknown]);
  const afterPin=digest([b.source,b.physicalId,b.cityIds,b.pathDigest,b.stationDigest,b.shardPins,b.seamPins,b.transitions,b.unknown]);
  if(beforePin===afterPin)preserved.push(a.lineId);
  else changed.push({lineId:a.lineId,reason:'source-path-or-local-dependency-changed'});
 }
 for(const id of next.keys())changed.push({lineId:id,reason:'new-source-line'});
 return {changed,preserved,unknown,activationEligible:false};
}
