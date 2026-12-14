// Named private Workers RPC entrypoints. Default, auditor, and reader all
// deny Fetch. Deploy audit and preparation on DIFFERENT workers; audit has
// no entropy vault; preparation and consumers have no uniqueness signing key.
import {WorkerEntrypoint} from 'cloudflare:workers';
import source from './verified-c38-origin-catalog.mjs';
import {createC38RollAuditJournal} from './official-c38-roll-journal.mjs';
import {createNationalEntropyArchive} from './official-r-launch-entropy.mjs';
import {createNationalPackageStore} from './official-r-launch-pending.mjs';
import {newCanonicalPublicationClock} from './publication-gate.mjs';
import {newC38EligibilityFreezeReader,c38EligibilityBasisDigest} from './c38-eligibility-freeze.mjs';
import {createNpcV2PresetAuthority,npcV2AuthorityDigest} from './npc-v2-snapshot-authority.mjs';
import {custodyOwnerPinsV2} from './official-custody-v2.mjs';
const H=/^[a-f0-9]{64}$/,KID=/^[A-Za-z0-9_-]{1,64}$/,ID=/^c38-ref-[0-9a-f-]{36}$/;
const PK=/^302e020100300506032b657004220420[0-9a-f]{64}$/;
const is=(r,x)=>typeof x==='string'&&r.test(x);
const F=Object.freeze,need=(x,c)=>{if(!x)throw Error('official-roll-worker:'+c);};
const raw=x=>Uint8Array.from(x.match(/../g),b=>Number.parseInt(b,16));
const main=db=>typeof db.withSession==='function'?db.withSession('first-primary'):db;
const readinessSQL="SELECT (SELECT count(*) FROM sqlite_schema WHERE type='table' AND name IN ('xile_ref_national_roll_leases','xile_ref_national_roll_parts','xile_ref_national_packages','xile_ref_national_fences','xile_ref_national_lifecycle','xile_ref_entropy_lock')) AS tables";
const deny=()=>new Response(null,{status:403,headers:{'cache-control':'private,no-store'}});
const rfSql='SELECT f.fence_json,f.basis_digest,m.manifest_digest,m.manifest_json,'+
 ' e.commitment,e.public_lock_json FROM xile_ref_national_fences f'+
 ' JOIN xile_ref_national_lifecycle l ON l.election_id=f.election_id AND l.basis_digest=f.basis_digest'+
 ' JOIN xile_ref_npc_v2_authority m ON m.contest_id=f.election_id'+
 ' JOIN xile_ref_entropy_lock e ON e.contest_id=f.election_id'+
 ' WHERE f.election_id=? AND NOT EXISTS(SELECT 1 FROM xile_ref_publication_revoked WHERE election_id=f.election_id)'+
 ' AND NOT EXISTS(SELECT 1 FROM xile_ref_npc_v2_authority_revoked WHERE contest_id=f.election_id)';
function parse(x){
 need(typeof x==='string'&&x.length<=18000,'pins');
 return JSON.parse(x);
}
async function cfg(env,role){
 const db=env?.XILE_ELECTION_DB,w=env?.XILE_WORLD_DB,d=env?.XILE_OWNER_DRAFT_READ,e=env?.XILE_C38_WORLD_EXPORT;
 need(env?.ENVIRONMENT==='production'&&env.XILE_C38_ROLL_ROLE===role&&env.XILE_C38_ROLL_MODE==='enabled'&&
  typeof db?.prepare==='function'&&typeof w?.prepare==='function'&&w!==db&&!env.XILE_DB&&
  typeof d?.readBoundDraft==='function'&&typeof e?.readCoverage==='function'&&typeof e?.readBinding==='function','private-bindings');
 need(!env.XILE_OWNER_APPROVAL_ED25519_PKCS8&&!env.CUSTODY_ED25519_PKCS8&&
  (role==='prep'?!env.XILE_C38_UNIQUENESS_ED25519_PKCS8:!env.XILE_C38_ENTROPY_VAULT_HEX),'secret-isolation');
 const publicPins=parse(env.XILE_C38_CUSTODY_PINS),pins=await custodyOwnerPinsV2(publicPins,env.XILE_OWNER_UID);
 need(is(H,env.XILE_C38_TRUST_ROOT)&&pins.trustRoot===env.XILE_C38_TRUST_ROOT,'custody-pin');
 const approvers=parse(env.XILE_C38_SNAPSHOT_PINS);
 const auditKey=env.XILE_C38_UNIQUENESS_PUB,worldKey=env.XILE_C38_ORIGIN_PUB;
 const allowed=['simulation-curator','election-auditor'];
 need(Array.isArray(approvers)&&approvers.length===2&&allowed.every(x=>approvers.some(k=>k?.role===x))&&
  is(H,auditKey)&&is(H,worldKey)&&is(KID,env.XILE_C38_ORIGIN_KID),'role-pins');
 const pubs=[...pins.signers.map(k=>k.publicKey),pins.owner.publicKey,...approvers.map(k=>k.publicKey),auditKey,worldKey];
 need(pubs.every(k=>is(H,k))&&new Set(pubs).size===pubs.length,'reused-role-key');
 const trustedUniquenessKey=await crypto.subtle.importKey('raw',raw(auditKey),'Ed25519',true,['verify']);
 const readClock=newCanonicalPublicationClock(w),readBoundDraft=id=>d.readBoundDraft(id);
 const readApprovedPreset=createNpcV2PresetAuthority({db,approvers,readClock,readUtcNow:Date.now});
 const eligibility=newC38EligibilityFreezeReader({db:w,source,readClock});
 const lifecycleAuthority=F({keyId:env.XILE_C38_ORIGIN_KID,publicKey:worldKey,readCoverage:x=>e.readCoverage(x),readBinding:x=>e.readBinding(x)});
 const deps={env,readBoundDraft,eligibility,readClock,readApprovedPreset,trustedUniquenessKey,publicPins,lifecycleAuthority};
 const store=createNationalPackageStore(deps);
 const last=Math.min(...pins.signers.map(x=>x.notAfter));
 async function readJob(id){
  need(is(ID,id),'draft-id');
  const [draft,row]=await Promise.all([readBoundDraft(id),main(db).prepare(rfSql).bind(id).first()]);
  need(draft?.id===id&&draft.kind==='referendum'&&is(H,row?.commitment)&&is(H,row.manifest_digest),'missing-durable-authority');
  const f=F(JSON.parse(row.fence_json)),m=JSON.parse(row.manifest_json),p=JSON.parse(row.public_lock_json);
  need(f.contestId===id&&f.basisDigest===row.basis_digest&&await c38EligibilityBasisDigest(f)===f.basisDigest&&
   await npcV2AuthorityDigest(m)===row.manifest_digest&&p.id===id&&p.text===draft.title&&p.worldMs===f.cutoffWorldMs&&
   p.registry===m.registry&&p.commitment===row.commitment&&!Object.hasOwn(p,'seed'),'context-mismatch');
  const a=await readApprovedPreset({id,text:draft.title,registry:p.registry,worldMs:f.cutoffWorldMs});
  need(a?.verified===true&&a.authorityPin===row.manifest_digest&&a.population===f.population&&
   a.sourceContext.clockRevision===f.clockRevision,'source-not-approved');
  await store.verifyLifecycle(f,a);
  const expiresAtUtcMs=Math.min(m.expiresAtUtcMs,last);
  need(Number.isSafeInteger(expiresAtUtcMs)&&expiresAtUtcMs>Date.parse(draft.closesAt),'insufficient-signed-window');
  return F({id,fence:f,registry:a.registry,commitment:row.commitment,snapshotRoot:a.snapshotRoot,
   identityRoot:a.identityRoot,authorityPin:a.authorityPin,expiresAtUtcMs});
 }
 return F({db,deps,store,readJob,eligibility,trustedUniquenessKey});
}
async function importSecret(value,regex,format,alg,uses){
 need(is(regex,value),'key-format');
 const k=raw(value);try{return await crypto.subtle.importKey(format,k,alg,false,uses);}finally{k.fill(0);}
}
async function prep(env){
 const x=await cfg(env,'prep');
 const vaultKey=await importSecret(env.XILE_C38_ENTROPY_VAULT_HEX,H,'raw','AES-GCM',['encrypt','decrypt']);
 const archive=createNationalEntropyArchive({...x.deps,vaultKey});
 return {...x,archive};
}
async function audit(env){
 const {db,readJob,eligibility,trustedUniquenessKey}=await cfg(env,'audit');
 const auditorPrivateKey=await importSecret(env.XILE_C38_UNIQUENESS_ED25519_PKCS8,PK,'pkcs8','Ed25519',['sign']);
 return createC38RollAuditJournal({db,readJob,eligibility,auditorPrivateKey,auditorPublicKey:trustedUniquenessKey});
}
export default class Closed extends WorkerEntrypoint{async fetch(){return deny();}}
export class C38RollAudit extends WorkerEntrypoint{
 async fetch(){return deny();}
 async advance(id){need(arguments.length===1&&is(ID,id),'draft-id');return (await audit(this.env)).advance(id);}
 async packageFor(id){need(arguments.length===1&&is(ID,id),'draft-id');return (await audit(this.env)).packageFor(id);}
}
export class C38RollPreparation extends WorkerEntrypoint{
 async fetch(){return deny();}
 async freeze(id){
  need(arguments.length===1&&is(ID,id),'draft-id');
  const {archive}=await prep(this.env),f=await archive.captureFence(id);
  return F({id,basisDigest:f.basisDigest,population:f.population});
 }
 async advance(id){
  need(arguments.length===1&&is(ID,id),'draft-id');
  const a=this.env.XILE_C38_ROLL_AUDIT;
  need(typeof a?.advance==='function'&&typeof a?.packageFor==='function','missing-independent-auditor');
  const {archive,readJob}=await prep(this.env);
  const prior=await archive.readers.readPendingPackage(id);
  if(prior)return F({status:'staged',...prior});
  const reserved=await archive.reserveForDraft(id),x=await readJob(id);
  need(reserved.commitment===x.commitment&&reserved.basisDigest===x.fence.basisDigest,'wrong-entropy-lock');
  const step=await a.advance(id);
  need(step?.id===id&&['ready','checkpointed','attempt-limit','busy'].includes(step.status),'audit-rpc');
  if(step.status!=='ready')return step;
  const pkg=await a.packageFor(id);
  need(pkg?.certificate?.id===id&&pkg?.certificate?.commitment===x.commitment,'audit-package');
  const committed=await archive.stageAudited({id,packageText:pkg.packageText,certificate:pkg.certificate,expiresAtUtcMs:x.expiresAtUtcMs});
  return F({status:'staged',...committed});
 }
}
// Bind only to the owner approval and permitted sealed tally services.
// Cannot capture a fence, advance an audit, stage a package, or reveal entropy.
export class C38ReadOnlyRollEvidence extends WorkerEntrypoint{
 async fetch(){return deny();}
 async readiness(){
  need(arguments.length===0,'readiness');
  const x=await prep(this.env),e=this.env.XILE_C38_WORLD_EXPORT;
  need(typeof e.readWater==='function','missing-world-readback');
  const [r,w]=await Promise.all([main(x.db).prepare(readinessSQL).first(),e.readWater()]);
  need(r?.tables===6&&is(H,w?.genesisRoot)&&Number.isSafeInteger(w.clockRevision)&&w.sourceHighWater===w.appliedHighWater,'not-ready');
  return F({schemaReady:true,worldOriginVerified:true,clockRevision:w.clockRevision,sourceHighWater:w.sourceHighWater});
 }
 async readPendingPackage(id){need(arguments.length===1&&is(ID,id),'draft-id');return (await prep(this.env)).archive.readers.readPendingPackage(id);}
 async readPrivatePackage(root){need(arguments.length===1&&is(H,root),'package-root');return (await prep(this.env)).archive.readers.readPrivatePackage(root);}
 async readUniquenessCertificate(id,root){need(arguments.length===2&&is(ID,id)&&is(H,root),'certificate-key');return (await prep(this.env)).archive.readers.readUniquenessCertificate(id,root);}
}
