// Trusted private freeze job and read-only approval inputs. This module has
// no network handler, signer or NPC loop. It cannot start a vote. The private
// audit service supplies the complete package and an independent Ed25519 proof.
import {createLifecycleGate} from './official-r-launch-lifecycle.mjs';
import {nationalUniquenessBytes} from './official-identity-bind-national.mjs';
import {encodeC38RollPackage} from './c38-sealed-roll-adapter.mjs';
import {c38EligibilityBasisDigest} from './c38-eligibility-freeze.mjs';
import {npcV2AuthorityDigest} from './npc-v2-snapshot-authority.mjs';
const F=Object.freeze;
const need=(v,m)=>{if(!v)throw Error('national-package:'+m);};
const hash=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const contest=x=>typeof x==='string'&&/^c38-ref-[a-z0-9-]{36}$/.test(x);
const epoch=x=>Number.isSafeInteger(x)&&x>0&&x<=253402271999999;
const scope=F([0,1,2,3,4,5,6,7]);
const authSQL=`SELECT a.manifest_json,a.manifest_digest FROM xile_ref_npc_v2_authority a
 WHERE a.contest_id=? AND NOT EXISTS(SELECT 1 FROM xile_ref_npc_v2_authority_revoked WHERE contest_id=a.contest_id)`;
const stored=`SELECT p.* FROM xile_ref_national_packages p
 JOIN xile_ref_national_fences f ON f.election_id=p.election_id
 WHERE NOT EXISTS(SELECT 1 FROM xile_ref_npc_v2_authority_revoked WHERE contest_id=p.election_id)
 AND NOT EXISTS(SELECT 1 FROM xile_ref_publication_revoked WHERE election_id=p.election_id)`;
export function createNationalPackageStore({env,readBoundDraft,eligibility,readClock,readApprovedPreset,
 trustedUniquenessKey,publicPins,lifecycleAuthority}={}){
 const db=env?.XILE_ELECTION_DB,signers=publicPins?.signers;
 need(typeof db?.prepare==='function'&&db!==env.XILE_DB&&db!==env.XILE_WORLD_DB&&
  [readBoundDraft,eligibility?.freeze,readClock,readApprovedPreset].every(f=>typeof f==='function')&&
  trustedUniquenessKey?.type==='public'&&trustedUniquenessKey.algorithm?.name==='Ed25519'&&trustedUniquenessKey.usages.includes('verify')&&
  Array.isArray(signers)&&signers.length===3&&['player','political-npc','certifier'].every(scope=>
   signers.some(k=>k?.scope===scope&&epoch(k.notAfter))),'configuration');
 const lifecycle=createLifecycleGate({env,lifecycleAuthority});
 need(![...signers,publicPins.owner].some(k=>k?.publicKey===lifecycleAuthority.publicKey),'lifecycle-key-reuse');
 const last=Math.min(...signers.map(k=>k.notAfter));
 const q=(sql,...a)=>(typeof db.withSession==='function'?db.withSession('first-primary'):db).prepare(sql).bind(...a);
 async function draft(id){
  need(contest(id),'id');
  const [d,c]=await Promise.all([readBoundDraft(id),readClock()]);
  need(d?.id===id&&d.kind==='referendum'&&hash(d.playerRollRoot)&&hash(d.civicRevision)&&c?.source==='xile_world_now'&&
    c.rate===50&&c.revision===d.clockRevision&&epoch(c.worldMs)&&c.worldMs<d.opensAtGameMs&&
    d.opensAtGameMs===c.anchorWorldMs+50*(Date.parse(d.opensAt)-c.anchorServerMs)&&
    d.closesAtGameMs===c.anchorWorldMs+50*(Date.parse(d.closesAt)-c.anchorServerMs),'stale-draft');
  return {d,c};
 }
 async function fenceFor(id,f,c){
  need(f?.contestId===id&&f.clockRevision===c.revision&&f.cutoffWorldMs>=c.anchorWorldMs&&f.cutoffWorldMs<=c.worldMs&&
   JSON.stringify(f.districts)===JSON.stringify(scope)&&hash(f.basisDigest)&&await c38EligibilityBasisDigest(f)===f.basisDigest,
   'incompatible-fence');
  return F({...f,districts:scope});
 }
 const load=id=>q(`SELECT f.*,l.lifecycle_digest FROM xile_ref_national_fences f
  JOIN xile_ref_national_lifecycle l USING(election_id,basis_digest) WHERE f.election_id=?`,id).first();
 async function verifyLifecycle(f,authority){
  const [{d,c},r]=await Promise.all([draft(f.contestId),load(f.contestId)]);
  need(r?.basis_digest===f.basisDigest&&r.fence_json===JSON.stringify(f)&&hash(r.lifecycle_digest)&&authority?.verified===true,'missing-source');
  await fenceFor(f.contestId,f,c);
  return lifecycle.verify(f,d,{storedDigest:r.lifecycle_digest,authority});
 }
 async function captureFence(id){
  const {c}=await draft(id);
  let r=await load(id);
  if(!r){
   const f=await eligibility.freeze({contestId:id,districts:scope});
   const live=await draft(id);
   await fenceFor(id,f,live.c);
   const proof=await lifecycle.verify(f,live.d);
   const primary=typeof db.withSession==='function'?db.withSession('first-primary'):db;
   try{
    await primary.batch([
     primary.prepare('INSERT INTO xile_ref_national_lifecycle(election_id,basis_digest,lifecycle_digest) VALUES(?,?,?)').bind(id,f.basisDigest,proof),
     primary.prepare('INSERT INTO xile_ref_national_fences(election_id,basis_digest,fence_json) VALUES(?,?,?)').bind(id,f.basisDigest,JSON.stringify(f))
    ]);
   }catch{/* A concurrent job may already have committed. Only accept its exact, rechecked fence. */}
   r=await load(id);
  }
  need(r?.election_id===id,'freeze-not-committed');
  const f=JSON.parse(r.fence_json),{d,c:current}=await draft(id);
  need(current.revision===c.revision&&f.basisDigest===r.basis_digest,'freeze-changed');
  const checked=await fenceFor(id,f,current);
  need(hash(r.lifecycle_digest),'missing-source');
  await lifecycle.verify(checked,d,{storedDigest:r.lifecycle_digest});
  return checked;
 }
 async function verify(text,sig){
  need(typeof text==='string'&&text.length<=524288&&typeof sig==='string'&&/^[a-f0-9]{128}$/.test(sig),'invalid-evidence');
  const r=JSON.parse(text),out=await encodeC38RollPackage(r);
  need(out.text===text&&contest(r.id)&&JSON.stringify(r.fence.districts)===JSON.stringify(scope),'noncanonical');
  const p=F({id:r.id,registry:r.registry,identityRoot:r.identityRoot,manifest:out.manifest,commitment:r.commitment,
   basisDigest:r.fence.basisDigest,parts:r.parts.length,scanned:r.fence.population,distinctRegistered:out.registered,signature:sig});
  need(await crypto.subtle.verify('Ed25519',trustedUniquenessKey,
    Uint8Array.from(sig.match(/../g),x=>parseInt(x,16)),nationalUniquenessBytes(p)),'unverified-uniqueness');
  return {p,r};
 }
 async function eligibleForReview(data){
  const {election_id:id,package_json:text,audit_signature:sig,expires_utc_ms:expiresAtUtcMs,vault_ref:vaultRef,manifest}=data;
  need(contest(id)&&hash(manifest)&&typeof vaultRef==='string'&&/^[A-Za-z0-9._:-]{6,120}$/.test(vaultRef)&&epoch(expiresAtUtcMs)
    &&expiresAtUtcMs<=last,'policy');
  const [{d,c},row,{p,r},f]=await Promise.all([draft(id),q(authSQL,id).first(),verify(text,sig),load(id)]);
  need(p.id===id&&p.manifest===manifest&&r.fence.basisDigest===f?.basis_digest&&JSON.stringify(r.fence)===f?.fence_json&&
   row?.manifest_digest===r.authorityPin&&expiresAtUtcMs>Date.parse(d.closesAt),'snapshot');
  await fenceFor(id,r.fence,c);
  const signed=JSON.parse(row.manifest_json);
  need(await npcV2AuthorityDigest(signed)===row.manifest_digest&&expiresAtUtcMs<=signed.expiresAtUtcMs,'authority-duration');
  const a=await readApprovedPreset({id,text:d.title,worldMs:r.fence.cutoffWorldMs,registry:r.registry});
  need(a?.verified===true&&a.id===id&&a.authorityPin===r.authorityPin&&a.text===d.title&&a.registry===r.registry&&
   a.sourceContext?.clockRevision===c.revision&&a.population===r.fence.population&&a.worldMs===r.fence.cutoffWorldMs&&
   a.identityRoot===r.identityRoot&&a.snapshotRoot===r.snapshotRoot,'approval-not-bound');
  await lifecycle.verify(r.fence,d,{storedDigest:f.lifecycle_digest,authority:a});
  return {p,meta:F({id,manifest,vaultRef,expiresAtUtcMs})};
 }
 async function stageAudited({id,packageText,certificate,vaultRef,expiresAtUtcMs}={}){
  const data={election_id:id,manifest:certificate?.manifest,package_json:packageText,
    audit_signature:certificate?.signature,vault_ref:vaultRef,expires_utc_ms:expiresAtUtcMs};
  const {p}=await eligibleForReview(data);
  need(Object.keys(p).every(k=>p[k]===certificate[k]),'proof-context');
  const prior=()=>q(stored+' AND p.election_id=?',id).first();
  let row=await prior();
  if(!row){
   try{
    await q(`INSERT INTO xile_ref_national_packages(election_id,manifest,package_json,audit_signature,vault_ref,expires_utc_ms)
     VALUES(?,?,?,?,?,?)`,id,p.manifest,packageText,p.signature,vaultRef,expiresAtUtcMs).run();
   }catch{/* Resolve interrupted commits by checking exact persisted bytes. */}
   row=await prior();
  }
  need(row&&Object.keys(data).every(k=>data[k]===row[k]),'missing-or-divergent-package');
  return (await eligibleForReview(row)).meta;
 }
 async function readPendingPackage(id){
  need(contest(id),'id');
  const row=await q(stored+' AND p.election_id=?',id).first();
  return row?(await eligibleForReview(row)).meta:null;
 }
 // Sealed readers still need the original audit evidence after closure. The
 // public API never receives these functions or the private audit signature.
 async function evidence(manifest){
  need(hash(manifest),'manifest');
  const row=await q(stored+' AND p.manifest=?',manifest).first();
  if(!row)return null;
  const {p}=await verify(row.package_json,row.audit_signature);
  need(p.id===row.election_id&&p.manifest===manifest,'tampered');
  return {p,text:row.package_json};
 }
 async function readPrivatePackage(manifest){return (await evidence(manifest))?.text??null;}
 async function readUniquenessCertificate(id,manifest){
  need(contest(id),'id');
  const proof=(await evidence(manifest))?.p;
  return proof?.id===id?proof:null;
 }
 return F({captureFence,verifyLifecycle,stageAudited,readPendingPackage,readPrivatePackage,readUniquenessCertificate});
}
