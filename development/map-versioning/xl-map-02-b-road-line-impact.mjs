// Source path/local paint geometry intersection review. A dependency in the
// same district is not itself proof of physical overlap. Neither a mapped
// source line nor a preview overlay proves present traffic or changed rights.
import {createHash} from 'node:crypto';
import {crossCitySourceCatalogue} from './xl-map-02-b-transit-dependencies.mjs';
import {routes} from '../../site/city2d-nation-data.js';
import {railAxes,coveredAt,railProfile} from '../../site/city2d-hubs.js';
import {trackSpacing} from '../../site/city2d-alignment.js';
import {pixelsPerKm} from '../../site/city2d-grid.js';
const digest=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const samePin=(a,b)=>a?.sourceRevision===b?.sourceRevision&&a?.manifestDigest===b?.manifestDigest;
const routeTiers=new Map(routes.map(r=>[r[3],r[0]])),axes=new Map(railAxes.map(r=>[r.name,r]));
const rectangleValid=r=>Array.isArray(r)&&r.length===4&&r.every(Number.isFinite)&&r[2]>0&&r[3]>0;
function expanded(rect,margin){
 const [x,y,w,h]=rect;
 return [(x-margin)/pixelsPerKm,(y-margin)/pixelsPerKm,(x+w+margin)/pixelsPerKm,(y+h+margin)/pixelsPerKm];
}
// Exact polyline segment vs closed axis rectangle (Liang-Barsky).
function intersects(a,b,rect){
 let lo=0,hi=1;
 for(let axis=0;axis<2;axis++){
  const d=b[axis]-a[axis],min=rect[axis],max=rect[axis+2];
  if(!d){if(a[axis]<min||a[axis]>max)return false;continue}
  const t=(min-a[axis])/d,u=(max-a[axis])/d;
  lo=Math.max(lo,Math.min(t,u));hi=Math.min(hi,Math.max(t,u));
  if(lo>hi)return false;
 }
 return true;
}
function firstIntersection(path,rect,margin){
 const q=expanded(rect,margin);
 for(let i=1;i<path.length;i++)if(intersects(path[i-1],path[i],q))return i-1;
 return null;
}
function pointDistance(point,rect){
 const [x,y,w,h]=rect;
 return Math.hypot(Math.max(x-point[0],0,point[0]-x-w),Math.max(y-point[1],0,point[1]-y-h));
}
function actualRailContext(world,line,rect){
 const axis=axes.get(line.railAxis);
 if(!axis)return null;
 const [x,y,w,h]=rect,p=axis.project(x+w/2,y+h/2);
 if(p.at<0||p.at>axis.length||Math.abs(p.cross)>Math.hypot(w,h)/2+trackSpacing/2+240)return null;
 const tile=world.at(p.x,p.y);
 if(!tile)return null;
 const profile=railProfile(axis,[tile],Math.max(0,p.at-240),Math.min(axis.length,p.at+240));
 return {axis:axis.name,chainage:p.at,grade:axis.grade(p.at).type,covered:coveredAt(axis,p.at),surface:profile.surface.some(([a,b])=>a<=p.at&&p.at<=b),continuousTrackVerified:false};
}
export function reviewRoadShadowLineImpact(world,{operations,transit,index}){
 if(!Array.isArray(operations)||!Array.isArray(transit?.lines)||!samePin(transit.snapshot,index?.pin))throw new Error('original transit/index pin required');
 const shards=new Map(index.shards.map(s=>[s.districtId,s])),sources=new Map(crossCitySourceCatalogue().lines.map(l=>[l.lineId,l]));
 const byLine=new Map(transit.lines.map(l=>[l.lineId,l]));
 if(shards.size!==296||byLine.size!==transit.lines.length||byLine.size!==sources.size)throw new Error('incomplete source index');
 for(const [id,source] of sources)if(byLine.get(id)?.pathDigest!==source.pathDigest)throw new Error('existing source path digest changed');
 return operations.map(op=>{
  const r=op.record,a=r?.appearance,rect=a?.rectangle;
  if(op.operation!=='add-visual'||r?.layer!=='visual'||a?.kind!=='B-static-crossing-review-overlay'||!rectangleValid(rect)||a.activationEligible!==false)throw new Error('not a candidate preview overlay');
  const districts=new Set(r.dependencies.map(d=>d.districtId));
  if(districts.size!==r.dependencies.length||r.dependencies.some(d=>shards.get(d.districtId)?.digest!==d.shardDigest))throw new Error('stale overlay dependency');
  const impacted=[],shardOnly=[],unknownPath=[],outside=[];
  for(const [id,l] of byLine){
   const src=sources.get(id),districtDependency=l.districtIds.some(d=>districts.has(d)),stopReview=l.stops.filter(s=>s.point&&pointDistance(s.point,rect)<=144).map(s=>({name:s.name,id:s.id,distanceUnits:pointDistance(s.point,rect)}));
   if(!src.path){unknownPath.push({lineId:id,knownNearStops:stopReview,reason:'original-source-path-missing'});continue}
   const road=src.source==='runtime-national-road-polyline',margin=road?(0.03+routeTiers.get(src.physicalId)*.008)*pixelsPerKm:trackSpacing/2+240;
   const direct=firstIntersection(src.path,rect,0),near=direct===null?firstIntersection(src.path,rect,margin):direct;
   if(near!==null||stopReview.length){
    impacted.push({lineId:id,physicalId:src.physicalId,sourcePathDigest:src.pathDigest,sourceSegmentIndex:near,
      relation:direct!==null?'source-polyline-crosses-shadow-rectangle':near!==null?'near-original-source-corridor':'original-stop-near-shadow',
      sourceScope:src.source,knownNearStops:stopReview,railContext:road?null:actualRailContext(world,src,rect),
      districtDependency,actualVehicleConflictVerified:false,requiresOriginalOwnerReview:true});
   }else if(districtDependency)shardOnly.push(id);
   else outside.push(id);
  }
  const body={overlayId:op.id,sourceId:r.sourceId,sourceGeometryDigest:r.geometry.sourceGeometryDigest,rectangle:rect,impacted,shardOnly,unknownPath,outsideSourceEvidenceCount:outside.length,
   // No existing route file, track alignment, geometry or station changes.
   physicalGeometryChanged:false,sourceOperationsChanged:false,activationEligible:false,formalArrival:false};
  return {...body,impactDigest:digest(body)};
 });
}
