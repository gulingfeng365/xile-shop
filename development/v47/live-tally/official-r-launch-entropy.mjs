// PRIVATE. Keep this module and the non-extractable vault key in a trusted
// service. No HTTP surface. The control plane only gets an opaque reference
// and a digest. It cannot inspect a seed, choose a commitment, or retry for a
// more favourable draw. The existing entropy service owns the single INSERT.
import {newReferendumEntropy,newReferendumEntropyVault} from './referendum-entropy.mjs';
import {createNpcV2EntropyModel} from './npc-v2-entropy-model.mjs';
import {createNationalPackageStore} from './official-r-launch-pending.mjs';
import {c38EligibilityBasisDigest} from './c38-eligibility-freeze.mjs';
const F=Object.freeze;
const need=(v,m)=>{if(!v)throw Error('national-entropy:'+m);};
const hash=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const valid=id=>typeof id==='string'&&/^c38-ref-[0-9a-f-]{36}$/.test(id);
const ref=id=>'private-entropy-v2:'+id;
const sql=`SELECT f.fence_json,f.basis_digest,a.manifest_digest,json_extract(a.manifest_json,'$.registry') registry
 FROM xile_ref_national_fences f JOIN xile_ref_npc_v2_authority a ON a.contest_id=f.election_id
 WHERE f.election_id=? AND NOT EXISTS(SELECT 1 FROM xile_ref_publication_revoked r WHERE r.election_id=f.election_id)
 AND NOT EXISTS(SELECT 1 FROM xile_ref_npc_v2_authority_revoked v WHERE v.contest_id=f.election_id)`;
export function createNationalEntropyArchive(deps){
 const {env,readBoundDraft,readApprovedPreset,vaultKey}=deps;
 const db=env?.XILE_ELECTION_DB;
 need(vaultKey?.type==='secret'&&vaultKey.extractable===false,'private-vault-required');
 const model=createNpcV2EntropyModel({readApprovedPreset,requireSourceContext:true});
 // This role categorically cannot reveal entropy, even after certification.
 const entropy=newReferendumEntropy({db,model,vault:newReferendumEntropyVault(vaultKey),readCertified:async()=>null});
 const store=createNationalPackageStore(deps);
 async function subject(id){
  need(valid(id),'id');
  const d=typeof db.withSession==='function'?db.withSession('first-primary'):db;
  const [p,x]=await Promise.all([readBoundDraft(id),d.prepare(sql).bind(id).first()]);
  need(p?.id===id&&p.kind==='referendum'&&hash(x?.registry)&&hash(x.manifest_digest),'unavailable');
  const f=JSON.parse(x.fence_json);
  need(f.contestId===id&&f.basisDigest===x.basis_digest&&await c38EligibilityBasisDigest(f)===f.basisDigest&&
   p.clockRevision===f.clockRevision&&p.opensAtGameMs>f.cutoffWorldMs&&f.districts.length===8&&
   f.districts.every((k,i)=>k===i),'wrong-fence');
  const input={id,text:p.title,registry:x.registry,worldMs:f.cutoffWorldMs};
  const a=await readApprovedPreset(input);
  need(a?.verified===true&&a.authorityPin===x.manifest_digest&&a.population===f.population&&
    a.sourceContext?.clockRevision===f.clockRevision&&a.id===id&&a.registry===x.registry&&a.text===p.title&&
    a.worldMs===f.cutoffWorldMs,'technical-authority');
  await store.verifyLifecycle(f,a);
  return {input,a,f};
 }
 async function verify(id,commitment,roll){
  need(hash(commitment),'bad-commitment');
  const {input,a,f}=await subject(id);
  // Re-open the ACTUAL persisted encrypted winner, including on retry. Neither
  // reserve's public projection nor a hash provided by an operator suffices.
  const lock=await entropy.loadForCount(id,commitment);
  const p=await model.prepare(lock);
  need(p.contestId===id&&p.proposalText===input.text&&p.registry===input.registry&&p.frozenWorldMs===input.worldMs&&
   p.authorityPin===a.authorityPin&&p.snapshotRoot===a.snapshotRoot&&p.identityRoot===a.identityRoot&&
   p.memoryRoot===a.memoryRoot&&p.population===a.population&&p.sourceContext?.clockRevision===a.sourceContext.clockRevision&&
   p.sourceContext.profileLogicDigest===a.sourceContext.profileLogicDigest&&p.sourceContext.privateTraitsRoot===a.sourceContext.privateTraitsRoot&&
   JSON.stringify(p.effects)===JSON.stringify(a.effects),'persisted-lock-changed');
  if(roll)need(roll.id===id&&roll.commitment===commitment&&roll.registry===a.registry&&roll.identityRoot===a.identityRoot&&
   roll.snapshotRoot===a.snapshotRoot&&roll.authorityPin===a.authorityPin&&roll.fence?.basisDigest===f.basisDigest,'package-mismatch');
  return F({id,commitment,registry:a.registry,authorityPin:a.authorityPin,snapshotRoot:a.snapshotRoot,identityRoot:a.identityRoot,
   basisDigest:f.basisDigest,vaultRef:ref(id)});
 }
 async function reserveForDraft(id){
  const {input}=await subject(id);
  const {lock}=await entropy.reserve(input);
  return verify(id,lock.commitment);
 }
 async function stageAudited({id,packageText,certificate,expiresAtUtcMs}={}){
  need(typeof packageText==='string'&&packageText.length<=524288,'size');
  const roll=JSON.parse(packageText);
  await verify(id,roll.commitment,roll);
  return store.stageAudited({id,packageText,certificate,expiresAtUtcMs,vaultRef:ref(id)});
 }
 async function readPendingPackage(id){
  const x=await store.readPendingPackage(id);
  if(!x)return null;
  need(x.id===id&&x.vaultRef===ref(id),'vault-ref');
  const text=await store.readPrivatePackage(x.manifest);
  need(typeof text==='string','package-not-available');
  const roll=JSON.parse(text);
  await verify(id,roll.commitment,roll);
  return x;
 }
 const readers=F({readPendingPackage,readPrivatePackage:store.readPrivatePackage,
   readUniquenessCertificate:store.readUniquenessCertificate});
 // Only readers belong on the private approval service. The two commands
 // below and captureFence belong to the trusted new-draft freeze job alone.
 return F({captureFence:store.captureFence,reserveForDraft,stageAudited,readers});
}
