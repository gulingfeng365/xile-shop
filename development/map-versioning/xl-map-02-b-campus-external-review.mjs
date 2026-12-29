// D unplaced multi-building campus local plans are never world geometry.
// Read only original public building/marker, local road and existing authored
// bus source; an actual mapped secondary campus door/parcel frame is absent.
import {createHash} from 'node:crypto';
import {mapCities} from '../../site/city2d-cities.js';
import {districtAtKm} from '../../site/city2d-district-infill-geography.js';
import {pixelsPerKm} from '../../site/city2d-grid.js';
import {width,originY} from '../../site/city2d-region.js';
import {surveyBusBerth} from '../../site/city2d-physical-bus.js';
import {clearDriveHull} from '../../site/city2d-drive-ground.js';
import {transitSize} from '../../site/city2d-vehicles.js';
import {localDoorAccess} from './xl-map-02-b-access.mjs';
import {originalRoadGroundAt} from './xl-map-02-b-physical-review.mjs';
import {readCityBusSourceSpecs} from './xl-map-02-b-transit-transfer.mjs';
import {proveOriginalDoorToMappedStation,routeSourceDigest} from './xl-map-02-b-door-bus-composition.mjs';
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex'),eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b),pt=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite),dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const district=p=>districtAtKm(p.map(v=>v/pixelsPerKm)),model=transitSize['公交'].slice(0,2).map(v=>v/2);
const auth={candidateOnly:true,formalWriteAuthorized:false,constructionEligible:false,placement:null,actualLandRights:null,actualRoadAccess:null,actualTransportOperation:null,actualEmergencyVehicleAccess:null,actualOperatingCapacity:null,originalRoadPreserved:false,neighbourCollisionFree:false,bothExternalEntrancesVerified:false,internalAccessVerified:false};
function adjacent(a,b){return a.key===b.key||Math.abs(a.x-b.x)===width&&a.y===b.y||a.x===b.x&&[560,720,880].includes(Math.abs(a.y-b.y));}
export function createCampusExternalSourceReview(world,{index,locator,registry,registryPin,dManifest,expectedDManifestDigest,readD,verifyDManifest,readCurrentPins,dSourceCommit=null,maxStationAttempts=2}={}){
 const {digest,...body}=dManifest??{};
 if(index?.shards?.length!==296||!locator?.checkRectangle||!registry?.summary(registryPin)||registryPin.revision!==index.pin.sourceRevision||registryPin.manifestDigest!==index.pin.manifestDigest||dManifest?.revision!==index.pin.sourceRevision||dManifest?.boundaryManifestDigest!==index.pin.manifestDigest||dManifest?.districts?.length!==296||digest!==expectedDManifestDigest||hash(body)!==digest||typeof verifyDManifest!=='function'||!verifyDManifest(dManifest)||typeof readD!=='function'||typeof readCurrentPins!=='function'||dSourceCommit!==null&&!/^[0-9a-f]{40}$/.test(dSourceCommit)||!Number.isSafeInteger(maxStationAttempts)||maxStationAttempts<1||maxStationAttempts>3)throw Error('exact D campus, A registry and owner pins required');
 const shards=new Map(index.shards.map(s=>[s.districtId,s.digest])),refs=new Map(dManifest.districts.map(d=>[d.districtId,d]));
 if(shards.size!==296||refs.size!==296||[...shards.keys()].some(id=>!refs.has(id)))throw Error('exact original national district index required');
 const revision={sourceRevision:index.pin.sourceRevision,manifestDigest:index.pin.manifestDigest,registryDigest:registryPin.registryDigest,dManifestDigest:digest};
 const stationCache=new Map(),ownerRows=new Map(),originalCache=new Map();
 function fresh(districtId){try{const p=readCurrentPins();return p.dManifestDigest===digest&&eq(p.indexPin,index.pin)&&eq(p.registryPin,registryPin)&&p.shardDigests?.[districtId]===shards.get(districtId)}catch{return false}}
 function stations(cityId){
  if(stationCache.has(cityId))return stationCache.get(cityId);
  const city=mapCities.findIndex(c=>c.id===cityId),by=new Map();
  for(const spec of readCityBusSourceSpecs(city))for(const s of spec.stops){
   const tile=world.at(s.i*width+300,originY(s.j)+200),id='stop'+tile?.key,stop=tile?.stops?.[id],p=stop?.slice(0,2);
   if(!tile||!pt(p)||stop[2]!=='公交站'||stop[3]!=='查看公交站牌')continue;
   const old=by.get(id);if(old){old.routePins.push({routeKey:spec.key,routeSourceDigest:routeSourceDigest(spec)});continue}
   const source=registry.readObject({...registryPin,kind:'bus-stop',id}),districtId=district(p);
   if(source?.status!=='source-record'||!eq(source.geometry.coordinates,p)||!source.districtIds.includes(districtId))continue;
   const berth=surveyBusBerth(world,s),berthPose=berth&&{point:[berth.x,berth.y],heading:berth.angle,staticOriginalBusHull:clearDriveHull(world,model,berth.x,berth.y,berth.angle)};
   by.set(id,{id,point:p,tile,tileKey:tile.key,districtId,sourceRecordDigest:source.recordDigest,routePins:[{routeKey:spec.key,routeSourceDigest:routeSourceDigest(spec)}],berthPose});
  }
  const rows=[...by.values()].map(r=>({...r,routePins:[...new Map(r.routePins.map(p=>[p.routeKey,p])).values()].sort((a,b)=>a.routeKey.localeCompare(b.routeKey))}));stationCache.set(cityId,rows);return rows;
 }
 function loadDistrict(id){
  if(ownerRows.has(id))return ownerRows.get(id);
  const ref=refs.get(id),d=readD(id,{expectedManifestDigest:digest,expectedDistrictDigest:ref?.digest});
  if(!d||d.districtId!==id||d.digest!==ref?.digest||d.candidates.length!==ref.candidateCount||d.actualAvailableLand!==null||d.actualCapacity!==null||d.formalWriteAuthorized!==false)throw Error('D original campus district evidence unverified '+id);
  const rows=new Map(d.candidates.map(c=>[c.sourceBuildingId,c]));if(rows.size!==d.candidates.length)throw Error('duplicate D original source ID');ownerRows.set(id,rows);return rows;
 }
 function source(candidate){
  const districtId=candidate?.sourceDistrictId,id=candidate?.sourceBuildingId,ref=refs.get(districtId);
  if(!ref||!fresh(districtId))return null;let c;try{c=loadDistrict(districtId).get(id)}catch{return null}
  if(!c||candidate.digest!==c.digest||!eq(c,candidate)||c.placement!==null||c.actualLandRights!==null||c.actualRoadCapacity!==null)return null;
  const k=districtId+'\0'+id+'\0'+c.digest;if(originalCache.has(k))return structuredClone(originalCache.get(k));
  const ctx=c.sourceContext,p=ctx.originalDoorWorld,b=registry.readObject({...registryPin,kind:'building',id}),e=registry.readObject({...registryPin,kind:'public-entrance',id});
  if(!pt(p))return null;
  // A's explicitly versioned D supplemental original-source adaptor is
  // only accepted with the supplied exact D owner source commit & scope;
  // arbitrary new claims or source records from another owner fail closed.
  const originalDClaim=v=>v.owner==='D-nonresidential'||(dSourceCommit&&v.owner==='D-original-supplemental'&&v.sourceCommit===dSourceCommit&&v.sourceRevision===index.pin.sourceRevision&&v.scope==='original-owner-supplemental-public-map-source-only');
  const registryVerified=b?.status==='source-record'&&e?.status==='source-record'&&b.claims.some(originalDClaim)&&e.claims.some(originalDClaim)&&eq(b.geometry.coordinates,ctx.originalFootprintRectWorld)&&eq(e.geometry.coordinates,p)&&b.districtIds.includes(districtId)&&e.districtIds.includes(districtId);
  const t=world.at(...p),lot=t?.lots?.find(l=>l.plotId===id);
  if(!lot||t.key!==ctx.sourceTileKey||!eq(t.stops?.[id]?.slice(0,2),p)||!eq([t.x+lot.u-lot.w/2,t.y+lot.v-lot.footprint,lot.w,lot.footprint],ctx.originalFootprintRectWorld))return null;
  const local=localDoorAccess(world,t,id),end=local.path?.at(-1),boundary=locator.checkRectangle({rectangle:ctx.originalFootprintRectWorld,declaredDistricts:[districtId]}),stationCandidates=registryVerified?stations(ref.cityId).filter(s=>s.districtId===districtId&&adjacent(t,s.tile)&&dist(p,s.point)>0&&dist(p,s.point)<=720).sort((a,b)=>dist(p,a.point)-dist(p,b.point)||a.id.localeCompare(b.id)):[];
  let stationProof=null,attempts=0;for(const s of stationCandidates.slice(0,maxStationAttempts)){attempts++;const proof=proveOriginalDoorToMappedStation(world,{station:s,door:{id,point:p,tileKey:t.key,districtId},cityId:ref.cityId,maxNodes:1600,allowAdjacent:true});
   if(proof&&proof.distanceMetres>0){stationProof={stationId:s.id,originalBusRecordDigest:s.sourceRecordDigest,sourceRouteKeys:s.routePins.map(p=>p.routeKey),sourceRoutePins:s.routePins,sourceStationMarker:s.point,originalBerthPose:s.berthPose,walk:proof,actualBoardingPermission:null,actualTravelTime:null};break}
  }
  const value={sourceBuildingId:id,sourceDistrictId:districtId,sourceTileKey:t.key,candidateDigest:c.digest,campusType:c.campusType,originalMapSourceVerified:true,originalPublicRegistryVerified:!!registryVerified,sourcePin:{...revision,shardDigest:shards.get(districtId),dDistrictDigest:ref.digest,buildingRecordDigest:registryVerified?b.recordDigest:null,entranceRecordDigest:registryVerified?e.recordDigest:null},originalFootprint:ctx.originalFootprintRectWorld,originalMarker:p,originalDistrictStrict:boundary.strictContainmentVerified,originalNeighbourContext:{ownerSourcePlotObservations:ctx.observedNeighbourPlots.length,ownerObservedOtherDistricts:[...new Set(ctx.observedNeighbourPlots.map(n=>n.sourceDistrictId).filter(id=>id!==districtId))].sort(),originalSharedPhysicalRoadVerified:false,actualParcelRights:null},originalLocalAccess:{...local,originalRoadEdgeGround:end?originalRoadGroundAt(world.at(...end),end):null},originalBusConnection:{candidateCount:stationCandidates.length,attempts,proof:stationProof,reason:!registryVerified?'original-public-campus-A-record-unverified':stationProof?'original-distinct-door-marker-static-only':stationCandidates.length?'original-bus-marker-path-unverified':'no-nearby-exact-original-authored-bus-marker'},actualExistingDoorAccessPermission:null,actualCampusSecondEntrance:null,actualExternalEmergencyAccess:null};
  const r={...value,sourceEvidenceDigest:hash(value)};originalCache.set(k,r);return structuredClone(r);
 }
 // D road owner gate deliberately refuses even geometrically plausible local
 // origin / A topology claims without the independently owner-approved world
 // parcel frame, actual both mapped exterior entrance and complete road
 // proofs. Existing source road information is useful but not candidate road.
 function readRoadOwner({candidate,components,topology,externalEntrances}={}){
  const s=source(candidate),fail=reason=>({scope:'candidate-campus-external-road-owner-blocked-v1',candidateDigest:candidate?.digest??null,status:'blocked',reason,sourceEvidence:s,proposedExternalEntranceWorld:null,...auth});
  if(!s||!s.originalPublicRegistryVerified)return fail('original-public-campus-source-pin-unverified');
  // Never reinterpret proposed local building/walkway geometry / a caller's
  // projected primary and secondary points as actual original map doors.
  const req={scope:'candidate-campus-external-road-owner-blocked-v1',status:'blocked',reason:'original-parcel-world-frame-and-two-external-road-entrance-owners-missing',candidateDigest:candidate.digest,sourceEvidence:s,localCandidateEntranceCount:candidate.localExternalEntrancesM.length,proposedExternalEntranceWorld:null,callerComponentFrameReceived:Array.isArray(components),callerTopologyFrameReceived:!!topology,callerEntranceFrameReceived:Array.isArray(externalEntrances),...auth};
  return {...req,receiptDigest:hash(req)};
 }
 function reviewDistrict(id){
  if(!fresh(id))throw Error('original campus district pins stale');const ref=refs.get(id),rows=[...loadDistrict(id).values()].map(candidate=>readRoadOwner({candidate}));
  return {districtId:id,cityId:ref.cityId,scopeStatus:rows.length?'original-campus-source-observations-only':'no-D-owner-campus-candidate-source-unknown',sourceFacilities:ref.sourceFacilities,candidates:rows.length,unresolvedSource:ref.unresolvedCount,fitExisting:ref.existingEnvelopeFitCount,originalMapVerified:rows.filter(r=>r.sourceEvidence?.originalMapSourceVerified).length,originalSourceVerified:rows.filter(r=>r.sourceEvidence?.originalPublicRegistryVerified).length,originalMapLocalRoadEdge:rows.filter(r=>r.sourceEvidence?.originalLocalAccess.status==='local-road-edge').length,originalLocalRoadEdge:rows.filter(r=>r.sourceEvidence?.originalPublicRegistryVerified&&r.sourceEvidence.originalLocalAccess.status==='local-road-edge').length,originalBusMarkerProof:rows.filter(r=>r.sourceEvidence?.originalBusConnection.proof).length,newTwoEntranceProof:0,rows,...auth};
 }
 return Object.freeze({revision,districtIds:[...shards.keys()],source,readRoadOwner,reviewDistrict});
}

// D/A consumers may bind these compact per-district original source receipts.
// A district without D candidate source remains unknown, not campus absence.
export function compactCampusExternalSummary(summary){
 if(summary?.scope!=='national-original-campus-external-source-summary-v1'||summary.districts?.length!==296||new Set(summary.districts.map(r=>r.districtId)).size!==296)throw Error('complete original campus evidence summary required');
 const columns=['districtId','cityId','scopeStatus','candidates','sourceFacilities','originalMapVerified','originalSourceVerified','originalMapLocalRoadEdge','originalLocalRoadEdge','originalBusMarkerProof','newTwoEntranceProof','digest'];
 return {scope:'national-original-campus-external-compact-summary-v1',sourceSummaryDigest:hash(summary),revision:summary.revision,totals:summary.totals,byType:summary.byType,originalBusReasonCounts:summary.originalBusReasonCounts,observedNeighbourPlotOccurrences:summary.observedNeighbourPlotOccurrences,otherDistrictNeighbourSources:summary.otherDistrictNeighbourSources,originalBusProofs:summary.originalBusProofs,districtColumns:columns,districts:summary.districts.map(r=>columns.map(k=>r[k])),actualLandRights:null,actualEmergencyVehicleAccess:null,actualTransportOperation:null,formalWriteAuthorized:false};
}

// Rebuild the same B27 source summary shape from exact district evidence
// under another independently verified candidate A source registry.
export function summarizeCampusExternalDistrictEvidence(report,revision){
 if(!Array.isArray(report)||report.length!==296||new Set(report.map(r=>r.districtId)).size!==296||!revision?.registryDigest)throw Error('complete original campus district evidence required');
 const totals={},byType={},originalBusReasonCounts={},originalBusProofs=[];let observedNeighbourPlotOccurrences=0,otherDistrictNeighbourSources=0;
 for(const r of report){
  for(const k of ['sourceFacilities','candidates','unresolvedSource','fitExisting','originalMapVerified','originalMapLocalRoadEdge','originalSourceVerified','originalLocalRoadEdge','originalBusMarkerProof','newTwoEntranceProof'])totals[k]=(totals[k]??0)+r[k];
  if(r.newTwoEntranceProof!==0||r.formalWriteAuthorized!==false)throw Error('unexpected campus placement evidence');
  for(const row of r.rows){const s=row.sourceEvidence,key=s?.campusType??'original-source-unverified',stat=byType[key]??={candidates:0,originalMap:0,registry:0,mapLocal:0,local:0,bus:0,berth:0,roadLip:0};stat.candidates++;
   if(s){const {sourceEvidenceDigest,...source}=s;if(hash(source)!==sourceEvidenceDigest||s.sourcePin.registryDigest!==revision.registryDigest||s.sourcePin.sourceRevision!==revision.sourceRevision||s.sourcePin.dManifestDigest!==revision.dManifestDigest||s.sourceDistrictId!==r.districtId)throw Error('original campus district source pin mismatch');
    originalBusReasonCounts[s.originalBusConnection.reason]=(originalBusReasonCounts[s.originalBusConnection.reason]??0)+1;
   }
   if(s?.originalMapSourceVerified){stat.originalMap++;observedNeighbourPlotOccurrences+=s.originalNeighbourContext.ownerSourcePlotObservations;if(s.originalNeighbourContext.ownerObservedOtherDistricts.length)otherDistrictNeighbourSources++;}
   if(s?.originalPublicRegistryVerified)stat.registry++;if(s?.originalLocalAccess.status==='local-road-edge')stat.mapLocal++;if(s?.originalPublicRegistryVerified&&s.originalLocalAccess.status==='local-road-edge')stat.local++;
   const p=s?.originalBusConnection.proof;if(p){originalBusProofs.push({sourceBuildingId:s.sourceBuildingId,sourceDistrictId:s.sourceDistrictId,campusType:s.campusType,sourceEvidenceDigest:s.sourceEvidenceDigest,sourcePin:s.sourcePin,connection:p});stat.bus++;if(p.originalBerthPose?.staticOriginalBusHull)stat.berth++;if(p.walk.apronRoadSamples)stat.roadLip++;}
  }
 }
 return {scope:'national-original-campus-external-source-summary-v1',revision,districts:report.map(r=>({districtId:r.districtId,cityId:r.cityId,scopeStatus:r.scopeStatus,candidates:r.candidates,sourceFacilities:r.sourceFacilities,originalMapVerified:r.originalMapVerified,originalSourceVerified:r.originalSourceVerified,originalMapLocalRoadEdge:r.originalMapLocalRoadEdge,originalLocalRoadEdge:r.originalLocalRoadEdge,originalBusMarkerProof:r.originalBusMarkerProof,newTwoEntranceProof:0,digest:hash(r)})),totals,byType,originalBusReasonCounts,observedNeighbourPlotOccurrences,otherDistrictNeighbourSources,originalBusProofs,actualLandRights:null,actualEmergencyVehicleAccess:null,actualTransportOperation:null,formalWriteAuthorized:false};
}
