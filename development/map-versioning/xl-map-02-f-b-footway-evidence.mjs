// F-only projection of the *original B owner's* exact same-side target-point
// receipts, verified by original B's independent source verifier and current A
// public registry pin. Never creates routes or changes F29 historical counts.
import {createHash} from 'node:crypto';
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex'),bytes=x=>createHash('sha256').update(x).digest('hex'),same=(a,b)=>JSON.stringify(a)===JSON.stringify(b),isSha=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const pinsMatch=(current,expected)=>{
 const i=current?.indexPin,r=current?.registryPin;
 return !!i&&!!r&&(i.sourceRevision??i.revision)===expected.sourceRevision&&i.manifestDigest===expected.manifestDigest&&
  (r.sourceRevision??r.revision)===expected.sourceRevision&&r.manifestDigest===expected.manifestDigest&&r.registryDigest===expected.registryDigest;
};
export function createFOriginalFootwayEvidenceReader({receiptText,expectedReceiptSha256,historicalSourceText,expectedHistoricalSourceSha256,historicalFCommit,bSourceCommit,reviewer,readCurrentPins,readNativeContinuity=null}={}){
 if(typeof receiptText!=='string'||!isSha(expectedReceiptSha256)||bytes(receiptText)!==expectedReceiptSha256||
    typeof historicalSourceText!=='string'||!isSha(expectedHistoricalSourceSha256)||bytes(historicalSourceText)!==expectedHistoricalSourceSha256||
    !/^[a-f0-9]{40}$/.test(historicalFCommit??'')||!/^[a-f0-9]{40}$/.test(bSourceCommit??'')||typeof reviewer?.verifySourceReceipt!=='function'||typeof readCurrentPins!=='function')throw Error('original B owner receipt/verification dependency unavailable');
 const receipt=JSON.parse(receiptText),historical=historicalSourceText.trim().split('\n').map(line=>JSON.parse(line));
 if(receipt.scope!=='original-F29-same-side-footway-independent-source-observations-v1'||receipt.formalWriteAuthorized!==false||receipt.originalFSourceFileSha256!==expectedHistoricalSourceSha256||
    !isSha(receipt.sourcePin?.manifestDigest)||!isSha(receipt.sourcePin?.registryDigest)||!Array.isArray(receipt.rows)||receipt.rows.length!==4)throw Error('original B owner receipt schema/pin unavailable');
 return async function read(authority,{survey}={}){
  if(!survey||survey.geometryChanged!==false||survey.activationEligible!==false)throw Error('original F source survey required');
  const base={schema:'xl-map-02-f-b-same-side-point-evidence-v1',scope:'original-B31-target-point-only-not-stage',districtId:survey.districtId,
   sourceDigest:survey.sourceDigest,aPin:survey.aPin,historicalFCommit,currentSurveyDigest:survey.surveyDigest,ownerSourceCommit:bSourceCommit,
   receiptSha256:expectedReceiptSha256,historicalSourceSha256:expectedHistoricalSourceSha256,ownerSourcePin:receipt.sourcePin,activationEligible:false,formalWriteAuthorized:false,
   historicalFirstEdgeCombinedRuns:survey.summary.sourceNarrowVisualReviewRuns,wholeRunTraversabilityVerified:false,formalRights:null};
  const result=(status,rows=[],currentPin=null,nativeContinuity=null)=>{
   const body={...base,status,currentOwnerPins:currentPin,rows,nativeContinuity,verifiedTargetPoints:rows.filter(r=>r.status==='static-original-same-side-footway-point-only').length,
    unknownRequests:rows.filter(r=>r.status==='unverified').length};return {...body,evidenceDigest:hash(body)};
  };
  const current=await readCurrentPins(authority);
  if(!pinsMatch(current,receipt.sourcePin)||survey.aPin.sourceRevision!==receipt.sourcePin.sourceRevision||survey.aPin.manifestDigest!==receipt.sourcePin.manifestDigest||
     current.shardDigests?.[survey.districtId]!==survey.shardDigest)return result('owner-current-A-registry-pin-mismatch');
  const selected=receipt.rows.filter(r=>r.query.districtId===survey.districtId);
  if(!selected.length)return result('no-owner-receipt-for-selected-district',[],{registryDigest:current.registryPin.registryDigest,shardDigest:survey.shardDigest});
  const rows=[];
  for(const row of selected){
   const q=row.query,p=row.proof,block=survey.blocks.find(b=>b.blockKey===q.tileKey),door=block?.bDoorProofs.find(d=>d.id===q.id),
    ax=block?.axes.find(a=>a.axis===q.axis),candidate=ax?.possibleNarrowRuns.flatMap(r=>r.compatibleSourceFootways).find(c=>c.side===q.side&&same([c.start,c.end],q.run)),
    original=historical.find(h=>h.blockKey===q.tileKey&&h.door===q.id);
   if(!block||!door||!candidate||!original||row.historicalFSourceDigest!==survey.sourceDigest||row.historicalFGeometryDigest!==block.sourceGeometryDigest||
      row.historicalFOriginalEdgeDigest!==door.proofDigest||original.sourceDigest!==survey.sourceDigest||original.sourceGeometryDigest!==block.sourceGeometryDigest||
      original.sourceBProof.proofDigest!==door.proofDigest||!same(door.origin,q.originalDoor)||!same(original.rawBProof.origin,q.originalDoor)||
      !same(q.sourcePin,{...receipt.sourcePin,shardDigest:survey.shardDigest})||p.requestDigest!==q.requestDigest)throw Error('original B receipt does not match exact original F block/door/run');
   // Original B independently verifies the existing positive and negative
   // owner receipts, including A current registry, native side and each path
   // sample. F never calls the path planner or reconstructs a missing route.
   if(await reviewer.verifySourceReceipt(q,p)!==true)throw Error('original B owner receipt verification denied');
   const core={id:q.id,blockKey:q.tileKey,axis:q.axis,side:q.side,run:q.run,requestDigest:q.requestDigest,
    sourceGeometryDigest:block.sourceGeometryDigest,historicalBFirstEdgeDigest:door.proofDigest,status:p.status,sourceOnly:true,
    formalArrivalVerified:false,wholeRunTraversabilityVerified:false,formalLandRights:null,activationEligible:false};
   if(p.status==='static-original-same-side-footway-point-only'){
    if(!q.originalPublicRegistryVerified||!isSha(p.proofDigest)||!isSha(p.pathDigest)||!Array.isArray(p.path)||!p.originalTarget||p.originalTarget.side!==q.side||
       p.originalTarget.along<q.run[0]||p.originalTarget.along>q.run[1]||!same(p.path[0],q.originalDoor)||!same(p.path.at(-1),p.originalTarget.point)||
       p.ordinaryUnmarkedRoadSamples!==0||p.allSamplesOnRequestedSameNativeSide!==true||p.completeRunTraversabilityVerified!==false||
       p.formalWriteAuthorized!==false||p.formalArrival!==false||p.activationEligible!==false||p.constructionEligible!==false||
       p.actualLandRights!==null||p.actualRoadClearance!==null||p.actualAccessPermission!==null)throw Error('original B proof is not point-only');
    rows.push({...core,proofDigest:p.proofDigest,originalDoor:q.originalDoor,buildingRecordDigest:q.buildingRecordDigest,entranceRecordDigest:q.entranceRecordDigest,
     originalTarget:p.originalTarget,path:p.path,pathDigest:p.pathDigest,distanceMetres:p.distanceMetres,sourceSamples:p.sourceSamples,ordinaryUnmarkedRoadSamples:0,
     actualPermission:null,actualRoadClearance:null});
   }else if(p.status==='unverified'&&p.path===null&&p.formalWriteAuthorized===false&&p.activationEligible===false){
    rows.push({...core,reason:p.reason,rawOriginalSide:p.rawOriginalSide??null,requestedSide:p.requestedSide??q.side,originalTarget:null,path:null,proofDigest:null});
   }else throw Error('unsupported original B receipt');
  }
  const nativeContinuity=typeof readNativeContinuity==='function'?await readNativeContinuity({pointRows:rows,rawRows:selected,sourcePin:receipt.sourcePin}):null;
  const after=await readCurrentPins(authority);
  if(!pinsMatch(after,receipt.sourcePin)||after.shardDigests?.[survey.districtId]!==survey.shardDigest||!same(after,current))return result('owner-current-A-registry-pin-mismatch');
  return result('current-owner-receipts-verified',rows,{registryDigest:current.registryPin.registryDigest,shardDigest:survey.shardDigest},nativeContinuity);
 };
}
