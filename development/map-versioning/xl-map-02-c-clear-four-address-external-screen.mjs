// C44 source-exact road/geometry screening for the C43 new clear-area
// alternatives. No C40 old-gross candidate replay or official map write.
import {createHash} from 'node:crypto';
import {blockCoords} from '../../site/city2d-grid.js';
import {width,originY} from '../../site/city2d-region.js';
import {readDistrictCandidateArchive} from './xl-map-02-c-candidate-archive.mjs';
import {classifyClearFourAddressHistoricalGroup,verifyNationalClearFourAddressHistoricalClassification} from './xl-map-02-c-clear-four-address-national.mjs';
import {inspectAnchoredEnvelope} from './xl-map-02-c-placement.mjs';
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex'),eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b),sha=x=>typeof x==='string'&&/^[0-9a-f]{40}$/.test(x),digest=x=>typeof x==='string'&&/^[0-9a-f]{64}$/.test(x);
const auth={candidateOnly:true,actualAvailable:null,actualLandRights:null,actualExternalRoadClearance:null,actualFireEgressVerified:null,actualStructureVerified:null,formalWriteAuthorized:false,mayActivate:false,actualActivationCount:0};
const fields=['reviewedBuildings','reviewedAlternatives','localObservedConflictAlternatives','localCoverageUnknownAlternatives','bGroundObservedConflictAlternatives','bGroundUnknownAlternatives','bGroundNoObservedAlternatives','bGroundSampleCount','bGroundUnknownSampleCount','bRoadSampleCount','bFootwaySampleCount','bWaterSampleCount','bHullScreenedAlternatives','bHullObservedConflictAlternatives','bHullUnknownAlternatives','bHullNoObservedAlternatives','bHullNotScreenedAlternatives','bHullValidOriginalPoses','bHullLostPhysicalPoses','bHullLostMarginPoses','crossTileGroundAlternatives','combinedFiniteNoObservedAlternatives','buildingsWithCombinedFiniteNoObserved'];
const zero=()=>Object.fromEntries(fields.map(k=>[k,0]));
const valid=c=>fields.every(k=>Number.isSafeInteger(c[k])&&c[k]>=0)&&c.reviewedAlternatives===c.bGroundObservedConflictAlternatives+c.bGroundUnknownAlternatives+c.bGroundNoObservedAlternatives&&c.bHullScreenedAlternatives===c.bGroundNoObservedAlternatives&&c.reviewedAlternatives===c.bHullScreenedAlternatives+c.bHullNotScreenedAlternatives&&c.bHullScreenedAlternatives===c.bHullObservedConflictAlternatives+c.bHullUnknownAlternatives+c.bHullNoObservedAlternatives&&c.combinedFiniteNoObservedAlternatives<=c.bHullNoObservedAlternatives&&c.buildingsWithCombinedFiniteNoObserved<=c.reviewedBuildings;
const groundClass=g=>g?.status==='observed-original-road-ground-conflict'?'observed-conflict':g?.status==='no-conflict-in-bounded-ground-samples'&&g.limited===false&&g.unknown===0&&g.road===0&&g.footway===0&&g.water===0&&Number.isSafeInteger(g.tested)&&g.tested>0?'finite-no-observed':'unknown';
const hullClass=h=>h?.status==='observed-original-physical-hull-conflict'||h?.status==='observed-hypothetical-margin-hull-conflict'?'observed-conflict':h?.status==='no-hull-conflict-in-bounded-original-poses'&&Number.isSafeInteger(h.validOriginalPoseCount)&&h.validOriginalPoseCount>0&&h.lostPhysicalCount===0&&h.lostHypotheticalMarginCount===0?'finite-no-observed':'unknown';
const count=(x,k)=>Number.isSafeInteger(x?.[k])&&x[k]>=0?x[k]:0;
function getLot(map,id){const m=/^road-(0|[1-9]\d*)$/.exec(id??''),n=m&&Number(m[1]);if(!Number.isSafeInteger(n))return null;const c=blockCoords(Math.floor(n/4));if(!c)return null;const tile=map.at(c.i*width+420,originY(c.j)+220),lot=tile?.lots?.find(l=>l.plotId===id);return lot?{tile,lot}:null;}
function aggregate(results){
 const c=zero(),buildings=new Set(),available=new Set();
 for(const r of results){buildings.add(r.buildingId);c.reviewedAlternatives++;c.localObservedConflictAlternatives+=Number(r.localObservedConflict);c.localCoverageUnknownAlternatives+=Number(r.localCoverageUnknown);const g=r.ground,h=r.hull;
  c.bGroundObservedConflictAlternatives+=Number(r.groundClassification==='observed-conflict');c.bGroundUnknownAlternatives+=Number(r.groundClassification==='unknown');c.bGroundNoObservedAlternatives+=Number(r.groundClassification==='finite-no-observed');
  c.bGroundSampleCount+=count(g,'tested');c.bGroundUnknownSampleCount+=count(g,'unknown');c.bRoadSampleCount+=count(g,'road');c.bFootwaySampleCount+=count(g,'footway');c.bWaterSampleCount+=count(g,'water');c.crossTileGroundAlternatives+=Number((g?.sampledTileKeys?.length??0)>1);
  c.bHullScreenedAlternatives+=Number(r.hullScreened);c.bHullNotScreenedAlternatives+=Number(!r.hullScreened);c.bHullObservedConflictAlternatives+=Number(r.hullScreened&&r.hullClassification==='observed-conflict');c.bHullUnknownAlternatives+=Number(r.hullScreened&&r.hullClassification==='unknown');c.bHullNoObservedAlternatives+=Number(r.hullScreened&&r.hullClassification==='finite-no-observed');
  c.bHullValidOriginalPoses+=count(h,'validOriginalPoseCount');c.bHullLostPhysicalPoses+=count(h,'lostPhysicalCount');c.bHullLostMarginPoses+=count(h,'lostHypotheticalMarginCount');
  if(r.combinedFiniteNoObserved){c.combinedFiniteNoObservedAlternatives++;available.add(r.buildingId);}
 }
 c.reviewedBuildings=buildings.size;c.buildingsWithCombinedFiniteNoObserved=available.size;if(!valid(c))throw Error('external observation population mismatch');return c;
}
export function createClearFourAddressExternalScreen({map,archive,records,geometrySummary,expectedGeometryDigest,geometryOwnerCommit,boundaryOwnerCommit,bGroundOwnerCommit,bHullOwnerCommit,measurePolygon,boundaryLocator,localDoorAccess,screenRoadGround,screenBusHull}={}){
 if(!verifyNationalClearFourAddressHistoricalClassification(geometrySummary,expectedGeometryDigest,archive?.manifest?.digest)||!['geometryOwnerCommit','boundaryOwnerCommit','bGroundOwnerCommit','bHullOwnerCommit'].every(k=>sha({geometryOwnerCommit,boundaryOwnerCommit,bGroundOwnerCommit,bHullOwnerCommit}[k]))||!Array.isArray(records)||typeof measurePolygon!=='function'||!boundaryLocator||typeof localDoorAccess!=='function'||typeof screenRoadGround!=='function'||typeof screenBusHull!=='function')throw Error('exact C43 source and independent external owners required');
 const pin={sourceRevision:archive.manifest.sourcePins.mapRevision,archiveDigest:archive.manifest.digest,geometryDigest:expectedGeometryDigest,geometryOwnerCommit,boundaryOwnerCommit,bGroundOwnerCommit,bHullOwnerCommit};
 const original=new Map(records.map(r=>[r.review.door,r])),rows=new Map(geometrySummary.rows.map(r=>[r.districtId,r]));if(original.size!==records.length)throw Error('duplicate original source');
 const districtIds=[...rows.keys()];
 function planDistrict(id){
  const r=rows.get(id);if(!r)return null;const d=readDistrictCandidateArchive(archive,id,r.sourceDistrictDigest);if(!d)throw Error('historic district digest mismatch');
  const alternatives=[],counts={};for(const g of d.data.buildings)if(g.status==='consistent-envelope-and-core-reservation-only'){
   const source=original.get(g.door);if(!source||source.district!==id)throw Error('external source district mismatch');
   const q=classifyClearFourAddressHistoricalGroup(map,g,source.review,{measurePolygon});for(const [k,v] of Object.entries(q.counts))counts[k]=(counts[k]??0)+v;
   for(const a of q.alternatives){const v={buildingId:g.door,sourceDistrictDigest:r.sourceDistrictDigest,originalRect:g.sourceRect,originalDoor:g.originalDoorPoint,originalFacing:g.facing,candidateRect:a.rect,candidateCoreWorld:a.core,rotation:a.rotation,lateralBalance:a.lateralBalance,referenceFloors:q.counts.commonEnvelopeCandidateFloors,referenceRooms:q.counts.commonEnvelopeReferenceRooms};alternatives.push({...v,alternativeId:hash(v)});}
  }
  if(Object.entries(r.counts).some(([k,v])=>(counts[k]??0)!==v)||alternatives.length!==r.counts.commonEnvelopeAlternatives)throw Error('C43 original mathematical classification changed');
  const value={scope:'clear-four-address-external-plan-v1',districtId:id,pin,sourceDistrictDigest:r.sourceDistrictDigest,geometryRowDigest:r.rowDigest,sourceBuildings:r.counts.commonEnvelopeCandidateBuildings,alternatives};return {...value,planDigest:hash(value)};
 }
 function screenDistrict(plan){
  if(!plan||!eq(plan,planDistrict(plan.districtId)))throw Error('exact external district plan required');
  const results=[],doorRead=new Map();
  for(const q of plan.alternatives){const {tile,lot}=getLot(map,q.buildingId)??{};if(!tile||!lot)throw Error('original source lot disappeared');
   const local=inspectAnchoredEnvelope(map,tile,lot,q.candidateRect,{sampleStep:12});
   if(!eq(local.sourceRect,q.originalRect)||!eq(local.originalDoorPoint,q.originalDoor)||local.facing!==q.originalFacing)throw Error('original footprint or marker changed');
   const boundary=boundaryLocator.checkRectangle({rectangle:q.candidateRect,declaredDistricts:[plan.districtId]});
   if(!doorRead.has(q.buildingId))doorRead.set(q.buildingId,localDoorAccess(map,tile,q.buildingId));const access=doorRead.get(q.buildingId);
   const localObservedConflict=!!local.geometryConflicts,localCoverageUnknown=!boundary?.strictContainmentVerified||!local.doorOuterPointPreserved||local.unknownGroundSamples!==0||access?.status!=='local-road-edge';
   const bq={buildingId:q.buildingId,originalRect:q.originalRect,originalMarker:q.originalDoor,components:[q.candidateRect]},ground=screenRoadGround(map,bq),groundClassification=groundClass(ground),hullScreened=groundClassification==='finite-no-observed',hull=hullScreened?screenBusHull(map,bq):null,hullClassification=hullScreened?hullClass(hull):'not-screened';
   const combinedFiniteNoObserved=!localObservedConflict&&!localCoverageUnknown&&groundClassification==='finite-no-observed'&&hullClassification==='finite-no-observed';
   const value={alternativeId:q.alternativeId,buildingId:q.buildingId,localObservedConflict,localCoverageUnknown,localNeighborCount:local.neighbors.length,localCollisionBoxCount:local.collisionBoxes.length,localRoadSamples:local.roadSamples,localSidewalkSamples:local.sidewalkSamples,boundaryStrict:boundary?.strictContainmentVerified??false,originalDoorAccess:access?.status??null,ground,groundClassification,hullScreened,hull,hullClassification,combinedFiniteNoObserved,status:combinedFiniteNoObserved?'bounded-no-observed-owner-review-required':'observed-conflict-or-unverified-owner-review-required',...auth};
   results.push({...value,resultDigest:hash(value)});
  }
  const stats=aggregate(results);if(stats.reviewedBuildings!==plan.sourceBuildings||stats.reviewedAlternatives!==plan.alternatives.length)throw Error('source alternative count mismatch');
  const value={scope:'clear-four-address-external-district-v1',districtId:plan.districtId,pin,planDigest:plan.planDigest,stats,results,...auth};return {...value,districtDigest:hash(value)};
 }
 function verifyDistrict(report,plan=planDistrict(report?.districtId)){
  if(!report||!plan||report.scope!=='clear-four-address-external-district-v1'||report.planDigest!==plan.planDigest||!eq(report.pin,pin)||report.results?.length!==plan.alternatives.length||Object.keys(auth).some(k=>report[k]!==auth[k]))return false;
  const {districtDigest,...body}=report;if(hash(body)!==districtDigest)return false;
  for(let i=0;i<report.results.length;i++){const r=report.results[i],p=plan.alternatives[i];if(r.alternativeId!==p.alternativeId||r.buildingId!==p.buildingId||Object.keys(auth).some(k=>r[k]!==auth[k])||typeof r.localObservedConflict!=='boolean'||typeof r.localCoverageUnknown!=='boolean')return false;const {resultDigest,...v}=r;if(hash(v)!==resultDigest||r.groundClassification!==groundClass(r.ground)||r.hullScreened!==(r.groundClassification==='finite-no-observed')||r.hullClassification!==(r.hullScreened?hullClass(r.hull):'not-screened')||r.combinedFiniteNoObserved!==(!r.localObservedConflict&&!r.localCoverageUnknown&&r.groundClassification==='finite-no-observed'&&r.hullClassification==='finite-no-observed'))return false;}
  return eq(report.stats,aggregate(report.results))&&report.stats.reviewedBuildings===plan.sourceBuildings;
 }
 function summarize(reports){
  const seen=new Map();for(const r of reports){if(seen.has(r.districtId)||!verifyDistrict(r))throw Error('invalid or duplicate district external checkpoint');seen.set(r.districtId,r);}
  const out=districtIds.map(id=>{const source=rows.get(id),r=seen.get(id),buildings=source.counts.commonEnvelopeCandidateBuildings,alternatives=source.counts.commonEnvelopeAlternatives;return {districtId:id,geometryRowDigest:source.rowDigest,sourceBuildings:buildings,sourceAlternatives:alternatives,status:r?'screened-bounded-original-source':buildings?'not-reviewed':'no-source-candidate',stats:r?.stats??zero(),externalUnreviewedBuildings:r?0:buildings,externalUnreviewedAlternatives:r?0:alternatives,districtDigest:r?.districtDigest??null};});
  const totals=zero();for(const r of out)for(const k of fields)totals[k]+=r.stats[k];const value={scope:'clear-four-address-external-summary-v1',pin,rows:out,totals,sourceBuildings:geometrySummary.totals.commonEnvelopeCandidateBuildings,sourceAlternatives:geometrySummary.totals.commonEnvelopeAlternatives,reviewedSourceDistricts:out.filter(r=>r.sourceBuildings&&r.districtDigest).length,externalUnreviewedBuildings:out.reduce((n,r)=>n+r.externalUnreviewedBuildings,0),externalUnreviewedAlternatives:out.reduce((n,r)=>n+r.externalUnreviewedAlternatives,0),...auth};return {...value,summaryDigest:hash(value)};
 }
 return {districtIds,pin,planDistrict,screenDistrict,verifyDistrict,summarize};
}

// Public aggregate verifier accepts only exact separately pinned source
// geometry and owner-result digest, not the raw private candidate archive.
export function verifyClearFourAddressExternalSummary(report,expectedDigest,expectedGeometryDigest){
 if(!digest(expectedDigest)||report?.summaryDigest!==expectedDigest||report.scope!=='clear-four-address-external-summary-v1'||report.pin?.geometryDigest!==expectedGeometryDigest||report.rows?.length!==296||Object.keys(auth).some(k=>report[k]!==auth[k]))return false;
 const {summaryDigest,...body}=report;if(hash(body)!==summaryDigest||!eq(Object.keys(body),['scope','pin','rows','totals','sourceBuildings','sourceAlternatives','reviewedSourceDistricts','externalUnreviewedBuildings','externalUnreviewedAlternatives',...Object.keys(auth)]))return false;
 const p=report.pin;if(!digest(p.archiveDigest)||!digest(p.geometryDigest)||!['sourceRevision','geometryOwnerCommit','boundaryOwnerCommit','bGroundOwnerCommit','bHullOwnerCommit'].every(k=>sha(p[k])))return false;
 const total=zero(),seen=new Set(),num=x=>Number.isSafeInteger(x)&&x>=0;let sourceBuildings=0,sourceAlternatives=0,sourceDistricts=0,unreviewedBuildings=0,unreviewedAlternatives=0;
 for(const r of report.rows){
  if(!r||!eq(Object.keys(r),['districtId','geometryRowDigest','sourceBuildings','sourceAlternatives','status','stats','externalUnreviewedBuildings','externalUnreviewedAlternatives','districtDigest'])||typeof r.districtId!=='string'||seen.has(r.districtId)||!digest(r.geometryRowDigest)||!['sourceBuildings','sourceAlternatives','externalUnreviewedBuildings','externalUnreviewedAlternatives'].every(k=>num(r[k]))||!eq(Object.keys(r.stats),fields)||!valid(r.stats))return false;
  seen.add(r.districtId);const c=r.stats,reviewed=r.status==='screened-bounded-original-source';
  if(reviewed?(!digest(r.districtDigest)||c.reviewedBuildings!==r.sourceBuildings||c.reviewedAlternatives!==r.sourceAlternatives||r.externalUnreviewedBuildings!==0||r.externalUnreviewedAlternatives!==0):(r.districtDigest!==null||r.status!==(r.sourceBuildings?'not-reviewed':'no-source-candidate')||c.reviewedBuildings!==0||c.reviewedAlternatives!==0||r.externalUnreviewedBuildings!==r.sourceBuildings||r.externalUnreviewedAlternatives!==r.sourceAlternatives))return false;
  sourceBuildings+=r.sourceBuildings;sourceAlternatives+=r.sourceAlternatives;sourceDistricts+=Number(reviewed&&r.sourceBuildings>0);unreviewedBuildings+=r.externalUnreviewedBuildings;unreviewedAlternatives+=r.externalUnreviewedAlternatives;for(const k of fields)total[k]+=c[k];
 }
 return eq(total,report.totals)&&report.sourceBuildings===sourceBuildings&&report.sourceAlternatives===sourceAlternatives&&report.reviewedSourceDistricts===sourceDistricts&&report.externalUnreviewedBuildings===unreviewedBuildings&&report.externalUnreviewedAlternatives===unreviewedAlternatives;
}
