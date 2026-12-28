// Reversible, read-only physical envelope review. Existing map objects are
// never updated; the collision world is a temporary copy-on-read proxy.
import {createHash} from 'node:crypto';
import {pixelsPerKm} from '../../site/city2d-grid.js';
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
const pointBounds=r=>[[r[0],r[1]],[r[0]+r[2],r[1]],[r[0]+r[2],r[1]+r[3]],[r[0],r[1]+r[3]]];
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
  const geometry=q.candidateRect,boundary=locator.checkRectangle({rectangle:geometry,declaredDistricts:[q.districtId]}),sameTile=pointBounds(geometry).every(p=>world.at(...p)?.key===t.key),preserved=contains(geometry,q.originalRect),unchanged=eq(q.originalRect,geometry);
  const added=difference(geometry,q.originalRect),expansion=added.length>0;
  const localBoxes=added.map(g=>[g[0]-t.x,g[1]-t.y,g[2],g[3]]),shadowTile=!expansion?t:{...t,boxes:[...t.boxes,...localBoxes]};
  const shadow={...world,at:(x,y)=>{const tile=world.at(x,y);return tile?.key===t.key?shadowTile:tile}};
  const doorEvidence=[];
  for(const [id,stop] of Object.entries(t.stops??{})){
   const p=stop?.slice(0,2);if(!pt(p)||id!==q.id&&!inRect(p,geometry,200))continue;
   const before=localDoorAccess(world,t,id),after=localDoorAccess(shadow,shadowTile,id);
   let routeLost=false;
   if(before.path){let from=p;for(const to of before.path){const n=Math.max(1,Math.ceil(Math.hypot(to[0]-from[0],to[1]-from[1])));for(let k=0;k<=n;k++){const v=from.map((x,i)=>x+(to[i]-x)*k/n);if(!blocker('street',...v,world,true)&&blocker('street',...v,shadow,true))routeLost=true}from=to}}
   doorEvidence.push({id,point:p,before:before.status,after:after.status,originalPathDigest:before.path?digest([p,before.path]):null,shadowPathDigest:after.path?digest([p,after.path]):null,originalPathBlocked:routeLost,newDoorObstruction:!blocker('street',...p,world,true)&&!!blocker('street',...p,shadow,true)});
  }
  const neighbors=(t.lots??[]).filter(l=>l.plotId!==q.id&&l.use&&l.w>0&&l.footprint>0).map(l=>({id:l.plotId,rectangle:[t.x+l.u-l.w/2,t.y+l.v-l.footprint,l.w,l.footprint]})).filter(l=>intersects(l.rectangle,geometry)&&!intersects(l.rectangle,q.originalRect));
  let roadHits=0,waterHits=0,groundTests=0,footwayHits=0,vehicleTests=0,vehicleLost=0;const roadWitnesses=[],lostHullWitnesses=[];
  if(sameTile&&expansion){
   const [x,y,w,h]=geometry;for(let i=0;i<=Math.ceil(w/6);i++)for(let j=0;j<=Math.ceil(h/6);j++){
    const p=[x+w*i/Math.ceil(w/6),y+h*j/Math.ceil(h/6)];if(inRect(p,q.originalRect))continue;groundTests++;if(onRoad(t,...p)){roadHits++;if(roadWitnesses.length<32)roadWitnesses.push(p)}if(driveWater(t,...p))waterHits++;if(pedestrianRoadPlace(t,...p)==='zebra'||[['horizontal',p[0]-t.x,p[1]-t.y],['vertical',p[1]-t.y,p[0]-t.x]].some(([axis,a,b])=>[-1,1].some(side=>{const span=localFootwaySpan(t,axis,a,side);return span&&b>=span[0]&&b<=span[1]})))footwayHits++;
   }
   // Bounded original-road hull probes around candidate footprint. Unprobed
   // continuous swept traffic and junctions never receive clearance claims.
   for(let i=-1;i<=Math.ceil(w/24)+1;i++)for(let j=-1;j<=Math.ceil(h/24)+1;j++){
    const p=[x+i*24,y+j*24];if(world.at(...p)?.key!==t.key||!onRoad(t,...p))continue;
    for(const heading of [0,Math.PI/2])if(clearDriveHull(world,model,...p,heading)){vehicleTests++;if(!clearDriveHull(shadow,model,...p,heading)){vehicleLost++;if(lostHullWitnesses.length<32)lostHullWitnesses.push({point:p,heading,modelHalfSize:model})}}
   }
  }
  const lineEvidence=[];let unknownLinePaths=0;
  for(const l of lines){if(!l.points){unknownLinePaths++;continue}const dependency=l.districtIds.includes(q.districtId);const [x,y,w,h]=geometry,near=[x-240,y-240,w+480,h+480];let segment=null,direct=null;if(l.bounds&&intersects(near,l.bounds)){for(let i=1;i<l.points.length;i++){if(segment===null&&segmentHits(l.points[i-1],l.points[i],near))segment=i-1;if(added.some(r=>segmentHits(l.points[i-1],l.points[i],r))){direct=i-1;break}}}
   if(dependency||segment!==null||direct!==null)lineEvidence.push({lineId:l.lineId,pathDigest:l.pathDigest,relation:direct!==null?'source-segment-intersects-added-envelope':segment===null?'district-dependency-only':'within-10m-source-segment',segment:direct??segment,requiresReview:!unchanged,originalPathModified:false});
  }
  const physicalEvidence={tileKey:t.key,originalMarker:q.originalMarker,originalRect:q.originalRect,candidateRect:geometry,sameTile,boundaryStatus:boundary.status,strictDistrict:boundary.strictContainmentVerified,originalEnvelopePreserved:preserved,unchanged,addedRectangles:added,doorEvidence,neighbors,groundTests,roadHits,roadWitnesses,waterHits,footwayHits,vehicleTests,vehicleLost,lostHullWitnesses,lineEvidence,unknownLinePaths,fullRoadClearanceVerified:false,rightsVerified:false};
  const conflict=doorEvidence.some(d=>d.originalPathBlocked||d.newDoorObstruction)||neighbors.length||roadHits||waterHits||footwayHits||vehicleLost||lineEvidence.some(l=>!unchanged&&l.relation==='source-segment-intersects-added-envelope');
  const reason=!sameTile?'cross-tile-owner-unknown':!boundary.strictContainmentVerified?'cross-district-or-boundary-unknown':!preserved?'original-envelope-not-preserved':conflict?'observed-static-conflict':'land-rights-and-full-route-unverified';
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
