// Candidate original-source registry refresh only. Old B27/B28 evidence
// remains pinned; new current candidate archive independently re-proved.
import {createHash} from 'node:crypto';
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex'),eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const auth={sourceOnly:true,candidateOnly:true,formalWriteAuthorized:false,actualTransitOperation:null,actualTravelTime:null,actualBoardingPermission:null,actualSeatAvailability:null,actualCampusPlacement:null,actualLandRights:null};
function validRoute(r){const {routeReviewDigest,...v}=r??{};return !!routeReviewDigest&&hash(v)===routeReviewDigest;}
function routeGeometry(r){return {routeKey:r.routeKey,sourceRouteDigest:r.routeSourceDigest,status:r.status,endpoints:r.endpoints?.map(e=>({id:e.id,point:e.point,tileKey:e.tileKey,districtId:e.districtId,originalBerth:e.originalBerth})),legs:r.legs?.map(l=>({direction:l.direction,poseCount:l.poseCount,sourceGeometryDigest:l.sourceGeometryDigest,sourceDistanceMetres:l.sourceDistanceMetres,originalStaticHullVerified:l.originalStaticHullVerified,originalSourceBerthAgreement:l.originalSourceBerthAgreement,compiledFrom:l.compiledFrom,compiledTo:l.compiledTo,districtTrace:l.districtTrace,shardPins:l.shardPins,transitions:l.transitions,unknownAdminSamples:l.unknownAdminSamples}))};}
export function compareOriginalBusRegistryRefresh(before,after){
 if(!Array.isArray(before)||!Array.isArray(after)||!before.length||before.length!==after.length||!before.every(validRoute)||!after.every(validRoute)||new Set(before.map(r=>r.routeKey)).size!==before.length||new Set(after.map(r=>r.routeKey)).size!==after.length)throw Error('complete exact original route observations required');
 const oldPin=before[0].revision,newPin=after[0].revision;
 if(!oldPin||!newPin||oldPin.registryDigest===newPin.registryDigest||oldPin.sourceRevision!==newPin.sourceRevision||oldPin.manifestDigest!==newPin.manifestDigest||before.some(r=>!eq(r.revision,oldPin))||after.some(r=>!eq(r.revision,newPin)))throw Error('distinct candidate registries over identical original source required');
 const map=new Map(after.map(r=>[r.routeKey,r])),oldMarkers=new Map(),newMarkers=new Map(),routes=[];
 for(const a of before){const b=map.get(a.routeKey);if(!b)throw Error('new original route source missing');
  for(const [source,markers] of [[a,oldMarkers],[b,newMarkers]])for(const e of source.endpoints){const old=markers.get(e.id),v={id:e.id,point:e.point,tileKey:e.tileKey,districtId:e.districtId,status:e.status,recordDigest:e.originalRegistryDigest};if(old&&!eq(old,v))throw Error('inconsistent original source marker');markers.set(e.id,v);}
  routes.push({routeKey:a.routeKey,originalGeometryUnchanged:eq(routeGeometry(a),routeGeometry(b)),oldRouteReviewDigest:a.routeReviewDigest,newRouteReviewDigest:b.routeReviewDigest,oldBothPinned:a.bothAOriginalMarkersPinned,newBothPinned:b.bothAOriginalMarkersPinned,oldLegGeometry:a.legs?.map(l=>l.sourceGeometryDigest)??[],newLegGeometry:b.legs?.map(l=>l.sourceGeometryDigest)??[]});
 }
 const markers=[];for(const [id,a] of oldMarkers){const b=newMarkers.get(id);if(!b)throw Error('new original source marker missing');markers.push({id,oldStatus:a.status,newStatus:b.status,oldRecordDigest:a.recordDigest,newRecordDigest:b.recordDigest,originalMapGeometryUnchanged:eq([a.point,a.tileKey,a.districtId],[b.point,b.tileKey,b.districtId])});}
 if(newMarkers.size!==oldMarkers.size)throw Error('source marker count changed');
 const result={scope:'candidate-original-bus-registry-refresh-v1',oldPin,newPin,routeCount:routes.length,markerCount:markers.length,geometryUnchangedRoutes:routes.filter(r=>r.originalGeometryUnchanged).length,originalMapGeometryUnchangedMarkers:markers.filter(r=>r.originalMapGeometryUnchanged).length,oldPinnedMarkers:markers.filter(r=>r.oldStatus==='original-source-marker-A-pinned').length,newPinnedMarkers:markers.filter(r=>r.newStatus==='original-source-marker-A-pinned').length,resolvedMarkers:markers.filter(r=>r.oldStatus==='original-source-marker-A-missing'&&r.newStatus==='original-source-marker-A-pinned').map(r=>r.id),previousPinnedRecordChanges:markers.filter(r=>r.oldStatus==='original-source-marker-A-pinned'&&r.oldRecordDigest!==r.newRecordDigest).map(r=>r.id),oldBothPinnedRoutes:routes.filter(r=>r.oldBothPinned).length,newBothPinnedRoutes:routes.filter(r=>r.newBothPinned).length,routes,markers,...auth};
 return {...result,reviewDigest:hash(result)};
}
export function compareOriginalCampusRegistryRefresh({oldSummary,oldDistricts,newDistricts,gapOriginalSource}={}){
 if(oldSummary?.scope!=='national-original-campus-external-source-summary-v1'||oldSummary.districts?.length!==296||oldDistricts?.length!==296||newDistricts?.length!==296||gapOriginalSource?.scope!=='original-campus-gap-marker-source-only-v1')throw Error('complete original campus source evidence required');
 const {reviewDigest,...gap}=gapOriginalSource;if(hash(gap)!==reviewDigest||gapOriginalSource.revision.registryDigest!==oldSummary.revision.registryDigest||gapOriginalSource.dManifestDigest!==oldSummary.revision.dManifestDigest)throw Error('old gap source proof changed');
 const oldRefs=new Map(oldSummary.districts.map(r=>[r.districtId,r.digest])),oldMap=new Map(oldDistricts.map(d=>[d.districtId,d])),newMap=new Map(newDistricts.map(d=>[d.districtId,d]));
 if(oldRefs.size!==296||oldMap.size!==296||newMap.size!==296)throw Error('original national district coverage mismatch');
 const gapBy=new Map(gapOriginalSource.rows.map(r=>[r.sourceBuildingId,r])),districts=[],newProofs=[],sourceChanges=[],oldUnknown=[],newUnknown=[],oldSourcePins=new Set(),newSourcePins=new Set();
 for(const [id,expected] of oldRefs){const a=oldMap.get(id),b=newMap.get(id);if(hash(a)!==expected||!b||a.candidates!==b.candidates)throw Error('original campus district source mismatch');
  const next=new Map(b.rows.map(r=>[r.candidateDigest,r]));if(next.size!==b.rows.length)throw Error('duplicate new source candidate');
  let preserved=0,oldBus=0,newBus=0,oldRegistry=0,newRegistry=0,newGapExact=0;
  for(const x of a.rows){const y=next.get(x.candidateDigest),s=x.sourceEvidence,t=y?.sourceEvidence;if(!s||!t||x.candidateDigest!==y.candidateDigest||s.sourcePin.dManifestDigest!==oldSummary.revision.dManifestDigest||t.sourcePin.dManifestDigest!==oldSummary.revision.dManifestDigest||s.sourcePin.manifestDigest!==t.sourcePin.manifestDigest||s.sourcePin.sourceRevision!==t.sourcePin.sourceRevision)throw Error('original campus source geometry missing');
   oldSourcePins.add(s.sourcePin.registryDigest);newSourcePins.add(t.sourcePin.registryDigest);
   if(eq([s.sourceBuildingId,s.originalMarker,s.originalFootprint,s.sourceTileKey,s.originalLocalAccess],[t.sourceBuildingId,t.originalMarker,t.originalFootprint,t.sourceTileKey,t.originalLocalAccess]))preserved++;
   if(s.originalPublicRegistryVerified)oldRegistry++;else oldUnknown.push(s.sourceBuildingId);
   if(t.originalPublicRegistryVerified)newRegistry++;else newUnknown.push(t.sourceBuildingId);
   if(!s.originalPublicRegistryVerified&&t.originalPublicRegistryVerified)sourceChanges.push({id:t.sourceBuildingId,oldSourceEvidenceDigest:s.sourceEvidenceDigest,newSourceEvidenceDigest:t.sourceEvidenceDigest,newBuildingRecordDigest:t.sourcePin.buildingRecordDigest,newEntranceRecordDigest:t.sourcePin.entranceRecordDigest});
   const p=s.originalBusConnection.proof,q=t.originalBusConnection.proof;if(p)oldBus++;if(q)newBus++;
   if(!p&&q){const oldGap=gapBy.get(t.sourceBuildingId),gapMatches=!!oldGap&&oldGap.markerId===q.stationId&&oldGap.walk?.pathDigest===q.walk.pathDigest;newGapExact+=Number(gapMatches);newProofs.push({sourceBuildingId:t.sourceBuildingId,districtId:id,sourceEvidenceDigest:t.sourceEvidenceDigest,originalOldGapEvidenceDigest:oldGap?.sourceEvidenceDigest??null,oldGapPathMatches:gapMatches,originalConnection:q});}
   if(p&&(!q||p.walk.pathDigest!==q.walk.pathDigest))throw Error('old pinned original marker path not retained');
   if(y.bothExternalEntrancesVerified!==false||y.constructionEligible!==false||y.actualRoadAccess!==null)throw Error('unexpected campus placement authority');
  }
  districts.push({districtId:id,sourceCandidates:a.candidates,originalGeometryLocalAccessPreserved:preserved,oldRegistry,newRegistry,oldBus,newBus,newGapExact,oldDistrictEvidenceDigest:expected,newDistrictEvidenceDigest:hash(b)});
 }
 if(oldSourcePins.size!==1||newSourcePins.size!==1||[...oldSourcePins][0]!==oldSummary.revision.registryDigest||[...newSourcePins][0]===oldSummary.revision.registryDigest)throw Error('campus current candidate source registry mismatch');
 const totals={};for(const r of districts)for(const k of ['sourceCandidates','originalGeometryLocalAccessPreserved','oldRegistry','newRegistry','oldBus','newBus','newGapExact'])totals[k]=(totals[k]??0)+r[k];
 const result={scope:'candidate-original-campus-registry-refresh-v1',oldRegistryDigest:oldSummary.revision.registryDigest,newRegistryDigest:[...newSourcePins][0],oldDManifestDigest:oldSummary.revision.dManifestDigest,totals,sourceChanges,oldUnknown,newUnknown,newProofs,districts,newCampusDualEntryProofCount:0,...auth};
 return {...result,reviewDigest:hash(result)};
}

// Durable original-source re-pin comparison, not a new registry or map. Split
// compact bus and campus data so independent owner consumers can read only
// the relevant exact source comparison.
export function compactOriginalRegistryRefreshSummary(result){
 if(result?.scope!=='candidate-original-source-registry-refresh-exact-v1'||!result.bus||!result.campus)throw Error('exact original registry refresh comparison required');
 const {reviewDigest:busDigest,routes,markers,...bus}=result.bus,{reviewDigest:campusDigest,districts,...campus}=result.campus;
 const {reviewDigest:bd,...bb}=result.bus,{reviewDigest:cd,...cb}=result.campus;
 if(hash(bb)!==bd||hash(cb)!==cd)throw Error('original registry refresh digest mismatch');
 const routeColumns=['routeKey','originalGeometryUnchanged','oldRouteReviewDigest','newRouteReviewDigest','oldBothPinned','newBothPinned','oldLegGeometry','newLegGeometry'],markerColumns=['id','oldStatus','newStatus','oldRecordDigest','newRecordDigest','originalMapGeometryUnchanged'],districtColumns=['districtId','sourceCandidates','originalGeometryLocalAccessPreserved','oldRegistry','newRegistry','oldBus','newBus','newGapExact','oldDistrictEvidenceDigest','newDistrictEvidenceDigest'];
 return {summary:{scope:'candidate-original-source-registry-refresh-durable-summary-v1',archiveDigest:result.archiveDigest,registryDigest:result.registryDigest,sourceSummaryDigest:hash(result),busReviewDigest:busDigest,campusReviewDigest:campusDigest,bus:{routeCount:bus.routeCount,markerCount:bus.markerCount,geometryUnchangedRoutes:bus.geometryUnchangedRoutes,originalMapGeometryUnchangedMarkers:bus.originalMapGeometryUnchangedMarkers,oldPinnedMarkers:bus.oldPinnedMarkers,newPinnedMarkers:bus.newPinnedMarkers,resolvedMarkers:bus.resolvedMarkers,oldBothPinnedRoutes:bus.oldBothPinnedRoutes,newBothPinnedRoutes:bus.newBothPinnedRoutes,previousPinnedRecordChanges:bus.previousPinnedRecordChanges},campus:{totals:campus.totals,sourceChanges:campus.sourceChanges,oldUnknown:campus.oldUnknown,newUnknown:campus.newUnknown,newProofs:campus.newProofs,newCampusDualEntryProofCount:campus.newCampusDualEntryProofCount},...auth},
  bus:{...bus,reviewDigest:busDigest,routeColumns,markerColumns,routes:routes.map(r=>routeColumns.map(k=>r[k])),markers:markers.map(r=>markerColumns.map(k=>r[k]))},
  campus:{...campus,reviewDigest:campusDigest,districtColumns,districts:districts.map(r=>districtColumns.map(k=>r[k]))}};
}
