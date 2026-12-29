// New clear-policy mathematical reference for the entire original severe
// deficit cohort. The reference is independently sourced elsewhere; it is
// NOT a measured target interior, legal household fit, or old address move.
import {createHash} from 'node:crypto';
import {blockCoords} from '../../site/city2d-grid.js';import {width,originY} from '../../site/city2d-region.js';
import {planIndependentUrbanFloor,urbanInteriorDesignAuthority,validateIndependentGeometry} from '../../site/city2d-urban-independent-interiors.js';
import {reviewResidentialLot} from './xl-map-02-c-residential.mjs';import {planResidentialRetrofit} from './xl-map-02-c-retrofit.mjs';
import {readOriginalRoofSource} from './xl-map-02-c-roof-setback.mjs';
import {createNewFourStudioBuildingDesign,verifyNewFourStudioBuildingDesign,qualifyNewFourStudioBuildingDesign} from './xl-map-02-c-new-four-studio-building.mjs';
import {makeCandidatePart as part} from './xl-map-02-c-floor-layout.mjs';
import {anchorExpansionEnvelope,projectCandidateFloorWorld} from './xl-map-02-c-placement.mjs';
import {readDeficientApprovalQueuePage} from './xl-map-02-c-deficient-approval-queue.mjs';
import {newHousingClearPlanningPolicy as policy} from './xl-map-02-c-new-housing-clear-qualification.mjs';
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex'),eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b),sha=x=>typeof x==='string'&&/^[0-9a-f]{40}$/.test(x);
const auth={candidateOnly:true,actualUsableM2:null,actualAvailable:null,actualLandRights:null,actualOccupants:null,actualTargetInterior:null,actualOriginalCoreVerified:null,actualStructureVerified:null,actualFireEgressVerified:null,actualExternalRoadClearance:null,formalWriteAuthorized:false,mayActivate:false,actualActivationCount:0};
const area=([,,w,h])=>w*h/576,insidePoint=(p,[x,y,w,h])=>p[0]>=x&&p[0]<=x+w&&p[1]>=y&&p[1]<=y+h;
const dims=r=>r.slice(2).sort((a,b)=>a-b);
function locate(map,id){const m=/^road-(0|[1-9]\d*)$/.exec(id??''),n=m&&Number(m[1]);if(!Number.isSafeInteger(n))return null;const c=blockCoords(Math.floor(n/4));if(!c)return null;const tile=map.at(c.i*width+420,originY(c.j)+220),lot=tile?.lots?.find(l=>l.plotId===id);return lot?{tile,lot}:null;}
function geometryTemplate(d,rotate){
 const f=d.floors[1],point=p=>rotate?[p[1],p[0]]:p.slice(),box=r=>rotate?[r[1],r[0],r[3],r[2]]:r.slice(),slotIndex=s=>f.units.findIndex(u=>u.slot===s)+1;
 const parts=f.parts.map(p=>part(p.kind==='private-dwelling'?'private-studio':p.kind==='aligned-candidate-stairs-core'?'candidate-vertical-core':p.kind==='aligned-candidate-elevator-reserve'?'candidate-elevator-reserve':p.kind,box(p.rect),{...(p.slot?{referenceSlotIndex:slotIndex(p.slot)}:{}),...(p.door?{door:point(p.door),hallDoor:point(p.hallDoor)}:{})})),overlays=f.overlays.map(p=>part(p.kind,box(p.rect),{roomIndex:slotIndex(p.slot)}));
 const core=parts.find(p=>p.kind==='candidate-vertical-core'),elevator=parts.find(p=>p.kind==='candidate-elevator-reserve')??null,hall=parts.find(p=>p.kind==='hall'),rooms=parts.filter(p=>p.kind==='private-studio');
 if(!core||!hall||rooms.length!==4||!!elevator!==(d.floors.length>=4)||rooms.some((r,i)=>r.referenceSlotIndex!==i+1))throw Error('new net reference template geometry invalid');
 const privateClear=f.units.map(u=>u.privateClearReferenceM2),w=rotate?d.footprint[3]:d.footprint[2],dep=rotate?d.footprint[2]:d.footprint[3];
 const value={scope:'severe-four-old-address-clear-template-from-other-native-source-v1',designDigest:d.designDigest,sourceWitness:d.sourceWitness,rotate,width:w,depth:dep,sourceRectangleM2:f.grossM2,parts,overlays,candidatePrivateClearM2:privateClear,minimumClearReferenceM2:policy.singleHouseholdMinimumClearM2,core,stairReserveWorld:core.rect,elevatorReserveWorld:elevator?.rect??null,verticalAccess:{sourceKind:elevator?'elevator-and-stair-reserve':'stairs',landing:point([f.commonHall[0]+12,f.commonHall[1]+f.commonHall[3]/2]),completeVerticalRouteVerified:false},mappingComplete:true,physicalMapVerified:false,rightsVerified:false,...auth};
 return {...value,templateDigest:hash(value)};
}
export function deriveSevereClearReferenceTemplates(map,sourceReview,sourceFloor,{measurePolygon,sourcePins}={}){
 if(!['sourceRevision','clearTemplateOwnerCommit','newBuildingReferenceOwnerCommit'].every(k=>sha(sourcePins?.[k])))throw Error('exact original source and C46 owner required');
 const designs=[2,4].map(n=>createNewFourStudioBuildingDesign(map,sourceReview,sourceFloor,n,{measurePolygon,sourcePins}));
 if(designs.some(d=>!verifyNewFourStudioBuildingDesign(d,d.designDigest)||!qualifyNewFourStudioBuildingDesign(d).qualificationDigest))throw Error('proof of actual reference source fixture geometry unavailable');
 const stairs=[false,true].map(rotate=>geometryTemplate(designs[0],rotate)),elevator=[false,true].map(rotate=>geometryTemplate(designs[1],rotate));
 const value={scope:'separate-severe-clear-template-library-v1',sourcePins,sourceWitness:designs[0].sourceWitness,stairs,elevator,...auth};return {...value,libraryDigest:hash(value)};
}
function bindKeys(template,keys,marker){
 if(keys.length!==4||new Set(keys).size!==4)return null;
 const parts=template.parts.map(p=>p.kind==='private-studio'?{...p,index:p.referenceSlotIndex,homeId:keys[p.referenceSlotIndex-1]}:p.kind==='door-portal'?{...p,index:p.referenceSlotIndex}:p);
 if(!eq(parts.filter(p=>p.homeId).map(p=>p.homeId),keys))return null;
 return {...template,parts,representedRoomKeys:keys.slice(),unrepresentedRoomKeys:[],sourceExteriorReference:marker.slice(),mappedSleepingPlaces:4,referenceGeometryOnly:true,targetActualInteriorVerified:false};
}
const countFields=['sourceDeficientBuildings','sourceDeficientFloors','sourceOldRooms','originalPhysicalLevels','originalOtherPhysicalLevels','sourceLowPhysicalLevelsBuildings','sourceMiddlePhysicalLevelsBuildings','sourceHighPhysicalLevelsBuildings','sourceTowerBuildings','sourceExistingLevelFieldMismatchBuildings','sourceVerifiedBuildings','sourceUnknownBuildings','targetNativeReferenceAvailableFloors','targetNativeReferenceUnavailableFloors','targetNativeFixtureIncompatibleFloors','targetNativeReferenceMappedSlots','newMathReferenceFloors','newMathReferenceOldRooms','newMathReferenceBedPositions','newMathUnknownFloors','newMathUnknownOldRooms','newMathSameFloorStairReserveFloors','newMathSameFloorElevatorAndStairReserveFloors','wholeDwellingCommonEnvelopeBuildings','partialDwellingCommonEnvelopeBuildings','noCommonEnvelopeBuildings','commonEnvelopeAlternatives','commonEnvelopeMathReferenceFloors','commonEnvelopeMathReferenceOldRooms','noCommonEnvelopeMathReferenceFloors','noCommonEnvelopeMathReferenceOldRooms','candidateOrientationAnchorVariantsChecked','candidateVariantsOriginalMarkerCovered','candidateVariantsUnverifiedAnchor','candidateVariantsUnverifiedCoreOrDoor','candidateVariantsDuplicateGeometry','commonEnvelopeRequiresGroundExpansionBuildings','commonEnvelopeWithinOriginalGroundEnvelopeBuildings','externalUnreviewedBuildings','externalUnreviewedAlternatives'];
const areaFields=['sourceDwellingRectangleUpperBoundM2','newMathCandidateGrossM2','newMathCandidatePrivateClearReferenceM2','additionalSameFloorRectangleReferenceM2','minimumAddedGroundReferenceM2'];
const counts0=()=>Object.fromEntries([...countFields,...areaFields].map(k=>[k,0]));
function add(a,b){for(const k of [...countFields,...areaFields])a[k]+=b[k];return a;}
function validCounts(c){return countFields.every(k=>Number.isSafeInteger(c[k])&&c[k]>=0)&&areaFields.every(k=>Number.isFinite(c[k])&&c[k]>=0)&&c.sourceDeficientBuildings===c.sourceVerifiedBuildings+c.sourceUnknownBuildings&&c.sourceOldRooms===c.sourceDeficientFloors*4&&c.sourceDeficientFloors===c.newMathReferenceFloors+c.newMathUnknownFloors&&c.newMathReferenceOldRooms===4*c.newMathReferenceFloors&&c.newMathReferenceBedPositions===c.newMathReferenceOldRooms&&c.newMathUnknownOldRooms===4*c.newMathUnknownFloors&&c.newMathReferenceFloors===c.newMathSameFloorStairReserveFloors+c.newMathSameFloorElevatorAndStairReserveFloors&&c.sourceDeficientBuildings===c.wholeDwellingCommonEnvelopeBuildings+c.partialDwellingCommonEnvelopeBuildings+c.noCommonEnvelopeBuildings&&c.wholeDwellingCommonEnvelopeBuildings+c.partialDwellingCommonEnvelopeBuildings===c.commonEnvelopeRequiresGroundExpansionBuildings+c.commonEnvelopeWithinOriginalGroundEnvelopeBuildings&&c.externalUnreviewedBuildings===c.wholeDwellingCommonEnvelopeBuildings+c.partialDwellingCommonEnvelopeBuildings&&c.externalUnreviewedAlternatives===c.commonEnvelopeAlternatives&&c.newMathReferenceFloors===c.commonEnvelopeMathReferenceFloors+c.noCommonEnvelopeMathReferenceFloors&&c.newMathReferenceOldRooms===c.commonEnvelopeMathReferenceOldRooms+c.noCommonEnvelopeMathReferenceOldRooms&&c.commonEnvelopeMathReferenceOldRooms===4*c.commonEnvelopeMathReferenceFloors&&c.noCommonEnvelopeMathReferenceOldRooms===4*c.noCommonEnvelopeMathReferenceFloors&&c.candidateOrientationAnchorVariantsChecked===c.commonEnvelopeAlternatives+c.candidateVariantsOriginalMarkerCovered+c.candidateVariantsUnverifiedAnchor+c.candidateVariantsUnverifiedCoreOrDoor+c.candidateVariantsDuplicateGeometry;}
function targetNative(map,tile,lot,floor,template){
 const source=planIndependentUrbanFloor(map,tile,lot,floor,urbanInteriorDesignAuthority);if(!source||!validateIndependentGeometry(source))return {available:false,compatible:null,mappedSlots:0};
 const reference=template.sourceWitness.sourceNativeFixtureSizes[0],byKind=new Map(reference.map(([k,w,h])=>[k,[w,h].sort((a,b)=>a-b)])),ok=source.units.every(u=>u.layout.fixtures.every(f=>eq(dims(f.bounds),byKind.get(f.kind))));
 return {available:true,compatible:ok,mappedSlots:source.units.length};
}
export function createSevereClearReferenceGroup(map,historyRow,district,library,{includePrivate=false}={}){
 if(!library?.libraryDigest||!historyRow||!Number.isSafeInteger(historyRow.sourceDeficientFloors)||historyRow.oldAddressCount!==4*historyRow.sourceDeficientFloors)throw Error('exact historic denominator required');
 const c=counts0();c.sourceDeficientBuildings=1;c.sourceDeficientFloors=historyRow.sourceDeficientFloors;c.sourceOldRooms=historyRow.oldAddressCount;
 const q=locate(map,historyRow.id),review=reviewResidentialLot(q?.lot),source=review&&readOriginalRoofSource(map,review,district);
 const fail=reason=>{c.sourceUnknownBuildings=1;c.newMathUnknownFloors=c.sourceDeficientFloors;c.newMathUnknownOldRooms=c.sourceOldRooms;c.noCommonEnvelopeBuildings=1;return {buildingId:historyRow.id,districtId:district,status:reason,counts:c,alternatives:[],...auth};};
 if(!source||!eq(source.originalFootprint,historyRow.originalRect)||!eq(source.originalExteriorDoor,historyRow.originalDoorPoint))return fail('actual-original-source-marker-or-footprint-unknown');
 const deficit=planResidentialRetrofit(review).floors.filter(f=>f.status==='expand-same-floor-or-review-authoritative-remap');
 if(deficit.length!==c.sourceDeficientFloors||deficit.some(f=>f.oldKeys.length!==4)||new Set(deficit.flatMap(f=>f.oldKeys)).size!==c.sourceOldRooms)return fail('actual-original-floor-or-numbered-key-mapping-unknown');
 c.sourceVerifiedBuildings=1;c.originalPhysicalLevels=source.physicalSourceLevels;c.originalOtherPhysicalLevels=source.physicalSourceLevels-source.sourceDwellingFloors;
 c[source.physicalSourceLevels<=3?'sourceLowPhysicalLevelsBuildings':source.physicalSourceLevels<=6?'sourceMiddlePhysicalLevelsBuildings':'sourceHighPhysicalLevelsBuildings']=1;c.sourceTowerBuildings=Number(source.sourceTower);c.sourceExistingLevelFieldMismatchBuildings=Number(source.sourceLotLevels!==source.physicalSourceLevels);
 const templates=source.sourceTower?library.elevator:library.stairs;
 const floors=[];for(const f of deficit){c.sourceDwellingRectangleUpperBoundM2+=f.existingRectangleUpperBoundM2;const target=targetNative(map,q.tile,q.lot,f.floor,templates[0]);c.targetNativeReferenceAvailableFloors+=Number(target.available);c.targetNativeReferenceUnavailableFloors+=Number(!target.available);c.targetNativeReferenceMappedSlots+=target.mappedSlots;c.targetNativeFixtureIncompatibleFloors+=Number(target.compatible===false);
  if(target.compatible===false||!templates.every(t=>t.candidatePrivateClearM2.every(m=>m+1e-8>=policy.singleHouseholdMinimumClearM2)&&bindKeys(t,f.oldKeys,source.originalExteriorDoor)))continue;
  floors.push({original:f,targetNativeReference:target});
  c.newMathReferenceFloors++;c.newMathReferenceOldRooms+=4;c.newMathReferenceBedPositions+=4;c[source.sourceTower?'newMathSameFloorElevatorAndStairReserveFloors':'newMathSameFloorStairReserveFloors']++;
  c.newMathCandidateGrossM2+=templates[0].sourceRectangleM2;c.newMathCandidatePrivateClearReferenceM2+=templates[0].candidatePrivateClearM2.reduce((n,v)=>n+v,0);c.additionalSameFloorRectangleReferenceM2+=Math.max(0,templates[0].sourceRectangleM2-f.existingRectangleUpperBoundM2);
 }
 c.newMathUnknownFloors=c.sourceDeficientFloors-c.newMathReferenceFloors;c.newMathUnknownOldRooms=4*c.newMathUnknownFloors;
 const alternatives=[];if(floors.length===deficit.length)for(const t of templates)for(const lateralBalance of [0,.5,1]){
  c.candidateOrientationAnchorVariantsChecked++;const envelope=anchorExpansionEnvelope(source.originalFootprint,q.lot.facing,t.width,t.depth,lateralBalance);if(!envelope){c.candidateVariantsUnverifiedAnchor++;continue;}if(insidePoint(source.originalExteriorDoor,envelope)){c.candidateVariantsOriginalMarkerCovered++;continue;}
  const a=floors[0].original,p=bindKeys(t,a.oldKeys,source.originalExteriorDoor),world=projectCandidateFloorWorld(p,envelope,q.lot.facing),core=world.parts.find(p=>p.kind==='candidate-vertical-core')?.geometry,elevator=world.parts.find(p=>p.kind==='candidate-elevator-reserve')?.geometry??null,doors=world.parts.filter(p=>p.kind==='private-studio').map(p=>p.door);
  if(!core||!!elevator!==source.sourceTower||doors.length!==4){c.candidateVariantsUnverifiedCoreOrDoor++;continue;}
  // Every floor uses the same source-validated geometry and exact source
  // ordinal, but each old key gets a separate mapped candidate door.
  const mappings=floors.map(({original:f,targetNativeReference})=>({oldFloorKey:f.floorKey,floor:f.floor,oldKeys:f.oldKeys.slice(),candidateDoors:f.oldKeys.map((homeId,i)=>({homeId,point:doors[i]})),targetNativeReference,originalDoor:source.originalExteriorDoor}));
  if(mappings.some((f,i)=>f.floor!==deficit[i].floor||!eq(f.oldKeys,deficit[i].oldKeys)))throw Error('original old floor mapping changed');
  const value={scope:'severe-old-numbered-floor-clear-reference-unplaced-alternative-v1',buildingId:historyRow.id,districtId:district,templateDigest:t.templateDigest,rotation:t.rotate,lateralBalance,originalRect:source.originalFootprint,originalDoor:source.originalExteriorDoor,candidateRect:envelope,commonStairCoreWorld:core,commonElevatorReserveWorld:elevator,sourceReferenceFloors:floors.length,sourceReferenceOldKeys:4*floors.length,referenceMappingDigest:hash(mappings),referenceFixtureSourceIsTarget:false,actualTargetInteriorVerified:false,...auth};
  alternatives.push({...value,alternativeDigest:hash(value),...(includePrivate?{privateMappings:mappings,previewPlan:p}: {})});
 }
 const distinct=[...new Map(alternatives.map(a=>[hash([a.candidateRect,a.commonStairCoreWorld,a.commonElevatorReserveWorld]),a])).values()];
 c.candidateVariantsDuplicateGeometry=alternatives.length-distinct.length;
 if(distinct.length){c.commonEnvelopeMathReferenceFloors=floors.length;c.commonEnvelopeMathReferenceOldRooms=4*floors.length;const whole=floors.length===review.floors.length;c[whole?'wholeDwellingCommonEnvelopeBuildings':'partialDwellingCommonEnvelopeBuildings']=1;c.commonEnvelopeAlternatives=distinct.length;c.externalUnreviewedBuildings=1;c.externalUnreviewedAlternatives=distinct.length;const min=Math.min(...distinct.map(a=>Math.max(0,area(a.candidateRect)-area(source.originalFootprint))));c.minimumAddedGroundReferenceM2=min;c[min>1e-8?'commonEnvelopeRequiresGroundExpansionBuildings':'commonEnvelopeWithinOriginalGroundEnvelopeBuildings']=1;}
 else {c.noCommonEnvelopeBuildings=1;c.noCommonEnvelopeMathReferenceFloors=floors.length;c.noCommonEnvelopeMathReferenceOldRooms=4*floors.length;}
 if(!validCounts(c))throw Error('severe clear-reference group arithmetic mismatch');
 const value={scope:'severe-old-numbered-floor-clear-reference-group-v1',buildingId:historyRow.id,districtId:district,sourceDigest:source.sourceDigest,sourceOriginalCoreVerified:false,referenceFixtureSourceBuilding:library.sourceWitness.buildingId,status:distinct.length?'unplaced-common-reference-envelope':'same-floor-envelope-unknown',counts:c,alternatives:distinct,...auth};return {...value,groupDigest:hash(value)};
}
export function surveySevereClearReferenceNational(map,regions,historyQueue,library,{onDistrict}={}){
 const m=historyQueue?.manifest,ids=regions.filter(r=>r.tier==='district').map(r=>r.id),pins=new Map(m?.districts?.map(r=>[r.district,r])??[]);
 if(ids.length!==296||pins.size!==296||ids.some(id=>!pins.has(id))||!library?.libraryDigest)throw Error('exact original severe deficit queue required');
 const rows=[],seen=new Set();for(const id of ids){const d=pins.get(id),counts=counts0(),evidence=[];let offset=0;
  do{const p=readDeficientApprovalQueuePage(historyQueue,id,{manifestDigest:m.manifestDigest,queueDigest:d.queueDigest,offset,limit:200});if(!p)throw Error('district historical source page changed');for(const r of p.rows){if(seen.has(r.id))throw Error('duplicate original severe source');seen.add(r.id);const q=createSevereClearReferenceGroup(map,r,id,library);add(counts,q.counts);evidence.push([r.id,q.groupDigest??null,q.status]);}offset=p.nextOffset;}while(offset!==null);
  if(!validCounts(counts)||counts.sourceDeficientBuildings!==d.counts.publicCandidates)throw Error('severe clear national district population mismatch');
  const v={districtId:id,oldQueueDigest:d.queueDigest,sourcePlanDigest:hash(evidence),counts};rows.push({...v,rowDigest:hash(v)});if(typeof onDistrict==='function')onDistrict({districtId:id,counts});
 }
 const totals=counts0();for(const r of rows)add(totals,r.counts);const body={scope:'national-severe-four-old-address-clear-reference-math-classification-v1',oldHistoryManifestDigest:m.manifestDigest,oldSourcePins:m.sourcePins,referenceLibraryDigest:library.libraryDigest,referenceSourceWitness:library.sourceWitness,referenceGrossM2:{stairs:library.stairs[0].sourceRectangleM2,elevatorAndStairs:library.elevator[0].sourceRectangleM2},rows,totals,targetActualInteriorOrOriginalCoreEstablished:false,newExternalCriterionReviewed:false,...auth};return {...body,summaryDigest:hash(body)};
}
export function verifySevereClearReferenceNationalSummary(summary,expectedDigest,oldHistoryManifestDigest){
 if(summary?.summaryDigest!==expectedDigest||!/^[0-9a-f]{64}$/.test(expectedDigest??'')||summary.scope!=='national-severe-four-old-address-clear-reference-math-classification-v1'||summary.oldHistoryManifestDigest!==oldHistoryManifestDigest||summary.rows?.length!==296||Object.keys(auth).some(k=>summary[k]!==auth[k])||summary.targetActualInteriorOrOriginalCoreEstablished!==false||summary.newExternalCriterionReviewed!==false)return false;
 const {summaryDigest,...body}=summary;if(hash(body)!==summaryDigest)return false;const totals=counts0(),seen=new Set();
 for(const r of summary.rows){if(!r||typeof r.districtId!=='string'||seen.has(r.districtId)||!validCounts(r.counts))return false;seen.add(r.districtId);const {rowDigest,...v}=r;if(hash(v)!==rowDigest)return false;add(totals,r.counts);}
 return eq(totals,summary.totals);
}
