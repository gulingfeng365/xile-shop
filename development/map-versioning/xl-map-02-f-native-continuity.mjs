// F projection of the original B owner's two disjoint same-side native
// longitudinal chains. Does not extend or join the queried source intervals.
import {createHash} from 'node:crypto';
const sha=x=>createHash('sha256').update(x).digest('hex'),same=(a,b)=>JSON.stringify(a)===JSON.stringify(b),hash=x=>sha(JSON.stringify(x)),isSha=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
export function createFNativeContinuityProjection({receiptText,expectedReceiptSha256,bSourceCommit,verifyOwnerReceipt}={}){
 if(typeof receiptText!=='string'||!isSha(expectedReceiptSha256)||sha(receiptText)!==expectedReceiptSha256||! /^[a-f0-9]{40}$/.test(bSourceCommit??'')||typeof verifyOwnerReceipt!=='function')throw Error('native owner receipt unavailable');
 const receipt=JSON.parse(receiptText);
 if(receipt.scope!=='original-F29-native-footway-separate-run-continuity-observations-v1'||!Array.isArray(receipt.results)||receipt.results.length!==4||receipt.formalWriteAuthorized!==false)throw Error('native owner receipt shape invalid');
 const byRequest=new Map(receipt.results.map(r=>[r.requestDigest,r]));if(byRequest.size!==4)throw Error('duplicate native owner request');
 return async ({pointRows,rawRows,sourcePin})=>{
  if(!same(receipt.sourcePin,sourcePin))throw Error('native continuity source pin mismatch');
  const output=[];
  for(const pr of pointRows){
   const raw=rawRows.find(r=>r.query.requestDigest===pr.requestDigest),r=byRequest.get(pr.requestDigest);
   if(!raw||!r)throw Error('native owner request not bound to original point');
   const base={requestDigest:pr.requestDigest,pointProofDigest:pr.proofDigest,blockKey:pr.blockKey,id:pr.id,axis:pr.axis,side:pr.side,run:pr.run,sourceGeometryDigest:pr.sourceGeometryDigest,sourceOnly:true,formalWriteAuthorized:false,activationEligible:false,actualLandRights:null,actualRoadClearance:null,actualPedestrianAccessPermission:null};
   if(pr.status==='unverified'){
    if(r.status!=='unverified'||r.path!==null||r.reason!=='original-door-target-point-receipt-unverified')throw Error('native chain cannot exist without original point receipt');
    output.push({...base,status:'unverified',reason:r.reason,chain:null,reviewDigest:null});continue;
   }
   const {reviewDigest,...body}=r;
   if(r.status!=='static-original-native-run-chain-observed'||!isSha(reviewDigest)||hash(body)!==reviewDigest||!same(r.sourcePin,raw.query.sourcePin)||r.pointProofDigest!==pr.proofDigest||r.id!==pr.id||r.tileKey!==pr.blockKey||r.axis!==pr.axis||r.side!==pr.side||!same(r.run,pr.run)||!same(r.originalTarget,pr.originalTarget)||r.allNativeLayersConnected!==true||r.allSamplesOnRequestedSameNativeSide!==true||r.ordinaryUnmarkedRoadSamples!==0||r.actualFootwayWholeDistrictVerified!==false||r.formalWriteAuthorized!==false||r.activationEligible!==false||r.actualLandRights!==null||r.actualRoadClearance!==null||r.actualPedestrianAccessPermission!==null||r.actualAccessibilityClearance!==null||r.actualEmergencyAccess!==null||!Array.isArray(r.path)||r.path[0]?.along!==pr.run[0]||r.path.at(-1)?.along!==pr.run[1]||!r.path.some(v=>same(v.point,pr.originalTarget.point))||await verifyOwnerReceipt({query:raw.query,pointProof:raw.proof,receipt:r})!==true)throw Error('native owner exact chain verification denied');
   output.push({...base,status:r.status,reviewDigest,chainPathDigest:r.pathDigest,chain:r.path.map(v=>({along:v.along,point:v.point})),originalTarget:r.originalTarget,layerCount:r.layerCount,nativeSpanLayers:r.nativeSpanLayers,clearLayers:r.clearLayers,nativeRunPathSamples:r.nativeRunPathSamples,nativeRunPathDistanceMetres:r.nativeRunPathDistanceMetres,minNativeSpanWidthMetres:r.minNativeSpanWidthMetres,actualWalkingNetWidthMetres:null});
  }
  const known=output.filter(r=>r.status==='static-original-native-run-chain-observed');
  return {schema:'xl-map-02-f-b-native-subrun-evidence-v1',scope:'disjoint-original-native-subruns-only-not-stage',ownerSourceCommit:bSourceCommit,receiptSha256:expectedReceiptSha256,sourcePin,rows:output,verifiedDisjointSubruns:known.length,unknownRequests:output.length-known.length,totalIndependentMetres:known.reduce((n,r)=>n+r.nativeRunPathDistanceMetres,0),interRunBridgeVerified:false,wholeStreetTraversabilityVerified:false,activationEligible:false};
 };
}
