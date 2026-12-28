// Owner projections adapt actual C/D public area evidence. No generated
// floor design, room mapping, occupants, leases, legal capacity or authority.
import {createHash} from 'node:crypto';
import {publicFloorMetrics,measurePublicFloorOutline} from './xl-map-02-a-building-area-review.mjs';
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const near=(a,b)=>Number.isFinite(a)&&Number.isFinite(b)&&Math.abs(a-b)<=Math.max(1e-6,Math.abs(a)*1e-9,Math.abs(b)*1e-9);
const fail=m=>{throw Error(m)};
const sha=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const fill=values=>Object.fromEntries(publicFloorMetrics.map(k=>[k,values[k]??null]));
const rectangle=(rect,frame)=>({type:'Rectangle',frame,coordinates:[...rect]});
function makeBundle({owner,sourcePin,building,districtId,entrance,sourceFootprint,originalDoor,variants,referenceAvailability=null}){
 if(building?.kind!=='building'||entrance?.kind!=='public-entrance'||building.id!==entrance.id||
   !building.districtIds.includes(districtId)||!entrance.districtIds.includes(districtId)||!same(building.geometry,sourceFootprint)||!same(entrance.geometry.coordinates,originalDoor))
   fail('Owner public area projection original identity mismatch');
 const floorMap=new Map();
 const summaries=variants.map(v=>{
   const ref=(f,candidateBuildingId=null)=>{
     const body={schema:'owner-public-floor-area-reference-v1',owner,buildingId:building.id,variantId:v.variantId,floorId:f.floorId,
       ...(candidateBuildingId?{candidateBuildingId}:{}),ordinal:f.ordinal,sourcePin,
       geometry:f.geometry,metrics:fill(f.metrics),actualGrossM2:null,actualUsableM2:null,actualLandRights:null,actualAvailable:null,activationEligible:false};
     const floor={...body,floorDigest:hash(body)},key=v.variantId+'\0'+f.floorId;if(floorMap.has(key))fail('Duplicate owner floor reference');floorMap.set(key,floor);
     return {floorId:f.floorId,ordinal:f.ordinal,metrics:body.metrics,floorDigest:floor.floorDigest};
   };
   if(v.buildings){
     return {variantId:v.variantId,scope:v.scope,coverage:v.coverage,expectedBuildingIds:v.expectedBuildingIds,
       buildings:v.buildings.map(b=>({candidateBuildingId:b.candidateBuildingId,localGroundRectM:b.localGroundRectM,roofReference:b.roofReference,coverage:b.coverage,
         expectedFloorIds:b.expectedFloorIds,floorRefs:b.floors.map(f=>ref(f,b.candidateBuildingId))})),campusReference:v.campusReference,mutuallyExclusive:true,linkedAlternative:v.linkedAlternative};
   }
   return {variantId:v.variantId,scope:v.scope,coverage:v.coverage,expectedFloorIds:v.expectedFloorIds,floorRefs:v.floors.map(f=>ref(f))};
 });
 const body={schema:'owner-public-building-area-reference-v1',owner,buildingId:building.id,districtId,sourcePin,sourceRecordDigest:building.recordDigest,sourceEntranceRecordDigest:entrance.recordDigest,
   sourceFootprint,originalDoor,variants:summaries,...(referenceAvailability?{referenceAvailability}:{}),actualGrossM2:null,actualUsableM2:null,actualLandRights:null,actualAvailable:null,activationEligible:false};
 return Object.freeze({summary:{...body,evidenceDigest:hash(body)},readFloor(q){const f=floorMap.get(q.variantId+'\0'+q.floorId);return f&&f.floorDigest===q.expectedFloorDigest&&f.candidateBuildingId===q.candidateBuildingId?structuredClone(f):null}});
}
// C original C35 source proof deliberately exposes old floor classification
// and upper bound only, never old apartment/room IDs or actual area.
export function adaptCOriginalRoofPublicArea({proof,building,entrance,verifyOwnerProof}={}){
 const {proofDigest,...body}=proof??{};
 if(!proof||proof.scope!=='c35-public-original-and-roof-floor-area-proof-v1'||!sha(proofDigest)||hash(body)!==proofDigest||
   typeof verifyOwnerProof!=='function'||verifyOwnerProof(proof)!==true||proof.buildingId!==building?.id||proof.sourceActualCompleteFloorCoverage!==false||
   proof.candidateFloorCoverageCompleteForProposalOnly!==true||proof.actualRoofUsableM2!==null||proof.formalWriteAuthorized!==false||
   !Array.isArray(proof.originalFloors)||!Array.isArray(proof.candidateFloors))fail('Unverified C original public roof area evidence');
 const sourcePin={ownerCommit:proof.ownerCommit,sourceRevision:proof.sourceRevision,archiveDigest:proofDigest,ownerDistrictDigest:proof.sourceDigest,
   ownerBuildingDigest:proof.proposalDigest,scope:'single-building-source-proof'};
 const originalFloors=proof.originalFloors.map(f=>{
   if(f.actualGrossM2!==null||f.actualUsableM2!==null||f.actualCommonM2!==null||f.actualEquipmentM2!==null||f.actualTrafficM2!==null||f.actualVoidM2!==null)fail('C original floor classification cannot certify actual area');
   return {floorId:f.floorId,ordinal:f.ordinal,geometry:null,metrics:{rectangleUpperBoundM2:f.rectangleUpperBoundM2??null}};
 });
 const candidateFloors=proof.candidateFloors.map(f=>{
   if(f.actualUsableM2!==null||f.activationEligible!==false)fail('C roof candidate may not certify actual usable area');
   const geometry={type:f.geometry.type,frame:'world-units',coordinates:structuredClone(f.geometry.coordinates)},area=measurePublicFloorOutline(geometry);
   if(!near(area.grossM2,f.slabM2)||!near(area.exteriorM2,f.outerM2)||!near(area.voidM2,f.voidM2))fail('C roof polygon owner area mismatch');
   return {floorId:f.floorId,ordinal:f.ordinal,geometry,metrics:{grossM2:f.slabM2,exteriorM2:f.outerM2,voidM2:f.voidM2,privateEnvelopeM2:f.privateEnvelopeM2,
     privateClearM2:f.privateClearReferenceM2,commonM2:f.commonTrafficSlabM2,trafficSubsetM2:f.commonTrafficSlabM2,equipmentM2:f.equipmentSlabM2,unassignedM2:f.unassignedSlabM2}};
 });
 return makeBundle({owner:'C',sourcePin,building,entrance,districtId:proof.districtId,sourceFootprint:rectangle(proof.originalFootprint,'world-units'),originalDoor:proof.originalDoor,
   variants:[{variantId:'original-floor-classification',scope:'original-floor-classification',coverage:'unknown-actual-floor-coverage',expectedFloorIds:originalFloors.map(f=>f.floorId),floors:originalFloors},
    {variantId:proof.candidateId,scope:'unplaced-roof-addition',coverage:'complete-candidate-reference',expectedFloorIds:candidateFloors.map(f=>f.floorId),floors:candidateFloors}]});
}
// D existing envelope / unplaced programme archive uses public floor
// aggregate values and original owner validator, not individual functional
// room geometry/name. Common includes corridor/core. Never sum subsets twice.
export function adaptDOriginalPublicArea({plan,sourcePin,building,entrance,verifyOwnerPlan,validateFloorGeometry,verifyOwnerReferenceCoverage=()=>false}={}){
 if(!plan||!sourcePin||sourcePin.ownerBuildingDigest!==hash(plan)||sourcePin.scope!=='national-district-candidate-archive'||plan.id!==building?.id||
   plan.scope!=='isolated-architectural-candidate-only'||plan.constructionEligible!==false||plan.actualFunctionalFit!==null||plan.actualOperatingCapacity!==null||
   typeof verifyOwnerPlan!=='function'||verifyOwnerPlan(plan,sourcePin)!==true||typeof validateFloorGeometry!=='function'||typeof verifyOwnerReferenceCoverage!=='function'||!Array.isArray(plan.existingPlateFloorPlans)||
   !Array.isArray(plan.sourceFootprintRectWorld)||!Array.isArray(plan.originalMarkerWorld))fail('Unverified D original public area reference');
 const floors=rows=>rows.map(f=>{
   if(!validateFloorGeometry(f)||!f.candidateFloorId)fail('D original owner floor validator failed');
   const geometry=rectangle([0,0,f.widthM,f.depthM],'local-metres'),area=measurePublicFloorOutline(geometry);
   if(!near(area.grossM2,f.grossM2))fail('D exact owner floor geometry area mismatch');
   const traffic=f.corridor?f.corridor.w*f.corridor.h:null,core=f.verticalLink?.reservedRect;
   return {floorId:f.candidateFloorId,ordinal:f.level,geometry,metrics:{grossM2:f.grossM2,exteriorM2:f.grossM2,voidM2:0,functionalRoomM2:f.roomM2,equipmentM2:f.equipmentM2,commonM2:f.commonM2,
      trafficSubsetM2:traffic,verticalCoreSubsetM2:core?core.w*core.h:null}};
 });
 const original=[],existing=floors(plan.existingPlateFloorPlans),variants=[
   {variantId:'original-floor-classification',scope:'original-floor-classification',coverage:'unknown-actual-floor-coverage',expectedFloorIds:null,floors:original},
   {variantId:'existing-envelope-reference',scope:'existing-envelope-reference',coverage:'partial-candidate-reference',expectedFloorIds:existing.length?existing.map(f=>f.floorId):null,floors:existing}
 ];
 if(plan.unplacedAlternative){
   if(plan.unplacedAlternative.placement!==null||plan.unplacedAlternative.rightsVerified!==false||!Array.isArray(plan.unplacedAlternative.levelPlans))fail('D alternative must remain unplaced and unverified');
   const alt=floors(plan.unplacedAlternative.levelPlans);
   const complete=alt.length>0&&verifyOwnerReferenceCoverage({plan,sourcePin,variantId:'unplaced-candidate-programme',floorIds:alt.map(f=>f.floorId),ordinals:alt.map(f=>f.ordinal)})===true;
   variants.push({variantId:'unplaced-candidate-programme',scope:'unplaced-alternative',coverage:complete?'complete-candidate-reference':'partial-candidate-reference',
     expectedFloorIds:complete?alt.map(f=>f.floorId):null,floors:alt});
 }
 return makeBundle({owner:'D',sourcePin,building,entrance,districtId:plan.sourceDistrictId,sourceFootprint:rectangle(plan.sourceFootprintRectWorld,'world-units'),
   originalDoor:plan.originalMarkerWorld,variants});
}

// D low-rise/stacked references reuse exact owner archive geometry and
// building/level IDs. They are mutually exclusive alternatives of ONE stable
// original source building, not extra public registered facilities.
export function adaptDOriginalCampusPublicArea({candidate,sourcePin,manifestDigest,building,entrance,verifyOwnerCampus,validateFloorGeometry,verifyOwnerReferenceCoverage=()=>false,lowRiseArchiveDigest=null}={}){
 const {digest,...body}=candidate??{},stacked=candidate?.alternativeMode==='stacked-by-original-function-floor';
 if(!candidate||candidate.scope!=='unplaced-multi-building-campus-design-v1'||sourcePin?.scope!=='national-district-candidate-archive'||
    sourcePin.ownerBuildingDigest!==digest||hash(body)!==digest||sourcePin.sourceRevision!==candidate.sourceRevision||candidate.boundaryManifestDigest!==manifestDigest||
    candidate.sourceBuildingId!==building?.id||candidate.sourceContext?.originalBuildingId!==building.id||
    candidate.placement!==null||candidate.actualLandRights!==null||candidate.actualRoadCapacity!==null||candidate.actualOperatingCapacity!==null||
    candidate.constructionEligible!==false||candidate.formalWriteAuthorized!==false||
    stacked&&(candidate.mutuallyExclusiveWithLowRise!==true||candidate.lowRiseComparison?.alternativesMutuallyExclusive!==true||!sha(lowRiseArchiveDigest))||!stacked&&lowRiseArchiveDigest!==null||!Array.isArray(candidate.buildings)||!candidate.buildings.length||
    typeof verifyOwnerCampus!=='function'||verifyOwnerCampus(candidate,sourcePin,{lowRiseArchiveDigest})!==true||typeof validateFloorGeometry!=='function'||typeof verifyOwnerReferenceCoverage!=='function')
    fail('Unverified D original campus public area reference');
 const variantId=stacked?'unplaced-stacked-campus-reference':'unplaced-low-rise-campus-reference',scope=stacked?'unplaced-stacked-campus':'unplaced-low-rise-campus';
 const complete=verifyOwnerReferenceCoverage({candidate,sourcePin,variantId,buildingIds:candidate.buildings.map(b=>b.candidateBuildingId),
   floorIds:candidate.buildings.map(b=>b.levelPlans.map(f=>f.candidateFloorId))})===true;
 const buildings=candidate.buildings.map(b=>{
   if(b.actualPlacement!==null||b.actualVerticalRouteVerified!==null||!Array.isArray(b.localFootprintM)||b.localFootprintM.length!==4||
      !Array.isArray(b.levelPlans)||!b.levelPlans.length||stacked&&!b.stackReference||!stacked&&b.stackReference)fail('Unverified original D candidate block reference');
   let roofReference=null;
   if(stacked){
     const r=b.stackReference.roofReference,vertical=b.stackReference.verticalCoreReference;
     if(!r||r.notAnAdditionalStorey!==true||r.actualRoofStructure!==null||r.actualRoofAccess!==null||r.actualRoofEquipment!==null||
        !vertical||vertical.actualVerticalRouteVerified!==null||!Array.isArray(vertical.reserveByLevel)||vertical.reserveByLevel.length!==b.levelPlans.length||
        !Array.isArray(b.stackReference.levelAreaReference)||b.stackReference.levelAreaReference.length!==b.levelPlans.length)
       fail('D roof/core reference must remain separate and actual unknown');
     roofReference={localRoofRectM:[...r.localRoofPlateM],areaM2:r.roofPlateM2,notAdditionalFloor:true,actualRoofStructure:null,actualRoofAccess:null,actualRoofEquipment:null};
   }
   const floors=b.levelPlans.map(f=>{
     if(!validateFloorGeometry(f)||!f.candidateFloorId||!near(f.widthM,b.localFootprintM[2])||!near(f.depthM,b.localFootprintM[3])||f.projectedEntryWorld!==null)fail('D exact candidate campus floor plate mismatch');
     const geometry=rectangle([0,0,f.widthM,f.depthM],'local-metres'),area=measurePublicFloorOutline(geometry);
     if(!near(area.grossM2,f.grossM2))fail('D candidate campus floor geometry mismatch');
     const core=f.verticalLink?.reservedRect;
     if(stacked){
       const ref=b.stackReference.levelAreaReference.find(x=>x.level===f.level),v=b.stackReference.verticalCoreReference.reserveByLevel.find(x=>x.level===f.level);
       if(!ref||!near(ref.grossM2,f.grossM2)||!near(ref.functionalM2,f.roomM2)||!near(ref.equipmentM2,f.equipmentM2)||!near(ref.commonM2,f.commonM2)||
         !v||!core||!same(v.localCoreRectM,core)||!near(v.coreReserveM2,core.w*core.h)||v.actualInstalledStairs!==null||v.actualLift!==null||v.actualServiceShaft!==null)fail('D stacked owner floor/core reference mismatch');
     }
     return {floorId:f.candidateFloorId,ordinal:f.level,geometry,metrics:{grossM2:f.grossM2,exteriorM2:f.grossM2,voidM2:0,functionalRoomM2:f.roomM2,equipmentM2:f.equipmentM2,commonM2:f.commonM2,
       trafficSubsetM2:f.corridor?f.corridor.w*f.corridor.h:null,verticalCoreSubsetM2:core?core.w*core.h:null}};
   });
   return {candidateBuildingId:b.candidateBuildingId,localGroundRectM:[...b.localFootprintM],roofReference,coverage:complete?'complete-candidate-reference':'partial-candidate-reference',
     expectedFloorIds:complete?floors.map(f=>f.floorId):null,floors};
 });
 const lc=candidate.lowRiseComparison;
 const linkedAlternative=stacked?{scope:'unplaced-low-rise-campus',ownerArchiveDigest:lowRiseArchiveDigest,ownerBuildingDigest:lc.lowRiseCandidateDigest,grossM2:lc.lowRiseCandidateGrossM2,
   buildingGroundM2:lc.lowRiseBuildingGroundM2,envelopeM2:lc.lowRiseCampusEnvelopeM2,grossDeltaM2:lc.candidateGrossDeltaM2,buildingGroundDeltaM2:lc.buildingGroundDeltaM2,envelopeDeltaM2:lc.campusEnvelopeDeltaM2}:null;
 const c=candidate.campusCandidate,ref={localEnvelopeRectM:[...candidate.localCampusRectangleM],envelopeM2:c.campusEnvelopeM2,buildingGroundM2:c.buildingGroundM2,
   internalAccessM2:c.internalAccessM2,unallocatedLocalReserveM2:c.unallocatedLocalReserveM2,candidateGrossM2:c.buildingGrossM2,candidateFunctionalM2:c.functionalM2,
   candidateEquipmentM2:c.equipmentReserveM2,candidateCommonM2:c.buildingCommonM2};
 return makeBundle({owner:'D',sourcePin,building,entrance,districtId:candidate.sourceDistrictId,
   sourceFootprint:rectangle(candidate.sourceContext.originalFootprintRectWorld,'world-units'),originalDoor:candidate.sourceContext.originalDoorWorld,
   variants:[{variantId,scope,coverage:complete?'complete-candidate-reference':'partial-candidate-reference',expectedBuildingIds:complete?buildings.map(b=>b.candidateBuildingId):null,
     buildings,campusReference:ref,mutuallyExclusive:true,linkedAlternative}]});
}

// Actual D owner not-applicable record is not an empty zero-area stacked
// proposal. Bind the exact original low candidate + stacked archive reason.
export function adaptDOriginalCampusNotApplicable({record,sourcePin,originalLowCandidate,lowRiseArchiveDigest,manifestDigest,building,entrance,verifyOwnerNotApplicable,verifyOwnerLowCandidate}={}){
 const {digest,...lowBody}=originalLowCandidate??{};
 if(!record||!sourcePin||record.reason!=='no-original-functional-group-spans-multiple-levels'||record.sourceBuildingId!==building?.id||
    record.sourceBuildingId!==originalLowCandidate?.sourceBuildingId||record.programme!==originalLowCandidate?.sourceProgramme||originalLowCandidate?.boundaryManifestDigest!==manifestDigest||
    hash(lowBody)!==digest||!sha(lowRiseArchiveDigest)||sourcePin.ownerBuildingDigest!==hash(record)||sourcePin.sourceRevision!==originalLowCandidate.sourceRevision||
    sourcePin.scope!=='national-district-candidate-archive'||originalLowCandidate.placement!==null||originalLowCandidate.actualLandRights!==null||
    originalLowCandidate.constructionEligible!==false||originalLowCandidate.formalWriteAuthorized!==false||
    typeof verifyOwnerNotApplicable!=='function'||verifyOwnerNotApplicable(record,sourcePin,{lowRiseArchiveDigest,lowRiseCandidateDigest:digest})!==true||
    typeof verifyOwnerLowCandidate!=='function'||verifyOwnerLowCandidate(originalLowCandidate,lowRiseArchiveDigest)!==true)fail('Original D stacked applicability evidence unavailable');
 return makeBundle({owner:'D',sourcePin,building,entrance,districtId:originalLowCandidate.sourceDistrictId,
   sourceFootprint:rectangle(originalLowCandidate.sourceContext.originalFootprintRectWorld,'world-units'),originalDoor:originalLowCandidate.sourceContext.originalDoorWorld,variants:[],
   referenceAvailability:{status:'not-applicable-owner-candidate-reference',alternativeScope:'unplaced-stacked-campus',reason:record.reason,lowRiseOwnerArchiveDigest:lowRiseArchiveDigest,
      lowRiseOwnerBuildingDigest:digest,actualAvailable:null}});
}
