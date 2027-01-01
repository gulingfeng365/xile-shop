// Actual native original gap classification and independent source proof of
// surviving subruns. Never stitches the excluded junction span or changes
// road/collision/land geometry.
import {createHash} from 'node:crypto';
import {localLane,metre} from '../../site/city2d-grid.js';
import {layout,roadCenter,localFootwaySpan,onRoad,pedestrianRoadPlace} from '../../site/city2d-streets.js';
import {originalFootwayWorldPoint} from './xl-map-02-b-original-footway-run.mjs';
import {verifyOriginalNativeFootwayGapReceipt,reviewOriginalNativeFootwayRunContinuity,verifyOriginalNativeFootwayContinuityReceipt} from './xl-map-02-b-native-footway-continuity.mjs';
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex'),eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const auth={sourceOnly:true,candidateOnly:true,formalWriteAuthorized:false,activationEligible:false,constructionEligible:false,actualRoadClearance:null,actualTrafficOperation:null,actualLandRights:null,formalArrival:false,originalMapModified:false,oldFullRunClearanceVerified:false};
function classifyGap(tile,axis,side,along){
 const {cx,cy,end,rural,walk}=layout(tile),span=localFootwaySpan(tile,axis,along,side);if(span)return null;
 const flags=[];
 if(tile.fourLane){if(Math.abs(along-(axis==='horizontal'?420:cy))<=144)flags.push('original-four-lane-junction-envelope');}
 else{
  if(!tile.key||tile.lake||tile.harbor||tile.avenue||rural)flags.push('original-native-special-or-rural-footway-exclusion');
  if(axis==='vertical'){
   if(walk||tile.network?.spine||tile.network?.closed*(along-cy)>0)flags.push('original-promenade-network-or-closed-side-exclusion');
   if(along<0||along>end)flags.push('outside-original-vertical-street-bounds');
   if(Math.abs(along-cy)<localLane)flags.push('original-vertical-junction-envelope-exclusion');
   if(tile.place?.canal&&along<101||tile.place?.city===1&&along>=692)flags.push('original-canal-or-city-end-exclusion');
  }else if(axis==='horizontal'){
   if(along<0||along>840)flags.push('outside-original-horizontal-street-bounds');
   // Source classification for the actual ordinary local street only;
   // do not reconstruct another network/spine roadHalf implementation.
   if(!tile.network?.spine&&!walk&&Math.abs(along-cx)<localLane+2)flags.push('original-horizontal-junction-envelope-exclusion');
  }
 }
 const center=axis==='horizontal'?cy:tile.fourLane?420:roadCenter(tile,along),p=originalFootwayWorldPoint(tile,axis,along,center);
 return {along,nativeFootwaySpan:null,sourceNativeExclusions:flags.length?flags:['original-native-span-unavailable-exact-cause-unknown'],originalRoadCenterSample:{point:p,onOriginalRoad:!!onRoad(tile,...p),pedestrianRoadPlace:pedestrianRoadPlace(tile,...p)},sourceJunction:{centerAlong:axis==='vertical'?cy:cx,ordinaryLocalLaneHalfWidthWorldUnits:localLane,absoluteAlongDistance:Math.abs(along-(axis==='vertical'?cy:cx)),fourLane:!!tile.fourLane}};
}
export function reviewOriginalNativeGapSurvivingSubruns(world,{reviewer,query:q,pointProof:p,gapReceipt:r}={}){
 const fail=reason=>({scope:'original-native-footway-gap-surviving-subrun-review-v1',status:'unverified',reason,oldPointProofDigest:p?.proofDigest??null,oldGapReviewDigest:r?.reviewDigest??null,...auth});
 if(!verifyOriginalNativeFootwayGapReceipt(world,{reviewer,query:q,pointProof:p,receipt:r})||!eq(reviewOriginalNativeFootwayRunContinuity(world,{reviewer,query:q,pointProof:p}),r))return fail('original-native-gap-receipt-unverified');
 const tile=world.at(...q.originalDoor),missing=r.gapLayers.filter(v=>v.reason==='native-original-footway-span-unavailable').map(v=>classifyGap(tile,q.axis,q.side,v.along));
 if(missing.some(v=>!v))return fail('original-native-span-gap-changed');
 const n=Math.max(1,Math.ceil(q.run[1]-q.run[0])),along=[...new Set([...Array.from({length:n+1},(_,i)=>q.run[0]+(q.run[1]-q.run[0])*i/n),p.originalTarget.along])].sort((a,b)=>a-b);
 // Enumerate only contiguous surviving native-span samples; never create
 // geometry through the excluded junction or infer between disjoint runs.
 const intervals=[];let start=null,last=null;for(const a of along){
  if(localFootwaySpan(tile,q.axis,a,q.side)){if(start===null)start=a;last=a;}
  else if(start!==null){if(last>start)intervals.push([start,last]);start=last=null;}
 }if(start!==null&&last>start)intervals.push([start,last]);
 const subruns=[];
 for(const interval of intervals){
  const next=reviewer.query({id:q.id,districtId:q.districtId,tileKey:q.tileKey,tileFrame:q.tileFrame,axis:q.axis,side:q.side,run:interval});
  if(!next||next.requestDigest===q.requestDigest||!eq(next.originalDoor,q.originalDoor)||!eq(next.sourcePin,q.sourcePin)||next.buildingRecordDigest!==q.buildingRecordDigest||next.entranceRecordDigest!==q.entranceRecordDigest){subruns.push({interval,status:'surviving-native-source-subrun-query-unverified'});continue;}
  const point=reviewer.prove(next);if(!reviewer.verifyProofReceipt(next,point)){subruns.push({interval,status:'surviving-native-source-point-unverified',query:next,point});continue;}
  const continuity=reviewOriginalNativeFootwayRunContinuity(world,{reviewer,query:next,pointProof:point}),verified=verifyOriginalNativeFootwayContinuityReceipt(world,{reviewer,query:next,pointProof:point,receipt:continuity});
  const refinedContinuity=verified?null:reviewOriginalNativeFootwayRunContinuity(world,{reviewer,query:next,pointProof:point,maxLayerPoints:64,crossStepWorldUnits:1});
  const refinedVerified=refinedContinuity!==null&&verifyOriginalNativeFootwayContinuityReceipt(world,{reviewer,query:next,pointProof:point,receipt:refinedContinuity});
  subruns.push({interval,status:verified||refinedVerified?'surviving-original-native-subrun-source-chain-observed':'surviving-native-subrun-continuity-unverified',query:next,point,continuity,refinedContinuity,observedChainMethod:verified?'standard-4-world-unit-cross-sampling':refinedVerified?'refined-1-world-unit-cross-sampling':null});
 }
 const result={scope:'original-native-footway-gap-surviving-subrun-review-v1',status:'original-gap-classified-with-separate-subrun-observations',id:q.id,districtId:q.districtId,tileKey:q.tileKey,axis:q.axis,side:q.side,sourcePin:q.sourcePin,oldRun:q.run,oldPointProofDigest:p.proofDigest,oldGapReviewDigest:r.reviewDigest,oldFullRunStatus:r.status,oldFullRunReason:r.reason,missing,sourceGapClassification:missing.every(m=>m.sourceNativeExclusions.includes('original-vertical-junction-envelope-exclusion'))?'original-vertical-junction-envelope-exclusions-observed':'original-native-span-source-gap-mixed-or-unknown',subruns,...auth};
 return {...result,reviewDigest:hash(result)};
}
