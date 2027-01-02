// Targeted static continuation of exact #2595 original signed facilities.
// No new land, no wider distance, no actual access, booking or allocation.
import {createHash} from 'node:crypto';
import {gunzipSync} from 'node:zlib';
import assert from 'node:assert/strict';
import {verifyLot,routeMetres} from '../../../site/city2d-map-contract.js';
import {serviceFloor} from '../../../site/city2d-rebuild-services.js';
import {measureFloor} from '../../../site/city2d-rebuild-area.js';
import {floorClear} from '../../../site/city2d-rebuild-physics.js';
import {streetGround} from '../../../site/city2d-rebuild-ground.js';
import {retainedWorld,surveyTiles} from './settlement-audit.mjs';
import {schoolCampusCandidate} from './school-campus-native-candidate.mjs';
import {openVerifiedSchoolBoundaryContext,expectedSchoolSourcePin} from './school-campus-site-review.mjs';
const maxM=1200,previousNodeLimit=2500,deltaNodeLimit=8000,maxAlternativeAttempts=12;
const inputSHA='d18432ad55f75525bf826c6f5b27e57036a8d58f0a93bd90a784b221b33f91ef',inputGzipSHA='13419a0f279d6db7b344a94b8d52d9d0f2bf77065092ea9a98ff5d70a841f5c6',inputBlob='bc874eb61aa575cbc686cdf17e77977a3e7c8dc7',priorManifestBlob='cbd3dc561b58c984ef56dbbbc4112e4feef0ae91';
const highOwner='YD-XL-XLC-YX/xlb-yd-xl-xlc-main-0001-8hp';
const sha=b=>createHash('sha256').update(b).digest('hex'),blob=t=>{const b=Buffer.from(t,'utf8');return createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex')},same=(a,b)=>JSON.stringify(a)===JSON.stringify(b),digest=x=>sha(Buffer.from(JSON.stringify(x)));
const rights={actualSharedSchoolAccess:null,actualFacilityOpening:null,actualAdmissionCapacity:null,actualAvailableTrainingPlaces:null,actualBooking:null,actualSchoolEntitlement:null,actualAllocation:null,actualOutdoorFieldRights:null,actualLandRights:null,actualNewPlacement:null,formalWriteAuthorized:false,mayActivate:false};
const point=(a,b)=>Array.isArray(a)&&Array.isArray(b)&&a.length===2&&b.length===2&&a.every((v,i)=>Math.abs(v-b[i])<=1e-6),distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])/24;
const within=(path,surface)=>path.every((b,i)=>{const a=path[Math.max(0,i-1)];return surface.contains([Math.min(a[0],b[0])-8,Math.min(a[1],b[1])-8,Math.abs(a[0]-b[0])+16,Math.abs(a[1]-b[1])+16]);});
function reason(route,a,b,surface){
 if(!route)return 'original-native-route-not-found-or-node-bound';
 if(!Array.isArray(route.points)||!route.points.length||!point(route.points[0],a)||!point(route.points.at(-1),b))return 'original-endpoint-mismatch';
 if(!Number.isFinite(route.distanceM)||route.distanceM<distance(a,b)-1e-6||Math.abs(route.distanceM-routeMetres(route.points))>1e-6)return 'original-distance-proof-mismatch';
 if(route.distanceM>maxM)return 'original-route-exceeds-1200m';
 if(!within(route.points,surface))return 'original-route-outside-signed-district-clearance';
 return null;
}
function verifyFacility(view,record,cache){
 const lot=view.locate(record.sourceId);assert.ok(lot&&lot.spec.kind==='service'&&lot.spec.type==='sports'&&lot.spec.use==='civic'&&lot.settlementId===record.settlementId&&
 same(lot.point,record.originalDoor)&&same(lot.threshold,record.originalThreshold)&&same(lot.rect,record.originalFootprint)&&digest(lot.spec)===record.originalSpecDigest);
 verifyLot(lot);if(!cache.has(record.originalSpecDigest)){
  const plan=serviceFloor(lot.spec,1),gyms=plan.rooms.filter(r=>r.kind==='gym'),observed=gyms.map(r=>({roomId:r.id,areaM2:r.rect[2]*r.rect[3]/576,designTrainingPlaces:r.capacity??null,door:r.door,localAccessRoute:[plan.entry,plan.corridor,[r.door[0],plan.corridor[1]],r.door]}));
  assert.ok(same(observed,record.originalGroundGymRooms)&&same(measureFloor(lot.spec,plan),record.originalGroundMetrics)&&same(plan.entry,record.originalGroundEntry)&&observed.every(r=>r.localAccessRoute.every((b,i)=>floorClear(lot.spec,plan,r.localAccessRoute[Math.max(0,i-1)],b))));
  cache.add(record.originalSpecDigest);
 }
 return lot;
}
function priorGuards(input,manifest){
 assert.ok(input.scope==='actual-original-school-sports-targeted-delta-input-v1'&&input.manifestBlob===priorManifestBlob&&input.highTarget===highOwner&&input.highCount===32&&input.highRows.length===32&&input.unresolved.length===170&&input.districts.length===44&&manifest.aggregate.selected===2674&&manifest.aggregate.maxPotentialSchoolLinksToOneOriginalFacility===32);
 const ids=new Set([...input.highRows,...input.unresolved].map(r=>r.district+'/'+r.sourceId));assert.equal(ids.size,202);
 const counts=new Map(input.priorLinkCounts);assert.equal(counts.size,633);assert.equal([...counts.values()].reduce((a,b)=>a+b,0),2674);assert.equal(counts.get(highOwner),32);
 let far=0,empty=0,farOnly=0,withNull=0;
 for(const r of input.unresolved){assert.equal(r.state,'no-route-verified-within-bounded-original-graph');assert.equal(r.selected,null);assert.ok(r.trials.length===r.eligibleIndoorFacilities&&r.trials.length<=maxAlternativeAttempts);
  let n=0;for(const t of r.trials){assert.equal(t.state,'forward-not-verified');if(t.observedDistanceM===null){empty++;n++;}else{assert.ok(t.observedDistanceM>maxM);far++;}}
  if(n)withNull++;else farOnly++;
 }
 assert.equal(far,377);assert.equal(empty,131);assert.equal(farOnly,94);assert.equal(withNull,76);
 for(const r of input.highRows)assert.ok(r.state==='one-same-settlement-existing-gym-original-walk-verified'&&r.district+'/'+r.selected.sourceId===highOwner&&r.selected.originalForwardM<=maxM&&r.selected.originalReverseM<=maxM);
 return {counts,far,empty,farOnly,withNull};
}
export function reviewOriginalSchoolSportsTargetedDelta(mapRoot,inputB64,priorManifestText,{progress}={}){
 if(blob(inputB64)!==inputBlob||blob(priorManifestText)!==priorManifestBlob)throw Error('exact original targeted sports input and prior manifest required');
 const gz=Buffer.from(inputB64,'base64'),raw=gunzipSync(gz);assert.equal(sha(gz),inputGzipSHA);assert.equal(sha(raw),inputSHA);
 const input=JSON.parse(raw),manifest=JSON.parse(priorManifestText),guard=priorGuards(input,manifest);
 const ctx=openVerifiedSchoolBoundaryContext(mapRoot),refs=new Map(ctx.artifact.manifest.districts.map(r=>[r.id,r])),original=surveyTiles(retainedWorld(ctx.artifact)),districtMap=new Map(input.districts.map(d=>[d.district,d])),priorDistrictMap=new Map(manifest.districts.map(d=>[d.district,d])),facilitySpecChecks=new Set();
 const hypothetical=new Map(guard.counts),resultUnresolved=[],resultHigh=[];
 let active=null;
 function get(district){
  if(active?.district===district)return active;const d=districtMap.get(district),ref=refs.get(district),prior=priorDistrictMap.get(district),{view,districtSurface,adminDigest}=ctx.districtFor(district);
  assert.ok(d&&ref&&prior&&d.rawSHA===prior.rawSHA&&d.sourceDigest===ref.digest&&d.adminDigest===adminDigest&&ref.adminDigest===adminDigest&&d.facilities.length===prior.sports);
  active={district,d,view,districtSurface,ground:streetGround(view,original),byId:new Map(d.facilities.map(f=>[f.sourceId,f]))};return active;
 }
 function reviewRow(row,kind){
  const a=get(row.district),school=a.view.locate(row.sourceId),native=school&&schoolCampusCandidate(school);
  assert.ok(school&&native&&native.existingAcademicSeats===850&&school.settlementId===row.settlementId&&same(school.point,row.originalSchoolDoor)&&same(school.threshold,row.originalSchoolThreshold)&&same(school.rect,row.originalSchoolFootprint));
  const eligible=a.d.facilities.filter(f=>f.type==='sports'&&f.state==='original-ground-gym-planar-access-verified'&&f.settlementId===school.settlementId&&distance(school.point,f.originalDoor)<=maxM)
   .map(f=>({f,lowerBoundM:distance(school.point,f.originalDoor),key:row.district+'/'+f.sourceId}));assert.equal(eligible.length,row.eligibleIndoorFacilities);
  const prior=new Map(row.trials.map(t=>[t.sourceId,t])),attempts=[],skip=[],base={district:row.district,sourceId:row.sourceId,originalSchoolDoor:row.originalSchoolDoor,originalSchoolThreshold:row.originalSchoolThreshold,originalSchoolFootprint:row.originalSchoolFootprint,
   originalSchoolType:row.originalSchoolType,originalAcademicSeats:850,settlementId:row.settlementId,originalSourceDigest:a.d.sourceDigest,originalAdminDigest:a.d.adminDigest,priorState:row.state,priorSelected:row.selected?.sourceId??null,priorEligible:row.eligibleIndoorFacilities,...rights};
  if(kind==='recover')for(const q of eligible)assert.ok(prior.has(q.f.sourceId));
  const pending=eligible.filter(q=>{if(kind==='alternate'&&q.key===highOwner)return false;const t=prior.get(q.f.sourceId);
   if(t?.observedDistanceM>maxM){skip.push({sourceId:q.f.sourceId,lowerBoundM:q.lowerBoundM,previousDistanceM:t.observedDistanceM,state:'retained-original-route-over-1200m-no-retry'});return false}
   if(kind==='recover')assert.ok(t?.observedDistanceM===null);
   return true;
  }).sort((x,y)=>kind==='alternate'?(hypothetical.get(x.key)??0)-(hypothetical.get(y.key)??0)||x.lowerBoundM-y.lowerBoundM||x.f.sourceId.localeCompare(y.f.sourceId):x.lowerBoundM-y.lowerBoundM||x.f.sourceId.localeCompare(y.f.sourceId));
  let candidate=null;
  for(const q of pending.slice(0,maxAlternativeAttempts)){
   const f=q.f;verifyFacility(a.view,f,facilitySpecChecks);
   const forward=a.ground.walk(school.point,f.originalDoor,{limit:deltaNodeLimit}),why=reason(forward,school.point,f.originalDoor,a.districtSurface);
   if(why){attempts.push({sourceId:f.sourceId,lowerBoundM:q.lowerBoundM,direction:'forward',state:why,observedDistanceM:forward?.distanceM??null});continue;}
   const reverse=a.ground.walk(f.originalDoor,school.point,{limit:deltaNodeLimit}),other=reason(reverse,f.originalDoor,school.point,a.districtSurface);
   if(other){attempts.push({sourceId:f.sourceId,lowerBoundM:q.lowerBoundM,direction:'reverse',state:other,observedDistanceM:reverse?.distanceM??null});continue;}
   attempts.push({sourceId:f.sourceId,lowerBoundM:q.lowerBoundM,state:'two-original-door-routes-verified'});
   candidate={sourceId:f.sourceId,originalFacilityDoor:f.originalDoor,originalFacilityThreshold:f.originalThreshold,originalFacilityFootprint:f.originalFootprint,originalFacilitySpecDigest:f.originalSpecDigest,
    originalForwardM:forward.distanceM,originalReverseM:reverse.distanceM,originalForward:forward.points,originalReverse:reverse.points,lowerBoundM:q.lowerBoundM,originalDesignTrainingPlaces:f.originalDesignTrainingPlaces,sameOriginalSettlement:true,priorPotentialSchoolLinks:guard.counts.get(q.key)??0,...rights};
   if(kind==='alternate'){
    const incumbent=hypothetical.get(highOwner),target=hypothetical.get(q.key)??0,move=target+1<incumbent;
    candidate.hypotheticalAlternativeSuggested=move;candidate.hypotheticalIncumbentLinksBefore=incumbent;candidate.hypotheticalAlternativeLinksBefore=target;
    if(move){hypothetical.set(highOwner,incumbent-1);hypothetical.set(q.key,target+1);}
   }
   break;
  }
  const state=candidate?(kind==='alternate'?'alternative-original-existing-gym-walk-verified':'recovered-original-existing-gym-walk-verified'):
   kind==='recover'&&pending.length===0?'all-original-verified-routes-over-1200m-retained':pending.length>maxAlternativeAttempts?'bounded-alternative-search-no-verified-route':'no-same-range-original-route-verified';
  return {...base,kind,state,skippedPriorOverDistance:skip,attempts,candidate,originalLinkRetainedUntilSeparateApproval:true};
 }
 // Concentrated target first, planning count changes only in a private hypothetical.
 for(const row of [...input.highRows].sort((a,b)=>a.sourceId.localeCompare(b.sourceId))){const r=reviewRow(row,'alternate');resultHigh.push(r);progress?.(r);}
 for(const row of [...input.unresolved].sort((a,b)=>a.district.localeCompare(b.district)||a.sourceId.localeCompare(b.sourceId))){const r=reviewRow(row,'recover');resultUnresolved.push(r);progress?.(r);}
 const alt=resultHigh.filter(r=>r.candidate),recover=resultUnresolved.filter(r=>r.candidate),moves=alt.filter(r=>r.candidate.hypotheticalAlternativeSuggested);
 assert.equal(resultHigh.length,32);assert.equal(resultUnresolved.length,170);assert.equal([...hypothetical.values()].reduce((a,b)=>a+b,0),2674);
 return {scope:'actual-original-school-sports-targeted-native-170-recovery-32-alternatives-v1',pin:expectedSchoolSourcePin,priorManifestBlob,inputSHA,inputGzipSHA,inputBlob,
  unchangedThresholdM:maxM,previousNodeLimit,deltaNodeLimit,sameOriginalSettlement:true,original2674LinksUnchanged:true,unresolved165NoLowerBoundNotRepeated:true,actualLandOrAccessChangeCount:0,
  originalFarOnlySchoolsNotRetried:guard.farOnly,originalSchoolsWithNullTrials:guard.withNull,originalFarTrialsNotRepeated:guard.far,
  originalNullTrialsPotentiallyRetried:guard.empty,recoveryActualRouteAttempts:resultUnresolved.reduce((n,r)=>n+r.attempts.length,0),
  originalConcentratedOwner:highOwner,originalConcentratedSchoolLinks:32,highSchoolAlternativesVerified:alt.length,hypotheticalBeneficialMoves:moves.length,
  hypotheticalConcentratedOwnerLinksAfter:hypothetical.get(highOwner),hypotheticalNationalMaxAfterHighOnly:Math.max(...hypothetical.values()),hypotheticalNotActualAllocation:true,
  newlyRecoveredSchoolWalkLinks:recover.length,remainingUnresolvedWithinSameThreshold:170-recover.length,originalIndoorRightsAndCapacityUnchanged:true,
  high:resultHigh,unresolved:resultUnresolved,...rights};
}
