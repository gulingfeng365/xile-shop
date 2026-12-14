// First official national referendum only. Proves there are no certified
// C38 policy outcomes in the signed prospective project scope, not that
// the wider game has no history. Never accepts caller-supplied facts.
import {WorkerEntrypoint} from 'cloudflare:workers';
import {newCanonicalPublicationClock} from './publication-gate.mjs';
import {createLifecycleGate} from './official-r-launch-lifecycle.mjs';
import {c38EligibilityBasisDigest} from './c38-eligibility-freeze.mjs';
import {policyMemoryScopeBytes,policyMemoryCoverageBytes} from './official-c38-political-memory-worker.mjs';
const H=/^[a-f0-9]{64}$/,K=/^[A-Za-z0-9_-]{1,64}$/,S=/^[a-f0-9]{128}$/,ID=/^c38-ref-[a-f0-9-]{36}$/;
const scope='c38-certified-national-policy-outcomes-only/1';
const first='approved-exclusive-first-c38-official-outcomes/1';
const required=(v,m)=>{if(!v)throw Error('c38-first-policy-outcomes:'+m);};
const valid=(re,s)=>typeof s==='string'&&re.test(s);
const fromHex=x=>Uint8Array.from(x.match(/../g),p=>parseInt(p,16));
const hex=x=>Array.from(new Uint8Array(x),b=>b.toString(16).padStart(2,'0')).join('');
const main=db=>typeof db.withSession==='function'?db.withSession('first-primary'):db;
const denied=()=>new Response(null,{status:403,headers:{'cache-control':'private,no-store'}});
const digest=async wire=>hex(await crypto.subtle.digest('SHA-256',wire));
const windowQuery="SELECT f.fence_json,f.basis_digest,l.lifecycle_digest FROM xile_ref_national_fences f JOIN xile_ref_national_lifecycle l ON l.election_id=f.election_id AND l.basis_digest=f.basis_digest WHERE f.election_id=? AND NOT EXISTS (SELECT 1 FROM xile_ref_publication_revoked WHERE election_id=f.election_id) AND NOT EXISTS (SELECT 1 FROM xile_ref_npc_v2_authority_revoked WHERE contest_id=f.election_id)";
const firstQuery="SELECT (SELECT count(*) FROM xile_ref_certificate WHERE election_id GLOB 'c38-ref-*') AS certificates,(SELECT count(*) FROM xile_ref_publication_seal WHERE election_id GLOB 'c38-ref-*') AS published,(SELECT count(*) FROM xile_new_referendum WHERE id GLOB 'c38-ref-*') AS finalized";
async function firstOnly(db){
 const a=await db.prepare(firstQuery).first();
 required(a&&a.certificates===0&&a.published===0&&a.finalized===0,'not-before-first-official-publication');
}
async function signer(env,body,wireFor){
 const {C38_FIRST_PROOF_PRIVATE_KEY:s,C38_FIRST_PROOF_PUBLIC_KEY:pub,C38_FIRST_PROOF_KID:keyId}=env;
 required(valid(H,pub)&&valid(K,keyId)&&valid(/^302e020100300506032b657004220420[a-f0-9]{64}$/,s),'unconfigured-proof-key');
 const b=fromHex(s);let k;
 try{k=await crypto.subtle.importKey('pkcs8',b,'Ed25519',false,['sign']);}finally{b.fill(0);}
 const wire=wireFor(body,keyId),signature=hex(await crypto.subtle.sign('Ed25519',k,wire));
 const verified=await crypto.subtle.verify('Ed25519',await crypto.subtle.importKey('raw',fromHex(pub),'Ed25519',false,['verify']),fromHex(signature),wire);
 required(verified,'produced-proof-did-not-verify');
 return Object.freeze({keyId,body,signature});
}
function deps(env,role){
 const E=env.XILE_ELECTION_DB,W=env.XILE_WORLD_DB,world=env.XILE_C38_WORLD_EXPORT,draft=env.XILE_OWNER_DRAFT_READ;
 required(env.ENVIRONMENT==='production'&&env.XILE_C38_FIRST_OUTCOME_MODE===first&&env.XILE_C38_FIRST_ROLE===role&&E?.prepare&&W?.prepare&&E!==W&&
  world?.readWater&&world?.readCoverage&&world?.readBinding&&valid(H,env.XILE_C38_ORIGIN_PUB)&&valid(K,env.XILE_C38_ORIGIN_KID)&&
  !env.XILE_DB&&!env.OWNER_APPROVAL_ED25519_PKCS8&&!env.CUSTODY_ED25519_PKCS8,'private-scope');
 return {P:main(E),clock:newCanonicalPublicationClock(W),world,draft};
}
function scopeBody(env,o,c){
 const approvedUtcMs=Number(env.C38_FIRST_SCOPE_APPROVED_UTC_MS);
 required(valid(H,o?.genesisRoot)&&o.genesisRoot===env.C38_FIRST_SCOPE_ORIGIN_ROOT&&
  Number.isSafeInteger(approvedUtcMs)&&Number.isSafeInteger(o.genesisServerMs)&&Number.isSafeInteger(o.genesisWorldMs)&&
  approvedUtcMs>=o.genesisServerMs&&approvedUtcMs<=c.serverMs&&o.genesisRevision===1&&c.revision===o.clockRevision&&c.rate===50,'wrong-approved-origin');
 return Object.freeze({scope,worldOriginRoot:o.genesisRoot,worldOriginWorldMs:o.genesisWorldMs,worldOriginServerMs:o.genesisServerMs,
  worldOriginRevision:o.genesisRevision,approvedUtcMs,historicalImport:'none-before-signed-world-origin',
  writerPolicy:'single-designated-verified-world-policy-outcome-source',registryBoundary:'no-policy-results-from-any-other-path-in-this-explicit-project-scope'});
}
export default {fetch:denied};
export class C38FirstPolicyScope extends WorkerEntrypoint{
 async fetch(){return denied();}
 async readProjectScope(){
  required(arguments.length===0,'bad-invocation');
  const env=this.env,{P,clock,world}=deps(env,'scope');
  const [o,c]=await Promise.all([world.readWater(),clock()]);
  await firstOnly(P);
  return signer(env,scopeBody(env,o,c),policyMemoryScopeBytes);
 }
}
export class C38FirstPolicyOutcomes extends WorkerEntrypoint{
 async fetch(){return denied();}
 async readProjectScope(){
  required(arguments.length===0,'bad-invocation');
  const env=this.env;deps(env,'outcomes');
  return env.XILE_C38_POLICY_SCOPE.readProjectScope();
 }
 async readSignedCutoff(id){
  required(arguments.length===1&&valid(ID,id),'draft-id');
  const env=this.env,{P,clock,world,draft}=deps(env,'outcomes'),src=env.XILE_C38_POLICY_SCOPE;
  required(src?.readProjectScope&&draft?.readBoundDraft&&valid(H,env.C38_FIRST_SCOPE_PUBLIC_KEY)&&valid(K,env.C38_FIRST_SCOPE_KID)&&env.C38_FIRST_SCOPE_PUBLIC_KEY!==env.C38_FIRST_PROOF_PUBLIC_KEY,'independent-scope-signer');
  const [o,c,d,row,p]=await Promise.all([world.readWater(),clock(),draft.readBoundDraft(id),P.prepare(windowQuery).bind(id).first(),src.readProjectScope()]);
  required(d?.id===id&&d.kind==='referendum'&&d.clockRevision===c.revision&&c.worldMs<d.opensAtGameMs&&
    row&&valid(H,row.basis_digest)&&valid(H,row.lifecycle_digest),'no-live-frozen-owner-draft');
  const want=scopeBody(env,o,c);
  required(p?.keyId===env.C38_FIRST_SCOPE_KID&&valid(S,p.signature)&&Object.keys(want).every(k=>p.body?.[k]===want[k]),'wrong-scope-evidence');
  const wire=policyMemoryScopeBytes(p.body,p.keyId);
  required(await crypto.subtle.verify('Ed25519',await crypto.subtle.importKey('raw',fromHex(env.C38_FIRST_SCOPE_PUBLIC_KEY),'Ed25519',false,['verify']),fromHex(p.signature),wire),'invalid-scope-proof');
  const f=Object.freeze(JSON.parse(row.fence_json));
  required(f.contestId===id&&f.basisDigest===row.basis_digest&&await c38EligibilityBasisDigest(f)===f.basisDigest&&f.clockRevision===c.revision&&
    f.cutoffWorldMs>=o.genesisWorldMs&&f.cutoffWorldMs<=c.worldMs,'wrong-frozen-context');
  const l=createLifecycleGate({env,lifecycleAuthority:{keyId:env.XILE_C38_ORIGIN_KID,publicKey:env.XILE_C38_ORIGIN_PUB,readCoverage:x=>world.readCoverage(x),readBinding:x=>world.readBinding(x)}});
  required(await l.verify(f,d,{storedDigest:row.lifecycle_digest})===row.lifecycle_digest,'unverified-world-lifecycle');
  await firstOnly(P);
  const re=await draft.readBoundDraft(id);
  required(re?.id===id&&re.clockRevision===d.clockRevision&&re.opensAtGameMs===d.opensAtGameMs&&re.closesAtGameMs===d.closesAtGameMs,'draft-changed');
  await firstOnly(P);
  return signer(env,Object.freeze({id,scope,scopeDigest:await digest(wire),basisDigest:f.basisDigest,
    clockRevision:f.clockRevision,cutoffWorldMs:f.cutoffWorldMs,worldOriginRoot:o.genesisRoot,certificates:[],events:[],
    exhaustiveThroughWorldMs:f.cutoffWorldMs}),policyMemoryCoverageBytes);
 }
}
