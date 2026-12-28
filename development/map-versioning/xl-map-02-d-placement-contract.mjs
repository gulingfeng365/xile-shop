// Candidate placement review only. Original rights, geometry, road access,
// signature and publishing authorities must supply real evidence. The helper
// never writes and cannot allocate a construction site or activate a revision.
import {createHash} from 'node:crypto';
import {metre} from '../../site/city2d-grid.js';
import {verifyOriginalDoor} from './xl-map-02-d-plan-archive.mjs';
import {validateFloorGeometry} from './xl-map-02-d-floorplan.mjs';
const EPS=1e-7;
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const id=x=>typeof x==='string'&&x.length>0;
const rect=r=>Array.isArray(r)&&r.length===4&&r.every(Number.isFinite)&&r[2]>0&&r[3]>0;
const intersection=(a,b)=>Math.min(a[0]+a[2],b[0]+b[2])-Math.max(a[0],b[0])>EPS&&Math.min(a[1]+a[3],b[1]+b[3])-Math.max(a[1],b[1])>EPS;
const contains=(a,b)=>b[0]>=a[0]-EPS&&b[1]>=a[1]-EPS&&b[0]+b[2]<=a[0]+a[2]+EPS&&b[1]+b[3]<=a[1]+a[3]+EPS;
const coverage=(target,parcels)=>{
 const xs=[target[0],target[0]+target[2]],ys=[target[1],target[1]+target[3]];
 for(const p of parcels){
  for(const v of [p[0],p[0]+p[2]])if(v>xs[0]&&v<target[0]+target[2])xs.push(v);
  for(const v of [p[1],p[1]+p[3]])if(v>ys[0]&&v<target[1]+target[3])ys.push(v);
 }
 const xx=[...new Set(xs)].sort((a,b)=>a-b),yy=[...new Set(ys)].sort((a,b)=>a-b);
 for(let i=1;i<xx.length;i++)for(let j=1;j<yy.length;j++){
  const cell=[xx[i-1],yy[j-1],xx[i]-xx[i-1],yy[j]-yy[j-1]];
  if(!parcels.some(p=>contains(p,cell)))return false;
 }
 return true;
};
// Existing entrance remains on the same exterior wall. Candidate origin is
// derived from that wall and proposed layout, never from arbitrary coordinates.
export function deriveExpansionPlacement(map,record,plan,frame){
 if(!verifyOriginalDoor(map,record)||plan?.id!==record.id||plan.originalDoorId!==record.id||
    plan.scope!=='isolated-architectural-candidate-only'||plan.constructionEligible!==false||
    !plan.unplacedAlternative||plan.unplacedAlternative.placement!==null||plan.unplacedAlternative.rightsVerified!==false||
    !id(frame?.mapRevision)||!id(frame?.rightsRevision)||!id(frame?.roadRevision))return null;
 if(!eq(plan.existingEnvelope?.originalMarkerWorld,record.originalDoorWorld)||plan.existingEnvelope?.face!==record.originalFacing)return null;
 const a=plan.unplacedAlternative,f=a.levelPlans?.find(f=>f.level===1);
 if(!f||!a.levelPlans.every(validateFloorGeometry)||a.widthM!==f.widthM||a.depthM!==f.depthM)return null;
 const [x,y,w,h]=record.footprintRectWorld,p=record.originalDoorWorld,face=record.originalFacing,W=a.widthM*metre,H=a.depthM*metre,entry=f.entry.x*metre;
 const proposed=face==='N'?[p[0]-entry,y,W,H]:face==='S'?[p[0]-entry,y+h-H,W,H]:face==='W'?[x,p[1]-entry,H,W]:[x+w-H,p[1]-entry,H,W];
 const core={scope:'candidate-expansion-request-v1',buildingId:record.id,originalDoorId:record.id,districtId:record.district,
   face,originalMarkerWorld:p,originalRectWorld:record.footprintRectWorld,proposedRectWorld:proposed,
   candidateFloorDigest:hash(a.levelPlans),mapRevision:frame.mapRevision,rightsRevision:frame.rightsRevision,roadRevision:frame.roadRevision,
   originalEnvelopePreserved:contains(proposed,record.footprintRectWorld)};
 return pinExpansionRequest(core);
}
function validRequest(request){
 if(!request||request.scope!=='candidate-expansion-request-v1'||!id(request.buildingId)||request.originalDoorId!==request.buildingId||
   !id(request.districtId)||!id(request.mapRevision)||!id(request.rightsRevision)||!id(request.roadRevision)||!id(request.candidateFloorDigest)||
   !rect(request.proposedRectWorld)||!rect(request.originalRectWorld)||!Array.isArray(request.originalMarkerWorld)||
   request.originalMarkerWorld.length!==2||!request.originalMarkerWorld.every(Number.isFinite)||!['N','S','E','W'].includes(request.face))return false;
 const {requestDigest,...core}=request;
 if(hash(core)!==requestDigest||request.originalEnvelopePreserved!==contains(request.proposedRectWorld,request.originalRectWorld))return false;
 const a=request.originalRectWorld,b=request.proposedRectWorld,p=request.originalMarkerWorld;
 // Preserving the same external wall segment is mandatory for any caller,
 // including residential extensions with its own candidate shape.
 const sameWall=request.face==='N'?a[1]===b[1]&&p[0]>=b[0]&&p[0]<=b[0]+b[2]&&p[1]<=b[1]:
  request.face==='S'?a[1]+a[3]===b[1]+b[3]&&p[0]>=b[0]&&p[0]<=b[0]+b[2]&&p[1]>=b[1]+b[3]:
  request.face==='W'?a[0]===b[0]&&p[1]>=b[1]&&p[1]<=b[1]+b[3]&&p[0]<=b[0]:
  a[0]+a[2]===b[0]+b[2]&&p[1]>=b[1]&&p[1]<=b[1]+b[3]&&p[0]>=b[0]+b[2];
 return sameWall;
}
// Other layout owners (including residential) may pin their own measured
// candidate envelope and original geometry. This does not certify the source
// or the building; the injected owners must verify the exact request digest.
export function pinExpansionRequest({buildingId,originalDoorId,districtId,face,originalMarkerWorld,originalRectWorld,proposedRectWorld,candidateFloorDigest,mapRevision,rightsRevision,roadRevision}={}){
 if(!rect(originalRectWorld)||!rect(proposedRectWorld))return null;
 const core={scope:'candidate-expansion-request-v1',buildingId,originalDoorId,districtId,face,originalMarkerWorld,originalRectWorld,proposedRectWorld,
  candidateFloorDigest,mapRevision,rightsRevision,roadRevision,originalEnvelopePreserved:contains(proposedRectWorld,originalRectWorld)};
 const q={...core,requestDigest:hash(core)};
 return validRequest(q)?q:null;
}
const sameScope=(r,q)=>r?.requestDigest===q.requestDigest&&r.mapRevision===q.mapRevision&&r.rightsRevision===q.rightsRevision&&r.roadRevision===q.roadRevision;
const blocked=(reason,q)=>({scope:'candidate-expansion-review-v1',requestDigest:q?.requestDigest??null,status:'blocked',reason,placement:null,constructionEligible:false,formalWriteAuthorized:false});
export async function reviewExpansionPlacement(request,{readParcelRights,readRoadAndGeometry}={}){
 const q=request;
 if(!validRequest(q))return blocked('invalid-request',q);
 if(!q.originalEnvelopePreserved)return blocked('original-footprint-not-preserved',q);
 if(typeof readParcelRights!=='function'||typeof readRoadAndGeometry!=='function')return blocked('original-owner-readers-required',q);
 try{
  const rights=await readParcelRights(q),access=await readRoadAndGeometry(q);
  if(rights?.scope!=='candidate-parcel-rights-review-v1'||!sameScope(rights,q)||!Array.isArray(rights.parcels)||!rights.parcels.length)return blocked('rights-owner-unknown-or-stale',q);
  const ids=new Set(),rects=[];
  let preserveOriginal=false;
  for(const p of rights.parcels){
   if(!id(p?.lotId)||ids.has(p.lotId)||!rect(p.rectWorld)||p.candidateRightsCleared!==true||p.conflictingRights!==false||
      !['existing-preserve','approved-expansion'].includes(p.operation)||!id(p.receiptId))return blocked('parcel-rights-missing-or-conflicting',q);
   if(p.lotId===q.buildingId){
    if(p.operation!=='existing-preserve'||!contains(p.rectWorld,q.originalRectWorld))return blocked('original-lot-not-preserved',q);
    preserveOriginal=true;
   }else if(p.operation!=='approved-expansion')return blocked('neighbour-not-expansion-approved',q);
   ids.add(p.lotId);rects.push(p.rectWorld);
  }
  for(let i=0;i<rects.length;i++)for(let j=i+1;j<rects.length;j++)if(intersection(rects[i],rects[j]))return blocked('ambiguous-overlapping-rights-geometry',q);
  if(!preserveOriginal||!coverage(q.proposedRectWorld,rects))return blocked('approved-contiguous-envelope-incomplete',q);
  if(access?.scope!=='candidate-road-and-geometry-review-v1'||!sameScope(access,q)||access.originalDoorPreserved!==true||
     !eq(access.originalMarkerWorld,q.originalMarkerWorld)||access.connectedWalkAccess!==true||access.vehicleAndEmergencyAccess!==true||
     access.geometryCoverageComplete!==true||!Array.isArray(access.blockingRectsWorld)||access.blockingRectsWorld.some(r=>!rect(r)||intersection(r,q.proposedRectWorld))||
     !id(access.receiptId))return blocked('road-geometry-or-access-evidence-missing',q);
  const receipt={scope:'candidate-expansion-review-v1',requestDigest:q.requestDigest,status:'candidate-reviewed-only',
    placement:{proposedRectWorld:q.proposedRectWorld,originalDoorId:q.originalDoorId,parcelIds:[...ids].sort()},
    rightsReceiptIds:rights.parcels.map(p=>p.receiptId).sort(),roadReceiptId:access.receiptId,
    constructionEligible:false,formalWriteAuthorized:false};
  return {...receipt,reviewDigest:hash(receipt)};
 }catch{return blocked('original-owner-read-failed',q)}
}
// A persisted candidate is restored only by re-reading the same frame and
// evidence. A stale or changed receipt becomes blocked, never silently applied.
export async function resumeExpansionPlacement(request,previous,readers){
 const fresh=await reviewExpansionPlacement(request,readers);
 if(fresh.status!=='candidate-reviewed-only')return fresh;
 if(previous?.scope!=='candidate-expansion-review-v1'||previous.reviewDigest!==fresh.reviewDigest||
    !eq(previous,fresh))return blocked('previous-review-mismatch',request);
 return fresh;
}
