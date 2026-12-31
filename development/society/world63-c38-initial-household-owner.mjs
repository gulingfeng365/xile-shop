// Server-only admission of a NEW initial household from the signed historical
// C38 source. Historical group is provenance, not an existing current family.
import {readFormalC38Bridge,ensureC38GeneratedMember,c38IdentityLifecycleAuthority} from './world63-c38-formal-allocation-owner.mjs';
import {identityBridgeAuthority,bridgeHash} from './world63-c38-identity-bridge.mjs';
import {createC38IdentitySourceClient,ageFromC38Birth} from './world63-c38-origin-identity-read.mjs';
import {readUnifiedGeneratedAdmission,unifiedGeneratedAdmissionAuthority} from './world63-pop-unified-generated-admission.mjs';
import {resolveGeneratedPopulation} from './world63-pop-generated-index.mjs';
import {formalPopDurableAuthority as P,readFormalPopMember,formalPopEventProofDescriptor,formalPopAdmissionProofDescriptor} from './world63-pop-formal-durable.mjs';
export const initialC38HouseholdAuthority=Symbol('approved initial C38 household domain owner');
const N=n=>Number.isSafeInteger(n)&&n>=0,K=x=>typeof x==='string'&&x.length>0&&x.length<=128&&x===x.trim(),H=/^[a-f0-9]{64}$/;
const canonical=x=>x&&typeof x==='object'?(Array.isArray(x)?'['+x.map(canonical).join(',')+']':'{'+Object.keys(x).sort().map(k=>JSON.stringify(k)+':'+canonical(x[k])).join(',')+'}'):JSON.stringify(x);
const bytes=x=>new TextEncoder().encode(canonical(x)),hex=x=>Uint8Array.from(x.match(/../g).map(c=>parseInt(c,16))),hash=async x=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes(x))),b=>b.toString(16).padStart(2,'0')).join('');
export const initialHouseholdGrantBytes=p=>bytes(p);
const get=(db,q,...a)=>db.prepare(q).bind(...a).first(),fail=code=>({ok:false,code,writes:0});
const epochSQL="SELECT request_id,world_ms FROM society_receipts WHERE actor='' AND command='initial-national-world' AND delta=0 AND ((request_id='national-initial-world.formal.v1' AND version=1) OR (request_id='national-initial-world.formal.v2' AND version=2)) ORDER BY version DESC LIMIT 1";
async function worldScope(db){const e=await get(db,epochSQL),w=await get(db,"SELECT version,json_extract(body,'$.now') now FROM society_world WHERE singleton=1 AND json_extract(body,'$.format')=2");return e&&w&&N(e.world_ms)&&N(w.now)&&N(w.version)?{epochId:e.request_id,epochAt:e.world_ms,worldMs:w.now,worldVersion:w.version}:null}
// Exact bounded closure from the private ordinal reader; check both boundary
// neighbours, actual source indexes, and signed bidirectional identities.
// No guessing that nearby formal ordinals belong to the same household.
export async function closeVerifiedC38Household({bridge,readSource,summary,formalOrdinal,worldMs,readAdmission,diagnostic=()=>{}}={},authority){
 const reject=stage=>{if(typeof diagnostic==='function')diagnostic(stage);return null};
 if(authority!==initialC38HouseholdAuthority||!bridge?.lookup||typeof readSource!=='function'||typeof readAdmission!=='function'||!N(formalOrdinal)||formalOrdinal<1||formalOrdinal>25000000||!N(worldMs)||!summary||!H.test(summary.manifestId)||!N(summary.sourceCutoffWorldMs))return reject('invalid-closure-input');
 try{const anchor=await bridge.lookup({formalOrdinal},identityBridgeAuthority);if(!anchor?.admitted||anchor.manifestId!==summary.manifestId||anchor.formalOrdinal!==formalOrdinal||!N(anchor.sourceOrdinal)||anchor.sourceOrdinal<1||anchor.sourceOrdinal>25000000)return reject('anchor-bridge-read');
  const source=async n=>n<1||n>25000000?null:await readSource(n,summary.sourceCutoffWorldMs),a=await source(anchor.sourceOrdinal);
  if(!a||a.ordinal!==anchor.sourceOrdinal||a.uid!==anchor.sourcePn||!N(a.profile?.householdIndex))return reject('anchor-source-read');const head=a.profile.householdIndex,ref='c38:'+summary.sourceCatalogManifest+':'+head;if(anchor.sourceHouseholdReference!==ref)return reject('anchor-household-reference');
  let lo=a.ordinal,hi=a.ordinal;for(let i=0;i<4;i++){if(lo===1)break;const r=await source(lo-1);if(!r)return reject('left-neighbour-read');if(r.profile.householdIndex!==head)break;lo--}for(let i=0;i<4;i++){if(hi===25000000)break;const r=await source(hi+1);if(!r)return reject('right-neighbour-read');if(r.profile.householdIndex!==head)break;hi++}
  if(hi-lo+1>4)return reject('household-size-limit');for(const b of [lo-1,hi+1])if(b>=1&&b<=25000000){const r=await source(b);if(!r||r.profile.householdIndex===head)return reject('household-boundary-unverified')}
  const members=[],historicalAliases=[];let district=null,cohort=null;
  for(let i=lo;i<=hi;i++){const r=await source(i);if(!r||r.ordinal!==i||r.profile.householdIndex!==head||r.profile.sourceIndex!==head+i-lo||r.profile.aliveInBaseline!==true||r.profile.cid!==r.uid)return reject('source-member-integrity');
   const p=await bridge.lookup({sourcePn:r.uid},identityBridgeAuthority),back=p&&await bridge.lookup({formalOrdinal:p.formalOrdinal},identityBridgeAuthority);
   if(!p?.admitted||p.manifestId!==summary.manifestId||p.sourceOrdinal!==i||p.sourcePn!==r.uid||p.sourceHouseholdReference!==ref||p.sourceBirthMs!==r.profile.birthMs||p.sourceAliveAtArchive!==true||p.generation!==1||!back||back.formalCid!==p.formalCid||back.sourceOrdinal!==i||back.sourcePn!==r.uid||!K(p.formalCid))return reject('bidirectional-alias-integrity');
   // A successful authoritative C38 lookup has already read and verified
   // unified admission. For append identities, both independent directions
   // expose the same current admission proof. Reuse that exact proof rather
   // than a redundant fourth remote/head read which can race world ticks.
   // First-range or incomplete proofs still require the original read.
   let adm=null;
   if(p.admissionSource==='append-only-tranche-v1'||back.admissionSource==='append-only-tranche-v1'){
    if(p.admissionSource!=='append-only-tranche-v1'||back.admissionSource!==p.admissionSource||p.materializationOpen!==true||back.materializationOpen!==true||!K(p.rangeApprovalId)||back.rangeApprovalId!==p.rangeApprovalId||p.admitted!==true||back.admitted!==true||back.manifestId!==summary.manifestId||back.formalOrdinal!==p.formalOrdinal||back.generation!==1||back.originDistrict!==p.originDistrict||typeof p.materialized!=='boolean'||back.materialized!==p.materialized)return reject('append-bidirectional-admission-mismatch');
    adm={admissionSource:p.admissionSource,formalRangeAdmitted:true,registeredCid:back.formalCid,registeredGeneration:back.generation,rangeApprovalId:back.rangeApprovalId,materializationOpen:back.materializationOpen,materialized:back.materialized};
   }else adm=await readAdmission({epochId:summary.epochId,epochAt:summary.epochAt,ordinal:p.formalOrdinal});
   const batch=adm?.admissionSource==='first-batch-range-v1'?'first':adm?.admissionSource==='append-only-tranche-v1'?'append':null,age=ageFromC38Birth(r.profile.birthMs,worldMs);
   if(!adm)return reject('admission-read-unavailable');
   if(!batch||adm.formalRangeAdmitted!==true||adm.registeredCid!==p.formalCid||adm.registeredGeneration!==1||!K(adm.rangeApprovalId)||batch==='append'&&adm.materializationOpen!==true)return reject('admission-inconsistent');
   if(!N(age)||age>130)return reject('age-out-of-policy');
   if(district!==null&&(district!==p.originDistrict||cohort!==batch))return reject('household-district-cohort');district=p.originDistrict;cohort=batch;
   members.push({formalOrdinal:p.formalOrdinal,formalCid:p.formalCid,generation:1,sourceOrdinal:i,ageAtInitialWorld:age,rangeApprovalId:adm.rangeApprovalId,materialized:adm.materialized===true});
   if(typeof p.indexed==='boolean'&&p.indexed===back.indexed)historicalAliases.push({manifestId:p.manifestId,sourcePn:p.sourcePn,sourceOrdinal:i,formalCid:p.formalCid,formalOrdinal:p.formalOrdinal,generation:1,originDistrict:p.originDistrict,indexed:p.indexed});
  }
  if(members.length!==hi-lo+1||!members.some(m=>m.formalOrdinal===formalOrdinal)||new Set(members.map(m=>m.formalOrdinal)).size!==members.length)return reject('whole-household-integrity');
  const householdId='c38-initial-household-'+await bridgeHash([summary.epochId,summary.epochAt,summary.manifestId,ref]),sourceDigest=await bridgeHash({manifestId:summary.manifestId,sourceHouseholdReference:ref,district,members:members.map(({rangeApprovalId,materialized,...m})=>m)});
  return {householdId,sourceDigest,district,cohort,manifestId:summary.manifestId,memberCount:members.length,members,historicalAliases,sourceHouseholdClosureVerified:true,currentAliveEstablished:false,initialFamilyNotPreviouslyEstablished:true};
 }catch{return reject('closure-exception')}
}
// Retry just one complete authority lookup when a real world heartbeat advanced.
// Neither a stable rejection nor a changed/revoked admission scope can retry.
export function createInitialHousingClockResilientBridge(db,bridge,summary){
 const fence=async()=>{try{return await db.prepare(`WITH e AS (SELECT request_id,world_ms FROM society_receipts WHERE actor='' AND command='initial-national-world' AND delta=0 AND ((request_id='national-initial-world.formal.v1' AND version=1) OR (request_id='national-initial-world.formal.v2' AND version=2)) ORDER BY version DESC LIMIT 1)
 SELECT w.version version,m.manifest_id manifestId,m.epoch_id epochId,m.epoch_at epochAt,p.plan_hash planHash,p.approval_id rangeApprovalId,v.activation_id activationId,v.tranche_id trancheId,v.approval_id appendApprovalId
 FROM society_world w CROSS JOIN e JOIN world63_c38_allocation_manifest m ON m.epoch_id=e.request_id AND m.epoch_at=e.world_ms
 JOIN society_pop_generated_policy p ON p.epoch_id=m.epoch_id AND p.epoch_at=m.epoch_at AND p.plan_hash=m.range_plan_hash
 JOIN society_pop_append_tranche_activations v ON v.epoch_id=m.epoch_id AND v.epoch_at=m.epoch_at AND v.world_version<=w.version
 JOIN society_pop_append_tranche_scope t ON t.tranche_id=v.tranche_id AND t.old_range_plan_hash=p.plan_hash
 WHERE w.singleton=1 AND json_extract(w.body,'$.format')=2 AND w.version>=p.world_version
 AND m.manifest_id=? AND m.epoch_id=? AND m.epoch_at=?
 AND NOT EXISTS(SELECT 1 FROM world63_c38_allocation_revocations r WHERE r.manifest_id=m.manifest_id)
 AND NOT EXISTS(SELECT 1 FROM society_pop_append_tranche_revocations r WHERE r.approval_id=v.approval_id)`).bind(summary.manifestId,summary.epochId,summary.epochAt).first()}catch{return null}};
 const fields=['manifestId','epochId','epochAt','planHash','rangeApprovalId','activationId','trancheId','appendApprovalId'];
 const same=(a,b)=>!!a&&!!b&&Number.isSafeInteger(a.version)&&Number.isSafeInteger(b.version)&&b.version>a.version&&fields.every(k=>a[k]!=null&&a[k]===b[k]);
 return Object.freeze({async lookup(q,authority){
   const before=await fence(),result=await bridge.lookup(q,authority);
   if(result!=null||!before)return result;
   const after=await fence();if(!same(before,after))return result;
   return bridge.lookup(q,authority);
 }});
}
export async function readActualClosedC38Household(env,{formalOrdinal,worldMs,diagnostic=()=>{}}={},authority){
 const reject=stage=>{if(typeof diagnostic==='function')diagnostic(stage);return null};
 if(authority!==initialC38HouseholdAuthority)return reject('owner-required');const bound=await readFormalC38Bridge(env);if(!bound)return reject('bridge-unavailable');const summary=await bound.bridge.readVerifiedManifestSummary(identityBridgeAuthority);if(!summary)return reject('manifest-summary-unavailable');
 const scope={domain:'formal-c38-population-allocation-v1',scope:'identity-alias-only',manifestId:summary.manifestId,sourceArchiveManifest:summary.sourceArchiveManifest,sourceIdentityRoot:summary.sourceIdentityRoot,sourceCatalogManifest:summary.sourceCatalogManifest,sourceCutoffWorldMs:summary.sourceCutoffWorldMs};
 const client=createC38IdentitySourceClient(env.C38_FORMAL_ORIGIN,scope);if(!client)return reject('source-client-unavailable');
 return closeVerifiedC38Household({bridge:createInitialHousingClockResilientBridge(env.XILE_DB,bound.bridge,summary),readSource:client.readSource,summary,formalOrdinal,worldMs,diagnostic,readAdmission:q=>readUnifiedGeneratedAdmission(env.XILE_DB,q,unifiedGeneratedAdmissionAuthority)},authority);
}
// Existing signed C38 household owner only. A newly authorized append
// resident is created inside the very same household transaction, not by
// a remote reread of an already verified source at a stale heartbeat.
// The canonical generated state and proof descriptor are existing shared
// exports. Alias/admission/household/event trigger guards all remain active.
const appendHousingAdmissionProofSQL=`INSERT INTO society_pop_authority_proofs(epoch_id,epoch_at,proof_id,kind,ordinal,cid,generation,expected_revision,world_version,payload_hash,authority_domain)
 SELECT ?,?,?,?,?,?,?,?,?,?,? WHERE EXISTS(SELECT 1 FROM society_world w WHERE singleton=1 AND w.version=? AND json_extract(w.body,'$.format')=2 AND json_extract(w.body,'$.now')=?)
 AND EXISTS(SELECT 1 FROM (${epochSQL}) e WHERE e.request_id=? AND e.world_ms=?)
 AND EXISTS(SELECT 1 FROM society_pop_append_tranche_scope t JOIN society_pop_append_tranche_activations v USING(tranche_id)
 JOIN society_pop_append_tranche_approvals z ON z.approval_id=v.approval_id AND z.tranche_id=t.tranche_id
 JOIN society_pop_append_tranche_shards s ON s.tranche_id=t.tranche_id
 JOIN world63_c38_allocation_manifest f ON f.manifest_id=t.c38_manifest_id AND f.epoch_id=t.epoch_id AND f.epoch_at=t.epoch_at AND f.range_plan_hash=t.old_range_plan_hash AND f.allocation_hash=t.old_allocation_hash
 WHERE t.epoch_id=? AND t.epoch_at=? AND v.epoch_id=t.epoch_id AND v.epoch_at=t.epoch_at AND v.approval_id=? AND f.manifest_id=? AND s.origin_district=?
 AND ? BETWEEN s.ordinal_first AND s.ordinal_last AND ((instr('0123456789ABCDEF',substr(hex(substr(s.bitmap_blob,CAST((?-s.ordinal_first)/8 AS INTEGER)+1,1)),CASE WHEN ((?-s.ordinal_first)%8)<4 THEN 2 ELSE 1 END,1))-1)>>(((?-s.ordinal_first)%8)%4))&1=1
 AND NOT EXISTS(SELECT 1 FROM society_pop_append_tranche_revocations k WHERE k.approval_id=v.approval_id) AND NOT EXISTS(SELECT 1 FROM world63_c38_allocation_revocations k WHERE k.manifest_id=f.manifest_id))`;
async function prepareAtomicAppendHousingMember(db,p,h,m){
 const a=h.historicalAliases?.find(x=>x.formalOrdinal===m.formalOrdinal);
 if(p.cohort!=='append'||m.materialized||!a||h.historicalAliases.filter(x=>x.formalOrdinal===m.formalOrdinal).length!==1||a.manifestId!==p.manifestId||a.sourceOrdinal!==m.sourceOrdinal||a.formalCid!==m.formalCid||a.generation!==1||a.originDistrict!==p.district||!K(a.sourcePn)||typeof a.indexed!=='boolean'||!K(m.rangeApprovalId))return null;
 const b=resolveGeneratedPopulation(m.formalOrdinal,{epochId:p.epochId,epochAt:p.epochAt});
 if(!b||b.baselineDistrict!==p.district||b.ordinal!==m.formalOrdinal||!K(b.populationReference)||!b.current||b.current.household!=null||b.current.ownership!=null||b.current.homeId!=null)return null;
 const unique=await hash(['world63-c38-initial-housing-append-admit-v1',p.epochId,p.epochAt,p.grantId,p.worldVersion,m.formalOrdinal,m.rangeApprovalId]);
 const admission={epochId:p.epochId,epochAt:p.epochAt,ordinal:m.formalOrdinal,populationReference:b.populationReference,sourceKind:'generated-npc',sourceKey:b.populationReference,sourceRevision:0,cid:m.formalCid,generation:1,worldVersion:p.worldVersion,requestId:'housing-admit-'+unique,proofId:'housing-admit-proof-'+unique};
 const ap=await formalPopAdmissionProofDescriptor(admission,P);if(!ap||ap.payloadHash!==await hash(admission))return null;
 const current={...b.current,lifeState:null,reason:'formal-materialized-event-overlay'},stateHash=await hash(current),stmts=[];
 if(!a.indexed)stmts.push(db.prepare('INSERT INTO world63_c38_alias_index(manifest_id,source_pn,source_ordinal,formal_cid,formal_ordinal,generation,origin_district) VALUES(?,?,?,?,?,?,?)').bind(a.manifestId,a.sourcePn,a.sourceOrdinal,a.formalCid,a.formalOrdinal,1,a.originDistrict));
 stmts.push(db.prepare(appendHousingAdmissionProofSQL).bind(ap.epochId,ap.epochAt,ap.proofId,ap.kind,ap.ordinal,ap.cid,ap.generation,ap.expectedRevision,ap.worldVersion,ap.payloadHash,ap.authorityDomain,p.worldVersion,p.worldMs,p.epochId,p.epochAt,p.epochId,p.epochAt,m.rangeApprovalId,p.manifestId,p.district,m.formalOrdinal,m.formalOrdinal,m.formalOrdinal,m.formalOrdinal));
 stmts.push(db.prepare('INSERT INTO society_pop_members(epoch_id,epoch_at,ordinal,population_ref,source_kind,source_key,source_revision,cid,generation,registration_request,admission_proof,registration_hash,world_version,revision,current_json,state_hash,last_world_ms,last_request) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,1,?,?,?,NULL)').bind(admission.epochId,admission.epochAt,admission.ordinal,admission.populationReference,admission.sourceKind,admission.sourceKey,admission.sourceRevision,admission.cid,admission.generation,admission.requestId,admission.proofId,ap.payloadHash,admission.worldVersion,canonical(current),stateHash,admission.epochAt));
 return {statements:stmts,member:{...b,materialized:true,sourceKind:'generated-npc',registeredCid:m.formalCid,registeredGeneration:1,overlayRevision:1,current}};
}
const grantKeys=['domain','basis','grantId','batchApprovalId','decisionReceipt','issuerKeyId','epochId','epochAt','worldVersion','worldMs','anchorOrdinal','manifestId','householdId','sourceDigest','district','cohort','householdSize','initialLifeStateAuthorized','issuedAt','expiresAt'];
const priorSQL='SELECT * FROM world63_c38_initial_household_receipt_v1 WHERE epoch_id=? AND epoch_at=? AND household_id=?';
export function createInitialC38HouseholdOwner({env,readTrustedIssuer,verifyBatchDecision,readClosure=readActualClosedC38Household,ensureMember=ensureC38GeneratedMember,allowAtomicAppend=()=>false,now=()=>Date.now()}={}){
 const db=env?.XILE_DB;if(!db?.prepare||!db?.batch||![readTrustedIssuer,verifyBatchDecision,readClosure,ensureMember,allowAtomicAppend,now].every(f=>typeof f==='function'))throw Error('verified owner dependencies required');
 return Object.freeze({async establish({grant:p,signature}={},authority){
  if(authority!==initialC38HouseholdAuthority)return fail('owner-required');
  let materializationAttempted=false;
  try{if(!p||Object.keys(p).length!==grantKeys.length||!grantKeys.every(k=>Object.hasOwn(p,k))||p.domain!=='world63-c38-new-initial-household-v1'||p.basis!=='new-authorized-initial-household-from-verified-historical-source-not-existing-current-kin'||p.initialLifeStateAuthorized!==true||![p.grantId,p.batchApprovalId,p.decisionReceipt,p.issuerKeyId,p.householdId,p.epochId,p.district].every(K)||!H.test(p.manifestId)||!H.test(p.sourceDigest)||!['first','append'].includes(p.cohort)||!N(p.householdSize)||p.householdSize<1||p.householdSize>4||!N(p.anchorOrdinal)||!N(p.epochAt)||!N(p.worldVersion)||!N(p.worldMs)||!N(p.issuedAt)||!N(p.expiresAt)||p.expiresAt<=p.issuedAt||p.expiresAt-p.issuedAt>3600000||!/^[a-f0-9]{128}$/.test(signature))return fail('invalid-signed-initial-household');
   const issuer=await readTrustedIssuer(p.issuerKeyId,'initial-household'),fingerprint=await hash([p,signature]);if(issuer?.valid!==true||!issuer.publicKey||!await crypto.subtle.verify('Ed25519',issuer.publicKey,hex(signature),initialHouseholdGrantBytes(p)))return fail('signature-invalid');
   const prior=await get(db,priorSQL,p.epochId,p.epochAt,p.householdId);if(prior)return prior.grant_hash===fingerprint?{ok:true,replayed:true,historicalReceipt:true,currentReadbackRequired:true,householdId:p.householdId,memberCount:prior.member_count,householdKind:prior.member_count===1?'single-person':'multi-person',kinshipVerified:null,writes:0}:fail('household-already-established-conflict');
   const real=now(),w=await worldScope(db);if(!N(real)||real<p.issuedAt||real>=p.expiresAt||!w||w.epochId!==p.epochId||w.epochAt!==p.epochAt||w.worldVersion!==p.worldVersion||w.worldMs!==p.worldMs)return fail('stale-world-or-approval');
   const h=await readClosure(env,{formalOrdinal:p.anchorOrdinal,worldMs:p.worldMs},initialC38HouseholdAuthority);
   if(!h||h.householdId!==p.householdId||h.sourceDigest!==p.sourceDigest||h.district!==p.district||h.cohort!==p.cohort||h.manifestId!==p.manifestId||h.memberCount!==p.householdSize)return fail('actual-source-household-proof-mismatch');
   const approved=await verifyBatchDecision(p,h);if(approved?.valid!==true||approved.batchApprovalId!==p.batchApprovalId||approved.decisionReceipt!==p.decisionReceipt||approved.initialHouseholdAuthorized!==true||approved.initialLifeStateAuthorized!==true)return fail('initial-household-authority-missing');
   const atomicAppend=p.cohort==='append'&&p.householdSize===1&&await allowAtomicAppend(p,h)===true;
   // Preflight existing current data before any new materialization. A previously
   // housed/assigned household is never relocated or overwritten by this owner.
   for(const m of h.members)if(m.materialized){const c=await readFormalPopMember(db,{epochId:p.epochId,epochAt:p.epochAt,ordinal:m.formalOrdinal},P);if(!c||c.registeredCid!==m.formalCid||c.registeredGeneration!==m.generation||c.current?.household!=null||c.current?.homeId!=null||c.current?.ownership!=null||c.current?.age!=null&&c.current.age!==m.ageAtInitialWorld)return fail('existing-current-state-priority')}
   for(const m of h.members)if(!m.materialized&&!atomicAppend){materializationAttempted=true;const r=await ensureMember(env,{epochId:p.epochId,epochAt:p.epochAt,ordinal:m.formalOrdinal,worldVersion:p.worldVersion,rangeApprovalId:m.rangeApprovalId},c38IdentityLifecycleAuthority);if(!r?.ok)return {ok:false,code:'identity-materialization-incomplete',newIdentitiesMayHaveCommitted:true,householdEstablished:false};}
   const rows=[],stmts=[],initialWrites=[];
   for(const m of h.members){const q={epochId:p.epochId,epochAt:p.epochAt,ordinal:m.formalOrdinal};let v;if(!m.materialized&&atomicAppend){const prepared=await prepareAtomicAppendHousingMember(db,p,h,m);if(!prepared)return fail('atomic-housing-append-source-proof-unavailable');initialWrites.push(...prepared.statements);v=prepared.member}else v=await readFormalPopMember(db,q,P);if(!v?.materialized||v.sourceKind!=='generated-npc'||v.registeredCid!==m.formalCid||v.registeredGeneration!==m.generation||v.current?.household!=null||v.current?.homeId!=null||v.current?.ownership!=null||v.current?.age!=null&&v.current.age!==m.ageAtInitialWorld||v.current?.lifeState!=null&&!['active','injured','recovering','incapacitated'].includes(v.current.lifeState))return fail('current-member-conflict');
    let current=v.current,rev=v.overlayRevision,stateHash=await hash(current);rows.push({ordinal:m.formalOrdinal,cid:m.formalCid,generation:m.generation,revision:rev,stateHash,sourceOrdinal:m.sourceOrdinal});
    const add=async(type,data)=>{const k=await hash([p.householdId,p.grantId,m.formalOrdinal,type]),e={...q,populationReference:v.populationReference,cid:m.formalCid,generation:m.generation,requestId:type+'-'+k,proofId:'proof-'+k,expectedRevision:rev,worldVersion:p.worldVersion,worldMs:p.worldMs,type,data},d=await formalPopEventProofDescriptor(e,P);if(!d||d.payloadHash!==await hash(e))throw Error('descriptor');const next={...current,reason:'formal-materialized-event-overlay',...(type==='household'?{household:data.householdId}:{lifeState:data.lifeState,age:data.age,...(data.lifeState==='incapacitated'?{attendance:null}:{})})},nextHash=await hash(next);
     stmts.push(db.prepare('INSERT INTO society_pop_authority_proofs(epoch_id,epoch_at,proof_id,kind,ordinal,cid,generation,expected_revision,world_version,payload_hash,authority_domain) VALUES(?,?,?,?,?,?,?,?,?,?,?)').bind(p.epochId,p.epochAt,d.proofId,d.kind,m.formalOrdinal,m.formalCid,m.generation,rev,p.worldVersion,d.payloadHash,d.authorityDomain));
     stmts.push(db.prepare('INSERT INTO society_pop_events(epoch_id,epoch_at,ordinal,cid,generation,request_id,proof_id,event_type,world_version,world_ms,expected_revision,revision,payload_json,payload_hash,prior_state_hash,next_state_json,next_state_hash) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)').bind(p.epochId,p.epochAt,m.formalOrdinal,m.formalCid,m.generation,e.requestId,e.proofId,type,p.worldVersion,p.worldMs,rev,rev+1,canonical(e),d.payloadHash,stateHash,canonical(next),nextHash));current=next;rev++;stateHash=nextHash};
    if(current.lifeState==null||current.age==null)await add('life-state',{lifeState:current.lifeState??'active',age:m.ageAtInitialWorld});await add('household',{householdId:p.householdId});
   }
   const receipt=db.prepare('INSERT INTO world63_c38_initial_household_receipt_v1(epoch_id,epoch_at,household_id,manifest_id,source_digest,district,cohort,member_count,members_json,batch_approval_id,decision_receipt,grant_id,issuer_key_id,world_version,world_ms,registered_at,signature_hex,grant_hash) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)').bind(p.epochId,p.epochAt,p.householdId,p.manifestId,p.sourceDigest,p.district,p.cohort,p.householdSize,canonical(rows),p.batchApprovalId,p.decisionReceipt,p.grantId,p.issuerKeyId,p.worldVersion,p.worldMs,real,signature,fingerprint);
   try{if(initialWrites.length)materializationAttempted=true;await db.batch([...initialWrites,receipt,...stmts])}catch{}
   const saved=await get(db,priorSQL,p.epochId,p.epochAt,p.householdId);if(saved?.grant_hash!==fingerprint)return {ok:false,code:'initial-household-cas-or-proof-conflict',newIdentitiesMayHaveCommitted:materializationAttempted,householdEstablished:false};
   const current=[];for(const m of h.members){const v=await readFormalPopMember(db,{epochId:p.epochId,epochAt:p.epochAt,ordinal:m.formalOrdinal},P);if(v?.current?.household!==p.householdId||v.current.age!==m.ageAtInitialWorld||!['active','injured','recovering','incapacitated'].includes(v.current.lifeState)||v.registeredCid!==m.formalCid||v.registeredGeneration!==m.generation)return {ok:false,code:'saved-household-readback-unverified',householdReceiptSaved:true};current.push({ordinal:m.formalOrdinal,cid:m.formalCid,generation:m.generation,revision:v.overlayRevision,stateHash:await hash(v.current)})}
   current.sort((a,b)=>a.ordinal-b.ordinal);return {ok:true,householdEstablished:true,currentLifeStateEstablished:true,householdId:p.householdId,memberCount:current.length,householdKind:current.length===1?'single-person':'multi-person',kinshipVerified:null,memberDigest:await hash(current),sourceCohort:p.cohort,newIdentitiesMayHaveCommitted:materializationAttempted,formalResidenceAssigned:false};
  }catch{return {ok:false,code:'initial-household-owner-unavailable',newIdentitiesMayHaveCommitted:materializationAttempted,householdEstablished:false}}
 }});
}

// Actual assignment owner does not use historical aliveAtArchive. It reads
// newly established or pre-existing current durable life state plus live
// admitted identity and active append range; frozen source is provenance only.
export async function readCurrentAdmittedC38ResidenceMember(env,q,authority){
 if(authority!==initialC38HouseholdAuthority||!env?.XILE_DB)return null;try{
  const a=await readUnifiedGeneratedAdmission(env.XILE_DB,q,unifiedGeneratedAdmissionAuthority),m=await readFormalPopMember(env.XILE_DB,q,P);
  if(a?.formalRangeAdmitted!==true||a.admissionSource==='append-only-tranche-v1'&&a.materializationOpen!==true||!m?.materialized||m.sourceKind!=='generated-npc'||m.registeredCid!==a.registeredCid||m.registeredGeneration!==a.registeredGeneration||!['active','injured','recovering','incapacitated'].includes(m.current?.lifeState)||!K(m.current?.household))return null;
  return {formalRangeAdmitted:true,admissionSource:a.admissionSource,registeredCid:m.registeredCid,registeredGeneration:m.registeredGeneration,alive:true,householdId:m.current.household};
 }catch{return null}
}
