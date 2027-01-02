// Optional long-distance source-planning suggestions, NOT an expansion of
// the 1200m verified school shared-access scope and NOT new route searches.
import assert from 'node:assert/strict';import {createHash} from 'node:crypto';import {gunzipSync} from 'node:zlib';
const manifestBlob='cbd3dc561b58c984ef56dbbbc4112e4feef0ae91',deltaBlob='2fc9f2ed0136d3d0473ae58fae9893c1877a5ed0',deltaSHA='beda5c5aa7663aa0d67d7f18132ce575284756f81ebd558250c4c6cc293f9da1',deltaGzipSHA='72f20213473be1f9590ba4aa5aa64829c83dcb11d3538a4eea9a023386a1936c';
const sha=b=>createHash('sha256').update(b).digest('hex'),blob=t=>{const b=Buffer.from(t,'utf8');return createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex')},distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])/24;
const stateNo='no-typed-same-settlement-gym-within-lower-bound',stateUnknown='no-route-verified-within-bounded-original-graph',optionalM=2000,verifiedM=1200;
const rights={actualSharedSchoolAccess:null,actualNewVerifiedSharedLink:false,actualForwardSignedSurfaceVerified:null,actualReverseRouteVerified:null,actualFacilityOpening:null,actualCapacity:null,actualBooking:null,actualLandRights:null,actualAllocation:null,formalWriteAuthorized:false,mayActivate:false};
export function reviewSchoolSportsOptionalLongDistancePlanning(manifestText,deltaB64,readPack){
 if(blob(manifestText)!==manifestBlob||blob(deltaB64)!==deltaBlob)throw Error('exact original sports proof and targeted delta required');
 const manifest=JSON.parse(manifestText),gz=Buffer.from(deltaB64,'base64'),raw=gunzipSync(gz);assert.equal(sha(gz),deltaGzipSHA);assert.equal(sha(raw),deltaSHA);const delta=JSON.parse(raw);
 assert.ok(manifest.aggregate.selected===2674&&manifest.aggregate.states[stateNo]===165&&manifest.aggregate.states[stateUnknown]===170&&delta.newlyRecoveredSchoolWalkLinks===0&&delta.remainingUnresolvedWithinSameThreshold===170&&delta.unchangedThresholdM===verifiedM&&delta.formalWriteAuthorized===false);
 const affected=new Map(manifest.districts.filter(d=>(d.states[stateNo]??0)+(d.states[stateUnknown]??0)>0).map(d=>[d.district,d])),retries=new Map(delta.unresolved.map(r=>[r.district+'/'+r.sourceId,r])),seen=new Set(),rows=[];
 for(const packRef of manifest.packs.filter(p=>p.districts.some(d=>affected.has(d)))){
  const content=readPack(packRef.path);assert.equal(blob(content),packRef.blob);const pack=JSON.parse(content);
  for(const record of pack.rows){const expected=affected.get(record.district);if(!expected)continue;assert.equal(record.rawSHA,expected.rawSHA);assert.equal(record.gzipSHA,expected.gzipSHA);
   const packed=Buffer.from(record.gzipBase64,'base64'),bytes=gunzipSync(packed);assert.equal(sha(packed),record.gzipSHA);assert.equal(sha(bytes),record.rawSHA);const d=JSON.parse(bytes);assert.equal(d.district,record.district);
   const facilities=d.originalTypedSportsFacilities.filter(f=>f.type==='sports'&&f.state==='original-ground-gym-planar-access-verified');
   for(const school of d.rows.filter(r=>r.state===stateNo||r.state===stateUnknown)){
    const identity=d.district+'/'+school.sourceId;assert.ok(!seen.has(identity)&&school.selected===null&&school.originalAcademicSeats===850);seen.add(identity);
    const candidates=facilities.filter(f=>f.settlementId===school.settlementId).map(f=>({f,lowerBoundM:distance(school.originalSchoolDoor,f.originalDoor)})).filter(x=>x.lowerBoundM<=optionalM).sort((a,b)=>a.lowerBoundM-b.lowerBoundM||a.f.sourceId.localeCompare(b.f.sourceId));
    if(school.state===stateNo)assert.ok(candidates.every(c=>c.lowerBoundM>verifiedM));
    const measured=[];
    if(school.state===stateUnknown){const retry=retries.get(identity);assert.ok(retry&&retry.candidate===null);for(const t of school.trials)if(t.observedDistanceM>verifiedM&&t.observedDistanceM<=optionalM)measured.push({sourceId:t.sourceId,observedForwardM:t.observedDistanceM,source:'prior-native-forward-observed-over-1200m'});
     for(const t of retry.attempts)if(t.direction==='forward'&&t.observedDistanceM>verifiedM&&t.observedDistanceM<=optionalM)measured.push({sourceId:t.sourceId,observedForwardM:t.observedDistanceM,source:'targeted-native-forward-observed-over-1200m'});}
    measured.sort((a,b)=>a.observedForwardM-b.observedForwardM||a.sourceId.localeCompare(b.sourceId));
    const describe=f=>({sourceId:f.sourceId,originalFacilityDoor:f.originalDoor,originalFacilityThreshold:f.originalThreshold,originalFacilityFootprint:f.originalFootprint,originalDesignTrainingPlaces:f.originalDesignTrainingPlaces});
    const best=measured[0],owner=best?candidates.find(x=>x.f.sourceId===best.sourceId):null;assert.ok(!best||owner);
    rows.push({district:d.district,sourceDigest:d.sourceDigest,adminDigest:d.adminDigest,sourceId:school.sourceId,settlementId:school.settlementId,originalSchoolDoor:school.originalSchoolDoor,originalSchoolThreshold:school.originalSchoolThreshold,
     current1200State:school.state,optionalNoNewRouteSearch:true,optionalLowerBoundCandidateCount:candidates.length,
     optionalNearestLowerBoundCandidate:candidates[0]?{...describe(candidates[0].f),euclideanLowerBoundM:candidates[0].lowerBoundM,notRouteDistance:true}:null,
     optionalObservedForwardCandidate:best?{...describe(owner.f),euclideanLowerBoundM:owner.lowerBoundM,observedForwardM:best.observedForwardM,source:best.source,notSignedForwardOrReverseVerification:true}:null,
     optionalState:best?'observed-forward-over-1200m-within-2000m-unverified-share':candidates.length?'only-original-typed-gym-lower-bound-within-2000m':'no-same-settlement-gym-within-2000m-lower-bound',...rights});
   }
  }
 }
 assert.equal(rows.length,335);assert.equal(seen.size,335);assert.equal(rows.filter(r=>r.current1200State===stateNo).length,165);assert.equal(rows.filter(r=>r.current1200State===stateUnknown).length,170);
 const count=(set,k)=>Object.fromEntries(Object.entries(Object.groupBy(set,r=>r[k])).map(([a,b])=>[a,b.length]));
 return {scope:'optional-long-distance-planning-from-immutable-original-source-proof-v1',priorManifestBlob:manifestBlob,targetedDeltaBlob:deltaBlob,verifiedSharedThresholdUnchangedM:verifiedM,optionalPlanningLowerBoundThresholdM:optionalM,original2674VerifiedLinksUnchanged:true,actualNewVerifiedLinks:0,actualNewRouteSearches:0,
  originalUnresolved335:rows.length,optionalStates:count(rows,'optionalState'),noLowerBoundAt1200Optional:count(rows.filter(r=>r.current1200State===stateNo),'optionalState'),unverifiedAt1200Optional:count(rows.filter(r=>r.current1200State===stateUnknown),'optionalState'),
  noAdditionalLandOrOutdoorInferred:true,rows,...rights};
}

// Better load-only planning example from already verified alternatives: minimize
// number of hypothetical changes and forbid increased max one-way walking.
// No additional route search, no reservation or assignment.
const originalTargetBlob='bc874eb61aa575cbc686cdf17e77977a3e7c8dc7',originalTargetSHA='d18432ad55f75525bf826c6f5b27e57036a8d58f0a93bd90a784b221b33f91ef',originalTargetGzipSHA='13419a0f279d6db7b344a94b8d52d9d0f2bf77065092ea9a98ff5d70a841f5c6';
export function reviewNoLongerHighConcentrationAlternativePlanning(inputB64,deltaB64){
 if(blob(inputB64)!==originalTargetBlob||blob(deltaB64)!==deltaBlob)throw Error('exact original sports target and delta required');
 const ib=Buffer.from(inputB64,'base64'),ir=gunzipSync(ib),db=Buffer.from(deltaB64,'base64'),dr=gunzipSync(db);assert.equal(sha(ib),originalTargetGzipSHA);assert.equal(sha(ir),originalTargetSHA);assert.equal(sha(db),deltaGzipSHA);assert.equal(sha(dr),deltaSHA);
 const p=JSON.parse(ir),q=JSON.parse(dr),old=p.highTarget,original=new Map(p.highRows.map(r=>[r.sourceId,r])),loads=new Map(p.priorLinkCounts);
 assert.equal(loads.get(old),32);assert.equal(q.high.length,32);assert.equal(q.highSchoolAlternativesVerified,32);assert.equal([...loads.values()].reduce((a,b)=>a+b,0),2674);
 const oldMax=Math.max(...loads.values()),otherMax=Math.max(...[...loads.entries()].filter(([k])=>k!==old).map(([,n])=>n));
 const available=q.high.filter(r=>r.candidate&&Math.max(r.candidate.originalForwardM,r.candidate.originalReverseM)<=Math.max(original.get(r.sourceId).selected.originalForwardM,original.get(r.sourceId).selected.originalReverseM)+1e-6)
  .map(r=>{const x=original.get(r.sourceId),target=r.district+'/'+r.candidate.sourceId;assert.ok(target!==old&&r.candidate.sameOriginalSettlement&&r.candidate.mayActivate===false);
   return {school:r.sourceId,target,priorForwardM:x.selected.originalForwardM,priorReverseM:x.selected.originalReverseM,alternativeForwardM:r.candidate.originalForwardM,alternativeReverseM:r.candidate.originalReverseM,oldTargetPotentialLinks:loads.get(target)??0,...rights};})
  .sort((a,b)=>(Math.max(a.alternativeForwardM,a.alternativeReverseM)-Math.max(a.priorForwardM,a.priorReverseM))-(Math.max(b.alternativeForwardM,b.alternativeReverseM)-Math.max(b.priorForwardM,b.priorReverseM))||a.school.localeCompare(b.school));
 const proposed=[];for(const r of available){if(loads.get(old)<=otherMax)break;if((loads.get(r.target)??0)+1>otherMax)continue;loads.set(old,loads.get(old)-1);loads.set(r.target,(loads.get(r.target)??0)+1);proposed.push(r);}
 const lowerBoundMoves=oldMax-otherMax;
 return {scope:'optional-no-longer-walk-high-concentration-hypothetical-planning-v1',originalOwner:old,oldNationalMax:oldMax,otherExistingNationalMax:otherMax,
  allNoLongerAlternatives:available,minimumPossibleMovesLowerBound:lowerBoundMoves,proposedMinimalNoLongerMoves:proposed,achievesLowerBound:proposed.length===lowerBoundMoves&&loads.get(old)<=otherMax,
  originalOwnerHypotheticalLinksAfter:loads.get(old),nationalHypotheticalMaxAfter:Math.max(...loads.values()),hypotheticalLinkTotal:[...loads.values()].reduce((a,b)=>a+b,0),actualNewRouteSearches:0,actualAllocation:null,actualSharedUse:null,mayActivate:false,formalWriteAuthorized:false};
}
