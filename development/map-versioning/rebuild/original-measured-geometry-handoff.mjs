// Typed construction handoff: geometry only, never a signed map, actor, or operational-rights owner.
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {openOriginalMeasuredFloorReview} from './original-measured-floor-review-resolver.mjs';
import {openVerifiedSchoolBoundaryContext,expectedSchoolSourcePin} from './school-campus-site-review.mjs';
import {fromFloor,toFloor,overlaps} from '../../../site/city2d-rebuild-block.js';
import {verifyLot,requireId,requirePin,expectRevision} from '../../../site/city2d-map-contract.js';
const digest=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const copy=x=>structuredClone(x);
const rect=r=>Array.isArray(r)&&r.length===4&&r.every(Number.isFinite)&&r[2]>0&&r[3]>0;
const point=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite);
const close=(a,b)=>Number.isFinite(a)&&Number.isFinite(b)&&Math.abs(a-b)<1e-7;
const same=(a,b)=>Array.isArray(a)&&Array.isArray(b)&&a.length===b.length&&a.every((x,i)=>close(x,b[i]));
const inside=(a,b)=>a[0]>=b[0]&&a[1]>=b[1]&&a[0]+a[2]<=b[0]+b[2]&&a[1]+a[3]<=b[1]+b[3];
const corners=([x,y,w,h])=>[[x,y],[x+w,y],[x,y+h],[x+w,y+h]];
const bounds=pts=>{const xs=pts.map(p=>p[0]),ys=pts.map(p=>p[1]),x=Math.min(...xs),y=Math.min(...ys);return [x,y,Math.max(...xs)-x,Math.max(...ys)-y];};
const translate=(p,o)=>[p[0]+o[0],p[1]+o[1]];
const worldRect=(lot,r)=>bounds(corners(r).map(p=>fromFloor(lot,p)));
const key=(d,id)=>JSON.stringify([d,id]);
export const measuredGeometrySchema='xl-map-measured-floor-handoff-v1';
const pending=()=>({sourceOnly:true,formalWriteAuthorized:false,mayActivate:false,actualSignedChildPin:null,actualPublisherCAS:null,actualRoomRights:null,actualOperationalCapacity:null});
function anchor(lot){
 verifyLot(lot);
 return {district:lot.district,buildingId:lot.id,settlementId:lot.settlementId,plotId:lot.plotId??null,originalSpecDigest:digest(lot.spec),facing:lot.facing,originalRect:copy(lot.rect),parcel:copy(lot.parcel),door:{id:lot.id,point:copy(lot.point),threshold:copy(lot.threshold),sidewalk:copy(lot.sidewalk),approach:copy(lot.approach)},parking:copy(lot.bays),levels:lot.spec.levels};
}
function pattern(f){
 return {level:f.level,originalLocalPhysicalParts:f.originalLocalPhysicalParts,oldLocalOffset:f.oldLocalOffset,outsideCollisionMasks:f.outsideCollisionMasks,originalPlan:f.originalPlan,prospectivePlan:f.prospectivePlan,physicalArea:f.physicalArea};
}
function resolveFloor(lot,f,p){
 assert.equal(f.level,p.level);assert.ok(point(p.oldLocalOffset)&&p.originalLocalPhysicalParts.every(rect));
 const old=p.originalLocalPhysicalParts[0];
 assert.deepEqual(old,[0,0,lot.spec.frontage,lot.spec.depth]);
 const parts=p.originalLocalPhysicalParts.map(r=>worldRect(lot,r));
 assert.equal(parts.length,f.worldPhysicalParts.length);assert.ok(parts.every((r,i)=>same(r,f.worldPhysicalParts[i])));
 assert.ok(same(parts[0],lot.rect));
 for(const r of parts.slice(1)){assert.ok(inside(r,lot.parcel)&&!overlaps(r,lot.approach)&&lot.bays.every(b=>!overlaps(r,b)));}
 const localEnvelope=bounds(p.originalLocalPhysicalParts.flatMap(corners));
 assert.deepEqual(p.oldLocalOffset,[-localEnvelope[0]||0,-localEnvelope[1]||0]);
 const worldEnvelope=bounds(parts.flatMap(corners));
 const proxy={...lot,rect:worldEnvelope};
 const toWorld=q=>fromFloor(lot,[q[0]-p.oldLocalOffset[0],q[1]-p.oldLocalOffset[1]]);
 const fromWorld=q=>translate(toFloor(lot,q),p.oldLocalOffset);
 // Reuse the original rotation, not a new coordinate system. Test every old room and fixture point.
 const points=[...corners(old),[lot.spec.frontage/2,lot.spec.depth],[lot.spec.frontage/2,lot.spec.depth+24],
   ...p.originalPlan.rooms.flatMap(r=>[...corners(r.rect),r.door,r.point]),...p.originalPlan.fixtures.flatMap(x=>corners(x.rect))];
 for(const original of points){const q=translate(original,p.oldLocalOffset),w=toWorld(q);assert.ok(same(w,fromFloor(proxy,q))&&same(fromWorld(w),q));}
 assert.ok(same(toWorld(translate([lot.spec.frontage/2,lot.spec.depth],p.oldLocalOffset)),lot.threshold));
 assert.ok(same(toWorld(translate([lot.spec.frontage/2,lot.spec.depth+24],p.oldLocalOffset)),lot.point));
 assert.equal(p.prospectivePlan.rooms.filter(r=>!p.originalPlan.rooms.some(q=>q.id===r.id)).every(r=>r.id.startsWith('draft-')),true);
 return {worldPhysicalParts:parts,worldEnvelope,localEnvelope,oldWorldPoints:points.length};
}
// Only the verified source mirror can generate this handoff. No arbitrary resolver or callback can mint rows.
export function prepareOriginalMeasuredGeometryHandoff({mapRoot,legacyBytes,explicitBytes,compositionBytes}){
 const review=openOriginalMeasuredFloorReview({legacyBytes,explicitBytes,compositionBytes});
 const ctx=openVerifiedSchoolBoundaryContext(mapRoot);expectRevision(ctx.artifact.pin,expectedSchoolSourcePin);
 const legacy=JSON.parse(legacyBytes),explicit=JSON.parse(explicitBytes);
 const selected=[...legacy.rows.map(r=>[r.district,r.id,r.specDigest]),...explicit.body.rows.map(r=>[r.district,r.id,r.originalSpecDigest])].sort((a,b)=>key(a[0],a[1]).localeCompare(key(b[0],b[1]),'en'));
 const patterns=new Map(),rows=new Map();let floorCount=0,oldWorldPoints=0;
 for(const [district,id,spec] of selected){
  const lot=ctx.districtFor(district).view.locate(id);assert.ok(lot&&lot.id===id&&lot.district===district);
  const a=anchor(lot);assert.equal(a.originalSpecDigest,spec);
  const k=key(district,id);assert.ok(!rows.has(k));
  const floorRefs=[];
  for(let level=1;level<=a.levels;level++){
   const f=review.reviewFloor({district,buildingId:id,level,originalSpecDigest:spec});
   assert.ok(f&&f.mayActivate===false&&f.separateAreaContribution===false);
   assert.deepEqual(f.oldDoor,a.door.point);assert.deepEqual(f.oldThreshold,a.door.threshold);
   assert.deepEqual(f.oldParcel,a.parcel);assert.deepEqual(f.oldParking,a.parking);
   const p=pattern(f),pd=digest(p),physical=resolveFloor(lot,f,p);
   const prior=patterns.get(pd);if(prior)assert.deepEqual(p,prior);else patterns.set(pd,p);
   floorRefs.push({level,patternDigest:pd,...physical});floorCount++;oldWorldPoints+=physical.oldWorldPoints;
  }
  rows.set(k,{anchor:a,floors:floorRefs});
 }
 assert.equal(rows.size,252);assert.equal(floorCount,4002);
 // The selected area is already accounted in #2747. No new registry or second additive area.
 const body={schema:measuredGeometrySchema,parentPin:copy(ctx.artifact.pin),sourceProofs:{legacy:reviewInputDigest(legacyBytes),explicit:reviewInputDigest(explicitBytes),composition:reviewInputDigest(compositionBytes)},buildings:[...rows.values()],patterns:[...patterns.entries()].map(([patternDigest,geometry])=>({patternDigest,geometry})),summary:{buildings:rows.size,floors:floorCount,uniqueFloorPatterns:patterns.size,oldWorldPoints,separateAreaContribution:false},...pending()};
 const handoffDigest=digest(body);
 assert.equal(handoffDigest,originalMeasuredHandoffDigest,'exact independently reviewed handoff bytes');
 return openMeasuredGeometryHandoff(body,{expectedParentPin:ctx.artifact.pin,expectedHandoffDigest:handoffDigest,mapRoot});
}
// Historical payload digest is pinned to the actual review output, not taken from
// the body. A future expansion uses a NEW reviewed source-proof version.
export const originalMeasuredHandoffDigest='2ef8195516c4abdec0a0746621e07ff6c8079ffa01ac8d2e8e39cf51974611c0';
// Consumer boundary: can read serialized handoff bytes without regenerating the
// 4002 candidates. Parent and digest are supplied by the independently verified
// prepare stage. This remains review-only even if a caller supplies a matching digest.
export function openMeasuredGeometryHandoff(payload,{expectedParentPin,expectedHandoffDigest,mapRoot}){
 requirePin(expectedParentPin);expectRevision(expectedSchoolSourcePin,expectedParentPin);
 assert.equal(expectedHandoffDigest,originalMeasuredHandoffDigest);
 const body=copy(payload);assert.equal(digest(body),expectedHandoffDigest);
 assert.equal(body.schema,measuredGeometrySchema);expectRevision(body.parentPin,expectedParentPin);
 assert.deepEqual(Object.fromEntries(Object.keys(pending()).map(k=>[k,body[k]])),pending());
 const rows=new Map(body.buildings.map(r=>[key(r.anchor.district,r.anchor.buildingId),r]));
 const patterns=new Map(body.patterns.map(r=>[r.patternDigest,r.geometry]));
 assert.equal(rows.size,252);assert.equal(rows.size,body.buildings.length);
 assert.equal(patterns.size,body.patterns.length);assert.equal(patterns.size,37);
 for(const [p,g] of patterns)assert.equal(digest(g),p);
 let n=0;for(const r of rows.values()){assert.equal(r.floors.length,r.anchor.levels);
  for(const [i,f] of r.floors.entries()){assert.equal(f.level,i+1);assert.ok(patterns.has(f.patternDigest));n++;}
 }
 assert.equal(n,4002);
 const byBuildingId=new Map();for(const r of rows.values()){const {buildingId,district}=r.anchor;assert.ok(!byBuildingId.has(buildingId));byBuildingId.set(buildingId,district);}
 // The optional original authenticated map is only needed to prove genuine
 // nonselected owner existence. No caller callback or ID-pattern can do so.
 const original=mapRoot===undefined?null:openVerifiedSchoolBoundaryContext(mapRoot);
 if(original)expectRevision(original.artifact.pin,body.parentPin);
 const scope=q=>{if(!q||q.handoffDigest!==expectedHandoffDigest)return false;try{requirePin(q.parentPin);expectRevision(body.parentPin,q.parentPin);requireId(q.district);requireId(q.buildingId);}catch{return false;}return true;};
 function classifyOwner(q){
  if(!scope(q))return 'invalid-scope';
  const district=byBuildingId.get(q.buildingId);
  if(district!==undefined)return district===q.district?'selected':'invalid-scope';
  if(!original)return 'unverified-owner';
  try{const lot=original.districtFor(q.district).view.locate(q.buildingId);
   if(!lot||lot.id!==q.buildingId||lot.district!==q.district||!verifyLot(lot)||digest(lot.spec)!==q.originalSpecDigest)return 'unverified-owner';
   return 'not-selected';
  }catch{return 'unverified-owner';}
 }
 return Object.freeze({handoffDigest:expectedHandoffDigest,manifest:()=>copy(body),classifyOwner,readFloor(q){
  if(!scope(q)||!Number.isSafeInteger(q.level)||q.level<1)return null;
  const r=rows.get(key(q.district,q.buildingId));if(!r||q.originalSpecDigest!==r.anchor.originalSpecDigest)return null;
  const f=r.floors[q.level-1];if(!f)return null;
  const geometry=patterns.get(f.patternDigest);
  // Only explicit parts are physical; worldEnvelope/localEnvelope are indexing/render frame, NOT area or collision rectangles.
  return copy({schema:measuredGeometrySchema,parentPin:body.parentPin,anchor:r.anchor,worldPhysicalParts:f.worldPhysicalParts,worldEnvelope:f.worldEnvelope,localEnvelope:f.localEnvelope,geometry,...pending()});
 }});
}

function reviewInputDigest(b){return createHash('sha256').update(b).digest('hex');}
