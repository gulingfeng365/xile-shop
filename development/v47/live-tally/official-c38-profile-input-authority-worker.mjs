// Real-draft profile input authority. No ballot, semantic guessing, raw-signing
// RPC, or reclassification of historical records. It fails closed unless an
// independently approved policy and actual signed memory match this cutoff.
import {WorkerEntrypoint} from 'cloudflare:workers';
import {newCanonicalPublicationClock} from './publication-gate.mjs';
import {c38EligibilityBasisDigest} from './c38-eligibility-freeze.mjs';
import {createLifecycleGate} from './official-r-launch-lifecycle.mjs';
import {npcV2ProfileDocumentHash as sha} from './npc-v2-frozen-profile-source.mjs';
import {ISSUE_AXES} from './npc-political-profile.mjs';
import {prepareNpcPoliticalMemory} from '../voting-model/npc-political-memory.mjs';
const H=/^[a-f0-9]{64}$/,SIG=/^[a-f0-9]{128}$/,ID=/^c38-ref-[a-f0-9-]{36}$/,KEY=/^[A-Za-z0-9_-]{1,64}$/;
const fit=(r,x)=>typeof x==='string'&&r.test(x);
const need=(x,c)=>{if(!x)throw Error('c38-profile-source:'+c);};
const raw=x=>Uint8Array.from(x.match(/../g),v=>parseInt(v,16));
const hex=b=>Array.from(new Uint8Array(b),x=>x.toString(16).padStart(2,'0')).join('');
const bytes=x=>new TextEncoder().encode(JSON.stringify(x));
const exact=(x,fields)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===fields.length&&fields.every(k=>Object.hasOwn(x,k));
const main=d=>typeof d.withSession==='function'?d.withSession('first-primary'):d;
const verify=async (k,proof,wire)=>fit(H,k)&&fit(SIG,proof)&&await crypto.subtle.verify('Ed25519',
 await crypto.subtle.importKey('raw',raw(k),'Ed25519',false,['verify']),raw(proof),wire);
const inputFields=['id','basisDigest','title','worldMs','clockRevision','population','registry','identityRoot','profileLogicDigest','privateTraitsRoot','memoryRoot','effects','approvedAtUtcMs','expiresAtUtcMs'];
const effectFields=['id','basisDigest','title','effects','approvedAtUtcMs','expiresAtUtcMs'];
const policyWire=(key,x)=>bytes(['xile-c38-approved-policy-effects/1',key,...effectFields.map(f=>x[f])]);
const sourceWire=(key,x)=>bytes(['xile-c38-world-profile-input-authorization/1',key,...inputFields.map(f=>x[f])]);
const deny=()=>new Response(null,{status:403,headers:{'cache-control':'private,no-store'}});
export default {fetch:deny};
export class C38ProfileInputAuthority extends WorkerEntrypoint{
 async fetch(){return deny();}
 async readAuthorized(id){
  const env=this.env,e=env.XILE_ELECTION_DB,w=env.XILE_WORLD_DB,dr=env.XILE_OWNER_DRAFT_READ,origin=env.XILE_C38_WORLD_EXPORT;
  need(arguments.length===1&&fit(ID,id)&&env.ENVIRONMENT==='production'&&env.XILE_C38_PROFILE_ORIGIN==='authorized-c38-baseline-only'&&
   e?.prepare&&e?.batch&&w?.prepare&&e!==w&&!env.XILE_DB&&dr?.readBoundDraft&&origin?.readWater&&origin?.readCoverage&&origin?.readBinding,'private-scope');
  const keys=[env.C38_PROFILE_SOURCE_PUBLIC_KEY,env.C38_POLICY_EFFECTS_PUBLIC_KEY,env.XILE_C38_MEMORY_PUBLIC_KEY,env.XILE_C38_ORIGIN_PUB];
  need(keys.every(k=>fit(H,k))&&new Set(keys).size===keys.length&&
   [env.C38_PROFILE_SOURCE_KEY_ID,env.C38_POLICY_EFFECTS_KEY_ID,env.XILE_C38_MEMORY_KEY_ID,env.XILE_C38_ORIGIN_KID].every(k=>fit(KEY,k)),
   'independent-signers');
  const db=main(e),clock=newCanonicalPublicationClock(w);
  const [draft,c,water,row]=await Promise.all([
   dr.readBoundDraft(id),clock(),origin.readWater(),
   db.prepare(`SELECT f.fence_json,l.lifecycle_digest,p.effect_json,p.signature
    FROM xile_ref_national_fences f JOIN xile_ref_national_lifecycle l ON l.election_id=f.election_id AND l.basis_digest=f.basis_digest
    JOIN xile_c38_confirmed_policy_effect p ON p.election_id=f.election_id AND p.basis_digest=f.basis_digest
    WHERE f.election_id=?
    AND NOT EXISTS(SELECT 1 FROM xile_ref_publication_revoked WHERE election_id=f.election_id)`).bind(id).first()]);
  need(draft?.id===id&&draft.kind==='referendum'&&row&&typeof row.effect_json==='string'&&row.effect_json.length<=4096&&
   c?.rate===50&&c.worldMs<draft.opensAtGameMs,'unconfirmed-proposal-or-window');
  const f=Object.freeze(JSON.parse(row.fence_json)),policy=Object.freeze(JSON.parse(row.effect_json));
  need(f.contestId===id&&f.basisDigest===await c38EligibilityBasisDigest(f)&&f.clockRevision===c.revision&&
   f.birthHighWater===0&&f.population===25000000&&f.cutoffWorldMs<=c.worldMs&&water?.genesisWorldMs<=f.cutoffWorldMs&&
   water.basePopulation===f.population&&fit(H,water.catalogIdentityRoot)&&fit(H,water.genesisRoot)&&
   water.censusManifest===f.censusManifest,'unverified-base-or-new-person-facts-required');
  need(exact(policy,effectFields)&&policy.id===id&&policy.basisDigest===f.basisDigest&&policy.title===draft.title&&
   Number.isSafeInteger(policy.approvedAtUtcMs)&&policy.approvedAtUtcMs>=water.genesisServerMs&&policy.approvedAtUtcMs<=c.serverMs&&
   Number.isSafeInteger(policy.expiresAtUtcMs)&&policy.expiresAtUtcMs>=Date.parse(draft.closesAt)+9*3600000&&
   Array.isArray(policy.effects)&&policy.effects.length>=1&&policy.effects.length<=ISSUE_AXES.length&&
   new Set(policy.effects.map(x=>x?.axis)).size===policy.effects.length&&
   policy.effects.every(x=>exact(x,['axis','change'])&&ISSUE_AXES.includes(x.axis)&&[-2,-1,1,2].includes(x.change))&&
   await verify(env.C38_POLICY_EFFECTS_PUBLIC_KEY,row.signature,policyWire(env.C38_POLICY_EFFECTS_KEY_ID,policy)),'unverified-policy-effects');
  const lifecycle=createLifecycleGate({env,lifecycleAuthority:{keyId:env.XILE_C38_ORIGIN_KID,publicKey:env.XILE_C38_ORIGIN_PUB,
   readCoverage:x=>origin.readCoverage(x),readBinding:x=>origin.readBinding(x)}});
  need(row.lifecycle_digest===await lifecycle.verify(f,draft,{storedDigest:row.lifecycle_digest}),'unconfirmed-world-coverage');
  const mem=await db.prepare(`SELECT memory_root,bundle_json FROM xile_c38_signed_political_memory
   WHERE cutoff_world_ms=? AND clock_revision=? AND public_key=? AND key_id=? LIMIT 2`)
   .bind(f.cutoffWorldMs,f.clockRevision,env.XILE_C38_MEMORY_PUBLIC_KEY,env.XILE_C38_MEMORY_KEY_ID).all();
  need(mem?.success===true&&mem.results?.length===1&&fit(H,mem.results[0].memory_root),'no-unique-verified-memory-source');
  const memory=JSON.parse(mem.results[0].bundle_json);
  need(exact(memory,['manifest','signature','publicKey','pin'])&&memory.pin?.root===mem.results[0].memory_root&&
   memory.pin.keyId===env.XILE_C38_MEMORY_KEY_ID&&memory.publicKey===env.XILE_C38_MEMORY_PUBLIC_KEY,'memory-binding');
  const proof=await prepareNpcPoliticalMemory(memory);
  need(proof.fence.root===memory.pin.root&&proof.fence.cutoffWorldMs===f.cutoffWorldMs&&proof.fence.clockRevision===f.clockRevision,'memory-cutoff');
  // The signed game catalog supplies the original cohort economic inputs.
  // Explicit no extra overlay *for this recipe* is not a claim about old
  // population history. Eligibility still uses the real life event journal.
  const blank=Array(Math.ceil(f.population/50000)).fill(null);
  const pins={identityRoot:water.catalogIdentityRoot,clockRevision:f.clockRevision,frozenWorldMs:f.cutoffWorldMs,population:f.population};
  const life=JSON.stringify({format:'xile-c38-provenanced-life-policy/1',...pins,incomeCeilings:[2500,4500,7000,10000],overlayRoots:blank});
  const profileLogicDigest=await sha(life);
  const initializationKey=await sha(JSON.stringify(['xile-c38-epoch-trait-initialization/1',water.genesisRoot,f.censusManifest,water.catalogIdentityRoot]));
  const traits=JSON.stringify({format:'xile-c38-traits-policy/1',scope:'fictional-traits-only',...pins,profileLogicDigest,initializationKey,overrideParts:blank});
  const privateTraitsRoot=await sha(traits);
  const registry=await sha(JSON.stringify(['xile-c38-formal-policy-registry/1',water.catalogIdentityRoot,f.basisDigest,row.lifecycle_digest]));
  for(const [kind,digest,document] of [['life-policy',profileLogicDigest,life],['trait-policy',privateTraitsRoot,traits]]){
   const fetch=()=>db.prepare("SELECT document FROM xile_c38_profile_inputs WHERE kind=? AND digest=?").bind(kind,digest).first();
   if(!(await fetch())){
    try{await db.prepare("INSERT INTO xile_c38_profile_inputs(kind,digest,document) VALUES(?,?,?)").bind(kind,digest,document).run();}
    catch(e){if((await fetch())?.document!==document)throw e;}
   }
   need((await fetch())?.document===document,'approved-source-archive-mismatch');
  }
  const re=await dr.readBoundDraft(id);
  need(re?.id===id&&re.title===draft.title&&re.opensAt===draft.opensAt&&re.closesAt===draft.closesAt,'draft-changed-before-profile-proof');
  const payload={id,basisDigest:f.basisDigest,title:draft.title,worldMs:f.cutoffWorldMs,clockRevision:f.clockRevision,
   population:f.population,registry,identityRoot:water.catalogIdentityRoot,profileLogicDigest,privateTraitsRoot,memoryRoot:proof.fence.root,
   effects:policy.effects,approvedAtUtcMs:policy.approvedAtUtcMs,expiresAtUtcMs:policy.expiresAtUtcMs};
  const s=env.C38_PROFILE_SOURCE_ED25519_PKCS8;
  need(fit(/^302e020100300506032b657004220420[a-f0-9]{64}$/,s),'missing-private-source-role');
  const der=raw(s);let key;try{key=await crypto.subtle.importKey('pkcs8',der,'Ed25519',false,['sign']);}finally{der.fill(0);}
  const wire=sourceWire(env.C38_PROFILE_SOURCE_KEY_ID,payload),signature=hex(await crypto.subtle.sign('Ed25519',key,wire));
  need(await verify(env.C38_PROFILE_SOURCE_PUBLIC_KEY,signature,wire),'invalid-source-proof');
  return Object.freeze({inputJson:JSON.stringify(payload),signature});
 }
}
