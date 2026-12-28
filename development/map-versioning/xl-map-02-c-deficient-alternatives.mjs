// Distinct old-address preservation strategies: asymmetrical facade-aligned
// rectangle or a required-space rectilinear envelope. Both retain old source
// footprint and door, never move occupants or authorize new land.
import {createHash} from 'node:crypto';
import {blockCoords,metre} from '../../site/city2d-grid.js';
import {width,originY} from '../../site/city2d-region.js';
import {planResidentialRetrofit} from './xl-map-02-c-retrofit.mjs';
import {prepareDeficientFloorPlans} from './xl-map-02-c-deficient-retrofit.mjs';
import {anchorExpansionEnvelope,inspectCandidateNeighborGeometry,sampleCandidateAddedRectangle,projectCandidateFloorWorld,reviewCandidateEnvelope,createCandidateEnvelopeReviewMemo} from './xl-map-02-c-placement.mjs';
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex'),eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b),area=r=>r[2]*r[3]/(metre*metre);
const point=(p,r)=>p[0]>=r[0]&&p[0]<=r[0]+r[2]&&p[1]>=r[1]&&p[1]<=r[1]+r[3],inside=(a,b)=>point(a,b)&&point([a[0]+a[2],a[1]+a[3]],b),overlap=(a,b)=>a[0]<b[0]+b[2]&&a[0]+a[2]>b[0]&&a[1]<b[1]+b[3]&&a[1]+a[3]>b[1];
const auth={candidateOnly:true,actualLandRights:null,actualAvailable:null,actualOccupants:null,mayActivate:false,mayEnter:false,formalWriteAuthorized:false};
function locate(map,door){const n=/^road-\d+$/.test(door??'')&&Number(door.slice(5));if(!Number.isSafeInteger(n))return null;const c=blockCoords(Math.floor(n/4));if(!c)return null;const t=map.at(c.i*width+420,originY(c.j)+220),lot=t.lots.find(l=>l.plotId===door);return lot?{t,lot}:null;}
const ground=(t,l)=>[t.x+l.u-l.w/2,t.y+l.v-l.footprint,l.w,l.footprint];
function uniqueRows(rows,key){return [...new Map(rows.map(x=>[key(x),x])).values()];}
function screen(map,t,lot,rectangles,door){
 const evidence=rectangles.map(r=>inspectCandidateNeighborGeometry(map,t,lot,r)),neighbors=uniqueRows(evidence.flatMap(x=>x.neighbors),x=>x.door),collisionBoxes=uniqueRows(evidence.flatMap(x=>x.collisionBoxes),x=>JSON.stringify([x.tileKey,x.geometry]));
 const preserved=neighbors.filter(x=>x.class!=='unbuilt-template-rights-unknown'),doorCovered=rectangles.some(r=>point(door,r));
 return {neighborCount:preserved.length,collisionBoxCount:collisionBoxes.length,neighborIds:preserved.map(x=>x.door).sort(),doorCovered,neighborClear:preserved.length===0&&collisionBoxes.length===0&&!doorCovered};
}
export function connectedRectilinearComponents(rectangles){
 if(!Array.isArray(rectangles)||!rectangles.length)return false;const seen=new Set([0]),q=[0];
 const touch=(a,b)=>{const dx=Math.min(a[0]+a[2],b[0]+b[2])-Math.max(a[0],b[0]),dy=Math.min(a[1]+a[3],b[1]+b[3])-Math.max(a[1],b[1]);return dx>=-1e-7&&dy>=-1e-7&&(dx>1e-7||dy>1e-7);};
 for(let j=0;j<q.length;j++)for(let i=0;i<rectangles.length;i++)if(!seen.has(i)&&touch(rectangles[q[j]],rectangles[i])){seen.add(i);q.push(i);}return seen.size===rectangles.length;
}
function intersect(a,b){const x=Math.max(a[0],b[0]),y=Math.max(a[1],b[1]),r=Math.min(a[0]+a[2],b[0]+b[2])-x,h=Math.min(a[1]+a[3],b[1]+b[3])-y;return r>0&&h>0?[x,y,r,h]:null;}
// Exact rectilinear union by edge partition, row merge, then vertical merge.
// Every retained point is in the old source footprint or the padded
// required candidate parts. Areas are counted once, not bbox approximations.
export function requiredSpaceRectilinearUnion(sourceRect,envelope,plan,worldFloor,{wallReserve=8}={}){
 if(!inside(sourceRect,envelope)||!Number.isFinite(wallReserve)||wallReserve<8||wallReserve>24)return null;
 const retained=[sourceRect],required=plan.parts.filter(p=>p.kind!=='unclassified-wall-or-space');
 for(const p of required){const r=[worldFloor.origin[0]+p.rect[0]-wallReserve,worldFloor.origin[1]+p.rect[1]-wallReserve,p.rect[2]+2*wallReserve,p.rect[3]+2*wallReserve],v=intersect(r,envelope);if(!v)return null;retained.push(v);}
 const xs=[...new Set(retained.flatMap(r=>[r[0],r[0]+r[2]]))].sort((a,b)=>a-b),ys=[...new Set(retained.flatMap(r=>[r[1],r[1]+r[3]]))].sort((a,b)=>a-b),rows=[];
 if(xs.length*ys.length>12000)return null;
 for(let j=0;j<ys.length-1;j++){let run=null;for(let i=0;i<xs.length-1;i++){const r=[xs[i],ys[j],xs[i+1]-xs[i],ys[j+1]-ys[j]];if(retained.some(q=>inside(r,q))){if(run)run[2]+=r[2];else run=r;}else if(run){rows.push(run);run=null;}}if(run)rows.push(run);}
 const merged=[];for(const r of rows){const q=merged.find(q=>q[0]===r[0]&&q[2]===r[2]&&q[1]+q[3]===r[1]);if(q)q[3]+=r[3];else merged.push(r.slice());}
 if(merged.some((r,i)=>!inside(r,envelope)||merged.slice(0,i).some(q=>overlap(q,r)))||!connectedRectilinearComponents(merged))return null;
 // Confirm exact coverage of every retained rectangle, not just vertices.
 for(const r of retained){const covered=merged.reduce((n,q)=>{const v=intersect(r,q);return n+(v?area(v):0);},0);if(Math.abs(covered-area(r))>1e-6)return null;}
 return {rectangles:merged,unionM2:merged.reduce((n,r)=>n+area(r),0),bboxM2:area(envelope),wallReserve,connectedComponentsVerified:true,requiredSpacesRetained:true,sourceFootprintRetained:true,actualStructuralVerified:null,...auth};
}
const key=p=>JSON.stringify([p.kind,p.rotate,p.width,p.depth,p.core?.rect,p.elevatorReserve??null]);
const cheapScore=a=>[a.screen.doorCovered?1:0,a.screen.neighborCount+a.screen.collisionBoxCount,a.union?.unionM2??area(a.envelope),Math.abs(a.balance-.5)];
const cmp=(a,b)=>{const x=cheapScore(a),y=cheapScore(b);for(let i=0;i<x.length;i++)if(x[i]!==y[i])return x[i]-y[i];return key(a.plan).localeCompare(key(b.plan));};
function fullRect(map,review,floor,c,options){const p=reviewCandidateEnvelope(map,review,floor,c.plan,{...options,lateralBalance:c.balance});if(!p.candidateRect)return null;
 return {strategy:'asymmetric-facade-rectangle',variant:key(c.plan),balance:c.balance,envelope:c.envelope,screen:c.screen,observedConflict:p.geometryConflicts,roadSamples:p.roadSamples,sidewalkSamples:p.sidewalkSamples,waterSamples:p.nonDrySamples,unknownGroundSamples:p.unknownGroundSamples,strictBoundary:p.administrativeBoundary?.strictContainmentVerified??null,originalRoadEdge:p.originalRoadEdge?.status??null,dependencyDistrictIds:p.dependencyDistrictIds,placement:p,actualTopologyVerified:null,...auth};}
function fullUnion(map,t,lot,c,district,options,road){
 const totals={roadSamples:0,sidewalkSamples:0,nonDrySamples:0,unknownGroundSamples:0,testedSamples:0},districts=new Set([district]);
 let strict=true;
 for(const r of c.union.rectangles){const s=sampleCandidateAddedRectangle(map,t,lot,r,options);for(const k of Object.keys(totals))totals[k]+=s[k];for(const d of s.dependencyDistrictIds)districts.add(d);
  if(typeof options.boundaryLocator?.checkRectangle!=='function'||options.boundaryLocator.checkRectangle({rectangle:r,declaredDistricts:[district]}).strictContainmentVerified!==true)strict=false;
 }
 const observed=!c.screen.neighborClear||totals.roadSamples>0||totals.sidewalkSamples>0||totals.nonDrySamples>0;
 return {strategy:'required-space-rectilinear-union',variant:key(c.plan),balance:c.balance,envelope:c.envelope,union:c.union,screen:c.screen,observedConflict:observed,roadSamples:totals.roadSamples,sidewalkSamples:totals.sidewalkSamples,waterSamples:totals.nonDrySamples,unknownGroundSamples:totals.unknownGroundSamples,strictBoundary:strict,originalRoadEdge:road?.status??null,dependencyDistrictIds:[...districts].filter(Boolean).sort(),sampleCount:totals.testedSamples,ownerReviewBlockedReason:'multi-component-topology-and-land-owner-review-required',actualTopologyVerified:null,...auth};
}
function applyCurrentRoadScreen(map,source,door,c,options){
 if(typeof options.currentRoadScreen!=='function')return c;
 const r=options.currentRoadScreen(map,{originalRect:source,originalMarker:door,components:c.union?.rectangles??[c.envelope],maxSamples:options.currentRoadMaxSamples??20000});
 const counts=['tested','unknown','road','water','footway'],verified=r?.scope==='finite-original-component-road-ground-screen-v1'&&counts.every(k=>Number.isSafeInteger(r[k])&&r[k]>=0)&&r.road<=r.tested&&r.water<=r.tested&&r.footway<=r.tested&&typeof r.limited==='boolean'&&Array.isArray(r.sampledTileKeys)&&r.candidateOnly===true&&r.formalWriteAuthorized===false&&r.activationEligible===false&&r.fullRoadClearanceVerified===false&&r.vehicleClearanceVerified===false&&r.completeWalkVerified===false;
 const observed=verified&&r.road+r.water+r.footway>0;
 const current={scope:'current-independent-finite-ground-observation-v1',ownerCommit:options.currentRoadOwnerCommit??null,verified:!!verified,observedConflict:!!observed,unknown:!verified||r.unknown>0||r.limited||r.tested===0,groundTests:verified?r.tested:null,roadHits:verified?r.road:null,waterHits:verified?r.water:null,footwayHits:verified?r.footway:null,sampledTileKeys:verified?r.sampledTileKeys:[],firstWitnesses:verified?r.witnesses??{}:{},actualRoadClearance:null,actualVehicleEmergency:null};
 let hull=null;
 if(typeof options.currentHullScreen==='function'&&!c.observedConflict&&!observed&&!current.unknown){
  const h=options.currentHullScreen(map,{buildingId:options.currentBuildingId,originalRect:source,originalMarker:door,components:c.union?.rectangles??[c.envelope],includePoses:false}),valid=h&&h.activationEligible===false&&['validOriginalPoseCount','paintedPoseTests','lostPhysicalCount','lostHypotheticalMarginCount'].every(k=>Number.isSafeInteger(h[k])&&h[k]>=0)&&h.lostPhysicalCount<=h.validOriginalPoseCount&&h.lostHypotheticalMarginCount<=h.validOriginalPoseCount&&h.validOriginalPoseCount<=h.paintedPoseTests;
  hull={scope:'current-independent-static-bus-hull-prefilter-v1',ownerCommit:options.currentHullOwnerCommit,verified:!!valid,unknown:!valid||h.validOriginalPoseCount===0,physicalConflict:valid&&h.lostPhysicalCount>0,hypotheticalMarginConflict:valid&&h.lostHypotheticalMarginCount>0,validOriginalPoseCount:valid?h.validOriginalPoseCount:null,paintedPoseTests:valid?h.paintedPoseTests:null,lostPhysicalCount:valid?h.lostPhysicalCount:null,lostHypotheticalMarginCount:valid?h.lostHypotheticalMarginCount:null,firstPhysicalWitness:valid?h.firstPhysicalWitness??null:null,firstMarginWitness:valid?h.firstMarginWitness??null:null,actualTrafficOperation:null,actualEmergencyVehicleAccess:null};
 }
 return {...c,localObservedConflict:c.observedConflict,currentRoadObservation:current,...(hull?{currentHullObservation:hull}:{}),observedConflict:c.observedConflict||!!observed||!!hull?.physicalConflict||!!hull?.hypotheticalMarginConflict};
}
function rankCurrent(a,b){const score=c=>[c.observedConflict?1:0,c.currentRoadObservation?.unknown||c.currentHullObservation?.unknown?1:0,c.strictBoundary===true?0:1,c.screen.doorCovered?1:0,c.screen.neighborCount+c.screen.collisionBoxCount,c.currentRoadObservation?.roadHits??Infinity,c.currentRoadObservation?.waterHits??Infinity,c.currentRoadObservation?.footwayHits??Infinity,c.currentHullObservation?.lostPhysicalCount??0,c.currentHullObservation?.lostHypotheticalMarginCount??0,c.sidewalkSamples??Infinity,c.union?.unionM2??area(c.envelope)];const x=score(a),y=score(b);for(let i=0;i<x.length;i++){if(x[i]!==y[i])return x[i]-y[i];}return 0;}
function rankFull(a,b){const x=[a.observedConflict?1:0,a.strictBoundary===true?0:1,a.screen.neighborCount+a.screen.collisionBoxCount,a.roadSamples??Infinity,a.union?.unionM2??area(a.envelope)],y=[b.observedConflict?1:0,b.strictBoundary===true?0:1,b.screen.neighborCount+b.screen.collisionBoxCount,b.roadSamples??Infinity,b.union?.unionM2??area(b.envelope)];for(let i=0;i<x.length;i++)if(x[i]!==y[i])return x[i]-y[i];return 0;}
export function reviewDeficientAlternativeBuilding(map,review,library,options={}){
 const deficient=planResidentialRetrofit(review).floors.filter(f=>f.status==='expand-same-floor-or-review-authoritative-remap');if(!deficient.length)return null;
 const q=locate(map,review.door),first=prepareDeficientFloorPlans(map,review,deficient[0].floor,library);
 if(!q||!first?.plans?.length)return {door:review.door,sourceDeficientFloors:deficient.length,status:'no-source-alternative',mappingVerified:false,...auth};
 const {t,lot}=q,source=ground(t,lot),door=t.stops[review.door]?.slice(0,2);if(!door?.every(Number.isFinite))return {door:review.door,sourceDeficientFloors:deficient.length,status:'source-door-unverified',mappingVerified:false,...auth};
 const current=typeof options.currentRoadScreen==='function';if(current&&(typeof options.currentRoadOwnerCommit!=='string'||!/^[0-9a-f]{40}$/.test(options.currentRoadOwnerCommit)||!Number.isSafeInteger(options.currentRoadSearchLimit)||options.currentRoadSearchLimit<1||options.currentRoadSearchLimit>64))throw Error('exact current road owner/search limit required');
 if(typeof options.currentHullScreen==='function'&&(!current||typeof options.currentHullOwnerCommit!=='string'||!/^[0-9a-f]{40}$/.test(options.currentHullOwnerCommit)))throw Error('exact current hull owner pin required');
 options={...options,currentBuildingId:review.door};const all=[],seen=new Set();
 for(const plan of first.plans)for(const balance of [0,.25,.5,.75,1]){const env=anchorExpansionEnvelope(source,lot.facing,plan.width,plan.depth,balance),sig=JSON.stringify([key(plan),env]);if(!env||seen.has(sig))continue;seen.add(sig);all.push({plan,balance,envelope:env,screen:screen(map,t,lot,[env],door)});}
 all.sort(cmp);const rectangularClear=all.filter(a=>a.screen.neighborClear),rectShort=(current?all:rectangularClear.length?rectangularClear:all).slice(0,current?options.currentRoadSearchLimit:rectangularClear.length?3:1),memo=createCandidateEnvelopeReviewMemo(map),rectReviewed=rectShort.map(c=>fullRect(map,review,deficient[0].floor,c,{...options,envelopeMemo:memo})).filter(Boolean).map(c=>applyCurrentRoadScreen(map,source,door,c,options)).sort(current?rankCurrent:rankFull);
 // Try up to four best exact neighbor-screened rectangles as alternative
 // component unions. No claim that all possible orthogonal shapes were tried.
 const unions=[];
 for(const a of all.slice(0,current?options.currentRoadSearchLimit:4)){const world=projectCandidateFloorWorld(a.plan,a.envelope,lot.facing),u=requiredSpaceRectilinearUnion(source,a.envelope,a.plan,world);if(!u||u.unionM2>=u.bboxM2-1e-6)continue;
  unions.push({...a,union:u,screen:screen(map,t,lot,u.rectangles,door)});}
 unions.sort(cmp);const unionClear=unions.filter(a=>a.screen.neighborClear),unionShort=(current?unions:unionClear.length?unionClear:unions).slice(0,current?options.currentRoadSearchLimit:unionClear.length?2:1);
 const district=rectReviewed[0]?.placement.originalDistrict??null,road=rectReviewed[0]?.placement.originalRoadEdge??null,unionReviewed=unionShort.map(a=>applyCurrentRoadScreen(map,source,door,fullUnion(map,t,lot,a,district,options,road),options)).sort(current?rankCurrent:rankFull);
 const bestRect=rectReviewed[0]??null,bestUnion=unionReviewed[0]??null,choices=[...rectReviewed,...unionReviewed].sort(current?rankCurrent:rankFull),chosen=choices[0];
 if(!chosen)return {door:review.door,sourceDeficientFloors:deficient.length,status:'no-reviewed-alternative',rectanglesScreened:all.length,unionsScreened:unions.length,mappingVerified:false,...auth};
 const mappings=[];let alignedCore=null,alignedElevator=null;
 for(const f of deficient){const p=prepareDeficientFloorPlans(map,review,f.floor,library),plan=p?.plans.find(a=>key(a)===chosen.variant);if(!plan||!eq(plan.representedRoomKeys,f.oldKeys))return {door:review.door,sourceDeficientFloors:deficient.length,status:'old-address-mapping-unverified',mappingVerified:false,...auth};
  const world=projectCandidateFloorWorld(plan,chosen.envelope,lot.facing),core=world.parts.find(x=>x.kind==='candidate-vertical-core')?.geometry,elevator=world.parts.find(x=>x.kind==='candidate-elevator-reserve')?.geometry??null;
  if(!core||mappings.length&&(!eq(core,alignedCore)||!eq(elevator,alignedElevator)))return {door:review.door,sourceDeficientFloors:deficient.length,status:'same-building-core-mapping-unverified',mappingVerified:false,...auth};
  alignedCore=core;alignedElevator=elevator;const units=world.parts.filter(x=>x.homeId).map(x=>({oldHomeId:x.homeId,candidateDoorPoint:x.door}));
  if(!eq(units.map(u=>u.oldHomeId),f.oldKeys))return {door:review.door,sourceDeficientFloors:deficient.length,status:'old-address-mapping-unverified',mappingVerified:false,...auth};
  mappings.push({oldFloorKey:f.floorKey,floor:f.floor,units,originalDoorId:review.door,originalDoorPoint:door,candidateFloorDigest:hash([review.door,f.floor,f.oldKeys,world]),rollbackReference:{oldFloorKey:f.floorKey,oldHomeIds:f.oldKeys.slice(),originalDoorPoint:door}});
 }
 const mapping={scope:'reversible-original-address-candidate-preview-v1',building:review.door,chosenStrategy:chosen.strategy,mappings,...auth},mappingDigest=hash(mapping);
 return {status:'multi-strategy-original-address-candidate-only',door:review.door,sourceDeficientFloors:deficient.length,sourceRect:source,originalDoorPoint:door,rectanglesScreened:all.length,rectanglesNeighborClear:rectangularClear.length,rectanglesFullReviewed:rectReviewed.length,rectanglesNoObserved:rectReviewed.filter(x=>!x.observedConflict).length,unionsScreened:unions.length,unionsNeighborClear:unionClear.length,unionsFullReviewed:unionReviewed.length,unionsNoObserved:unionReviewed.filter(x=>!x.observedConflict).length,bestRect,bestUnion,chosen,mappingVerified:true,mappingDigest,privateMapping:mapping,...(current?{currentRoadSearch:{ownerCommit:options.currentRoadOwnerCommit,limit:options.currentRoadSearchLimit,rectanglesReviewed:rectReviewed.length,unionsReviewed:unionReviewed.length,combinedNoObserved:choices.filter(c=>!c.observedConflict&&!c.currentRoadObservation.unknown&&(!options.currentHullScreen||c.currentHullObservation?.verified&&!c.currentHullObservation.unknown)).length,independentFootwayConflict:choices.filter(c=>(c.currentRoadObservation.footwayHits??0)>0).length,independentUnknown:choices.filter(c=>c.currentRoadObservation.unknown).length,...(options.currentHullScreen?{hullOwnerCommit:options.currentHullOwnerCommit,hullScreened:choices.filter(c=>c.currentHullObservation).length,hullConflict:choices.filter(c=>c.currentHullObservation?.physicalConflict||c.currentHullObservation?.hypotheticalMarginConflict).length,hullUnknown:choices.filter(c=>c.currentHullObservation?.unknown).length}:{}),choices:choices.map(c=>({strategy:c.strategy,balance:c.balance,envelope:c.envelope,components:c.union?.rectangles??null,localObservedConflict:c.localObservedConflict,combinedObservedConflict:c.observedConflict,road:c.currentRoadObservation,...(c.currentHullObservation?{hull:c.currentHullObservation}:{})}))}}:{}),...auth};
}
const publicChoice=a=>a?{strategy:a.strategy,balance:a.balance,envelope:a.envelope,components:a.union?.rectangles??null,candidateGroundM2:a.union?.unionM2??area(a.envelope),neighborCount:a.screen.neighborCount,collisionBoxCount:a.screen.collisionBoxCount,neighborIds:a.screen.neighborIds,doorCovered:a.screen.doorCovered,observedConflict:a.observedConflict,roadSamples:a.roadSamples,sidewalkSamples:a.sidewalkSamples,waterSamples:a.waterSamples,nonDryOrTunnelSamples:a.waterSamples,unknownGroundSamples:a.unknownGroundSamples,strictBoundary:a.strictBoundary,originalRoadEdge:a.originalRoadEdge,dependencyDistrictIds:a.dependencyDistrictIds,ownerReviewBlockedReason:a.ownerReviewBlockedReason??'land-and-complete-road-owner-review-required',wallReserve:a.union?.wallReserve??null,connectedComponentsVerified:a.union?.connectedComponentsVerified??null,actualLandRights:null,mayActivate:false}:null;
export function surveyDeficientAlternativeBuildings(map,regions,records,library,options={}){
 if(typeof options.currentRoadScreen==='function')throw Error('current independent search is separate from historical national archive');
 const batches=new Map(regions.filter(d=>d.tier==='district').map(d=>[d.id,[]])),seen=new Set;
 for(const r of records){if(!batches.has(r.district)||seen.has(r.review.door))throw Error('source district or building mismatch');seen.add(r.review.door);batches.get(r.district).push(r);}
 if(options.retainDistrictRows===false&&typeof options.onDistrictArchive!=='function')throw Error('district archive sink required');
 const districts=[];let witness=null;
 for(const [district,source] of batches){
  const counts={district,sourceBuildings:source.length,sourceDeficientBuildings:0,sourceDeficientFloors:0,verifiedMappingBuildings:0,verifiedMappingFloors:0,oldAddressCount:0,unknownMappingFloors:0,rectanglesScreened:0,rectanglesNeighborClear:0,rectanglesFullReviewed:0,rectanglesNoObserved:0,unionsScreened:0,unionsNeighborClear:0,unionsFullReviewed:0,unionsNoObserved:0,chosenNeighborClearBuildings:0,chosenNoObservedBuildings:0,chosenObservedConflictBuildings:0,chosenStrictBoundaryBuildings:0,chosenRectilinearBuildings:0,chosenAsymmetricRectBuildings:0,actualAvailable:null},rows=[];
  for(const {review} of source){const deficient=planResidentialRetrofit(review).floors.filter(f=>f.status==='expand-same-floor-or-review-authoritative-remap');if(!deficient.length)continue;
   counts.sourceDeficientBuildings++;counts.sourceDeficientFloors+=deficient.length;
   const r=reviewDeficientAlternativeBuilding(map,review,library,options);
   if(!r?.mappingVerified){counts.unknownMappingFloors+=deficient.length;continue;}
   counts.verifiedMappingBuildings++;counts.verifiedMappingFloors+=deficient.length;counts.oldAddressCount+=4*deficient.length;
   for(const k of ['rectanglesScreened','rectanglesNeighborClear','rectanglesFullReviewed','rectanglesNoObserved','unionsScreened','unionsNeighborClear','unionsFullReviewed','unionsNoObserved'])counts[k]+=r[k];
   counts.chosenNeighborClearBuildings+=Number(r.chosen.screen.neighborClear);counts.chosenNoObservedBuildings+=Number(!r.chosen.observedConflict);counts.chosenObservedConflictBuildings+=Number(r.chosen.observedConflict);counts.chosenStrictBoundaryBuildings+=Number(r.chosen.strictBoundary===true);counts.chosenRectilinearBuildings+=Number(r.chosen.strategy==='required-space-rectilinear-union');counts.chosenAsymmetricRectBuildings+=Number(r.chosen.strategy==='asymmetric-facade-rectangle'&&r.chosen.balance!==.5);
   const row={id:r.door,district,sourceDeficientFloors:r.sourceDeficientFloors,oldAddressCount:4*r.sourceDeficientFloors,originalRect:r.sourceRect,originalDoorPoint:r.originalDoorPoint,mappingDigest:r.mappingDigest,rectanglesScreened:r.rectanglesScreened,rectanglesNeighborClear:r.rectanglesNeighborClear,rectanglesFullReviewed:r.rectanglesFullReviewed,unionsScreened:r.unionsScreened,unionsNeighborClear:r.unionsNeighborClear,unionsFullReviewed:r.unionsFullReviewed,bestRect:publicChoice(r.bestRect),bestUnion:publicChoice(r.bestUnion),chosen:publicChoice(r.chosen),actualLandRights:null,mayActivate:false};
   rows.push(row);witness??=row;
  }
  rows.sort((a,b)=>a.id.localeCompare(b.id));const districtDigest=hash([counts,rows]);const archived={district,counts,rows,districtDigest};if(typeof options.onDistrictArchive==='function')options.onDistrictArchive(archived);districts.push(options.retainDistrictRows===false?{district,counts,rowCount:rows.length,districtDigest}:archived);if(typeof options.onDistrict==='function')options.onDistrict(counts);
 }
 return {scope:'public-original-deficit-alternative-summary-v1',sourceCoverage:'original-national-sample-only',districts,witness,...auth};
}
export function readDeficientAlternativeDistrictPage(report,district,{expectedDigest,offset=0,limit=100}={}){
 if(!Number.isSafeInteger(offset)||offset<0||!Number.isSafeInteger(limit)||limit<1||limit>200)return null;
 const d=report?.districts?.find(r=>r.district===district);if(!d||!Array.isArray(d.rows)||d.districtDigest!==expectedDigest||hash([d.counts,d.rows])!==expectedDigest||offset>d.rows.length)return null;
 const rows=d.rows.slice(offset,offset+limit);return {scope:report.scope,district,districtDigest:expectedDigest,total:d.rows.length,offset,rows,nextOffset:offset+rows.length<d.rows.length?offset+rows.length:null,...auth};
}
export function readDeficientAlternativeMapping(result,floor,oldHomeId){
 if(!result?.mappingVerified||!result.privateMapping||hash(result.privateMapping)!==result.mappingDigest)return null;
 const m=result.privateMapping.mappings.find(f=>f.floor===floor),u=m?.units.find(x=>x.oldHomeId===oldHomeId);
 if(!m||!u||!m.rollbackReference.oldHomeIds.includes(oldHomeId))return null;
 const rollbackReference={oldFloorKey:m.oldFloorKey,oldHomeId,originalDoorId:m.originalDoorId,originalDoorPoint:m.originalDoorPoint};
 return {floor,oldHomeId,candidateDoorPoint:u.candidateDoorPoint,chosenStrategy:result.chosen.strategy,mappingDigest:result.mappingDigest,rollbackReference,rollbackReferenceDigest:hash(rollbackReference),...auth};
}
export function renderDeficientAlternativeSvg(result,floor,oldHomeId){
 const m=readDeficientAlternativeMapping(result,floor,oldHomeId);if(!m)return null;
 const panels=[result.bestRect,result.bestUnion].filter(Boolean),gap=44,w=panels.reduce((n,a)=>n+a.envelope[2]+gap,0),h=Math.max(...panels.map(a=>a.envelope[3]))+50;
 let start=10;const shapes=[];
 for(const a of panels){
  const [x,y,bw,bh]=a.envelope,rect=(r,fill,stroke='#555')=>'<rect x="'+(start+r[0]-x)+'" y="'+(r[1]-y)+'" width="'+r[2]+'" height="'+r[3]+'" fill="'+fill+'" stroke="'+stroke+'" stroke-width="1"/>';
  const circle=(p,fill)=>'<circle cx="'+(start+p[0]-x)+'" cy="'+(p[1]-y)+'" r="5" fill="'+fill+'"/>';
  shapes.push('<text x="'+start+'" y="-18" font-size="10">'+(a.union?'Required-space union, topology review':'Asymmetric rectangle')+'</text>');
  for(const r of a.union?.rectangles??[a.envelope])shapes.push(rect(r,'#bed4e3'));
  shapes.push(rect(result.sourceRect,'#d8c8a8','#5b513c'),circle(result.originalDoorPoint,'#8a2828'));
  if(a===result.chosen)shapes.push(circle(m.candidateDoorPoint,'#4059ab'));
  shapes.push('<text x="'+start+'" y="'+(bh+15)+'" font-size="10">Neighbour '+a.screen.neighborCount+' / collision '+a.screen.collisionBoxCount+' / road '+a.roadSamples+'</text>');start+=bw+gap;
 }
 return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="-5 -35 '+(w+10)+' '+(h+35)+'" role="img" aria-label="unplaced alternative exterior and original marker comparison">'+shapes.join('')+'</svg>';
}
