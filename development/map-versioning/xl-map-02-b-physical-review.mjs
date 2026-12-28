// Reversible, read-only physical envelope review. Existing map objects are
// never updated; the collision world is a temporary copy-on-read proxy.
import {createHash} from 'node:crypto';
import {pixelsPerKm} from '../../site/city2d-grid.js';
import {column,row,originY,width} from '../../site/city2d-region.js';
import {blocker} from '../../site/city2d-geometry.js';
import {onRoad,pedestrianRoadPlace,localFootwaySpan} from '../../site/city2d-streets.js';
import {clearDriveHull,driveWater} from '../../site/city2d-drive-ground.js';
import {transitSize} from '../../site/city2d-vehicles.js';
import {localDoorAccess} from './xl-map-02-b-access.mjs';
import {crossCitySourceCatalogue} from './xl-map-02-b-transit-dependencies.mjs';
const digest=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const rect=r=>Array.isArray(r)&&r.length===4&&r.every(Number.isFinite)&&r[2]>0&&r[3]>0;
const pt=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite);
const inRect=([x,y],[a,b,w,h],m=0)=>x>=a-m&&x<=a+w+m&&y>=b-m&&y<=b+h+m;
const contains=(a,b)=>inRect(b.slice(0,2),a)&&inRect([b[0]+b[2],b[1]+b[3]],a);
const intersects=(a,b)=>a[0]<b[0]+b[2]&&a[0]+a[2]>b[0]&&a[1]<b[1]+b[3]&&a[1]+a[3]>b[1];
const model=transitSize['公交'].slice(0,2).map(v=>v/2);
function segmentHits(a,b,r){let lo=0,hi=1;for(let k=0;k<2;k++){const d=b[k]-a[k],x=r[k],y=x+r[k+2];if(!d){if(a[k]<x||a[k]>y)return false;continue}const u=(x-a[k])/d,v=(y-a[k])/d;lo=Math.max(lo,Math.min(u,v));hi=Math.min(hi,Math.max(u,v));if(lo>hi)return false}return true;}
function difference(a,b){
 const xs=[a[0],a[0]+a[2],...([b[0],b[0]+b[2]].filter(x=>x>a[0]&&x<a[0]+a[2]))].sort((x,y)=>x-y),ys=[a[1],a[1]+a[3],...([b[1],b[1]+b[3]].filter(y=>y>a[1]&&y<a[1]+a[3]))].sort((x,y)=>x-y);const out=[];
 for(let i=1;i<xs.length;i++)for(let j=1;j<ys.length;j++){const q=[xs[i-1],ys[j-1],xs[i]-xs[i-1],ys[j]-ys[j-1]];if(q[2]>0&&q[3]>0&&!contains(b,q))out.push(q)}return out;
}
const area=r=>r[2]*r[3];
const overlapArea=(a,b)=>Math.max(0,Math.min(a[0]+a[2],b[0]+b[2])-Math.max(a[0],b[0]))*Math.max(0,Math.min(a[1]+a[3],b[1]+b[3])-Math.max(a[1],b[1]));
const boundsOf=rs=>{const x=Math.min(...rs.map(r=>r[0])),y=Math.min(...rs.map(r=>r[1]));return [x,y,Math.max(...rs.map(r=>r[0]+r[2]))-x,Math.max(...rs.map(r=>r[1]+r[3]))-y]};
const connected=rs=>{const visited=new Set([0]);for(let old=-1;old!==visited.size;){old=visited.size;for(const i of [...visited])for(let j=0;j<rs.length;j++){if(visited.has(j))continue;const a=rs[i],b=rs[j],dx=Math.min(a[0]+a[2],b[0]+b[2])-Math.max(a[0],b[0]),dy=Math.min(a[1]+a[3],b[1]+b[3])-Math.max(a[1],b[1]);if(dx===0&&dy>0||dy===0&&dx>0)visited.add(j)}}return visited.size===rs.length};
export function rectilinearPhysicalGeometry(original,marker,components){
 if(!rect(original)||!pt(marker)||!Array.isArray(components)||components.length<1||components.length>64||components.some((r,i)=>!rect(r)||area(r)>1e7||inRect(marker,r)||components.slice(0,i).some(q=>intersects(r,q)))||!connected(components)||Math.abs(components.reduce((n,r)=>n+overlapArea(r,original),0)-area(original))>1e-5)return null;
 const bounds=boundsOf(components);if(bounds[2]>2048||bounds[3]>2048)return null;
 return {bounds,components:components.map(r=>r.slice()),added:components.flatMap(r=>difference(r,original))};
}
// Original native ground predicates. No collision/vehicle/continuous-route
// or parcel rights inference may be made from a finite point observation.
export function originalRoadGroundAt(tile,p){
 if(!tile||!pt(p))return null;
 const road=!!onRoad(tile,...p),water=!!driveWater(tile,...p),place=pedestrianRoadPlace(tile,...p),footway=place==='zebra'||[['horizontal',p[0]-tile.x,p[1]-tile.y],['vertical',p[1]-tile.y,p[0]-tile.x]].some(([axis,a,b])=>[-1,1].some(side=>{const span=localFootwaySpan(tile,axis,a,side);return span&&b>=span[0]&&b<=span[1]}));
 return {road,water,place,footway};
}
const pointBounds=r=>[[r[0],r[1]],[r[0]+r[2],r[1]],[r[0]+r[2],r[1]+r[3]],[r[0],r[1]+r[3]]];
// A reusable isolated shadow: preserve original collision boxes, translate
// new world-space pieces into each actual neighboring tile frame only.
export function createOriginalPhysicalShadow(world,{originalTile,geometry,additions,includeAdjacent=false}){
 const tiles=new Map([[originalTile.key,originalTile]]);
 if(includeAdjacent){
  const [x,y,w,h]=geometry;
  for(let i=column(x-240);i<=column(x+w+240);i++)for(let j=row(y-240);j<=row(y+h+240);j++){const v=world.at(i*width+420,originY(j)+200);if(v?.key!==undefined)tiles.set(v.key,v)}
 }
 const shadowTiles=new Map([...tiles].map(([key,v])=>[key,!additions.length?v:{...v,boxes:[...v.boxes,...additions.map(g=>[g[0]-v.x,g[1]-v.y,g[2],g[3]])]}]));
 const shadow={...world,at:(x,y)=>{const tile=world.at(x,y);return shadowTiles.get(tile?.key)??tile}};
 return {tiles,shadowTiles,shadow};
}
export function createPhysicalEnvelopeReviewer(world,{index,locator,registry,registryPin,transit,verifyCandidate}={}){
 if(typeof verifyCandidate!=='function'||index?.shards?.length!==296||!locator?.checkRectangle||!registry?.readObject||!registry.summary(registryPin)||transit?.lines?.length!==199||index.pin?.sourceRevision!==transit.snapshot?.sourceRevision||index.pin.manifestDigest!==transit.snapshot.manifestDigest||registryPin.revision!==index.pin.sourceRevision||registryPin.manifestDigest!==index.pin.manifestDigest)throw Error('exact original A registry and B transit pins required');
 const shards=new Map(index.shards.map(s=>[s.districtId,s.digest])),sources=new Map(crossCitySourceCatalogue().lines.map(l=>[l.lineId,l]));
 if(shards.size!==296||new Set(transit.lines.map(l=>l.lineId)).size!==sources.size)throw Error('incomplete original source pins');
 const lines=transit.lines.map(l=>{const s=sources.get(l.lineId);if(!s||s.pathDigest!==l.pathDigest)throw Error('stale original source line pin');const p=s.path?.map(p=>p.map(v=>v*pixelsPerKm))??null;let bounds=null;if(p){let minX=Infinity,minY=Infinity,maxX=-Infinity,maxY=-Infinity;for(const [x,y] of p){minX=Math.min(minX,x);minY=Math.min(minY,y);maxX=Math.max(maxX,x);maxY=Math.max(maxY,y)}bounds=[minX,minY,maxX-minX,maxY-minY]};return {...l,points:p,bounds}});
 function verifyCandidatePin(q){try{return verifyCandidate(q)===true}catch{return false}}
 function review(q){
  const base={id:q?.id??null,districtId:q?.districtId??null,activationEligible:false,formalWriteAuthorized:false,actualRights:null,completeNavigationVerified:false,actualOperatingCapacity:null};
  const blocked=reason=>({...base,status:'blocked',reason,physicalEvidence:null});
  if(!q||q.layer!=='physical'||!['C-residential','D-nonresidential'].includes(q.owner)||!rect(q.originalRect)||!rect(q.candidateRect)||!pt(q.originalMarker)||!(/^[0-9a-f]{64}$/.test(q.candidateDigest??''))||q.sourceRevision!==index.pin.sourceRevision||q.shardDigest!==shards.get(q.districtId)||q.registryDigest!==registryPin.registryDigest)return blocked('invalid-or-stale-source-pin');
  const a=registry.readObject({...registryPin,kind:'building',id:q.id,expectedRecordDigest:q.buildingRecordDigest}),b=registry.readObject({...registryPin,kind:'public-entrance',id:q.id,expectedRecordDigest:q.entranceRecordDigest});
  if(!a||!b||a.status!=='source-record'||b.status!=='source-record'||!a.claims.some(c=>c.owner===q.owner)||!b.claims.some(c=>c.owner===q.owner)||!eq(a.geometry.coordinates,q.originalRect)||!eq(b.geometry.coordinates,q.originalMarker)||!a.districtIds.includes(q.districtId)||!b.districtIds.includes(q.districtId))return blocked('owner-source-unverified');
  if(!verifyCandidatePin(q))return blocked('candidate-owner-pin-unverified');
  const t=world.at(...q.originalMarker),lot=t?.lots?.find(l=>l.plotId===q.id),original=t?.stops?.[q.id];
  if(!lot||t.key!==q.tileKey||!eq(original?.slice(0,2),q.originalMarker)||!eq([t.x+lot.u-lot.w/2,t.y+lot.v-lot.footprint,lot.w,lot.footprint],q.originalRect))return blocked('original-map-geometry-unverified');
  const componentPlan=q.candidateComponents===undefined?null:rectilinearPhysicalGeometry(q.originalRect,q.originalMarker,q.candidateComponents);
  if(q.candidateComponents!==undefined&&(!componentPlan||!eq(componentPlan.bounds,q.candidateRect)))return blocked('invalid-rectilinear-components');
  const geometry=q.candidateRect,parts=componentPlan?.components??[geometry],checks=parts.map(r=>locator.checkRectangle({rectangle:r,declaredDistricts:[q.districtId]})),boundary=checks.length===1?checks[0]:{status:checks.every(c=>c.strictContainmentVerified)?'all-components-strict':'component-boundary-unverified',strictContainmentVerified:checks.every(c=>c.strictContainmentVerified)},sameTile=parts.every(r=>pointBounds(r).every(p=>world.at(...p)?.key===t.key)),preserved=componentPlan?true:contains(geometry,q.originalRect);
  const added=componentPlan?.added??difference(geometry,q.originalRect),expansion=added.length>0,unchanged=componentPlan?!expansion:eq(q.originalRect,geometry);
  const {tiles,shadowTiles,shadow}=createOriginalPhysicalShadow(world,{originalTile:t,geometry,additions:added,includeAdjacent:!!componentPlan});
  const doorEvidence=[];
  for(const v of tiles.values())for(const [id,stop] of Object.entries(v.stops??{})){
   const p=stop?.slice(0,2);if(!pt(p)||id!==q.id&&!inRect(p,geometry,200))continue;
   const before=localDoorAccess(world,v,id),after=localDoorAccess(shadow,shadowTiles.get(v.key),id);
   let routeLost=false;
   if(before.path){let from=p;for(const to of before.path){const n=Math.max(1,Math.ceil(Math.hypot(to[0]-from[0],to[1]-from[1])));for(let k=0;k<=n;k++){const v=from.map((x,i)=>x+(to[i]-x)*k/n);if(!blocker('street',...v,world,true)&&blocker('street',...v,shadow,true))routeLost=true}from=to}}
   doorEvidence.push({id,point:p,before:before.status,after:after.status,originalPathDigest:before.path?digest([p,before.path]):null,shadowPathDigest:after.path?digest([p,after.path]):null,originalPathBlocked:routeLost,newDoorObstruction:!blocker('street',...p,world,true)&&!!blocker('street',...p,shadow,true)});
  }
  const neighbors=[...tiles.values()].flatMap(v=>(v.lots??[]).filter(l=>l.plotId!==q.id&&l.use&&l.w>0&&l.footprint>0).map(l=>({id:l.plotId,rectangle:[v.x+l.u-l.w/2,v.y+l.v-l.footprint,l.w,l.footprint]}))).filter(l=>componentPlan?added.some(r=>intersects(l.rectangle,r)):intersects(l.rectangle,geometry)&&!intersects(l.rectangle,q.originalRect));
  const collisionBoxes=componentPlan?[...tiles.values()].flatMap(v=>(v.boxes??[]).map(b=>[v.x+b[0],v.y+b[1],b[2],b[3]])).filter(b=>added.some(r=>intersects(r,b))):[];
  let roadHits=0,waterHits=0,groundTests=0,footwayHits=0,vehicleTests=0,vehicleLost=0;const roadWitnesses=[],lostHullWitnesses=[],footwayWitnesses=[],conflictedComponentPieces=new Map();
  let unknownGroundTests=0;const sampledTileKeys=new Set(),groundWitnesses=[];
  if((sameTile||componentPlan)&&expansion){
   for(const [x,y,w,h] of componentPlan?added:[geometry])for(let i=0;i<=Math.ceil(w/6);i++)for(let j=0;j<=Math.ceil(h/6);j++){
    const p=[x+w*i/Math.ceil(w/6),y+h*j/Math.ceil(h/6)],piece=[x,y,w,h];if(inRect(p,q.originalRect))continue;const v=componentPlan?world.at(...p):t;
    if(!v||!tiles.has(v.key)){unknownGroundTests++;if(componentPlan&&groundWitnesses.length<20000)groundWitnesses.push({point:p,tileKey:v?.key??null,addedPiece:piece,road:null,water:null,footway:null});continue}
    sampledTileKeys.add(v.key);groundTests++;const {road,water,place,footway}=originalRoadGroundAt(v,p);
    if(road){roadHits++;if(roadWitnesses.length<32)roadWitnesses.push(p)}if(water)waterHits++;if(componentPlan&&groundWitnesses.length<20000)groundWitnesses.push({point:p,tileKey:v.key,addedPiece:piece,road,water,footway});
    if(footway){footwayHits++;if(componentPlan){conflictedComponentPieces.set(JSON.stringify(piece),piece);if(footwayWitnesses.length<20000)footwayWitnesses.push({point:p,tileKey:v.key,addedPiece:piece,place:place??'original-local-footway-span'});}}
   }
   // Bounded original-road hull probes around candidate footprint. Unprobed
   // continuous swept traffic and junctions never receive clearance claims.
   const [x,y,w,h]=geometry;for(let i=-1;i<=Math.ceil(w/24)+1;i++)for(let j=-1;j<=Math.ceil(h/24)+1;j++){
    const p=[x+i*24,y+j*24];const v=world.at(...p);if(!v||(componentPlan?!tiles.has(v.key):v.key!==t.key)||!onRoad(v,...p))continue;
    for(const heading of [0,Math.PI/2])if(clearDriveHull(world,model,...p,heading)){vehicleTests++;if(!clearDriveHull(shadow,model,...p,heading)){vehicleLost++;if(lostHullWitnesses.length<32)lostHullWitnesses.push({point:p,heading,modelHalfSize:model})}}
   }
  }
  const lineEvidence=[];let unknownLinePaths=0;
  for(const l of lines){if(!l.points){unknownLinePaths++;continue}const dependency=l.districtIds.includes(q.districtId);const [x,y,w,h]=geometry,near=[x-240,y-240,w+480,h+480];let segment=null,direct=null;if(l.bounds&&intersects(near,l.bounds)){for(let i=1;i<l.points.length;i++){if(segment===null&&segmentHits(l.points[i-1],l.points[i],near))segment=i-1;if(added.some(r=>segmentHits(l.points[i-1],l.points[i],r))){direct=i-1;break}}}
   if(dependency||segment!==null||direct!==null)lineEvidence.push({lineId:l.lineId,pathDigest:l.pathDigest,relation:direct!==null?'source-segment-intersects-added-envelope':segment===null?'district-dependency-only':'within-10m-source-segment',segment:direct??segment,requiresReview:!unchanged,originalPathModified:false});
  }
  const physicalEvidence={tileKey:t.key,originalMarker:q.originalMarker,originalRect:q.originalRect,candidateRect:geometry,...(componentPlan?{candidateComponents:componentPlan.components,boundsForProximityOnly:true,collisionBoxes,sampledTileKeys:[...sampledTileKeys],unknownGroundTests,groundWitnesses,allGroundSamplesRecorded:groundWitnesses.length===groundTests+unknownGroundTests,footwayWitnesses,conflictedComponentPieces:[...conflictedComponentPieces.values()]}:{}),sameTile,boundaryStatus:boundary.status,strictDistrict:boundary.strictContainmentVerified,originalEnvelopePreserved:preserved,unchanged,addedRectangles:added,doorEvidence,neighbors,groundTests,roadHits,roadWitnesses,waterHits,footwayHits,vehicleTests,vehicleLost,lostHullWitnesses,lineEvidence,unknownLinePaths,fullRoadClearanceVerified:false,rightsVerified:false};
  const conflict=doorEvidence.some(d=>d.originalPathBlocked||d.newDoorObstruction)||neighbors.length||collisionBoxes.length||roadHits||waterHits||footwayHits||vehicleLost||lineEvidence.some(l=>!unchanged&&l.relation==='source-segment-intersects-added-envelope');
  const reason=componentPlan&&conflict?'observed-static-conflict':!sameTile?'cross-tile-owner-unknown':!boundary.strictContainmentVerified?'cross-district-or-boundary-unknown':!preserved?'original-envelope-not-preserved':conflict?'observed-static-conflict':'land-rights-and-full-route-unverified';
  const result={...base,status:'blocked',reason,physicalEvidence,sourcePin:{sourceRevision:q.sourceRevision,shardDigest:q.shardDigest,registryDigest:q.registryDigest,buildingRecordDigest:q.buildingRecordDigest,entranceRecordDigest:q.entranceRecordDigest,candidateDigest:q.candidateDigest}};
  return {...result,reviewDigest:digest(result)};
 }
 return Object.freeze({review,verifyCandidatePin});
}

// A complete national status directory is not complete physical coverage.
export function summarizePhysicalDistrictReviews(index,reviews){
 if(index?.shards?.length!==296||!Array.isArray(reviews))throw Error('complete district index required');
 const groups=new Map(index.shards.map(s=>[s.districtId,[]]));
 for(const r of reviews){if(!groups.has(r?.districtId)||r.activationEligible!==false||r.formalWriteAuthorized!==false)throw Error('unrecognized review');groups.get(r.districtId).push(r)}
 return [...groups].map(([districtId,rows])=>({districtId,status:rows.length?'candidate-samples-reviewed-only':'no-candidate-sample-unknown',sampleCount:rows.length,
  samples:rows.map(r=>({id:r.id,reviewDigest:r.reviewDigest??null,reason:r.reason,originalDoorPaths:r.physicalEvidence?.doorEvidence??null,originalLineDependencies:r.physicalEvidence?.lineEvidence??null,unknownLinePaths:r.physicalEvidence?.unknownLinePaths??null,originalPathModified:false})),
  fullDistrictPhysicalCoverage:false,formalWriteAuthorized:false,activationEligible:false}));
}
