// Server-only append range lazy materialization. Original first range delegates unchanged.
import {readUnifiedGeneratedAdmission,unifiedGeneratedAdmissionAuthority} from './world63-pop-unified-generated-admission.mjs';
import {ensureAdmittedGeneratedMember,generatedMaterializationAuthority} from './world63-pop-formal-generated-lazy.mjs';
import {formalPopAdmissionProofDescriptor,materializeFormalPopMember,formalPopDurableAuthority} from './world63-pop-formal-durable.mjs';
const nat=n=>Number.isSafeInteger(n)&&n>=0;
const key=x=>typeof x==='string'&&x.length>0&&x.length<=128&&x.trim()===x;
const failure=(code,proofMayHaveCommitted=false)=>({ok:false,code,writes:0,proofMayHaveCommitted});
const get=(db,sql,...args)=>db.prepare(sql).bind(...args).first();
const run=(db,sql,...args)=>db.prepare(sql).bind(...args).run();
const hash=async x=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(x)))),b=>b.toString(16).padStart(2,'0')).join('');
const epochSQL=`SELECT request_id,world_ms FROM society_receipts WHERE actor='' AND delta=0 AND command='initial-national-world' AND ((request_id='national-initial-world.formal.v1' AND version=1) OR (request_id='national-initial-world.formal.v2' AND version=2)) ORDER BY version DESC LIMIT 1`;
const headSQL=`SELECT 1 ok FROM society_world w WHERE w.singleton=1 AND w.version=? AND json_extract(w.body,'$.format')=2 AND EXISTS(SELECT 1 FROM (${epochSQL}) e WHERE e.request_id=? AND e.world_ms=?)`;
const proofSQL=`INSERT INTO society_pop_authority_proofs(epoch_id,epoch_at,proof_id,kind,ordinal,cid,generation,expected_revision,world_version,payload_hash,authority_domain)
 SELECT ?,?,?,?,?,?,?,?,?,?,? FROM (SELECT ? epoch_id,? epoch_at,? ordinal,? tranche_id,? approval_id,? activation_id,? bitmap_root) q
 WHERE EXISTS(SELECT 1 FROM society_world w WHERE singleton=1 AND w.version=? AND json_extract(w.body,'$.format')=2)
 AND EXISTS(SELECT 1 FROM (${epochSQL}) e WHERE e.request_id=? AND e.world_ms=?)
 AND EXISTS(SELECT 1 FROM society_pop_append_tranche_scope t JOIN society_pop_append_tranche_activations v USING(tranche_id) JOIN society_pop_append_tranche_approvals z ON z.approval_id=v.approval_id AND z.tranche_id=t.tranche_id JOIN society_pop_append_tranche_shards s ON s.tranche_id=t.tranche_id JOIN world63_c38_allocation_manifest f ON f.manifest_id=t.c38_manifest_id AND f.epoch_id=t.epoch_id AND f.epoch_at=t.epoch_at AND f.range_plan_hash=t.old_range_plan_hash AND f.allocation_hash=t.old_allocation_hash WHERE t.tranche_id=q.tranche_id AND t.epoch_id=q.epoch_id AND t.epoch_at=q.epoch_at AND v.approval_id=q.approval_id AND v.activation_id=q.activation_id AND t.bitmap_root=q.bitmap_root AND v.epoch_id=t.epoch_id AND v.epoch_at=t.epoch_at AND q.ordinal BETWEEN s.ordinal_first AND s.ordinal_last AND ((instr('0123456789ABCDEF',substr(hex(substr(s.bitmap_blob,CAST((q.ordinal-s.ordinal_first)/8 AS INTEGER)+1,1)),CASE WHEN ((q.ordinal-s.ordinal_first)%8)<4 THEN 2 ELSE 1 END,1))-1)>>(((q.ordinal-s.ordinal_first)%8)%4))&1=1 AND NOT EXISTS(SELECT 1 FROM society_pop_append_tranche_revocations k WHERE k.approval_id=v.approval_id) AND NOT EXISTS(SELECT 1 FROM world63_c38_allocation_revocations k WHERE k.manifest_id=f.manifest_id))
 ON CONFLICT(epoch_id,epoch_at,proof_id) DO NOTHING`;
async function readProof(db,p){return get(db,'SELECT kind,ordinal,cid,generation,expected_revision,world_version,payload_hash,authority_domain FROM society_pop_authority_proofs WHERE epoch_id=? AND epoch_at=? AND proof_id=?',p.epochId,p.epochAt,p.proofId)}
const sameProof=(r,p)=>r?.kind===p.kind&&r.ordinal===p.ordinal&&r.cid===p.cid&&r.generation===p.generation&&r.expected_revision===p.expectedRevision&&r.world_version===p.worldVersion&&r.payload_hash===p.payloadHash&&r.authority_domain===p.authorityDomain;
// Business owner requests first materialization for an already-approved identity.
// No client-proposed CID/source/occupation/household is accepted. Same stable
// identity, approval and exact world head determine one durable request. A
// separate domain proof is still required for every state-changing event.
export async function ensureUnifiedGeneratedMember(db,q,authority){
 if(authority!==generatedMaterializationAuthority)return failure('server-authority-required');
 if(!q||!nat(q.ordinal)||!nat(q.epochAt)||!key(q.epochId)||!nat(q.worldVersion)||q.worldVersion===0||!key(q.rangeApprovalId)||Object.keys(q).some(k=>!['ordinal','epochId','epochAt','worldVersion','rangeApprovalId'].includes(k)))return failure('invalid-request');
 let proofAttempted=false,memberAttempted=false;
 try{
  const head=()=>get(db,headSQL,q.worldVersion,q.epochId,q.epochAt);
  if((await head())?.ok!==1)return failure('stale-formal-head');
  const source=await readUnifiedGeneratedAdmission(db,q,unifiedGeneratedAdmissionAuthority);
  if(!source||source.admissionSource==='first-batch-range-v1')return ensureAdmittedGeneratedMember(db,q,authority);
  if(source.admissionSource!=='append-only-tranche-v1'||!source.formalRangeAdmitted||!source.materializationOpen||source.rangeApprovalId!==q.rangeApprovalId||source.registeredGeneration!==1)return failure('range-not-approved');
  if(source.materialized)return {ok:true,replayed:true,writes:0,member:source};
  const rangeHash=source.rangeId.split(':')[0];
  if(!/^[a-f0-9]{64}$/.test(rangeHash))return failure('invalid-range-receipt');
  const unique=await hash(['world63-generated-append-lazy-v1',q.epochId,q.epochAt,q.ordinal,q.worldVersion,q.rangeApprovalId,rangeHash]);
  const admission={epochId:q.epochId,epochAt:q.epochAt,ordinal:q.ordinal,populationReference:source.populationReference,sourceKind:'generated-npc',sourceKey:source.populationReference,sourceRevision:0,cid:source.registeredCid,generation:1,worldVersion:q.worldVersion,requestId:'lazy-'+unique,proofId:'lazy-proof-'+unique};
  const p=await formalPopAdmissionProofDescriptor(admission,formalPopDurableAuthority);
  if(!p)return failure('invalid-admission-proof');
  proofAttempted=true;
  try{await run(db,proofSQL,p.epochId,p.epochAt,p.proofId,p.kind,p.ordinal,p.cid,p.generation,p.expectedRevision,p.worldVersion,p.payloadHash,p.authorityDomain,q.epochId,q.epochAt,q.ordinal,source.trancheId,q.rangeApprovalId,source.activationId,source.bitmapRoot,q.worldVersion,q.epochId,q.epochAt)}
  catch{/* D1 response may have been lost; exact proof read decides */ }
  const receipt=await readProof(db,p);
  if(!sameProof(receipt,p)||(await head())?.ok!==1)return failure('proof-unavailable-or-stale-head',true);
  memberAttempted=true;
  const result=await materializeFormalPopMember(db,admission,formalPopDurableAuthority);
  if(!result.ok)return {...result,proofMayHaveCommitted:true};
  const fresh=await readUnifiedGeneratedAdmission(db,q,unifiedGeneratedAdmissionAuthority);
  if(!fresh?.materialized||fresh.rangeApprovalId!==q.rangeApprovalId||fresh.registeredCid!==p.cid)return {ok:false,code:'materialized-state-unverified',writes:null,receiptCommitUnknown:true};
  return {...result,member:fresh};
 }catch{return memberAttempted?{ok:false,code:'materialization-receipt-unavailable',writes:null,receiptCommitUnknown:true,proofMayHaveCommitted:true}:failure('source-unavailable',proofAttempted)}
}
