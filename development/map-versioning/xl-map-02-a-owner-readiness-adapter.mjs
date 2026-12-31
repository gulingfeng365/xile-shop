// Map an existing E cross-owner candidate-stage report to A handoff evidence.
// This adapter can NEVER return a formal acceptance status, even if a source
// report has a candidate-geometry verified stage. It consumes original source
// evidence instead of reconstructing a B/C/D/E approval report.
import {createHash} from 'node:crypto';
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const sha=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const stages={B:'traffic',C:'geometry',D:'geometry',E:'capacity'};
export function createOwnerReadinessReceiptAdapter({readOwnerReport,verifyOriginalReport}={}){
 if(typeof readOwnerReport!=='function'||typeof verifyOriginalReport!=='function')throw Error('Original owner report readers required');
 async function collect(scope,requirement){
   const stage=stages[requirement.authority];if(!stage)return null;
   const reviews=[];
   for(const objectId of requirement.objectIds){
     const edit=scope.edits.find(e=>e.id===objectId);
     if(!edit||edit.layer!=='physical'||!sha(edit.ownerEvidenceDigest))return null;
     if(['C','D'].includes(requirement.authority)&&edit.originalAuthority!==requirement.authority)return null;
     // Require original unique district evidence. Multi-district edits need
     // original per-zone receipts from the relevant holders; do not guess.
     if(edit.districtIds.length!==1)return null;
     const report=await readOwnerReport({districtId:edit.districtIds[0],objectId,ownerReferenceDigest:edit.ownerEvidenceDigest,parentRegistryPin:scope.registry.parentRegistryPin});
     if(!report||report.scope!=='district-owner-candidate-review-report-v1'||report.districtId!==edit.districtIds[0]||
       report.pin?.revision!==scope.registry.parentRegistryPin?.revision||report.pin?.manifestDigest!==scope.registry.parentRegistryPin?.manifestDigest||
       report.activationEligible!==false||report.formalWriteAuthorized!==false)return null;
     const {digest,...core}=report;if(!sha(digest)||hash(core)!==digest)return null;
     const verification=await verifyOriginalReport(report,{scope,edit});
     if(verification!==true&&verification?.verified!==true)return null;
     const row=report.items?.find(r=>r.objectId===objectId&&r.ownerReferenceDigest===edit.ownerEvidenceDigest&&
       ['D-existing-building','C-new-residential-site'].includes(r.kind));
     if(!row||row.activationEligible!==false||row.formalWriteAuthorized!==false||
       row.objectLink?.objectDigest!==edit.afterObjectDigest||!sha(row.objectLink?.snapshotDigest))return null;
     const {digest:itemDigest,referenceDigest,...rowCore}=row;if(!sha(itemDigest)||hash(rowCore)!==itemDigest)return null;
     const s=row.stages?.[stage];
     if(!s||s.formalApproval!==false||!['unknown','blocked-or-incomplete','candidate-geometry-verified','not-authorized'].includes(s.status)||
       typeof s.reason!=='string'||!Array.isArray(s.evidenceDigests)||!s.evidenceDigests.every(sha)||row.stages?.activation?.status!=='not-authorized')return null;
     reviews.push({reportDigest:digest,itemDigest,objectId,stage,status:s.status,reason:s.reason,evidenceDigests:s.evidenceDigests,
       readinessEvidenceDigest:sha(verification?.readinessEvidenceDigest)?verification.readinessEvidenceDigest:null,
       sourceSnapshotDigest:row.objectLink.snapshotDigest,currentSnapshotDigest:scope.candidateSnapshotDigest,
       snapshotMatches:row.objectLink.snapshotDigest===scope.candidateSnapshotDigest});
   }
   return reviews.length?reviews:null;
 }
 async function build(scope,scopePinDigest,requirement){
   const reviews=await collect(scope,requirement);
   if(!reviews||reviews.some(r=>!r.snapshotMatches))return null;
   const core={authority:requirement.authority,requirementId:requirement.requirementId,scopePinDigest,districtIds:requirement.districtIds,objectIds:requirement.objectIds,
     evidenceDigest:hash(reviews),result:reviews.some(r=>r.status!=='candidate-geometry-verified')?'blocked':'review-only'};
   return {receipt:{...core,receiptDigest:hash(core)},reviews};
 }
 return Object.freeze({
   async readAuthorityReceipts({scope,scopePinDigest,requirements}){
     const out=[];
     for(const requirement of requirements){const result=await build(scope,scopePinDigest,requirement);if(result)out.push(result.receipt)}
     return out;
   },
   async readPriorOwnerEvidence({scope,requirements}){
     const out=[];
     for(const requirement of requirements){
       const records=await collect(scope,requirement);
       for(const r of records??[])if(!r.snapshotMatches)out.push({...r,authority:requirement.authority,requirementId:requirement.requirementId,formalApproval:false});
     }
     return out;
   },
   async verifyAuthorityReceipt(receipt,{scope,scopePinDigest,requirement}){
     const result=await build(scope,scopePinDigest,requirement);
     return result&&same(result.receipt,receipt)?{status:'candidate-evidence-verified',originalReviews:result.reviews}:null;
   }
 });
}
