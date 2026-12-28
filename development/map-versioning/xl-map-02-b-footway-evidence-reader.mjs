// Current-pinned read-only view of B31–35 source evidence. Does not generate
// alternate routes or attach visual annotations to movement authority.
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {verifyOriginalNativeFootwayContinuityReceipt,verifyOriginalNativeFootwayGapReceipt} from './xl-map-02-b-native-footway-continuity.mjs';
import {reviewOriginalNativeGapSurvivingSubruns} from './xl-map-02-b-native-footway-gap-review.mjs';
import {verifyOriginalNativeJunctionCrossingReceipt} from './xl-map-02-b-native-junction-crossing.mjs';
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex'),eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b),load=name=>JSON.parse(readFileSync(new URL('./xl-map-02-b-'+name+'.json',import.meta.url)));
const auth={sourceOnly:true,candidateOnly:true,recommendationEligible:false,actualAccessPermission:null,actualLandRights:null,actualRoadClearance:null,actualTrafficOperation:null,actualTravelTime:null,actualSignalPermission:null,formalArrival:false,formalWriteAuthorized:false,activationEligible:false,constructionEligible:false};
const modes=['near','distant','vertical'];
function exactHash(r,key){if(!r)return false;const {[key]:digest,...body}=r;return typeof digest==='string'&&hash(body)===digest;}
function requestMatches(q,x){return !!q&&x.id===q.id&&x.districtId===q.districtId&&x.axis===q.axis&&x.side===q.side&&eq(x.run,q.run);}
export function createOriginalFootwayEvidenceReader(world,{reviewer,index,registryPin,readCurrentPins,readPointEvidence,readContinuityEvidence}={}){
 const summary=load('native-footway-continuity-summary'),modeSources=Object.fromEntries(modes.map(mode=>[mode,new Map(load('native-footway-continuity-'+mode).observations.map(r=>[r[0],r]))])),f=load('footway-run-f29-observation'),fc=load('native-footway-continuity-f29'),sub=load('native-footway-gap-review-observation'),junction=load('native-junction-crossing-observation'),marking=load('junction-marking-candidate-observation'),shards=new Map(index?.shards?.map(s=>[s.districtId,s.digest])??[]);
 if(shards.size!==296||!eq(reviewer?.sourcePin,summary.sourcePin)||registryPin?.registryDigest!==summary.sourcePin.registryDigest||typeof readCurrentPins!=='function'||typeof readPointEvidence!=='function'||typeof readContinuityEvidence!=='function'||!modes.every(m=>modeSources[m].size===296))throw Error('exact original source receipt directory and A registry required');
 const pin=id=>({...summary.sourcePin,shardDigest:shards.get(id)}),fresh=(id,expected)=>{try{const now=readCurrentPins();return shards.has(id)&&eq(pin(id),expected)&&eq(now.indexPin,index.pin)&&eq(now.registryPin,registryPin)&&now.shardDigests?.[id]===shards.get(id);}catch{return false;}};
 const denied=(requested,reason)=>({scope:'original-footway-evidence-query-v1',status:'unverified',reason,districtId:requested?.districtId??null,requestedMode:requested?.mode??null,id:requested?.id??null,pointEvidence:null,runEvidence:null,survivingSubrunEvidence:null,visualReview:null,path:null,...auth});
 function districtStatus(request){const {districtId,mode,expectedSourcePin}=request??{};if(!modes.includes(mode)||!fresh(districtId,expectedSourcePin))return denied(request,'original-source-pin-or-mode-unverified');const v=modeSources[mode].get(districtId);return {scope:'original-footway-district-mode-observation-v1',districtId,mode,sourcePin:pin(districtId),status:v[4],reason:v[5],sourcePointDistrictReviewDigest:v[1],originalPointProofDigest:v[2],districtContinuityDigest:v[3],runReviewDigest:v[6],sampleOnly:true,originalSourceReceiptSummaryOnly:true,...auth};}
 function readDistrictRows(x){const v=modeSources[x.mode]?.get(x.districtId);if(!v)return null;let row,c;try{row=readPointEvidence(x.mode,x.districtId);c=readContinuityEvidence(x.mode,x.districtId);}catch{return null;}
  if(!row||!c||row.districtId!==x.districtId||c.districtId!==x.districtId||!eq(row.sourcePin,pin(x.districtId))||row.districtReviewDigest!==v[1]||c.sourcePointDistrictReviewDigest!==v[1]||c.originalPointProofDigest!==v[2]||c.districtContinuityDigest!==v[3]||c.sourceResult?.status!==v[4]||c.sourceResult?.reason!==v[5]||(c.sourceResult?.reviewDigest??null)!==v[6]||!exactHash(row,'districtReviewDigest')||!exactHash(c,'districtContinuityDigest')||(row.proof?.proofDigest??null)!==v[2])return null;
  return {row,c,v};
 }
 function visualFor(x,oq,op,og,survivor){
  const j=junction.rows.find(v=>v.districtId===x.districtId&&v.id===x.id),v=marking.rows.find(v=>v.districtId===x.districtId&&v.id===x.id);
   if(j&&v&&verifyOriginalNativeJunctionCrossingReceipt(world,{reviewer,query:oq,pointProof:op,gapReceipt:og,subrunReview:survivor,receipt:j})&&exactHash(v,'reviewDigest')&&v.originalJunctionReviewDigest===j.reviewDigest&&v.originalStripDigest===j.stripDigest&&eq(v.sourcePin,pin(x.districtId))&&v.visualOnly===true&&v.activationEligible===false&&v.navigationChanged===false&&v.status==='blocked-candidate-visual-review-only')return {status:v.status,reason:v.reason,reviewDigest:v.reviewDigest,originalJunctionReviewDigest:j.reviewDigest,originalJunctionConnectionStatus:j.status,bands:v.bands,originalSignalContext:v.originalSignalContext,sourceVehiclePoseOverlapCount:v.vehicle.observedCandidateGeometryOverlapCount,crossCityDependencyCount:v.crossCitySourceLineImpact.reduce((n,c)=>n+c.impacted.length+c.shardOnly.length,0),sourceOnly:true,visualOnly:true,navigationEligible:false,...auth};
  return null;
 }
 function query(request){
  const x=request??{};if(!fresh(x.districtId,x.expectedSourcePin)||typeof x.id!=='string'||!['horizontal','vertical'].includes(x.axis)||![-1,1].includes(x.side)||!Array.isArray(x.run)||x.run.length!==2||!x.run.every(Number.isFinite)||!['near','distant','vertical','surviving-subrun','F29'].includes(x.mode))return denied(x,'original-source-pin-or-exact-door-run-unverified');
  let q,p,r,oldGap=null,survivor=null,visual=null;
  if(x.mode==='F29'){const i=f.rows.findIndex(v=>requestMatches(v.query,x));if(i<0)return denied(x,'requested-original-door-run-not-in-source-samples');({query:q,proof:p}=f.rows[i]);r=fc.results[i];if(!reviewer.verifySourceReceipt(q,p))return denied(x,'F29-original-point-receipt-unverified');}
  else if(x.mode==='surviving-subrun'){
   survivor=sub.rows.find(v=>v.districtId===x.districtId&&v.id===x.id&&v.subruns.some(s=>requestMatches(s.query,x)));if(!survivor)return denied(x,'requested-original-surviving-subrun-not-in-source-samples');
   const raw=readDistrictRows({...x,mode:'vertical'});if(!raw)return denied(x,'original-district-evidence-pin-unverified');const op=raw.row.proof,oq=raw.row.queries.find(v=>v.result.proofDigest===op?.proofDigest)?.query,og=raw.c.sourceResult;
   const actual=reviewOriginalNativeGapSurvivingSubruns(world,{reviewer,query:oq,pointProof:op,gapReceipt:og});if(!eq(actual,survivor))return denied(x,'original-surviving-subrun-source-stale');
   const s=survivor.subruns.find(s=>requestMatches(s.query,x));q=s.query;p=s.point;r=s.observedChainMethod==='refined-1-world-unit-cross-sampling'?s.refinedContinuity:s.continuity;oldGap=og;
   visual=visualFor(x,oq,op,og,survivor);
  }else{
   const raw=readDistrictRows(x);if(!raw)return denied(x,'original-district-evidence-pin-unverified');p=raw.row.proof;r=raw.c.sourceResult;
   if(!p){const selected=raw.row.queries.find(v=>requestMatches(v.query,x));if(!selected||!eq(reviewer.query(selected.query),selected.query))return denied(x,'requested-original-door-run-not-in-source-samples');return {...denied(x,r.reason),sourcePin:pin(x.districtId),sourceDistrictObservationDigest:raw.c.districtContinuityDigest};}
   q=raw.row.queries.find(v=>v.result.proofDigest===p.proofDigest)?.query;
   if(!requestMatches(q,x))return denied(x,'requested-original-door-run-not-in-source-samples');
   if(r.reason==='original-native-span-gap-observed'){if(!verifyOriginalNativeFootwayGapReceipt(world,{reviewer,query:q,pointProof:p,receipt:r}))return denied(x,'original-native-gap-receipt-unverified');oldGap=r;const s=sub.rows.find(v=>v.oldGapReviewDigest===r.reviewDigest);if(s){const actual=reviewOriginalNativeGapSurvivingSubruns(world,{reviewer,query:q,pointProof:p,gapReceipt:r});if(eq(s,actual)){survivor=s;visual=visualFor(x,q,p,r,survivor);}}}
  }
  if(!requestMatches(q,x)||!eq(q.sourcePin,pin(x.districtId))||!fresh(x.districtId,x.expectedSourcePin))return denied(x,'original-point-source-mismatch');
  const pointVerified=reviewer.verifyProofReceipt(q,p),runVerified=pointVerified&&verifyOriginalNativeFootwayContinuityReceipt(world,{reviewer,query:q,pointProof:p,receipt:r});
  if(!pointVerified)return {...denied(x,p?.reason??'original-point-unverified'),sourcePin:pin(x.districtId)};
  // Point and continuous native run are distinct. Never concatenate a
  // separate subrun, candidate marking, or another source door.
  const pointEvidence={proofDigest:p.proofDigest,originalDoor:p.originalDoor,originalTarget:p.originalTarget,path:p.path,distanceMetres:p.distanceMetres,sourceSamples:p.sourceSamples,originalDoorBuildingRecordDigest:p.originalDoorBuildingRecordDigest,originalDoorEntranceRecordDigest:p.originalDoorEntranceRecordDigest,scope:p.scope,staticSourceOnly:true};
  const runEvidence=runVerified?{reviewDigest:r.reviewDigest,run:r.run,path:r.path,pathDigest:r.pathDigest,distanceMetres:r.nativeRunPathDistanceMetres,nativeRunPathSamples:r.nativeRunPathSamples,staticSourceOnly:true}:null;
  const value={scope:'original-footway-evidence-query-v1',status:runVerified?'original-static-point-and-native-run-observed':'original-static-point-observed-full-run-unverified',reason:runVerified?null:r?.reason??'original-native-run-unverified',districtId:x.districtId,requestedMode:x.mode,id:x.id,axis:x.axis,side:x.side,run:x.run,sourcePin:pin(x.districtId),pointEvidence,runEvidence,oldFullRunUnknown:!!oldGap,oldFullRun:oldGap?.run??null,oldGapReviewDigest:oldGap?.reviewDigest??null,survivingSubrunEvidence:survivor?{reviewDigest:survivor.reviewDigest,intervals:survivor.subruns.map(s=>({interval:s.interval,status:s.status,observedChainMethod:s.observedChainMethod})),notOriginalFullRun:true}:null,visualReview:visual,path:null,...auth};
  return {...value,queryDigest:hash(value)};
 }
 return Object.freeze({districtStatus,query});
}
