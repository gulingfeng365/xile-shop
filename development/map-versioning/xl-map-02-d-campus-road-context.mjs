// B owner evidence for original doors/roads only. This adapter never turns
// local new-campus rectangles or original bus markers into new entrance rights.
import {createHash} from 'node:crypto';
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex'),sha=x=>createHash('sha256').update(x).digest('hex'),hex=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x),eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
export function createCampusRoadContext({summaryJson,expectedSummaryDigest,readDistrictEvidence,verifyOwnerSummary,maxCachedDistricts=2}={}){
 if(typeof summaryJson!=='string'||!hex(expectedSummaryDigest)||sha(summaryJson)!==expectedSummaryDigest||typeof readDistrictEvidence!=='function'||typeof verifyOwnerSummary!=='function'||!Number.isSafeInteger(maxCachedDistricts)||maxCachedDistricts<1)throw Error('B source summary pin required');
 const summary=JSON.parse(summaryJson);
 let pins,refs,sourceGeneration;
 if(summary.scope==='national-original-campus-external-source-summary-v1'){
  pins=summary.revision;refs=new Map(summary.districts.map(r=>[r.districtId,r]));sourceGeneration='historical-original-registry-observation';
  if(summary.districts?.length!==296||summary.actualLandRights!==null||summary.actualEmergencyVehicleAccess!==null||summary.actualTransportOperation!==null||summary.formalWriteAuthorized!==false)throw Error('B owner summary verification failed');
 }else if(summary.scope==='candidate-original-source-registry-refresh-exact-v1'){
  const c=summary.campus,b=summary.bus,{reviewDigest,...receipt}=c??{};
  if(c?.scope!=='candidate-original-campus-registry-refresh-v1'||!hex(reviewDigest)||hash(receipt)!==reviewDigest||c.districts?.length!==296||c.sourceOnly!==true||c.newCampusDualEntryProofCount!==0||c.actualCampusPlacement!==null||c.actualLandRights!==null||c.formalWriteAuthorized!==false||summary.actualCampusPlacement!==null||summary.actualTransitOperation!==null||summary.formalWriteAuthorized!==false||b?.newPin?.registryDigest!==c.newRegistryDigest||summary.registryDigest!==c.newRegistryDigest)throw Error('B original registry refresh receipt invalid');
  pins={...b.newPin,dManifestDigest:c.oldDManifestDigest};refs=new Map(c.districts.map(r=>[r.districtId,{districtId:r.districtId,candidates:r.sourceCandidates,digest:r.newDistrictEvidenceDigest}]));sourceGeneration='current-original-registry-refresh-observation';
 }else throw Error('B owner summary scope unknown');
 if(!hex(pins?.dManifestDigest)||!hex(pins?.manifestDigest)||refs.size!==296||verifyOwnerSummary(summary,expectedSummaryDigest)!==true)throw Error('B owner summary verification failed');
 const cache=new Map();let reads=0,readBytes=0;
 return Object.freeze({
  async read(q,c){
   if(q.roadEvidenceDigest!==expectedSummaryDigest||q.revision!==pins.sourceRevision||q.boundaryManifestDigest!==pins.manifestDigest||q.campusManifestDigest!==pins.dManifestDigest||c?.sourceRevision!==q.revision||c.sourceDistrictId!==q.districtId||c.boundaryManifestDigest!==q.boundaryManifestDigest||c.placement!==null)return null;
   const ref=refs.get(q.districtId);if(!ref||!hex(ref.digest))return null;
   let d=cache.get(q.districtId);
   if(!d){
    const raw=await readDistrictEvidence({districtId:q.districtId,digest:ref.digest});reads++;if(typeof raw!=='string')return null;readBytes+=Buffer.byteLength(raw);
    try{d=JSON.parse(raw)}catch{return null}
    if(hash(d)!==ref.digest||d.districtId!==q.districtId||d.candidates!==ref.candidates||d.rows?.length!==ref.candidates||d.newTwoEntranceProof!==0||d.placement!==null||d.actualLandRights!==null||d.actualTransportOperation!==null||d.actualEmergencyVehicleAccess!==null||d.formalWriteAuthorized!==false)return null;
   }else cache.delete(q.districtId);
   cache.set(q.districtId,d);while(cache.size>maxCachedDistricts)cache.delete(cache.keys().next().value);
   const r=d.rows.find(x=>x.candidateDigest===c.digest),s=r?.sourceEvidence;
   if(!r||r.status!=='blocked'||r.formalWriteAuthorized!==false||r.constructionEligible!==false||r.placement!==null||r.actualLandRights!==null||r.actualRoadAccess!==null||r.actualTransportOperation!==null||r.bothExternalEntrancesVerified!==false||r.internalAccessVerified!==false||!s||s.candidateDigest!==c.digest||s.sourceBuildingId!==c.sourceBuildingId||s.sourceDistrictId!==q.districtId||!eq(s.originalFootprint,c.sourceContext.originalFootprintRectWorld)||!eq(s.originalMarker,c.sourceContext.originalDoorWorld)||Object.entries(pins).some(([k,v])=>s.sourcePin[k]!==v))return null;
   const {sourceEvidenceDigest,...sb}=s;if(!hex(sourceEvidenceDigest)||hash(sb)!==sourceEvidenceDigest)return null;
   if(r.receiptDigest!==undefined){const {receiptDigest,...rb}=r;if(!hex(receiptDigest)||hash(rb)!==receiptDigest)return null}
   else if(s.originalPublicRegistryVerified!==false||r.reason!=='original-public-campus-source-pin-unverified')return null;
   const bus=s.originalBusConnection?.proof;
   if(bus&&(bus.actualBoardingPermission!==null||bus.actualTravelTime!==null||bus.walk?.boardingBerthVerified!==false||!Array.isArray(bus.sourceRoutePins)||bus.sourceRoutePins.some(p=>!hex(p.routeSourceDigest)||!bus.sourceRouteKeys.includes(p.routeKey))||!hex(bus.walk?.pathDigest)||!Number.isFinite(bus.walk?.distanceMetres)))return null;
   return {scope:'original-campus-road-observation-only-v1',sourceGeneration,currentRegistryDigest:pins.registryDigest,roadEvidenceDigest:expectedSummaryDigest,districtEvidenceDigest:ref.digest,candidateDigest:c.digest,sourceEvidenceDigest,receiptDigest:r.receiptDigest??null,originalMapSourceVerified:s.originalMapSourceVerified,originalPublicRegistryVerified:s.originalPublicRegistryVerified,originalLocalRoadEdgeObserved:s.originalLocalAccess?.status==='local-road-edge'||s.originalLocalAccess?.status==='local-road-edge-observed',originalBusMarkerProof:bus?{stationId:bus.stationId,sourceRouteKeys:bus.sourceRouteKeys,sourceRoutePins:bus.sourceRoutePins,distanceMetres:bus.walk.distanceMetres,staticOriginalBusHull:bus.originalBerthPose?.staticOriginalBusHull??null,apronRoadSamples:bus.walk.apronRoadSamples,boardingBerthVerified:false,actualBoardingPermission:null,actualTravelTime:null}:null,status:'blocked',reason:r.reason,actualRoadAccess:null,actualEmergencyVehicleAccess:null,actualLandRights:null,newTwoEntranceProof:false,formalWriteAuthorized:false};
  },
  stats:()=>({reads,readBytes,cachedDistricts:cache.size})
 });
}
