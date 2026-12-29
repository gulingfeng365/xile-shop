// Candidate dimensional programme only. Existing geometry/rights are never changed.
// The 20 m² studio and 35/45/55 m² family envelopes reflect existing
// city2d-urban-independent-interiors / city2d-urban-family-interiors minima.
// Shared reserve is an adjustable planning assumption, not measured circulation.
import {reviewFloorProposal} from './xl-map-02-c-residential.mjs';
const FAMILY_MINIMA=Object.freeze([[2,35],[3,45],[4,55]]);
export function planResidentialRetrofit(review,{sharedFraction=.15}={}){
 if(!review||!Array.isArray(review.floors)||!Number.isFinite(sharedFraction)||sharedFraction<0||sharedFraction>=1)throw Error('invalid housing candidate');
 const common={door:review.door,kind:review.kind,sourceLegacyRoomKeys:review.legacyRoomKeys.slice(),actualUsableM2:null,actualRegistered:null,actualAvailable:null,actualVacant:null,actualOccupants:null,mayActivate:false,rightsMappingVerified:false,geometryVerified:false};
 const counted=new Set();
 const floors=review.floors.map(f=>{
  const keys=f.legacyRoomKeys.slice();for(const k of keys){if(counted.has(k))throw Error('duplicate old room');counted.add(k);}
  const known=Number.isFinite(f.rectangleM2)&&f.rectangleM2>0;
  const info={floor:f.floor,floorKey:f.floorKey,oldKeys:keys,existingRectangleUpperBoundM2:known?f.rectangleM2:null,
    mappedSleepingPlaces:f.mappedSleepingPlaces,actualUsableM2:null,actualCapacity:null,actualSupply:null,placedGeometry:false};
  if(review.kind==='rural')return {...info,status:'preserve-existing-rural-address-layout',requiredGrossM2:null,requiredAdditionalSameFloorM2:null,design:null,alternatives:[]};
  if(!keys.length)return {...info,status:'no-numbered-unit-do-not-create',requiredGrossM2:null,requiredAdditionalSameFloorM2:null,design:null,alternatives:[]};
  const requiredGrossM2=keys.length*20/(1-sharedFraction);
  const requiredAdditionalSameFloorM2=known?Math.max(0,requiredGrossM2-f.rectangleM2):null;
  const design={floorKey:f.floorKey,grossAreaM2:requiredGrossM2,commonAreaM2:requiredGrossM2*sharedFraction,rooms:keys.map(homeId=>({homeId,usableAreaM2:20}))};
  if(!reviewFloorProposal(f,design).ok)throw Error('candidate loses old address or overallocates');
  const alternatives=FAMILY_MINIMA.map(([beds,area])=>({
    kind:'whole-floor-family',candidateBedTarget:beds,minimumEnvelopeM2:area,requiredGrossM2:area/(1-sharedFraction),
    fitsRectangle:known?area/(1-sharedFraction)<=f.rectangleM2:null,
    requiresOldRightMapping:keys.length!==1,mutuallyExclusiveWithStudioDesign:true,
    mayActivate:false
  }));
  return {...info,requiredGrossM2,requiredAdditionalSameFloorM2,design,alternatives,
    status:!known?'unknown-rectangle':requiredAdditionalSameFloorM2>1e-8?'expand-same-floor-or-review-authoritative-remap':'area-budget-fits-needs-layout-and-access',
    // Adding upper floors does not cure this original floor deficit.
    verticalAdditionCanResolveExistingDeficit:false,newFloorCandidateRequiresSeparateApproval:true};
 });
 if(counted.size!==review.legacyRoomKeys.length||review.legacyRoomKeys.some(k=>!counted.has(k)))throw Error('old room catalogue mismatch');
 return {...common,scope:'dimension-only-candidate',sharedFraction,studioEnvelopeTargetM2:20,floors};
}
export function summarizeRetrofitCandidates(regions,records,options){
 const byDistrict=new Map(regions.filter(r=>r.tier==='district').map(r=>[r.id,{district:r.id,buildings:0,floors:0,tooSmallFloors:0,unknownFloorArea:0,fitBudgetFloors:0,ruralFloorsPreserved:0,unnumberedFloors:0,requiredAdditionalSameFloorM2:0,actualAvailable:null}]));
 const seen=new Set(),unmatched=[],candidates=[];
 for(const {district,review} of records){
  if(seen.has(review.door))throw Error('duplicate building');seen.add(review.door);
  const c=planResidentialRetrofit(review,options);candidates.push({district,...c});
  const d=byDistrict.get(district);if(!d){unmatched.push(c.door);continue;}
  d.buildings++;d.floors+=c.floors.length;
  for(const f of c.floors){
   if(f.status==='expand-same-floor-or-review-authoritative-remap'){d.tooSmallFloors++;d.requiredAdditionalSameFloorM2+=f.requiredAdditionalSameFloorM2}
   else if(f.status==='area-budget-fits-needs-layout-and-access')d.fitBudgetFloors++;
   else if(f.status==='unknown-rectangle')d.unknownFloorArea++;
   else if(f.status==='preserve-existing-rural-address-layout')d.ruralFloorsPreserved++;
   else d.unnumberedFloors++;
  }
 }
 return {candidates,districts:[...byDistrict.values()],unmatched,actualAvailable:null,mayActivate:false};
}
