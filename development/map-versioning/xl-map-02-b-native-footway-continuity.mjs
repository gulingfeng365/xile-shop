// Original, same-side native span continuity only, anchored to exact B31
// original door->point receipt. No new road or formal walk permission.
import {createHash} from 'node:crypto';
import {metre} from '../../site/city2d-grid.js';
import {localFootwaySpan} from '../../site/city2d-streets.js';
import {originalFootwayWorldPoint,originalClearSameSide} from './xl-map-02-b-original-footway-run.mjs';
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex'),eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b),dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const auth={sourceOnly:true,candidateOnly:true,formalWriteAuthorized:false,activationEligible:false,constructionEligible:false,actualLandRights:null,actualRoadClearance:null,actualPedestrianAccessPermission:null,actualAccessibilityClearance:null,actualEmergencyAccess:null,formalArrival:false};
function nativePoint(world,tile,q,along,cross){
 const span=localFootwaySpan(tile,q.axis,along,q.side);
 if(!span||cross<span[0]+8-1e-8||cross>span[1]-8+1e-8)return null;
 const point=originalFootwayWorldPoint(tile,q.axis,along,cross);
 return originalClearSameSide(world,tile,q.axis,q.side,q.districtId,point)?{along,cross,point,span}:null;
}
function segment(world,tile,q,a,b){
 const n=Math.max(1,Math.ceil(dist(a.point,b.point)));let tested=0;
 for(let i=0;i<=n;i++){const f=i/n,along=a.along+f*(b.along-a.along),cross=a.cross+f*(b.cross-a.cross);if(!nativePoint(world,tile,q,along,cross))return null;tested++}
 return tested;
}
export function reviewOriginalNativeFootwayRunContinuity(world,{reviewer,query:q,pointProof:p,maxLayerPoints=32,crossStepWorldUnits=4}={}){
 const fail=(reason,partial={})=>({scope:'original-native-footway-run-continuity-observation-v1',status:'unverified',reason,requestDigest:q?.requestDigest??null,pointProofDigest:p?.proofDigest??null,path:null,...partial,...auth});
 if(typeof reviewer?.verifyProofReceipt!=='function'||!reviewer.verifyProofReceipt(q,p)||!Number.isSafeInteger(maxLayerPoints)||maxLayerPoints<3||maxLayerPoints>64||![1,2,4].includes(crossStepWorldUnits))return fail('original-door-target-point-receipt-unverified');
 const tile=world.at(...q.originalDoor),target=p.originalTarget,n=Math.max(1,Math.ceil(q.run[1]-q.run[0])),alongValues=[...new Set([...Array.from({length:n+1},(_,i)=>q.run[0]+(q.run[1]-q.run[0])*i/n),target.along])].sort((a,b)=>a-b);
 if(alongValues.length>842)return fail('original-native-run-layer-budget');
 const layers=[],gaps=[];let nativeSpans=0,clearLayers=0,minWidth=Infinity,maxWidth=0,candidatePoints=0;
 for(const along of alongValues){const span=localFootwaySpan(tile,q.axis,along,q.side);if(!span){gaps.push({along,reason:'native-original-footway-span-unavailable'});layers.push({along,span:null,points:[]});continue}
  nativeSpans++;minWidth=Math.min(minWidth,span[1]-span[0]);maxWidth=Math.max(maxWidth,span[1]-span[0]);const low=span[0]+8,high=span[1]-8,values=low<=high?[low,(low+high)/2,high]:[];
  if(high>=low){const count=Math.min(maxLayerPoints-3,Math.ceil((high-low)/crossStepWorldUnits));for(let j=0;j<=count&&count>0;j++)values.push(low+(high-low)*j/count);}
  // Reconstruct B31 exact native target from source span coordinates, not
  // approximate subtraction of large original world coordinates.
  if(along===target.along){const exact=[low,(span[0]+span[1])/2,high].find(c=>eq(originalFootwayWorldPoint(tile,q.axis,along,c),target.point));if(exact===undefined){return fail('original-target-native-span-anchor-unverified',{along});}values.splice(0,values.length,exact);}
  const points=[...new Set(values)].sort((a,b)=>a-b).map(c=>nativePoint(world,tile,q,along,c)).filter(Boolean);
  candidatePoints+=points.length;if(points.length)clearLayers++;else gaps.push({along,reason:'bounded-original-native-span-clear-points-unverified'});
  layers.push({along,span,points});
 }
 const observation={...(crossStepWorldUnits!==4?{searchCrossStepWorldUnits:crossStepWorldUnits,maxLayerPoints}:{}),sourcePin:q.sourcePin,originalGeometryDigest:q.originalGeometryDigest,originalRunDigest:q.originalRunDigest,pointProofDigest:p.proofDigest,id:q.id,districtId:q.districtId,tileKey:q.tileKey,axis:q.axis,side:q.side,run:q.run,originalDoor:q.originalDoor,originalTarget:target,layerCount:layers.length,nativeSpanLayers:nativeSpans,clearLayers,candidatePoints,minNativeSpanWidthMetres:Number.isFinite(minWidth)?minWidth/metre:null,maxNativeSpanWidthMetres:nativeSpans?maxWidth/metre:null,gapLayers:gaps};
 if(gaps.length){const result={...fail(gaps.some(g=>g.reason==='native-original-footway-span-unavailable')?'original-native-span-gap-observed':'original-native-run-clear-layer-unverified'),...observation};return {...result,reviewDigest:hash(result)};}
 let reachable=layers[0].points.map(x=>({point:x,length:0,prior:null})),edgeTests=0,sourceSegmentSamples=0,brokenAt=null;
 for(let i=1;i<layers.length;i++){
  const next=[];for(const x of layers[i].points){let best=null;for(const a of reachable){edgeTests++;const count=segment(world,tile,q,a.point,x);if(!count)continue;sourceSegmentSamples+=count;const length=a.length+dist(a.point.point,x.point);if(!best||length<best.length)best={point:x,length,prior:a};}if(best)next.push(best)}
  if(!next.length){brokenAt=layers[i].along;break;}reachable=next;
 }
 if(brokenAt!==null){const result={...fail('bounded-original-native-run-segment-chain-unverified'),...observation,edgeTests,sourceSegmentSamples,brokenAt};return {...result,reviewDigest:hash(result)};}
 let best=reachable.sort((a,b)=>a.length-b.length)[0],pOut=[];while(best){pOut.push(best.point);best=best.prior}pOut.reverse();let pathSamples=0,length=0;
 for(let i=1;i<pOut.length;i++){const n=segment(world,tile,q,pOut[i-1],pOut[i]);if(!n)return fail('original-native-run-final-source-sweep-unverified');pathSamples+=n;length+=dist(pOut[i-1].point,pOut[i].point)}
 if(pOut[0].along!==q.run[0]||pOut.at(-1).along!==q.run[1]||!pOut.some(v=>eq(v.point,target.point)))return fail('original-native-run-anchor-chain-unverified');
 const result={scope:'original-native-footway-run-continuity-observation-v1',status:'static-original-native-run-chain-observed',reason:null,requestDigest:q.requestDigest,...observation,edgeTests,sourceSegmentSamples,nativeRunPathSamples:pathSamples,nativeRunPathDistanceMetres:length/metre,path:pOut,pathDigest:hash(pOut),ordinaryUnmarkedRoadSamples:0,allNativeLayersConnected:true,allSamplesOnRequestedSameNativeSide:true,actualFootwayWholeDistrictVerified:false,...auth};
 return {...result,reviewDigest:hash(result)};
}

// Consumer-side exact original run receipt verification without regenerating
// the longitudinal graph or searching another path. Native source span and
// every stored path layer/segment are independently checked again.
export function verifyOriginalNativeFootwayContinuityReceipt(world,{reviewer,query:q,pointProof:p,receipt:r}={}){
 if(!reviewer?.verifyProofReceipt(q,p)||!r)return false;const {reviewDigest,...body}=r;
 if(!reviewDigest||hash(body)!==reviewDigest||r.scope!=='original-native-footway-run-continuity-observation-v1'||r.status!=='static-original-native-run-chain-observed'||r.requestDigest!==q.requestDigest||r.pointProofDigest!==p.proofDigest||!eq(r.sourcePin,q.sourcePin)||r.originalGeometryDigest!==q.originalGeometryDigest||r.originalRunDigest!==q.originalRunDigest||r.id!==q.id||r.districtId!==q.districtId||r.tileKey!==q.tileKey||r.axis!==q.axis||r.side!==q.side||!eq(r.run,q.run)||!eq(r.originalDoor,q.originalDoor)||!eq(r.originalTarget,p.originalTarget)||r.ordinaryUnmarkedRoadSamples!==0||r.allNativeLayersConnected!==true||r.allSamplesOnRequestedSameNativeSide!==true||r.actualRoadClearance!==null||r.actualLandRights!==null||r.activationEligible!==false)return false;
 const tile=world.at(...q.originalDoor),target=p.originalTarget,n=Math.max(1,Math.ceil(q.run[1]-q.run[0])),alongValues=[...new Set([...Array.from({length:n+1},(_,i)=>q.run[0]+(q.run[1]-q.run[0])*i/n),target.along])].sort((a,b)=>a-b);
 if(!Array.isArray(r.path)||r.path.length!==alongValues.length||hash(r.path)!==r.pathDigest||!r.path.some(v=>eq(v.point,target.point)))return false;
 let samples=0,length=0;for(let i=0;i<r.path.length;i++){const v=r.path[i],actual=nativePoint(world,tile,q,v.along,v.cross);if(v.along!==alongValues[i]||!eq(actual,v))return false;if(i){const count=segment(world,tile,q,r.path[i-1],v);if(!count)return false;samples+=count;length+=dist(r.path[i-1].point,v.point);}}
 return samples===r.nativeRunPathSamples&&Math.abs(length/metre-r.nativeRunPathDistanceMetres)<1e-9;
}

// A verified point can still not certify the whole original native run.
// Recheck exact recorded native span absence against original source rather
// than reinterpret it as an actual blocked public road or entitlement.
export function verifyOriginalNativeFootwayGapReceipt(world,{reviewer,query:q,pointProof:p,receipt:r}={}){
 if(!reviewer?.verifyProofReceipt(q,p)||!r)return false;const {reviewDigest,...body}=r;
 if(!reviewDigest||hash(body)!==reviewDigest||r.status!=='unverified'||r.reason!=='original-native-span-gap-observed'||r.requestDigest!==q.requestDigest||r.pointProofDigest!==p.proofDigest||!eq(r.sourcePin,q.sourcePin)||!eq(r.run,q.run)||r.axis!==q.axis||r.side!==q.side||r.actualRoadClearance!==null||r.path!==null||r.activationEligible!==false)return false;
 const tile=world.at(...q.originalDoor),gaps=r.gapLayers?.filter(v=>v.reason==='native-original-footway-span-unavailable');
 return !!gaps?.length&&gaps.every(g=>g.along>=q.run[0]&&g.along<=q.run[1]&&!localFootwaySpan(tile,q.axis,g.along,q.side));
}
export function compactNativeFootwayContinuitySummary(summary,sourceRows){
 if(summary?.scope!=='national-original-native-footway-run-continuity-summary-v1'||summary.districtModes!==888||summary.modes?.length!==3||sourceRows?.length!==888)throw Error('complete original native run source observations required');
 const by=new Map(sourceRows.map(r=>[r.mode+'\0'+r.row.districtId,r.row])),gaps=[];
 if(by.size!==888)throw Error('duplicate native source mode evidence');
 const modes=summary.modes.map(m=>{
  const {observations,...top}=m;if(observations.length!==296)throw Error('complete native mode evidence required');
  const columns=['districtId','sourcePointDistrictReviewDigest','originalPointProofDigest','districtContinuityDigest','status','reason','reviewDigest'];
  for(const o of observations){const r=by.get(m.mode+'\0'+o.districtId),{districtContinuityDigest,...rest}=r??{};if(!r||hash(rest)!==districtContinuityDigest||o.districtContinuityDigest!==districtContinuityDigest||o.status!==r.sourceResult.status||o.reason!==r.sourceResult.reason)throw Error('native source mode receipt mismatch');if(r.sourceResult.reason==='original-native-span-gap-observed')gaps.push({mode:m.mode,...r});}
  return {...top,observationColumns:columns,observations:observations.map(r=>columns.map(k=>r[k]))};
 });
 return {summary:{scope:'national-original-native-footway-continuity-durable-summary-v1',sourcePin:summary.sourcePin,sourceSummaryDigest:hash(summary),districtModes:summary.districtModes,originalPointProofOccurrences:summary.originalPointProofOccurrences,continuityProofOccurrences:modes.reduce((n,m)=>n+m.continuityProofCount,0),unknownModeOccurrences:modes.reduce((n,m)=>n+m.unknownCount,0),modes:modes.map(({observations,examples,...m})=>m),formalWriteAuthorized:false,actualRoadClearance:null,actualLandRights:null},modes,
 gaps:{scope:'original-native-footway-span-gap-observations-v1',sourcePin:summary.sourcePin,sourceSummaryDigest:hash(summary),gaps,formalWriteAuthorized:false,actualRoadClearance:null},
 f29:{scope:'original-F29-native-footway-separate-run-continuity-observations-v1',sourcePin:summary.sourcePin,sourceSummaryDigest:hash(summary),results:summary.f29,formalWriteAuthorized:false,actualRoadClearance:null}};
}
