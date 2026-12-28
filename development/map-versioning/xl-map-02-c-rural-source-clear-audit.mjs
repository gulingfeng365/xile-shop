// Current original rural sources and historical lazy candidate receipts are
// distinct. A mathematical planning shortfall never denies an existing legal
// bed, resets rights, changes a registered address or creates new availability.
import {createHash} from 'node:crypto';
import {blockCoords} from '../../site/city2d-grid.js';
import {width,originY} from '../../site/city2d-region.js';
import {ruralInteriorPlan} from '../../site/city2d-rural-interior.js';
import {ruralHousingProfiles} from '../../site/city2d-rural-housing.js';
import {reviewResidentialLot} from './xl-map-02-c-residential.mjs';
import {censusRuralShardCandidates} from './xl-map-02-c-rural-shards.mjs';
import {newHousingClearPlanningPolicy,measureRuralNativeClearFloorReference} from './xl-map-02-c-new-housing-clear-qualification.mjs';
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex'),eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const auth={candidateOnly:true,actualUsableM2:null,actualAvailable:null,actualTenure:null,actualOccupants:null,formalWriteAuthorized:false,mayActivate:false,existingLegalUseChanged:false};
function locate(map,id){const n=/^road-\d+$/.test(id??'')&&Number(id.slice(5));if(!Number.isSafeInteger(n))return null;const c=blockCoords(Math.floor(n/4)),tile=c&&map.at(c.i*width+420,originY(c.j)+220),lot=tile?.lots?.find(l=>l.plotId===id);return lot?{tile,lot}:null;}
function nativeClear(lot,{measurePolygon,policy}){
 const levels=lot.levels;if(!Number.isSafeInteger(levels)||levels<1||levels>4||!Number.isFinite(lot.w)||!Number.isFinite(lot.footprint))return null;const rows=[];
 for(let floor=1;floor<=levels;floor++){
  const p=ruralInteriorPlan(lot,floor);if(!p)return null;const convert=r=>[(r[0]-p.box[0])*lot.w/p.box[2],(r[1]-p.box[1])*lot.footprint/p.box[3],r[2]*lot.w/p.box[2],r[3]*lot.footprint/p.box[3]],floorEvidence={nativeValidated:true,walls:p.walls.map(convert),fixtures:p.items.map(f=>({kind:f.kind,rect:convert(f.box)}))};
  const q=measureRuralNativeClearFloorReference({width:lot.w,depth:lot.footprint},floorEvidence,{measurePolygon,policy});if(!q)return null;rows.push({floor,referenceBeds:p.sleepingCapacity,clearReferenceM2:q.clearReferenceM2,geometryDigest:hash(floorEvidence)});
 }
 return {referenceBeds:rows.reduce((n,r)=>n+r.referenceBeds,0),clearReferenceM2:rows.reduce((n,r)=>n+r.clearReferenceM2,0),floorCount:rows.length,rows};
}
function fresh(){return {sourceHouses:0,referenceBedsKnown:0,referenceBedCountUnknownHouses:0,clearReferenceKnownHouses:0,areaQualifiedReferenceHouses:0,areaQualifiedReferenceBeds:0,areaShortfallReferenceHouses:0,areaShortfallReferenceBeds:0,areaUnknownHouses:0,areaUnknownKnownReferenceBeds:0,byProfileAndBedCount:{},actualAvailable:null,actualTenure:null};}
function add(out,{profile,beds,model,policy}){
 out.sourceHouses++;if(Number.isSafeInteger(beds)&&beds>=1)out.referenceBedsKnown+=beds;else out.referenceBedCountUnknownHouses++;
 let status='area-reference-unknown',min=null;
 if(model&&model.referenceBeds===beds){out.clearReferenceKnownHouses++;min=policy.singleHouseholdMinimumClearM2+Math.max(0,beds-1)*policy.additionalBedClearM2;if(model.clearReferenceM2+1e-8>=min){status='area-qualifies-configured-reference';out.areaQualifiedReferenceHouses++;out.areaQualifiedReferenceBeds+=beds;}else{status='area-shortfall-configured-reference';out.areaShortfallReferenceHouses++;out.areaShortfallReferenceBeds+=beds;}}
 else{out.areaUnknownHouses++;if(Number.isSafeInteger(beds)&&beds>=1)out.areaUnknownKnownReferenceBeds+=beds;}
 const k=profile+':'+(beds??'unknown')+':'+status,v=out.byProfileAndBedCount[k]??{profile,referenceBedPlacesPerHouse:beds??null,status,count:0,referenceBeds:Number.isSafeInteger(beds)&&beds>=1?0:null,clearReferenceM2PerHouse:model&&model.referenceBeds===beds?model.clearReferenceM2:null,minimumClearReferenceM2PerHouse:min,actualUsableM2:null};
 if(v.clearReferenceM2PerHouse!==null&&Math.abs(v.clearReferenceM2PerHouse-model.clearReferenceM2)>1e-7)throw Error('nonuniform source profile reference area requires separate grouping');v.count++;if(Number.isSafeInteger(beds)&&beds>=1)v.referenceBeds+=beds;out.byProfileAndBedCount[k]=v;
}
export async function auditRuralSourceClearCapacity({map,regions,records,loader,descriptors,measurePolygon,policy=newHousingClearPlanningPolicy,sourcePins}={}){
 if(!map||typeof measurePolygon!=='function'||!sourcePins||!/^[0-9a-f]{40}$/.test(sourcePins.mapRevision??'')||!Array.isArray(records)||!Array.isArray(descriptors)||descriptors.length!==44||policy?.scope!==newHousingClearPlanningPolicy.scope||policy.singleHouseholdMinimumClearM2<newHousingClearPlanningPolicy.singleHouseholdMinimumClearM2||policy.additionalBedClearM2<newHousingClearPlanningPolicy.additionalBedClearM2||policy.wallReserveWorld!==8||policy.policyIsLegalStandard!==false||!Number.isFinite(policy.singleHouseholdMinimumClearM2)||!Number.isFinite(policy.additionalBedClearM2))throw Error('rural source evidence required');
 const districts=new Map(regions.filter(r=>r.tier==='district').map(r=>[r.id,{district:r.id,currentOriginal:fresh(),historicalLazyCandidate:null,actualAvailable:null}]));if(districts.size!==296)throw Error('national district coverage required');
 const currentIds=new Set();for(const {district,review} of records){if(review.kind!=='rural')continue;const d=districts.get(district);if(!d||currentIds.has(review.door))throw Error('duplicate current rural source');currentIds.add(review.door);
  const q=locate(map,review.door),a=reviewResidentialLot(q?.lot),same=q&&eq(a,review),independent=same&&review.legacyRoomKeys.length===1&&review.legacyRoomKeys[0]===review.door+'#101',beds=independent&&review.floors.every(f=>Number.isSafeInteger(f.mappedSleepingPlaces))?review.floors.reduce((n,f)=>n+f.mappedSleepingPlaces,0):null,model=independent?nativeClear(q.lot,{measurePolygon,policy}):null;
  // Exact source dimensions included so unknown/nonuniform typed-source geometry
  // never gets forced into a profile aggregate.
  const profile=independent?(q.lot.ruralHousingProfile??'untyped-original')+':'+q.lot.w+'x'+q.lot.footprint+'x'+q.lot.levels:'original-multi-address-or-source-unknown';
  add(d.currentOriginal,{profile,beds,model,policy});
 }
 const descriptorById=new Map(descriptors.map(d=>[d.district,d]));if(descriptorById.size!==44)throw Error('duplicate shard descriptor');for(const d of descriptors){const c=districts.get(d.district);if(!c)throw Error('historical shard district unknown');c.historicalLazyCandidate={...fresh(),sourceDigest:d.sha256,currentMapVerified:false,overlapWithCurrentSourceIds:0};}
 const modelCache=new Map(),census=await censusRuralShardCandidates(loader,descriptors,{onCandidate({id,profile,district,settlement,beds,levels}){
  const d=districts.get(district).historicalLazyCandidate,p=ruralHousingProfiles[profile],parity=Number(id.slice(5))%2,key=[profile,parity,levels].join(':');if(currentIds.has(id))d.overlapWithCurrentSourceIds++;
  if(!modelCache.has(key)){
   // Pure native geometry replay of actual digest-checked candidate receipt.
   // The original candidate ID is used only for its native parity, not mounted
   // in the current map, and no private source ID leaves this summary.
   const lot={plotId:id,ruralSettlement:settlement,ruralHousingProfile:profile,residentialRegistrationPending:true,use:'residential',units:1,levels,w:p.w,footprint:p.depth,name:'historical source geometry reference'};
   modelCache.set(key,nativeClear(lot,{measurePolygon,policy}));
  }
  add(d,{profile,beds,model:modelCache.get(key),policy});
 }});
 const rows=[...districts.values()].map(d=>{const v={...d,existingSourcePresent:d.currentOriginal.sourceHouses>0,historicalCandidateSourcePresent:!!d.historicalLazyCandidate};return {...v,districtDigest:hash(v)};});const value={scope:'rural-original-and-historical-candidate-clear-capacity-audit-v1',sourcePins,policy,policyDigest:hash(policy),currentOriginalHouseSourceCount:currentIds.size,historicalCandidateAddressCount:census.distinctCandidateAddresses,referenceModelCases:[...modelCache].map(([key,v])=>({key,model:v})),districts:rows,...auth};return {...value,summaryDigest:hash(value)};
}
export function verifyRuralSourceClearCapacityAudit(report,expectedDigest){
 if(!report||report.summaryDigest!==expectedDigest||!/^[0-9a-f]{64}$/.test(expectedDigest??''))return false;const {summaryDigest,...v}=report;if(hash(v)!==summaryDigest||report.scope!=='rural-original-and-historical-candidate-clear-capacity-audit-v1'||hash(report.policy)!==report.policyDigest||!Array.isArray(report.districts)||report.districts.length!==296||new Set(report.districts.map(d=>d.district)).size!==296||report.actualAvailable!==null||report.existingLegalUseChanged!==false||report.formalWriteAuthorized!==false)return false;
 let original=0,historical=0,shards=0;const valid=c=>c&&c.actualAvailable===null&&c.actualTenure===null&&c.sourceHouses===c.areaQualifiedReferenceHouses+c.areaShortfallReferenceHouses+c.areaUnknownHouses&&c.referenceBedsKnown===c.areaQualifiedReferenceBeds+c.areaShortfallReferenceBeds+c.areaUnknownKnownReferenceBeds&&c.clearReferenceKnownHouses===c.areaQualifiedReferenceHouses+c.areaShortfallReferenceHouses;
 for(const d of report.districts){const {districtDigest,...body}=d;if(hash(body)!==districtDigest||!valid(d.currentOriginal)||d.existingSourcePresent!==(d.currentOriginal.sourceHouses>0)||d.actualAvailable!==null)return false;original+=d.currentOriginal.sourceHouses;if(d.historicalLazyCandidate){if(!valid(d.historicalLazyCandidate)||!d.historicalCandidateSourcePresent||d.historicalLazyCandidate.currentMapVerified!==false)return false;shards++;historical+=d.historicalLazyCandidate.sourceHouses;}else if(d.historicalCandidateSourcePresent!==false)return false;}
 return shards===44&&original===report.currentOriginalHouseSourceCount&&historical===report.historicalCandidateAddressCount;
}
