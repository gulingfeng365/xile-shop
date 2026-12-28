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
function makeBundle({owner,sourcePin,building,districtId,entrance,sourceFootprint,originalDoor,variants}){
 if(building?.kind!=='building'||entrance?.kind!=='public-entrance'||building.id!==entrance.id||
   !building.districtIds.includes(districtId)||!entrance.districtIds.includes(districtId)||!same(building.geometry,sourceFootprint)||!same(entrance.geometry.coordinates,originalDoor))
   fail('Owner public area projection original identity mismatch');
 const floorMap=new Map();
 const summaries=variants.map(v=>{
   const floorRefs=v.floors.map(f=>{
     const body={schema:'owner-public-floor-area-reference-v1',owner,buildingId:building.id,variantId:v.variantId,floorId:f.floorId,ordinal:f.ordinal,sourcePin,
       geometry:f.geometry,metrics:fill(f.metrics),actualGrossM2:null,actualUsableM2:null,actualLandRights:null,actualAvailable:null,activationEligible:false};
     const floor={...body,floorDigest:hash(body)};floorMap.set(v.variantId+'\0'+f.floorId,floor);
     return {floorId:f.floorId,ordinal:f.ordinal,metrics:body.metrics,floorDigest:floor.floorDigest};
   });
   return {variantId:v.variantId,scope:v.scope,coverage:v.coverage,expectedFloorIds:v.expectedFloorIds,floorRefs};
 });
 const body={schema:'owner-public-building-area-reference-v1',owner,buildingId:building.id,districtId,sourcePin,sourceRecordDigest:building.recordDigest,sourceEntranceRecordDigest:entrance.recordDigest,
   sourceFootprint,originalDoor,variants:summaries,actualGrossM2:null,actualUsableM2:null,actualLandRights:null,actualAvailable:null,activationEligible:false};
 return Object.freeze({summary:{...body,evidenceDigest:hash(body)},readFloor(q){const f=floorMap.get(q.variantId+'\0'+q.floorId);return f&&f.floorDigest===q.expectedFloorDigest?structuredClone(f):null}});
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
