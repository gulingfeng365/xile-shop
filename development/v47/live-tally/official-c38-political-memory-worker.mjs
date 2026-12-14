// Private C38 political-outcomes memory, separate from voter lifecycle.
// No public endpoint, scenario replay, example data, general-purpose signer,
// or inference that an empty table means the past was uneventful.
import {WorkerEntrypoint} from 'cloudflare:workers';
import {newOfficialCertificateReader} from './official-certificate.mjs';
import {newCanonicalPublicationClock} from './publication-gate.mjs';
import {createLifecycleGate} from './official-r-launch-lifecycle.mjs';
import {c38EligibilityBasisDigest} from './c38-eligibility-freeze.mjs';
import {NPC_MEMORY_VERSION,npcMemorySnapshotPin,npcMemoryApprovalBytes,prepareNpcPoliticalMemory} from '../voting-model/npc-political-memory.mjs';

const F=Object.freeze,H=/^[a-f0-9]{64}$/,S=/^[a-f0-9]{128}$/,ID=/^c38-ref-[0-9a-f-]{36}$/,K=/^[A-Za-z0-9_-]{1,64}$/;
const TIME=253402271999999,MIN=1767225600000,MAX_CERTS=300,MAX_EVENTS=8192;
const RULE='xile-next-referendum-equal-v1', W='c38-certified-national-policy-outcomes-only/1';
const domain='xile-c38-official-political-memory-evidence/1';
const scopeFields=['scope','worldOriginRoot','worldOriginWorldMs','worldOriginServerMs','worldOriginRevision','approvedUtcMs',
 'historicalImport','writerPolicy','registryBoundary'];
const coverageFields=['id','scope','scopeDigest','basisDigest','clockRevision','cutoffWorldMs','worldOriginRoot','certificates','events','exhaustiveThroughWorldMs'];
const decisionFields=['id','digest','certifiedAt','outcome','observations'];
const eventFields=['id','causeId','kind','scope','target','occurredWorldMs','observedWorldMs','recordedWorldMs','clockRevision','changePermille','evidenceDigest'];
const allowedOutcomes=new Set(['pass','does-not-pass','no-valid-ballots']);
const is=(p,x)=>typeof x==='string'&&p.test(x),n=(x,a,b)=>Number.isSafeInteger(x)&&x>=a&&x<=b;
const req=(x,c)=>{if(!x)throw Error('c38-official-policy-memory:'+c);};
const exact=(x,keys)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===keys.length&&keys.every(k=>Object.hasOwn(x,k));
const wire=(kind,key,body,fields)=>{
 req(is(K,key)&&exact(body,fields),'proof-contract');
 return new TextEncoder().encode(JSON.stringify([domain,kind,key,...fields.map(f=>body[f])]));
};
const raw=x=>Uint8Array.from(x.match(/../g),s=>Number.parseInt(s,16));
const hex=b=>Array.from(new Uint8Array(b),s=>s.toString(16).padStart(2,'0')).join('');
const hash=async b=>hex(await crypto.subtle.digest('SHA-256',b));
const primary=db=>typeof db.withSession==='function'?db.withSession('first-primary'):db;
const q=(d,s,...a)=>a.length?d.prepare(s).bind(...a):d.prepare(s);
const deny=()=>new Response(null,{status:403,headers:{'cache-control':'private,no-store'}});
// The independent project-scope approver and the actual exclusive world
// outcomes source use these narrowly scoped wire contracts, not arbitrary bytes.
export const policyMemoryScopeBytes=(body,key)=>wire('approve-prospective-project-scope',key,body,scopeFields);
export const policyMemoryCoverageBytes=(body,key)=>wire('complete-official-policy-cutoff',key,body,coverageFields);
async function proof(r,key,pub,wireFn){
 req(exact(r,['keyId','body','signature'])&&r.keyId===key&&is(S,r.signature)&&is(H,pub),'missing-signed-coverage');
 const bytes=wireFn(r.body,key),k=await crypto.subtle.importKey('raw',raw(pub),'Ed25519',false,['verify']);
 req(await crypto.subtle.verify('Ed25519',k,raw(r.signature),bytes),'invalid-scope-or-coverage-signature');
 return {body:r.body,digest:await hash(bytes)};
}
const query='SELECT c.election_id AS id,c.evidence_digest AS digest,c.certified_at_game_ms AS certifiedAt,'+
 ' CASE WHEN e.closed_by_ms>=e.end_ms AND EXISTS(SELECT 1 FROM xile_ref_publication_seal s'+
 ' JOIN xile_ref_publication_approval a ON a.election_id=s.election_id AND a.plan_digest=s.plan_digest'+
 ' WHERE s.election_id=e.id AND a.registry=e.registry AND a.commitment=e.commitment)'+
 ' AND NOT EXISTS(SELECT 1 FROM xile_ref_publication_revoked WHERE election_id=e.id) THEN 1 ELSE 0 END AS sealed'+
 ' FROM xile_ref_certificate c JOIN xile_new_referendum e ON e.id=c.election_id'+
 ' WHERE e.rule=? AND c.election_id GLOB \'c38-ref-*\''+
 ' AND c.certified_at_game_ms>=? AND c.certified_at_game_ms<=?'+
 ' ORDER BY c.certified_at_game_ms,c.election_id LIMIT 301';
const frozen='SELECT f.fence_json,f.basis_digest,l.lifecycle_digest FROM xile_ref_national_fences f'+
 ' JOIN xile_ref_national_lifecycle l ON l.election_id=f.election_id AND l.basis_digest=f.basis_digest'+
 ' WHERE f.election_id=? AND NOT EXISTS(SELECT 1 FROM xile_ref_publication_revoked WHERE election_id=f.election_id)'+
 ' AND NOT EXISTS(SELECT 1 FROM xile_ref_npc_v2_authority_revoked WHERE contest_id=f.election_id)';
const scopeWriter='single-designated-verified-world-policy-outcome-source';
const scopeFence='no-policy-results-from-any-other-path-in-this-explicit-project-scope';

export default {fetch:deny};
export class C38OfficialPoliticalMemory extends WorkerEntrypoint{
 async fetch(){return deny();}
 async archive(id){
  req(arguments.length===1&&is(ID,id),'draft-id');
  const env=this.env,E=env.XILE_ELECTION_DB,WDB=env.XILE_WORLD_DB,draft=env.XILE_OWNER_DRAFT_READ,
   world=env.XILE_C38_WORLD_EXPORT,source=env.XILE_C38_POLICY_OUTCOMES;
  req(env.ENVIRONMENT==='production'&&env.XILE_C38_POLITICAL_MEMORY_MODE==='approved'&&E?.prepare&&WDB?.prepare&&E!==WDB&&
   !env.XILE_DB&&!env.CUSTODY_ED25519_PKCS8&&!env.XILE_C38_ENTROPY_VAULT_HEX&&!env.C38_SNAPSHOT_ED25519_PKCS8&&
   typeof draft?.readBoundDraft==='function'&&typeof world?.readWater==='function'&&typeof world?.readCoverage==='function'&&
   typeof world?.readBinding==='function'&&typeof source?.readProjectScope==='function'&&typeof source?.readSignedCutoff==='function','authoritative-writers-unbound');
  const certs=JSON.parse(env.XILE_C38_CERTIFIER_PINS??'null');
  const pubs=[env.XILE_C38_ORIGIN_PUB,env.C38_MEMORY_SCOPE_PUB,env.C38_POLICY_OUTCOME_SOURCE_PUB,env.XILE_C38_MEMORY_PUBLIC_KEY];
  const ids=[env.XILE_C38_ORIGIN_KID,env.C38_MEMORY_SCOPE_KID,env.C38_POLICY_OUTCOME_SOURCE_KID,env.XILE_C38_MEMORY_KEY_ID];
  req(Array.isArray(certs)&&certs.length>0&&certs.length<=8&&certs.every(k=>is(K,k?.keyId)&&is(H,k.publicKey))&&
   pubs.every(h=>is(H,h))&&ids.every(k=>is(K,k))&&new Set([...pubs,...certs.map(x=>x.publicKey)]).size===pubs.length+certs.length&&
   new Set([...ids,...certs.map(x=>x.keyId)]).size===ids.length+certs.length&&
   is(/^302e020100300506032b657004220420[0-9a-f]{64}$/,env.C38_MEMORY_ED25519_PKCS8),'independent-role-pins');
  const p=primary(E),clock=newCanonicalPublicationClock(WDB);
  const [d,c,r,o,s]=await Promise.all([draft.readBoundDraft(id),clock(),q(p,frozen,id).first(),world.readWater(),source.readProjectScope()]);
  req(d?.id===id&&d.kind==='referendum'&&r&&is(H,r.basis_digest)&&is(H,r.lifecycle_digest)&&c?.rate===50&&
   d.clockRevision===c.revision&&c.worldMs<d.opensAtGameMs&&o?.clockRevision===c.revision&&is(H,o.genesisRoot)&&
   n(o.genesisWorldMs,MIN,TIME)&&n(o.genesisServerMs,MIN,c.serverMs)&&n(o.genesisRevision,1,c.revision),'unverified-production-draft-or-origin');
  const f=F(JSON.parse(r.fence_json));
  req(f.contestId===id&&f.basisDigest===r.basis_digest&&f.basisDigest===await c38EligibilityBasisDigest(f)&&
   f.clockRevision===c.revision&&n(f.cutoffWorldMs,o.genesisWorldMs,c.worldMs),'unfrozen');
  const gate=createLifecycleGate({env,lifecycleAuthority:{keyId:ids[0],publicKey:pubs[0],
   readCoverage:x=>world.readCoverage(x),readBinding:x=>world.readBinding(x)}});
  req(await gate.verify(f,d,{storedDigest:r.lifecycle_digest})===r.lifecycle_digest,'unverified-frozen-coverage');

  // Explicit signed policy scope is independent of the source and memory
  // keys. It establishes a new project boundary, not an account/history reset.
  const accepted=await proof(s,ids[1],pubs[1],policyMemoryScopeBytes),a=accepted.body;
  req(a.scope===W&&a.worldOriginRoot===o.genesisRoot&&a.worldOriginWorldMs===o.genesisWorldMs&&a.worldOriginServerMs===o.genesisServerMs&&
   a.worldOriginRevision===o.genesisRevision&&n(a.approvedUtcMs,o.genesisServerMs,c.serverMs)&&
   a.historicalImport==='none-before-signed-world-origin'&&a.writerPolicy===scopeWriter&&a.registryBoundary===scopeFence,'unapproved-prospective-boundary');
  const coverage=await proof(await source.readSignedCutoff(id),ids[2],pubs[2],policyMemoryCoverageBytes),v=coverage.body;
  req(v.id===id&&v.scope===W&&v.scopeDigest===accepted.digest&&v.worldOriginRoot===o.genesisRoot&&v.basisDigest===f.basisDigest&&
   v.clockRevision===f.clockRevision&&v.cutoffWorldMs===f.cutoffWorldMs&&v.exhaustiveThroughWorldMs===f.cutoffWorldMs&&
   Array.isArray(v.certificates)&&v.certificates.length<=MAX_CERTS&&Array.isArray(v.events)&&v.events.length<=MAX_EVENTS,'uncovered-policy-cutoff');

  // Do not accept an empty claim until the independently signed project
  // boundary and exhaustiveness proof both pass and the actual certification
  // registry agrees. A recorded vote is never a measured policy outcome.
  const list=async()=>{
   const res=await q(p,query,RULE,o.genesisWorldMs,f.cutoffWorldMs).all();
   req(res?.success===true&&Array.isArray(res.results)&&res.results.length<=MAX_CERTS,'certification-window-not-exhaustive');
   req(res.results.every(x=>is(ID,x.id)&&is(H,x.digest)&&n(x.certifiedAt,o.genesisWorldMs,f.cutoffWorldMs)&&x.sealed===1),'invalid-or-unsealed-certificate-row');
   return res.results;
  };
  const items=await list(),reader=newOfficialCertificateReader({db:p,certifierKeys:certs});
  req(items.length===v.certificates.length,'incomplete-certified-policy-accounting');
  const witnessed=new Map();
  for(const [i,row] of items.entries()){
   const t=v.certificates[i];
   req(exact(t,decisionFields)&&t.id===row.id&&t.digest===row.digest&&t.certifiedAt===row.certifiedAt&&allowedOutcomes.has(t.outcome)&&
    Array.isArray(t.observations)&&t.observations.length<=MAX_EVENTS&&t.observations.every(j=>is(/^[A-Za-z0-9][A-Za-z0-9._-]{0,79}$/,j))&&
    new Set(t.observations).size===t.observations.length&&(t.outcome==='pass'||t.observations.length===0),'unbound-policy-observations');
   const result=await reader.read(t.id);
   req(result?.state==='certified'&&result.rule===RULE&&result.digest===t.digest&&result.certifiedAt===t.certifiedAt&&result.outcome===t.outcome,'false-policy-certificate');
   for(const event of t.observations){
    req(!witnessed.has(event),'duplicate-outcome-observation');
    witnessed.set(event,t);
   }
  }
  req(witnessed.size===v.events.length,'missing-certified-outcome-observation');
  const events=[];
  let previousTime=o.genesisWorldMs;
  for(const [i,event] of v.events.entries()){
   req(exact(event,eventFields)&&witnessed.has(event.id),'unverified-world-outcome');
   const cert=witnessed.get(event.id);
   req(cert.outcome==='pass'&&event.causeId===cert.id&&is(H,event.evidenceDigest)&&
    n(event.occurredWorldMs,cert.certifiedAt,f.cutoffWorldMs)&&n(event.observedWorldMs,event.occurredWorldMs,f.cutoffWorldMs)&&
    n(event.recordedWorldMs,Math.max(previousTime,event.observedWorldMs),f.cutoffWorldMs)&&n(event.clockRevision,o.genesisRevision,f.clockRevision),'outcome-before-certification-or-after-cutoff');
   const ordered=Object.fromEntries(eventFields.map(k=>[k,event[k]]));
   events.push(F({seq:i+1,...ordered,source:'synthetic-game-ledger',status:'verified'}));
   witnessed.delete(event.id);previousTime=event.recordedWorldMs;
  }
  req(witnessed.size===0,'unmapped-world-outcome');

  const readLast=()=>q(p,'SELECT m.*,v.bundle_json FROM xile_c38_official_memory_seals m JOIN xile_c38_signed_political_memory v ON v.memory_root=m.memory_root ORDER BY m.generation DESC LIMIT 1').first();
  const old=await readLast();
  const openBundle=async archive=>{
   req(typeof archive?.bundle_json==='string'&&archive.bundle_json.length<=1000000,'invalid-stored-memory');
   const b=JSON.parse(archive.bundle_json);
   req(b.publicKey===pubs[3]&&b.pin?.keyId===ids[3]&&b.pin.root===archive.memory_root,'wrong-stored-memory-key');
   return {bundle:b,memory:await prepareNpcPoliticalMemory(b)};
  };
  const existing=await q(p,'SELECT m.*,v.bundle_json FROM xile_c38_official_memory_seals m JOIN xile_c38_signed_political_memory v ON v.memory_root=m.memory_root WHERE m.election_id=?',id).first();
  if(existing){
   const {memory}=await openBundle(existing);
   req(existing.scope_digest===accepted.digest&&existing.coverage_digest===coverage.digest&&existing.basis_digest===f.basisDigest&&
    memory.fence.cutoffWorldMs===f.cutoffWorldMs&&memory.fence.clockRevision===f.clockRevision,'stale-replay');
   return F({id,memoryRoot:existing.memory_root,policyCertificates:items.length,outcomes:memory.fence.eventCount,replayed:true});
  }
  let previousFence=null;
  if(old){
   const {memory}=await openBundle(old);
   previousFence=memory.fence;
   req(old.scope_digest===accepted.digest&&n(old.cutoff_world_ms,o.genesisWorldMs,f.cutoffWorldMs)&&
    old.cutoff_world_ms===previousFence.cutoffWorldMs&&old.generation===previousFence.generation,'scope-reset-or-fork');
  }
  const generation=old?old.generation+1:1;
  const manifest=F({format:NPC_MEMORY_VERSION,world:'xile-fictional',ledgerId:'xile-fictional-history-ledger',
   generation,previousRoot:old?.memory_root??null,cutoffWorldMs:f.cutoffWorldMs,clockRevision:f.clockRevision,events});
  const pin=await npcMemorySnapshotPin(manifest,ids[3]),data=npcMemoryApprovalBytes(pin),secret=raw(env.C38_MEMORY_ED25519_PKCS8);
  let signing;try{signing=await crypto.subtle.importKey('pkcs8',secret,'Ed25519',false,['sign']);}finally{secret.fill(0);}
  const signature=hex(await crypto.subtle.sign('Ed25519',signing,data));
  const bundle=F({manifest,signature,publicKey:pubs[3],pin}),text=JSON.stringify(bundle);
  req(new TextEncoder().encode(text).byteLength<=1000000,'archive-too-large');
  const verified=await prepareNpcPoliticalMemory({...bundle,...(previousFence?{previousFence}:{})});
  req(verified.fence.root===pin.root&&verified.fence.eventCount===events.length&&JSON.stringify(await list())===JSON.stringify(items),'policy-cutoff-changed');
  const own=await draft.readBoundDraft(id);
  req(own?.id===id&&own.opensAtGameMs===d.opensAtGameMs&&own.clockRevision===d.clockRevision,'draft-changed-before-archive');
  try{
   await p.batch([
    q(p,'INSERT INTO xile_c38_signed_political_memory VALUES(?,?,?,?,?,?)',pin.root,f.cutoffWorldMs,f.clockRevision,ids[3],pubs[3],text),
    q(p,'INSERT INTO xile_c38_official_memory_seals VALUES(?,?,?,?,?,?,?,?,?,?,?)',generation,id,pin.root,old?.memory_root??null,
     accepted.digest,coverage.digest,f.basisDigest,o.genesisWorldMs,f.cutoffWorldMs,items.length,events.length)
   ]);
  }catch(err){
   const r=await q(p,'SELECT memory_root,coverage_digest FROM xile_c38_official_memory_seals WHERE election_id=?',id).first();
   if(r?.memory_root!==pin.root||r.coverage_digest!==coverage.digest)throw err;
  }
  const r2=await q(p,'SELECT m.*,v.bundle_json FROM xile_c38_official_memory_seals m JOIN xile_c38_signed_political_memory v ON v.memory_root=m.memory_root WHERE m.election_id=?',id).first();
  const {memory}=await openBundle(r2);
  req(r2.memory_root===pin.root&&r2.coverage_digest===coverage.digest&&memory.fence.root===pin.root,'archive-not-confirmed');
  return F({id,memoryRoot:pin.root,policyCertificates:items.length,outcomes:events.length,replayed:false});
 }
}
