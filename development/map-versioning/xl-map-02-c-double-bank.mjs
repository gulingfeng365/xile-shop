// Compact alternate candidate from two already source-validated studio banks.
// Both banks are checked by the original independent-interior validator before
// reflection; common hallway is counted once, fixtures are never reduced.
import {blockCoords,metre} from '../../site/city2d-grid.js';
import {width,originY} from '../../site/city2d-region.js';
import {planIndependentUrbanFloor,validateIndependentGeometry,urbanInteriorDesignAuthority as I} from '../../site/city2d-urban-independent-interiors.js';
import {planVerifiedResidentialFloor,partitionCandidateRectangles,makeCandidatePart as part} from './xl-map-02-c-floor-layout.mjs';
import {reviewCandidateEnvelope} from './xl-map-02-c-placement.mjs';
import {planResidentialRetrofit} from './xl-map-02-c-retrofit.mjs';
const W=8,HALL=36,CORE_WIDTH=48+W;
const sum=xs=>xs.reduce((a,b)=>a+b,0);
const span=units=>sum(units.map(u=>u.width))+(units.length-1)*W;
function nativeBank(templates,keys,w){
 const depth=templates[0].height,h=depth+3*W+HALL,corridor=[W,depth+2*W,w-2*W,HALL],units=[];
 let x=W;
 for(let i=0;i<templates.length;i++){
  const layout=templates[i];if(layout.height!==depth)return null;
  const bounds=[x,W,layout.width,depth],door=[x+layout.entry[0],W+depth];
  units.push({homeId:keys[i],roomKey:keys[i],bounds,door,corridorDoor:[door[0],corridor[1]+HALL/2],portal:[door[0]-16,door[1],32,W],layout});
  x+=layout.width+W;
 }
 const p={width:w,depth:h,rotate:false,corridor,landing:[W+12,corridor[1]+HALL/2],units};
 return validateIndependentGeometry(p)?p:null;
}
// Use the existing source fixture shapes, shrink only the *candidate room
// envelope* down to the established minima, and ask the original geometry
// validator to re-prove bed/sanitary reachability. No stale reachability
// points are retained. A rotated bed is the identical physical dimensions.
const compactCache=new Map();
export function compactSourceRoom(source){
 const key=JSON.stringify([source.width,source.height,source.fixtures,source.entry]);
 if(compactCache.has(key))return compactCache.get(key);
 const bed=source.fixtures.find(x=>x.kind==='bed'),bath=source.fixtures.find(x=>x.kind==='private-sanitary-zone');
 if(!bed||!bath)return null;
 const dimensions=[];
 for(let w=94;w<=source.width;w++)for(let h=120;h<=source.height;h++)if(w*h>=20*metre*metre)dimensions.push([w,h]);
 dimensions.sort((a,b)=>a[0]*a[1]-b[0]*b[1]||a[1]-b[1]||a[0]-b[0]);
 const bx=bed.bounds[0],by=bed.bounds[1],bathBottomGap=source.height-bath.bounds[1]-bath.bounds[3],entryGap=source.width-source.entry[0];
 let found=null;
 for(const [w,h] of dimensions){
  for(const [bw,bh] of [bed.bounds.slice(2),[bed.bounds[3],bed.bounds[2]]]){
   const fixtures=[{...bed,bounds:[bx,by,bw,bh]},{...bath,bounds:[bath.bounds[0],h-bathBottomGap-bath.bounds[3],bath.bounds[2],bath.bounds[3]]}];
   // Preserve the original wall clearance and body separation gate; native
   // validator recomputes reachability from this entry and physical fixtures.
   if(by+bh+12>fixtures[1].bounds[1])continue;
   const candidate={width:w,height:h,entry:[Math.floor((w-entryGap)/4)*4,Math.floor((h-W)/4)*4],fixtures,floorAreaM2:w*h/(metre*metre),sanitaryFixturesOperational:false};
   if(candidate.entry[0]-16<W||candidate.entry[0]+16>w-W)continue;
   const bank=nativeBank([candidate,candidate],['isolated-probe-a','isolated-probe-b'],2*w+3*W);
   if(bank){found=candidate;break;}
  }
  if(found)break;
 }
 if(compactCache.size>1000)compactCache.clear();
 compactCache.set(key,found);return found;
}
export function proposeDoubleBankExpansion(source,oldKeys){
 if(!validateIndependentGeometry(source)||!Array.isArray(oldKeys)||oldKeys.length!==4||new Set(oldKeys).size!==4||source.units.length!==2||source.units.some((u,i)=>u.homeId!==oldKeys[i]))return [];
 const originalTemplates=source.units.map(u=>u.layout),compact=originalTemplates.map(compactSourceRoom);
 const strategies=[{kind:'unchanged-source-template',templates:originalTemplates}];
 if(compact.every(Boolean))strategies.push({kind:'compact-source-fixtures',templates:compact});
 const result=[];
 for(const strategy of strategies){
 const templates=strategy.templates,depth=templates[0].height;
 if(templates[1].height!==depth)continue;
 const actualWidths=[source.width,source.depth],w=Math.max(2*W+span(templates)+CORE_WIDTH,Math.min(...actualWidths)),d=2*depth+4*W+HALL;
 const a=nativeBank(templates,oldKeys.slice(0,2),w),b=nativeBank(templates,oldKeys.slice(2),w);
 if(!a||!b)continue;
 const mirrorPoint=p=>[p[0],d-p[1]],mirrorRect=r=>[r[0],d-r[1]-r[3],r[2],r[3]];
 const mirroredHall=mirrorRect(b.corridor);if(JSON.stringify(a.corridor)!==JSON.stringify(mirroredHall))continue;
 for(const rotate of [false,true]){
  const point=p=>rotate?[p[1],p[0]]:p,box=r=>rotate?[r[1],r[0],r[3],r[2]]:r;
  const hall=box(a.corridor),parts=[part('hall',hall)],overlays=[];
  for(const [bank,mirror] of [[a,false],[b,true]])for(const u of bank.units){
   const worldPoint=p=>point(mirror?mirrorPoint(p):p),worldRect=r=>box(mirror?mirrorRect(r):r);
   const index=oldKeys.indexOf(u.homeId)+1;
   parts.push(part('private-studio',worldRect(u.bounds),{homeId:u.homeId,index,door:worldPoint(u.door),hallDoor:worldPoint(u.corridorDoor)}));
   parts.push(part('door-portal',worldRect(u.portal),{index}));
   for(const item of u.layout.fixtures){const r=item.bounds;overlays.push(part(item.kind,worldRect([r[0]+u.bounds[0],r[1]+u.bounds[1],r[2],r[3]]),{roomIndex:index}));}
  }
  const compiled=partitionCandidateRectangles([0,0,rotate?d:w,rotate?w:d],parts,hall,source.access,overlays);
  if(!compiled||!compiled.core)continue;
  result.push({...compiled,kind:'compact-double-bank-candidate',strategy:strategy.kind,rotate,representedRoomKeys:oldKeys.slice(),unrepresentedRoomKeys:[],mappingComplete:true,mappedSleepingPlaces:oldKeys.length,
   bankSourceValidated:true,commonHallConnected:true,sourceTemplateDimensions:originalTemplates.map(t=>[t.width,t.height]),candidateTemplateDimensions:templates.map(t=>[t.width,t.height]),requiredRectangleIncreaseM2:compiled.sourceRectangleM2-source.width*source.depth/(metre*metre),
   sourceExteriorReference:source.exterior?.slice()??null,actualExterior:null,physicalMapVerified:false,landAndRoadReviewRequired:true,rightsVerified:false,mayActivate:false,actualUsableM2:null,
   verticalAccess:{sourceKind:source.access,landing:point(a.landing),coreCandidate:compiled.core,completeVerticalRouteVerified:false}});
 }
 }
 return result;
}
function sourceFor(map,review,floor){
 const m=/^road-(0|[1-9]\d*)$/.exec(review.door),n=m&&Number(m[1]);if(!Number.isSafeInteger(n))return null;
 const c=blockCoords(Math.floor(n/4));if(!c)return null;
 const tile=map.at(c.i*width+420,originY(c.j)+220),lot=tile?.lots?.find(l=>l.plotId===review.door);
 return lot?planIndependentUrbanFloor(map,tile,lot,floor,I):null;
}
export function compareDoubleBankPlacement(map,review,floor,options={}){
 const original=planVerifiedResidentialFloor(map,review,floor,options);
 if(!original.expansion)return null;
 const source=sourceFor(map,review,floor);if(!source)return null;
 const single=reviewCandidateEnvelope(map,review,floor,original.expansion,options);
 const alternatives=proposeDoubleBankExpansion(source,original.oldKeys).map(plan=>({plan,placement:reviewCandidateEnvelope(map,review,floor,plan,options)}));
 if(!alternatives.length||!single.candidateRect)return null;
 const groundArea=p=>p.candidateRect?p.candidateRect[2]*p.candidateRect[3]/(metre*metre):Infinity;
 const score=a=>[a.placement.geometryConflicts?1:0,a.placement.roadSamples??Infinity,a.placement.neighbors?.filter(n=>n.class==='existing-building-preserve').length??Infinity,groundArea(a.placement)];
 const cmp=(a,b)=>{const x=score(a),y=score(b);for(let i=0;i<x.length;i++)if(x[i]!==y[i])return x[i]-y[i];return 0};
 alternatives.sort(cmp);
 return {door:review.door,floor,original, single,alternatives,preferredForFurtherReview:alternatives[0],
  groundEnvelopeReductionM2:groundArea(single)-groundArea(alternatives[0].placement),
  sourceFloorRectangleReductionM2:original.expansion.sourceRectangleM2-alternatives[0].plan.sourceRectangleM2,actualLandRights:null,mayActivate:false};
}
export function surveyCompactDoubleBank(map,regions,records,options={}){
 const districts=new Map(regions.filter(r=>r.tier==='district').map(r=>[r.id,{district:r.id,buildings:0,examinedBudgetFloors:0,compared:0,smaller:0,larger:0,same:0,singleObservedConflict:0,doubleObservedConflict:0,reviewOnlyNoObservedConflict:0,roadSampleReduction:0,groundEnvelopeReductionM2:0,sourceFloorRectangleReductionM2:0,strictBoundary:0,crossBoundaryOrUnknown:0,actualRightsUnknown:0,compactPreferred:0}]));
 let witness=null;const seen=new Set(),noObservedConflictWitnesses=[];
 for(const {district,review} of records){
  if(seen.has(review.door))throw Error('duplicate source building');seen.add(review.door);
  const d=districts.get(district);if(!d)continue;d.buildings++;
  for(const f of planResidentialRetrofit(review,options).floors){
   if(f.status!=='area-budget-fits-needs-layout-and-access')continue;
   d.examinedBudgetFloors++;const c=compareDoubleBankPlacement(map,review,f.floor,options);if(!c)continue;
   const p=c.preferredForFurtherReview.placement;d.compared++;d.actualRightsUnknown++;if(c.preferredForFurtherReview.plan.strategy==='compact-source-fixtures')d.compactPreferred++;
   if(c.groundEnvelopeReductionM2>1e-8)d.smaller++;else if(c.groundEnvelopeReductionM2<-1e-8)d.larger++;else d.same++;
   d.groundEnvelopeReductionM2+=c.groundEnvelopeReductionM2;d.sourceFloorRectangleReductionM2+=c.sourceFloorRectangleReductionM2;
   d.singleObservedConflict+=Number(c.single.geometryConflicts);d.doubleObservedConflict+=Number(p.geometryConflicts);
   d.reviewOnlyNoObservedConflict+=Number(!p.geometryConflicts);
   if(!p.geometryConflicts&&noObservedConflictWitnesses.length<32)noObservedConflictWitnesses.push({door:c.door,floor:c.floor,oldKeys:p.oldKeys,originalDoorPoint:p.originalDoorPoint,sourceRect:p.sourceRect,candidateRect:p.candidateRect,candidateFloorDigest:p.candidateFloorDigest,
    geometryStatus:p.geometryStatus,originalDoorAccessVerified:p.originalDoorAccessVerified,originalRoadEdgeStatus:p.originalRoadEdge?.status??null,withinOriginalTileEnvelope:p.withinOriginalTileEnvelope,
    boundaryStatus:p.administrativeBoundary?.status??null,districts:p.dependencyDistrictIds,actualLandRights:null,mayActivate:false});
   d.roadSampleReduction+=c.single.roadSamples-p.roadSamples;
   if(p.administrativeBoundary?.strictContainmentVerified===true)d.strictBoundary++;else d.crossBoundaryOrUnknown++;
   witness??=c;
  }
 }
 return {districts:[...districts.values()],witness,noObservedConflictWitnesses,mayActivate:false,actualAvailable:null};
}

// Source-derived independent studio reference for an original floor which is
// too small to contain its four existing numbered units. The reference is
// validated by the original native geometry validator; it is NOT the old
// floor's actual interior, and old unit identities are never merged.
export function proposeDeficientFourAddressPlans(reference,oldKeys,{access='stairs',originalDoorPoint=null}={}){
 if(!Array.isArray(oldKeys)||oldKeys.length!==4||new Set(oldKeys).size!==4||!['stairs','elevator'].includes(access))return [];
 const compact=compactSourceRoom(reference);if(!compact)return [];
 const source=nativeBank([compact,compact],oldKeys.slice(0,2),2*compact.width+3*W);if(!source)return [];
 const base={...source,access,exterior:originalDoorPoint};
 const double=proposeDoubleBankExpansion(base,oldKeys).filter(p=>p.strategy==='compact-source-fixtures').map(p=>({...p,referenceGeometryOnly:true}));
 const w=2*W+span(Array(4).fill(compact))+CORE_WIDTH,bank=nativeBank(Array(4).fill(compact),oldKeys,w);
 const single=[];
 if(bank)for(const rotate of [false,true]){
  const point=p=>rotate?[p[1],p[0]]:p,box=r=>rotate?[r[1],r[0],r[3],r[2]]:r,hall=box(bank.corridor),parts=[part('hall',hall)],overlays=[];
  for(const [i,u] of bank.units.entries()){
   parts.push(part('private-studio',box(u.bounds),{homeId:u.homeId,index:i+1,door:point(u.door),hallDoor:point(u.corridorDoor)}),part('door-portal',box(u.portal),{index:i+1}));
   for(const item of u.layout.fixtures){const r=item.bounds;overlays.push(part(item.kind,box([r[0]+u.bounds[0],r[1]+u.bounds[1],r[2],r[3]]),{roomIndex:i+1}));}
  }
  const compiled=partitionCandidateRectangles([0,0,rotate?bank.depth:w,rotate?w:bank.depth],parts,hall,access,overlays);if(!compiled?.core)continue;
  single.push({...compiled,kind:'compact-single-bank-deficient-candidate',strategy:'compact-source-fixtures',rotate,representedRoomKeys:oldKeys.slice(),unrepresentedRoomKeys:[],mappingComplete:true,mappedSleepingPlaces:4,bankSourceValidated:true,commonHallConnected:true,candidateTemplateDimensions:Array(4).fill([compact.width,compact.height]),sourceExteriorReference:originalDoorPoint,actualExterior:null,physicalMapVerified:false,landAndRoadReviewRequired:true,referenceGeometryOnly:true,rightsVerified:false,mayActivate:false,actualUsableM2:null,
   verticalAccess:{sourceKind:access,landing:point(bank.landing),coreCandidate:compiled.core,completeVerticalRouteVerified:false}});
 }
 return single.concat(double);
}
