// Read-only planning helper for the already approved 0..5 legacy registration.
// Caller must separately verify exact official scope, actor and live snapshot.
// No HTTP/session spoofing. Statements are the #670 proof+identity values plus
// #673 required exact CID clearance, intended as one atomic D1 batch.
const hash=async x=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(x)))),b=>b.toString(16).padStart(2,'0')).join('');
export async function describeApprovedFirstSix({rows,scope,operatorUid,planHash,sweepSha,additionalCidListSha,requestPrefix}){
 if(!scope||scope.firstIndex!==0||scope.lastIndex!==5||scope.allowInitialGeneration!==true||!scope.initialGenerationApprovalReceipt||!scope.approvalId||!operatorUid||!Array.isArray(rows)||rows.length!==6||![planHash,sweepSha,additionalCidListSha].every(x=>/^[0-9a-f]{64}$/.test(x)))throw Error('scope');
 const cids=[];for(const [i,r] of rows.entries()){
  if(r.sourceIndex!==i||!Number.isSafeInteger(r.sourceRevision)||!Number.isSafeInteger(r.firmRevision)||!Number.isSafeInteger(r.version)||r.city!==0||r.sector!==Math.floor(i/5)||r.cidType!==null||r.generationType!==null||r.cid!==null||r.generation!==null)throw Error('source changed');
  cids.push('npc-cid-'+await hash(['world63-formal-legacy-npc-cid-v1',scope.epochId,scope.epochAt,i]));
 }
 if(new Set(cids).size!==6||await hash([...cids].sort())!==additionalCidListSha)throw Error('CID clearance proof mismatch');
 const statements=[];
 for(const [i,r] of rows.entries()){
  const id=String(i),cid=cids[i],generation=1,requestId=requestPrefix+':'+i;
  const continuityReceipt='formal-source:'+await hash([scope.epochId,scope.epochAt,r.version,id,r.sourceRevision,r.firmRevision,r.cidType,r.cid,r.generationType,r.generation]);
  const p={epochId:scope.epochId,epochAt:scope.epochAt,sourceKey:id,sourceRevision:r.sourceRevision,worldVersion:r.version,cid,generation,existingCid:null,existingGeneration:null,continuityReceipt,generationApprovalReceipt:scope.initialGenerationApprovalReceipt,scopeApproval:scope.approvalId,requestId};
  const payloadHash=await hash(p),proofId='legacy-proof:'+await hash([p.epochId,p.epochAt,p.requestId,payloadHash,operatorUid]),clearanceId='legacy-six:'+await hash([p.epochId,p.epochAt,p.scopeApproval,id,cid,additionalCidListSha]);
  statements.push({sql:"INSERT INTO society_pop_generated_cid_clearance(epoch_id,epoch_at,policy_hash,source_kind,source_key,cid,clearance_id,sweep_sha,additional_cids_sha,operator_uid) VALUES(?,?,?,'legacy-npc',?,?,?,?,?,?)",args:[p.epochId,p.epochAt,planHash,id,cid,clearanceId,sweepSha,additionalCidListSha,operatorUid]});
  statements.push({sql:"INSERT INTO society_pop_legacy_proofs(epoch_id,epoch_at,proof_id,source_key,world_version,source_revision,cid,generation,payload_hash,authority_domain,operator_uid,approval_id,consumed_request) VALUES(?,?,?,?,?,?,?,?,?,'formal-legacy-identity',?,?,NULL)",args:[p.epochId,p.epochAt,proofId,id,p.worldVersion,p.sourceRevision,p.cid,p.generation,payloadHash,operatorUid,p.scopeApproval]});
  statements.push({sql:"INSERT INTO society_pop_legacy_identity(epoch_id,epoch_at,source_key,source_revision,world_version,cid,generation,existing_cid,existing_generation,continuity_receipt,generation_approval_receipt,approval_id,request_id,proof_id,payload_hash) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",args:[p.epochId,p.epochAt,id,p.sourceRevision,p.worldVersion,p.cid,p.generation,p.existingCid,p.existingGeneration,p.continuityReceipt,p.generationApprovalReceipt,p.scopeApproval,p.requestId,proofId,payloadHash]});
 }
 return {statements,cids};
}
