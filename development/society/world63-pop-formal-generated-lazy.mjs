import {attachUnifiedPublicPopulationIndex} from './world63-pop-formal-generated-public-read.mjs';
// Candidate: formal 600k range identity read bridge and sparse admission owner.
// No HTTP POST or production migration here. GET never writes. Civil/work
// event owners must invoke the server-only symbol only for a real business event.
import {readGeneratedAdmission,readGeneratedAdmissionCounts,generatedAdmissionAuthority} from './world63-pop-formal-generated-admission.mjs';
import {formalPopAdmissionProofDescriptor,materializeFormalPopMember,formalPopDurableAuthority,readFormalPopDurableCounts} from './world63-pop-formal-durable.mjs';
export const generatedMaterializationAuthority=Symbol('formal verified generated NPC business owner');
const nat=n=>Number.isSafeInteger(n)&&n>=0;
const key=x=>typeof x==='string'&&x.length>0&&x.length<=128&&x.trim()===x;
const failure=(code,proofMayHaveCommitted=false)=>({ok:false,code,writes:0,proofMayHaveCommitted});
const get=(db,sql,...args)=>db.prepare(sql).bind(...args).first();
const run=(db,sql,...args)=>db.prepare(sql).bind(...args).run();
const hash=async x=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(x)))),b=>b.toString(16).padStart(2,'0')).join('');
const epochSQL=`SELECT request_id,world_ms FROM society_receipts WHERE actor='' AND delta=0 AND command='initial-national-world' AND ((request_id='national-initial-world.formal.v1' AND version=1) OR (request_id='national-initial-world.formal.v2' AND version=2)) ORDER BY version DESC LIMIT 1`;
const headSQL=`SELECT 1 ok FROM society_world w WHERE w.singleton=1 AND w.version=? AND json_extract(w.body,'$.format')=2 AND EXISTS(SELECT 1 FROM (${epochSQL}) e WHERE e.request_id=? AND e.world_ms=?)`;
const proofSQL=`INSERT INTO society_pop_authority_proofs(epoch_id,epoch_at,proof_id,kind,ordinal,cid,generation,expected_revision,world_version,payload_hash,authority_domain)
 SELECT ?,?,?,?,?,?,?,?,?,?,? WHERE EXISTS(SELECT 1 FROM society_world w WHERE singleton=1 AND w.version=? AND json_extract(w.body,'$.format')=2)
 AND EXISTS(SELECT 1 FROM (${epochSQL}) e WHERE e.request_id=? AND e.world_ms=?)
 AND EXISTS(SELECT 1 FROM society_pop_generated_policy p JOIN society_pop_generated_ranges r USING(epoch_id,epoch_at),json_each(r.ranges_json) x
 WHERE p.epoch_id=? AND p.epoch_at=? AND p.approval_id=? AND p.plan_hash=? AND r.origin_district=? AND ? BETWEEN json_extract(x.value,'$[0]') AND json_extract(x.value,'$[1]'))
 ON CONFLICT(epoch_id,epoch_at,proof_id) DO NOTHING`;
async function readProof(db,p){return get(db,'SELECT kind,ordinal,cid,generation,expected_revision,world_version,payload_hash,authority_domain FROM society_pop_authority_proofs WHERE epoch_id=? AND epoch_at=? AND proof_id=?',p.epochId,p.epochAt,p.proofId)}
const sameProof=(r,p)=>r?.kind===p.kind&&r.ordinal===p.ordinal&&r.cid===p.cid&&r.generation===p.generation&&r.expected_revision===p.expectedRevision&&r.world_version===p.worldVersion&&r.payload_hash===p.payloadHash&&r.authority_domain===p.authorityDomain;
// Business owner requests first materialization for an already-approved identity.
// No client-proposed CID/source/occupation/household is accepted. Same stable
// identity, approval and exact world head determine one durable request. A
// separate domain proof is still required for every state-changing event.
export async function ensureAdmittedGeneratedMember(db,q,authority){
 if(authority!==generatedMaterializationAuthority)return failure('server-authority-required');
 if(!q||!nat(q.ordinal)||!nat(q.epochAt)||!key(q.epochId)||!nat(q.worldVersion)||q.worldVersion===0||!key(q.rangeApprovalId)||Object.keys(q).some(k=>!['ordinal','epochId','epochAt','worldVersion','rangeApprovalId'].includes(k)))return failure('invalid-request');
 let proofAttempted=false,memberAttempted=false;
 try{
  const head=()=>get(db,headSQL,q.worldVersion,q.epochId,q.epochAt);
  if((await head())?.ok!==1)return failure('stale-formal-head');
  const source=await readGeneratedAdmission(db,q,generatedAdmissionAuthority);
  if(!source?.formalRangeAdmitted||source.rangeApprovalId!==q.rangeApprovalId||source.registeredGeneration!==1)return failure('range-not-approved');
  if(source.materialized)return {ok:true,replayed:true,writes:0,member:source};
  const rangeHash=source.rangeId.split(':')[0];
  if(!/^[a-f0-9]{64}$/.test(rangeHash))return failure('invalid-range-receipt');
  const unique=await hash(['world63-generated-lazy-v1',q.epochId,q.epochAt,q.ordinal,q.worldVersion,q.rangeApprovalId,rangeHash]);
  const admission={epochId:q.epochId,epochAt:q.epochAt,ordinal:q.ordinal,populationReference:source.populationReference,sourceKind:'generated-npc',sourceKey:source.populationReference,sourceRevision:0,cid:source.registeredCid,generation:1,worldVersion:q.worldVersion,requestId:'lazy-'+unique,proofId:'lazy-proof-'+unique};
  const p=await formalPopAdmissionProofDescriptor(admission,formalPopDurableAuthority);
  if(!p)return failure('invalid-admission-proof');
  proofAttempted=true;
  try{await run(db,proofSQL,p.epochId,p.epochAt,p.proofId,p.kind,p.ordinal,p.cid,p.generation,p.expectedRevision,p.worldVersion,p.payloadHash,p.authorityDomain,q.worldVersion,q.epochId,q.epochAt,q.epochId,q.epochAt,q.rangeApprovalId,rangeHash,source.originDistrict,q.ordinal)}
  catch{/* D1 response may have been lost; exact proof read decides */ }
  const receipt=await readProof(db,p);
  if(!sameProof(receipt,p)||(await head())?.ok!==1)return failure('proof-unavailable-or-stale-head',true);
  memberAttempted=true;
  const result=await materializeFormalPopMember(db,admission,formalPopDurableAuthority);
  if(!result.ok)return {...result,proofMayHaveCommitted:true};
  const fresh=await readGeneratedAdmission(db,q,generatedAdmissionAuthority);
  if(!fresh?.materialized||fresh.rangeApprovalId!==q.rangeApprovalId||fresh.registeredCid!==p.cid)return {ok:false,code:'materialized-state-unverified',writes:null,receiptCommitUnknown:true};
  return {...result,member:fresh};
 }catch{return memberAttempted?{ok:false,code:'materialization-receipt-unavailable',writes:null,receiptCommitUnknown:true,proofMayHaveCommitted:true}:failure('source-unavailable',proofAttempted)}
}
// Apply only after ordinary signed population-index read succeeded. No legacy
// or player CID returned; the generated range replaces only generated base
// resident identity. Persisted domain state is separate from initial model.
async function attachLegacyAdmittedPopulationIndex(db,result,authority){
 if(authority!==generatedAdmissionAuthority||!result?.readOnly||!nat(result.worldVersion)||!nat(result.epochAt)||!key(result.epochId))return null;
 const scope={epochId:result.epochId,epochAt:result.epochAt};
 try{
  const counts=await readGeneratedAdmissionCounts(db,scope,authority);
  if(!counts)return result; // prior version/no approved policy; unchanged shape
  const durable=await readFormalPopDurableCounts(db,scope,formalPopDurableAuthority);
  if(!durable||durable.generatedMaterialized!==counts.generatedStateMaterialized)return null;
  const resident=result.resident?await readGeneratedAdmission(db,{...scope,ordinal:result.resident.ordinal},authority):null;
  if((await get(db,headSQL,result.worldVersion,scope.epochId,scope.epochAt))?.ok!==1)return null;
  return {...result,formalGeneratedAdmission:{...counts,formalStateEvents:durable.events,formalStateMaterializedAll:durable.materialized},identityBasis:'frozen-index-and-approved-generated-range',
   ...(result.resident?{resident:resident??{...result.resident,formalRangeAdmitted:false,formalAdmissionStatus:'not-admitted-or-unverified'}}:{})};
 }catch{return null}
}

export async function attachAdmittedPopulationIndex(db,result,authority){return attachUnifiedPublicPopulationIndex(db,result,authority,attachLegacyAdmittedPopulationIndex)}
