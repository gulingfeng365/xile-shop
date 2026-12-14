// Pages-side adapter. Public pins and dual signed grants only. No signing key,
// browser input, cached challenge or untrusted assertion of official identity.
import {publicationKeyDigest} from './publication-gate.mjs';
import {D,scopes,roles,binding,challengeBytes,endpoint,bytes,raw,hex,digest,hash,contest,epoch,validName,need} from './official-custody-wire.mjs';
const F=Object.freeze,unique=a=>new Set(a).size===a.length;
const signature=x=>typeof x==='string'&&/^[a-f0-9]{128}$/.test(x);
const exact=(x,fields)=>!!x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===fields.length&&fields.every(k=>Object.hasOwn(x,k));
const order=(xs,field,list)=>{need(Array.isArray(xs)&&xs.length===list.length,'count');return list.map(v=>xs.find(k=>k?.[field]===v));};
const sha=async x=>digest(bytes(x));
const publicKey=x=>hash(x)&&!/^0{64}$/.test(x);
const verify=async (pub,sig,msg)=>signature(sig)&&crypto.subtle.verify('Ed25519',
 await crypto.subtle.importKey('raw',raw(pub),'Ed25519',false,['verify']),raw(sig),msg);
const signerFields=['scope','keyId','custodianId','publicKey','notBefore','notAfter','notBeforeEvidence'];
const officerFields=['role','keyId','officialId','publicKey'];
const normalized=(x,keys)=>F(Object.fromEntries(keys.map(k=>[k,x[k]])));
function signerPins(input){
 const signers=F(order(input.signers,'scope',scopes).map(x=>{
  need(exact(x,signerFields)&&validName(x.keyId)&&validName(x.custodianId)&&publicKey(x.publicKey)&&
   hash(x.notBeforeEvidence)&&epoch(x.notBefore)&&epoch(x.notAfter)&&x.notBefore<x.notAfter,'signer-pin');
  return normalized(x,signerFields);
 }));
 return signers;
}
export async function custodyOwnerPinsV2(input,ownerUid){
 need(exact(input,['signers','owner'])&&validName(ownerUid),'owner-bundle');
 const signers=signerPins(input);
 need(exact(input.owner,officerFields),'owner-pin');
 const owner=normalized(input.owner,officerFields);
 need(owner.role==='referendum-owner'&&owner.officialId===ownerUid&&validName(owner.keyId)&&publicKey(owner.publicKey),'owner-identity');
 // The three custodian IDs identify service principals, NOT other approvers.
 const all=[...signers,owner];
 need(unique(all.map(x=>x.keyId))&&unique(all.map(x=>x.publicKey))&&unique(all.map(x=>x.officialId??x.custodianId)),'role-collision');
 return F({signers,owner,trustRoot:await sha([D,OWNER,'trust-root',signers,owner])});
}
const OWNER='single-owner-v1',NATIONAL='nationwide-referendum-only';
// An owner-controlled public key is enrolled separately from the relying app.
// One authorized operator, two signed phases to avoid the planDigest/key pin cycle.
// Neither approvals from the legacy path nor an owner name grant authority.
export async function custodyOwnerApprovalBytesV2(pins,g){
 const o=pins.owner;
 need(o&&g.approvalMode===OWNER&&g.ownerUid===o.officialId&&g.scope===NATIONAL&&g.kind==='referendum'&&
  contest(g.id)&&g.environment==='production'&&g.preview===false&&g.trustRoot===pins.trustRoot&&
  [g.commitment,g.registry,g.approvalEpoch,g.buildDigest,g.npcAuthorityDigest].every(hash)&&
  epoch(g.approvedAt)&&epoch(g.expiresAtUtcMs)&&g.approvedAt<g.expiresAtUtcMs&&
  pins.signers.every(k=>g.approvedAt>=k.notBefore&&g.expiresAtUtcMs<=k.notAfter),'owner-approval');
 const keyHash=await publicationKeyDigest(g,pins.signers);
 return bytes([D,OWNER,'authorize-keyset','production','referendum',NATIONAL,o.role,o.officialId,o.keyId,
  g.id,g.registry,g.commitment,g.approvalEpoch,g.buildDigest,g.npcAuthorityDigest,pins.trustRoot,keyHash,g.approvedAt,g.expiresAtUtcMs]);
}
async function checkOwnerApproval(pins,g){
 const msg=await custodyOwnerApprovalBytesV2(pins,g);
 need(g.approvedAt<=Date.now()&&await verify(pins.owner.publicKey,g.ownerSignature,msg),'owner-proof');
 const keyHash=await publicationKeyDigest(g,pins.signers);
 const ownerApproval=F({role:'referendum-owner',officialId:pins.owner.officialId,status:'approved',verified:true,
  keyHash,approvedAt:g.approvedAt,digest:await sha([D,OWNER,'keyset-pin',hex(msg),g.ownerSignature])});
 return F({keyHash,ownerApproval});
}
async function ownerReleaseDigest(pins,g,proof){
 need(hash(g.planDigest),'owner-plan');
 return sha([D,OWNER,'production-release',g.id,g.registry,g.commitment,g.buildDigest,g.planDigest,g.npcAuthorityDigest,
  pins.trustRoot,g.approvalEpoch,g.expiresAtUtcMs,proof.keyHash,proof.ownerApproval.digest]);
}
const ownerReleaseBytes=(pins,d)=>bytes([D,OWNER,'confirm-plan','production',NATIONAL,pins.owner.officialId,pins.owner.keyId,d]);
export async function custodyOwnerReleaseBytesV2(pins,g){
 return ownerReleaseBytes(pins,await ownerReleaseDigest(pins,g,await checkOwnerApproval(pins,g)));
}
export async function custodyPinsV2(input){
 need(exact(input,['signers','officers']),'bundle');
 const signers=signerPins(input);
 const officers=F(order(input.officers,'role',roles).map(x=>{
  need(exact(x,officerFields)&&validName(x.keyId)&&validName(x.officialId)&&publicKey(x.publicKey),'officer-pin');
  return normalized(x,officerFields);
 }));
 const all=[...signers,...officers];
 need(unique(all.map(x=>x.keyId))&&unique(all.map(x=>x.publicKey))&&unique(all.map(x=>x.officialId??x.custodianId)),'role-collision');
 return F({signers,officers,trustRoot:await sha([D,'trust-root',signers,officers])});
}
// The keyset approval is independent of planDigest. Never put planDigest in
// that signature: the publication gate itself hashes the approval pins.
export async function custodyApprovalBytesV2(pins,g,role,at){
 const o=pins.officers.find(x=>x.role===role);
 need(o&&contest(g.id)&&hash(g.commitment)&&hash(g.approvalEpoch)&&g.environment==='production'&&
  g.preview===false&&epoch(at)&&epoch(g.expiresAtUtcMs)&&at<g.expiresAtUtcMs,'approval');
 const keyHash=await publicationKeyDigest(g,pins.signers);
 return bytes([D,'keyset','production',g.id,g.commitment,pins.trustRoot,g.approvalEpoch,keyHash,
  o.role,o.officialId,o.keyId,at,g.expiresAtUtcMs]);
}
async function checkApprovals(pins,g){
 const keyHash=await publicationKeyDigest(g,pins.signers);
 const approvals=await Promise.all(order(g.approvals,'role',roles).map(async(a,i)=>{
  const o=pins.officers[i];
  need(exact(a,['role','approvedAt','signature'])&&epoch(a.approvedAt)&&a.approvedAt<=Date.now()&&
   pins.signers.every(k=>a.approvedAt>=k.notBefore&&g.expiresAtUtcMs<=k.notAfter),'officer-date');
  const message=await custodyApprovalBytesV2(pins,g,a.role,a.approvedAt);
  need(await verify(o.publicKey,a.signature,message),'approval-signature');
  return F({role:o.role,officialId:o.officialId,status:'approved',verified:true,keyHash,
   approvedAt:a.approvedAt,digest:await sha([D,'approval-pin',hex(message),a.signature])});
 }));
 return F({keyHash,approvals:F(approvals)});
}
async function releaseDigestFor(pins,g,proof){
 need([g.buildDigest,g.planDigest,g.npcAuthorityDigest].every(hash),'release-fields');
 return sha([D,'production-release',g.id,g.commitment,g.buildDigest,g.planDigest,g.npcAuthorityDigest,
  pins.trustRoot,g.approvalEpoch,g.expiresAtUtcMs,proof.keyHash,proof.approvals.map(x=>x.digest)]);
}
function releaseBytes(pins,i,releaseDigest){
 const o=pins.officers[i];
 return bytes([D,'confirm-release','production',releaseDigest,o.role,o.officialId,o.keyId]);
}
// Called by the independent officers' tooling, not by a remote sign-bytes service.
export async function custodyReleaseBytesV2(pins,g,role){
 need(roles.includes(role),'release-role');
 return releaseBytes(pins,roles.indexOf(role),await releaseDigestFor(pins,g,await checkApprovals(pins,g)));
}
async function challenge(env,pins,g,proof){
 await Promise.all(pins.signers.map(async k=>{
  const nonce=hex(crypto.getRandomValues(new Uint8Array(32)));
  const q=[g.id,g.commitment,proof.keyHash,nonce];
  const res=await env[binding(k.scope)].fetch(new Request(endpoint,{method:'POST',redirect:'manual',
   headers:{'Content-Type':'application/json'},body:bytes(q),signal:AbortSignal.timeout(3000)}));
  need(res.status===200&&res.headers.get('content-type')==='text/plain','unavailable');
  const msg=challengeBytes(k.scope,k.keyId,pins.trustRoot,...q);
  need(await verify(k.publicKey,await res.text(),msg),'custody-mismatch');
 }));
}
// Single read-only, primary lookup: registered keys, unrevoked source authorities
// and exact publication approval. Custody preflight may precede the plan.
async function registered(db,pins,g,release){
 const p=typeof db.withSession==='function'?db.withSession('first-primary'):db;
 const guards=release?` AND EXISTS (
  SELECT 1 FROM xile_ref_publication_approval a LEFT JOIN xile_c38_v3_owner_form_intent i ON i.election_id=a.election_id JOIN xile_ref_npc_v2_authority n ON n.contest_id=COALESCE(i.roster_id,a.election_id)
  WHERE a.election_id=? AND a.commitment=? AND a.plan_digest=? AND n.manifest_digest=? AND (i.election_id IS NULL OR (i.roster_id<>a.election_id AND i.npc_manifest=a.npc_manifest AND i.authority_pin=n.manifest_digest AND EXISTS(SELECT 1 FROM xile_ref_national_packages np WHERE np.election_id=i.roster_id AND np.manifest=i.npc_manifest AND np.vault_ref=a.vault_ref) AND NOT EXISTS(SELECT 1 FROM xile_ref_npc_v2_authority_revoked nv WHERE nv.contest_id=i.roster_id) AND NOT EXISTS(SELECT 1 FROM xile_ref_publication_revoked pv WHERE pv.election_id=i.roster_id)))${pins.owner?' AND a.registry=?':''}
 )`:'';
 const rows=await p.prepare(`SELECT s.signer_scope AS scope,s.key_id AS keyId,s.public_key AS publicKey,
  s.not_before_utc_ms AS notBefore,s.not_after_utc_ms AS notAfter FROM xile_ref_signer s
  WHERE s.key_id IN (?,?,?) AND s.algorithm='Ed25519'
  AND NOT EXISTS(SELECT 1 FROM xile_ref_signer_revocation r WHERE r.key_id=s.key_id)
  AND NOT EXISTS(SELECT 1 FROM xile_ref_publication_revoked r WHERE r.election_id=?)
  AND NOT EXISTS(SELECT 1 FROM xile_ref_npc_v2_authority_revoked r WHERE r.contest_id=?)`+guards)
  .bind(...pins.signers.map(x=>x.keyId),g.id,g.id,...(release?[g.id,g.commitment,g.planDigest,g.npcAuthorityDigest,...(pins.owner?[g.registry]:[])]:[])).all();
 need(rows?.results?.length===3&&pins.signers.every(k=>rows.results.some(s=>
  ['scope','keyId','publicKey','notBefore','notAfter'].every(field=>s[field]===k[field]))),'inactive-registry');
}
export async function createOfficialCustodyV2(options){return createControl(options,false);}
export async function createOfficialOwnerCustodyV2(options){return createControl(options,true);}
async function createControl({env,publicPins,buildDigest,readCurrentGrant}={},single){
 need(typeof env?.XILE_ELECTION_DB?.prepare==='function'&&hash(buildDigest)&&typeof readCurrentGrant==='function','missing-binding');
 const pins=single?await custodyOwnerPinsV2(publicPins,env.XILE_OWNER_UID):await custodyPinsV2(publicPins);
 const bindings=scopes.map(k=>env[binding(k)]);
 need(unique(bindings)&&bindings.every(x=>typeof x?.fetch==='function'),'missing-custody-service');
 async function current(id,release){
  need(contest(id),'id');
  // Must be a fresh private authorized-current epoch lookup, NEVER a client
  // payload. Only the trusted operator can enroll, rotate or retire officers.
  const g=structuredClone(await readCurrentGrant(id));
  const now=Date.now();
  need(g?.id===id&&g.active===true&&g.revoked===false&&g.trustRoot===pins.trustRoot&&
   epoch(g.expiresAtUtcMs)&&now<g.expiresAtUtcMs&&pins.signers.every(k=>now>=k.notBefore&&now<k.notAfter),'inactive-grant');
  if(single)need(pins.owner.officialId===env.XILE_OWNER_UID&&g.buildDigest===buildDigest&&
    !Object.hasOwn(g,'approvals')&&!Object.hasOwn(g,'confirmations'),'owner-drift');
  const proof=single?await checkOwnerApproval(pins,g):await checkApprovals(pins,g);
  let releaseDigest;
  if(release){
   need(g.status==='enabled'&&g.buildDigest===buildDigest,'unapproved-build');
   if(single){
    releaseDigest=await ownerReleaseDigest(pins,g,proof);
    need(await verify(pins.owner.publicKey,g.ownerConfirmation,ownerReleaseBytes(pins,releaseDigest)),'owner-release-proof');
   }else{
   releaseDigest=await releaseDigestFor(pins,g,proof);
   await Promise.all(order(g.confirmations,'role',roles).map(async(a,i)=>{
    need(exact(a,['role','signature'])&&await verify(pins.officers[i].publicKey,a.signature,releaseBytes(pins,i,releaseDigest)),'missing-release-approval');
   }));
   }
  }
  await registered(env.XILE_ELECTION_DB,pins,g,release);
  need(Date.now()<g.expiresAtUtcMs,'expired');
  return {g,proof,releaseDigest};
 }
 async function checked(id,release,expected){
  const x=await current(id,release);
  if(release)need(expected.trustRoot===pins.trustRoot&&expected.releaseDigest===x.releaseDigest,'release-changed');
  await challenge(env,pins,x.g,x.proof);
  const y=await current(id,release);
  need(x.releaseDigest===y.releaseDigest&&(single?x.proof.ownerApproval.digest===y.proof.ownerApproval.digest:x.proof.approvals.every((a,i)=>a.digest===y.proof.approvals[i].digest)),'changed');
  return y;
 }
 async function readSigningCustody(id){
  const {g,proof}=await checked(id,false);
  return F({approved:true,contestId:id,commitment:g.commitment,
   ...(single?{approvalMode:OWNER,ownerUid:pins.owner.officialId,ownerApproval:proof.ownerApproval}:{approvals:proof.approvals}),
   keys:F(pins.signers.map(k=>F({...k,algorithm:'Ed25519',active:true,revoked:false,privateInCustody:true})))});
 }
 async function readVerifiedRelease(id){
  const {g,releaseDigest}=await current(id,true);
  return F({scope:'official-c38-joint-release',confirmed:true,status:'enabled',environment:'production',preview:false,id,
   ...(single?{approvalMode:OWNER,ownerUid:pins.owner.officialId}:{}),
   releaseDigest,trustRoot:pins.trustRoot,planDigest:g.planDigest,npcAuthorityDigest:g.npcAuthorityDigest,expiresAtUtcMs:g.expiresAtUtcMs});
 }
 async function verifySignerCustody(expected){
  const {g,releaseDigest}=await checked(expected.id,true,expected);
  if(single){
   const [ownerPublicKeyDigest,...signerPublicKeyDigests]=await Promise.all([pins.owner,...pins.signers].map(k=>digest(raw(k.publicKey))));
   return F({verified:true,id:g.id,releaseDigest,trustRoot:pins.trustRoot,approvalMode:OWNER,ownerUid:pins.owner.officialId,
    ownerPublicKeyDigest,signerPublicKeyDigests:F(signerPublicKeyDigests),revoked:false,expiresAtUtcMs:g.expiresAtUtcMs});
  }
  const [auditorPublicKeyDigest,custodianPublicKeyDigest]=await Promise.all(pins.officers.map(o=>digest(raw(o.publicKey))));
  return F({verified:true,id:g.id,releaseDigest,trustRoot:pins.trustRoot,auditorPublicKeyDigest,custodianPublicKeyDigest,
   revoked:false,expiresAtUtcMs:g.expiresAtUtcMs});
 }
 if(single)for(const f of [readSigningCustody,readVerifiedRelease,verifySignerCustody])Object.defineProperty(f,'mode',{value:OWNER});
 return F({readSigningCustody,readVerifiedRelease,verifySignerCustody});
}
