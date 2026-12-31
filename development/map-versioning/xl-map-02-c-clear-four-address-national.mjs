// Separate national source/geometry-only review from current external road
// screening or legal placement: no private addresses in public output.
import {createHash} from 'node:crypto';
import {readDistrictCandidateArchive} from './xl-map-02-c-candidate-archive.mjs';
import {createClearFourAddressSourceFloorAlternatives} from './xl-map-02-c-clear-four-address.mjs';
import {anchorExpansionEnvelope,projectCandidateFloorWorld} from './xl-map-02-c-placement.mjs';
import {newHousingClearPlanningPolicy as policy} from './xl-map-02-c-new-housing-clear-qualification.mjs';
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex'),eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b),sha=x=>typeof x==='string'&&/^[0-9a-f]{40}$/.test(x);
const fields=['historicalCandidateBuildings','historicalCandidateFloors','historicalReferenceRooms','historicalReferenceBeds','historicalObservedConflictFloors','newMathCandidateFloors','newMathReferenceRooms','newMathReferenceBeds','newMathUnknownFloors','commonEnvelopeCandidateBuildings','commonEnvelopeCandidateFloors','commonEnvelopeReferenceRooms','commonEnvelopeReferenceBeds','commonEnvelopeAllOriginalDwellingFloorsBuildings','commonEnvelopePartialOriginalDwellingFloorsBuildings','noCommonEnvelopeCandidateBuildings','commonEnvelopeAlternatives','commonEnvelopeRequiresExpansionBuildings','commonEnvelopeWithinOriginalFootprintBuildings','externalRoadUnreviewedBuildings','externalRoadUnreviewedAlternatives'];
const zero=()=>Object.fromEntries(fields.map(k=>[k,0]));
const auth={candidateOnly:true,actualUsableM2:null,actualAvailable:null,actualLandRights:null,actualOccupants:null,actualExternalRoadClearance:null,actualStructureVerified:null,actualFireEgressVerified:null,actualActivationCount:0,formalWriteAuthorized:false,mayActivate:false};
const pointInside=(p,r)=>p[0]>=r[0]&&p[0]<=r[0]+r[2]&&p[1]>=r[1]&&p[1]<=r[1]+r[3];
const validCounts=c=>fields.every(k=>Number.isSafeInteger(c[k])&&c[k]>=0)&&c.historicalCandidateFloors===c.newMathCandidateFloors+c.newMathUnknownFloors&&c.historicalReferenceRooms===4*c.historicalCandidateFloors&&c.historicalReferenceBeds===c.historicalReferenceRooms&&c.newMathReferenceRooms===4*c.newMathCandidateFloors&&c.newMathReferenceBeds===c.newMathReferenceRooms&&c.commonEnvelopeReferenceRooms===4*c.commonEnvelopeCandidateFloors&&c.commonEnvelopeReferenceBeds===c.commonEnvelopeReferenceRooms&&c.historicalCandidateBuildings===c.commonEnvelopeCandidateBuildings+c.noCommonEnvelopeCandidateBuildings&&c.commonEnvelopeCandidateBuildings===c.commonEnvelopeAllOriginalDwellingFloorsBuildings+c.commonEnvelopePartialOriginalDwellingFloorsBuildings&&c.commonEnvelopeCandidateBuildings===c.commonEnvelopeRequiresExpansionBuildings+c.commonEnvelopeWithinOriginalFootprintBuildings&&c.commonEnvelopeCandidateBuildings===c.externalRoadUnreviewedBuildings&&c.commonEnvelopeAlternatives===c.externalRoadUnreviewedAlternatives&&c.commonEnvelopeCandidateFloors<=c.newMathCandidateFloors&&c.historicalObservedConflictFloors<=c.historicalCandidateFloors;
export function classifyClearFourAddressHistoricalGroup(map,g,review,{measurePolygon}={}){
 if(g?.status!=='consistent-envelope-and-core-reservation-only'||!review||g.door!==review.door||!Array.isArray(g.floors)||!g.floors.length||!g.sourceRect||!g.originalDoorPoint||g.mayActivate!==false)throw Error('exact historical candidate group required');
 const counts=zero();counts.historicalCandidateBuildings=1;
 for(const f of g.floors){const source=review.floors.find(x=>x.floor===f.floor);if(!source||!eq(source.legacyRoomKeys,f.oldKeys)||f.oldKeys.length!==4||f.sourceCandidateBedPlaces!==4||f.mayActivate!==false)throw Error('historical old room mapping changed');counts.historicalCandidateFloors++;counts.historicalReferenceRooms+=4;counts.historicalReferenceBeds+=4;counts.historicalObservedConflictFloors+=Number(f.observedGeometricConflict);}
 const plans=g.floors.map(f=>({floor:f.floor,oldKeys:f.oldKeys,options:createClearFourAddressSourceFloorAlternatives(map,review,f.floor,{measurePolygon})}));
 for(const f of plans){if(f.options.length===2&&f.options.every(p=>eq(p.representedRoomKeys,f.oldKeys)&&p.candidateFixturePaths.length===4&&p.candidatePrivateClearM2.length===4&&p.candidatePrivateClearM2.every(n=>n+1e-8>=policy.singleHouseholdMinimumClearM2))){counts.newMathCandidateFloors++;counts.newMathReferenceRooms+=4;counts.newMathReferenceBeds+=4;}else counts.newMathUnknownFloors++;}
 const alternatives=[];
 if(counts.newMathCandidateFloors===counts.historicalCandidateFloors)for(const rotate of [false,true])for(const lateralBalance of [0,.5,1]){
  const projected=plans.map(f=>{const p=f.options.find(o=>o.rotate===rotate),r=p&&anchorExpansionEnvelope(g.sourceRect,g.facing,p.width,p.depth,lateralBalance),world=r&&projectCandidateFloorWorld(p,r,g.facing);return {floor:f.floor,r,core:world?.parts.find(s=>s.kind==='candidate-vertical-core')?.geometry,outline:world?.outline};});
  const first=projected[0];if(!first.r||!first.core||pointInside(g.originalDoorPoint,first.r)||projected.some(p=>!eq(first.r,p.r)||!eq(first.core,p.core)||!eq(first.outline,p.outline)))continue;
  alternatives.push({rotation:rotate,lateralBalance,rect:first.r,core:first.core});
 }
 const distinct=[...new Map(alternatives.map(a=>[hash([a.rect,a.core]),a])).values()];
 if(distinct.length){
  counts.commonEnvelopeCandidateBuildings=1;counts.commonEnvelopeCandidateFloors=plans.length;counts.commonEnvelopeReferenceRooms=4*plans.length;counts.commonEnvelopeReferenceBeds=4*plans.length;
  const full=eq(plans.map(f=>f.floor),review.floors.map(f=>f.floor));counts.commonEnvelopeAllOriginalDwellingFloorsBuildings=Number(full);counts.commonEnvelopePartialOriginalDwellingFloorsBuildings=Number(!full);
  const same=distinct.some(a=>eq(a.rect,g.sourceRect));counts.commonEnvelopeWithinOriginalFootprintBuildings=Number(same);counts.commonEnvelopeRequiresExpansionBuildings=Number(!same);counts.commonEnvelopeAlternatives=distinct.length;counts.externalRoadUnreviewedBuildings=1;counts.externalRoadUnreviewedAlternatives=distinct.length;
 }else counts.noCommonEnvelopeCandidateBuildings=1;
 if(!validCounts(counts))throw Error('geometry-only classification arithmetic mismatch');
 // Private ephemeral selection detail; caller publishes only aggregate.
 return {counts,alternatives,externalRoadStatus:'not-reviewed-in-this-classification',...auth};
}
export function classifyNationalClearFourAddressHistoricalArchive(map,archive,records,{measurePolygon,expectedArchiveDigest,c42OwnerCommit}={}){
 if(typeof measurePolygon!=='function'||archive?.manifest?.digest!==expectedArchiveDigest||archive.manifest.districts?.length!==296||!sha(c42OwnerCommit)||!Array.isArray(records))throw Error('exact historic source and new reference owner required');
 const byDoor=new Map(records.map(r=>[r.review.door,r]));if(byDoor.size!==records.length)throw Error('duplicate original source');
 const rows=[],seen=new Set();for(const pin of archive.manifest.districts){
  const d=readDistrictCandidateArchive(archive,pin.district,pin.digest);if(!d||seen.has(pin.district))throw Error('district source pin mismatch');seen.add(pin.district);
  const counts=zero();for(const g of d.data.buildings)if(g.status==='consistent-envelope-and-core-reservation-only'){
   const source=byDoor.get(g.door);if(!source||source.district!==pin.district)throw Error('original source district mapping failed');
   const q=classifyClearFourAddressHistoricalGroup(map,g,source.review,{measurePolygon});for(const k of fields)counts[k]+=q.counts[k];
  }
  if(!validCounts(counts)||counts.historicalCandidateBuildings!==d.data.consistentBuildings||counts.historicalCandidateFloors!==d.data.reviewOnlyCandidateFloors||counts.historicalReferenceRooms!==d.data.candidateOldAddressCount||counts.historicalReferenceBeds!==d.data.candidateBedPlaces)throw Error('historic national district denominator mismatch');
  const r={districtId:pin.district,sourceDistrictDigest:pin.digest,counts};rows.push({...r,rowDigest:hash(r)});
 }
 const totals=zero();for(const r of rows)for(const k of fields)totals[k]+=r.counts[k];
 const body={scope:'national-historical-clear-four-address-geometry-classification-v1',archiveDigest:expectedArchiveDigest,oldSourcePins:archive.manifest.sourcePins,c42OwnerCommit,planningPolicy:policy,rows,totals,externalRoadScope:'not-reviewed-by-this-national-math-classification',...auth};
 return {...body,summaryDigest:hash(body)};
}
export function verifyNationalClearFourAddressHistoricalClassification(report,expectedDigest,expectedArchiveDigest){
 if(report?.summaryDigest!==expectedDigest||!/^[0-9a-f]{64}$/.test(expectedDigest??'')||report.archiveDigest!==expectedArchiveDigest||report.scope!=='national-historical-clear-four-address-geometry-classification-v1'||report.externalRoadScope!=='not-reviewed-by-this-national-math-classification'||report.rows?.length!==296||!sha(report.c42OwnerCommit)||!eq(report.planningPolicy,policy)||Object.keys(auth).some(k=>report[k]!==auth[k]))return false;
 const {summaryDigest,...body}=report;if(hash(body)!==summaryDigest||!eq(Object.keys(body),['scope','archiveDigest','oldSourcePins','c42OwnerCommit','planningPolicy','rows','totals','externalRoadScope',...Object.keys(auth)]))return false;
 const totals=zero(),seen=new Set();for(const r of report.rows){if(!r||!eq(Object.keys(r),['districtId','sourceDistrictDigest','counts','rowDigest'])||typeof r.districtId!=='string'||seen.has(r.districtId)||!/^[0-9a-f]{64}$/.test(r.sourceDistrictDigest??'')||!eq(Object.keys(r.counts),fields)||!validCounts(r.counts))return false;seen.add(r.districtId);const {rowDigest,...v}=r;if(hash(v)!==rowDigest)return false;for(const k of fields)totals[k]+=r.counts[k];}
 return eq(totals,report.totals);
}
