import {nationalUniquenessBytes} from './official-identity-bind-national.mjs';
// Pre-approval server composition: never use readVerifiedRelease() here.
// The sole human authorizes the result later. Two automated snapshot roles
// and the independent CID audit supply technical proofs, not human approvals.
import {newCanonicalPublicationClock} from './publication-gate.mjs';
import {nationalRulePins} from './official-r-launch-world.mjs';
import {encodeC38RollPackage} from './c38-sealed-roll-adapter.mjs';
import {newOfficialNationalRosterReader} from './official-identity-bind-national.mjs';
import {createNpcV2PresetAuthority} from './npc-v2-snapshot-authority.mjs';
import {custodyOwnerPinsV2} from './official-custody-v2.mjs';
import {createOwnerApprovalWorkerV2} from './official-owner-approval-worker.mjs';
import {need,hash,hex,digest,bytes,epoch,contest} from './official-custody-wire.mjs';

const SCOPE='nationwide-referendum-only',F=Object.freeze;
const law=F({id:'xile-next-referendum-equal-v1',playerWeight:1,politicalNpcWeight:1,
 validBallots:'yes+no',outcome:'strict-majority-of-combined-valid',tie:'not-passed',zeroValid:'no-result'});
const sha=v=>digest(bytes(v)),primary=db=>typeof db.withSession==='function'?db.withSession('first-primary'):db;
// Reuse simultaneous checks within ONE request; a sequential gate recheck must
// always read current evidence. The promise is discarded even after failure.
function shared(read){
 const pending=new Map();
 return id=>{
  need(contest(id),'bad-namespace');
  if(!pending.has(id))pending.set(id,Promise.resolve().then(()=>read(id)).finally(()=>pending.delete(id)));
  return pending.get(id);
 };
}
// readPendingPackage(id) => {id,manifest,vaultRef,expiresAtUtcMs}. Private
// content-addressed package index, never from a browser or a published result.
// readUniquenessCertificate(id,manifest) => the automatic exhaustive audit.
export async function createOwnerVettedSourceV2({env,publicPins,buildDigest,playerRollKey,approvers,
 readPendingPackage,readPrivatePackage,readUniquenessCertificate,trustedUniquenessKey}={}){
 const db=env?.XILE_ELECTION_DB,world=env?.XILE_WORLD_DB,auth=env?.XILE_DB;
 need([db,world,auth].every(x=>typeof x?.prepare==='function')&&new Set([db,world,auth]).size===3&&
  typeof env?.XILE_OWNER_DRAFTS?.readBoundDraft==='function'&&hash(buildDigest)&&
  [readPendingPackage,readPrivatePackage,readUniquenessCertificate].every(f=>typeof f==='function')&&
  playerRollKey?.type==='secret'&&playerRollKey.extractable===false&&playerRollKey.algorithm.name==='HMAC'&&
  playerRollKey.algorithm.hash?.name==='SHA-256'&&playerRollKey.algorithm.length>=256&&playerRollKey.usages.includes('sign'),'source-bindings');
 const pins=await custodyOwnerPinsV2(publicPins,env.XILE_OWNER_UID);
 need(pins.trustRoot===env.TRUST_ROOT&&buildDigest===env.BUILD_DIGEST&&
  Array.isArray(approvers)&&['simulation-curator','election-auditor'].every(role=>approvers.some(k=>k.role===role))&&
  trustedUniquenessKey?.type==='public'&&trustedUniquenessKey.algorithm?.name==='Ed25519'&&
  trustedUniquenessKey.usages.includes('verify'),'source-authority');
 const auditPublic=hex(await crypto.subtle.exportKey('raw',trustedUniquenessKey));
 const pubs=[...pins.signers,pins.owner,...approvers].map(k=>k.publicKey).concat(auditPublic);
 need(new Set(pubs).size===pubs.length&&pubs.every(hash),'source-role-collision');
 const readClock=newCanonicalPublicationClock(world);
 const readApprovedPreset=createNpcV2PresetAuthority({db,approvers,readClock,readUtcNow:()=>Date.now()});
 const readBoundDraft=shared(id=>env.XILE_OWNER_DRAFTS.readBoundDraft(id));
 const rule=await nationalRulePins();
 need(rule.scope===SCOPE&&rule.lawDigest===await sha(['xile-national-law/1',SCOPE,law]),'policy-drift');

 const readNative=shared(async id=>{
  const [d,c,row]=await Promise.all([readBoundDraft(id),readClock(),primary(db).prepare(`SELECT i.*,n.vault_ref,n.expires_utc_ms,a.manifest_json 
   FROM xile_c38_v3_owner_form_intent i JOIN xile_ref_national_packages n ON n.election_id=i.roster_id AND n.manifest=i.npc_manifest
   JOIN xile_ref_npc_v2_authority a ON a.contest_id=i.roster_id AND a.manifest_digest=i.authority_pin
   WHERE i.election_id=? AND NOT EXISTS(SELECT 1 FROM xile_ref_npc_v2_authority_revoked x WHERE x.contest_id IN(i.election_id,i.roster_id))
   AND NOT EXISTS(SELECT 1 FROM xile_ref_publication_revoked r WHERE r.election_id IN(i.election_id,i.roster_id))
   AND NOT EXISTS(SELECT 1 FROM xile_ref_owner_retired t WHERE t.target='trust-root' AND t.digest=?)`).bind(id,pins.trustRoot).first()]);
  if(!d?.sourceRosterId)return null;
  need(row?.election_id===id&&row.roster_id===d.sourceRosterId&&row.npc_manifest===d.npcManifest&&row.authority_pin===d.authorityPin&&
    row.request_digest===d.requestDigest&&hash(row.private_seed)&&d.clockRevision===c.revision&&d.opensAtGameMs>c.worldMs,'native authenticated intent unavailable');
  const [text,proof]=await Promise.all([readPrivatePackage(row.npc_manifest),readUniquenessCertificate(row.roster_id,row.npc_manifest)]);
  need(typeof text==='string'&&text.length<=524288&&typeof proof?.signature==='string'&&/^[a-f0-9]{128}$/.test(proof.signature),'source roster proof unavailable');
  const raw=JSON.parse(text),pkg=await encodeC38RollPackage(raw),f=raw.fence,m=JSON.parse(row.manifest_json);
  need(raw.id===row.roster_id&&pkg.text===text&&pkg.manifest===row.npc_manifest&&raw.authorityPin===row.authority_pin&&
   m.id===raw.id&&m.registry===raw.registry&&m.identityRoot===raw.identityRoot&&m.snapshotRoot===raw.snapshotRoot&&m.worldMs===f.cutoffWorldMs&&m.clockRevision===f.clockRevision&&
   f.districts.length===8&&f.districts.every((x,i)=>x===i)&&proof.id===raw.id&&proof.registry===raw.registry&&proof.commitment===raw.commitment&&proof.manifest===pkg.manifest&&
   proof.identityRoot===raw.identityRoot&&proof.basisDigest===f.basisDigest&&proof.parts===raw.parts.length&&proof.scanned===f.population&&proof.distinctRegistered===pkg.registered&&
   await crypto.subtle.verify('Ed25519',trustedUniquenessKey,Uint8Array.from(proof.signature.match(/../g),v=>parseInt(v,16)),nationalUniquenessBytes(proof)),'invalid native source roster');
  const permanent=env.XILE_V3_PERMANENT_SOURCE_READ?.readVerified
   ?await env.XILE_V3_PERMANENT_SOURCE_READ.readVerified(row.roster_id,row.npc_manifest):null;
  const timeless=permanent?.verified===true&&permanent.validUntilUtcMs===null&&permanent.sourceId===row.roster_id&&
   permanent.manifest===row.npc_manifest&&permanent.authorityPin===row.authority_pin;
  // The roster can be archival; this contest still has a bounded signer lease.
  const expiresAtUtcMs=Math.min(...(timeless?[]:[row.expires_utc_ms,m.expiresAtUtcMs]),...pins.signers.map(k=>k.notAfter));
  need(epoch(expiresAtUtcMs)&&expiresAtUtcMs>Date.parse(d.closesAt),'new contest ends outside signed source window');
  const commitment=await sha(['xile-native-v3-ballot-context/1',id,d.requestDigest,d.playerRollRoot,pkg.manifest,row.private_seed]);
  const approvalPin=await sha(['xile-native-v3-evidence/1',id,d.requestDigest,rule.lawDigest,d.civicRevision,d.playerRollRoot,raw.authorityPin,pkg.manifest]);
  const proposal=F({id,kind:'referendum',status:'approved',scopeId:SCOPE,preview:false,approvalPin,eligibilityDigest:f.basisDigest,lawDigest:rule.lawDigest,
   proposalText:d.title,civicRevision:d.civicRevision,playerRollRoot:d.playerRollRoot,playerRoll:d.playerRoll,npcManifest:pkg.manifest,registry:raw.registry,
   commitment,clockRevision:c.revision,clockAnchorWorldMs:c.anchorWorldMs,clockAnchorServerMs:c.anchorServerMs,frozenWorldMs:f.cutoffWorldMs,
   opensAt:d.opensAtGameMs,closesAt:d.closesAtGameMs,snapshotRoot:raw.snapshotRoot,authorityPin:raw.authorityPin});
  const rosters=F({verified:true,frozen:true,pollId:id,scope:SCOPE,registry:raw.registry,commitment,clockRevision:c.revision,
   frozenAt:f.cutoffWorldMs,eligibilityDigest:f.basisDigest,player:F({namespace:'account-uid',root:d.playerRollRoot,registered:d.playerRoll,distinct:d.playerRoll}),
   politicalNpc:F({namespace:'political-cid',root:pkg.manifest,identityRoot:raw.identityRoot,population:f.population,registered:pkg.registered,distinct:proof.distinctRegistered,
    parts:raw.parts.map(({first,count,registered,rollRoot})=>F({first,count,registered,root:rollRoot}))})});
  return F({proposal,law:F({...law,digest:rule.lawDigest,official:true,approved:true}),vaultRef:row.vault_ref,expiresAtUtcMs,rosters,
    authorityManifest:m,privateSeed:row.private_seed,optionIds:d.options.map((_,i)=>'option-'+(i+1)),options:d.options,requestDigest:d.requestDigest});
 });
 const readVettedSource=shared(async id=>{
  const native=await readNative(id);if(native)return native;
  const [d,c,index]=await Promise.all([readBoundDraft(id),readClock(),readPendingPackage(id)]);
  need(d?.id===id&&d.kind==='referendum'&&d.clockRevision===c?.revision&&c.rate===50&&
   c.worldMs===c.anchorWorldMs+50*(c.serverMs-c.anchorServerMs)&&c.serverMs>=c.anchorServerMs&&
   index?.id===id&&hash(index.manifest)&&typeof index.vaultRef==='string'&&/^[A-Za-z0-9._:-]{6,120}$/.test(index.vaultRef)&&
   epoch(index.expiresAtUtcMs)&&index.expiresAtUtcMs>Date.parse(d.closesAt)&&
   pins.signers.every(k=>k.notAfter>=index.expiresAtUtcMs),'source-index');
  const convert=iso=>c.anchorWorldMs+50*(Date.parse(iso)-c.anchorServerMs);
  need(d.opensAtGameMs===convert(d.opensAt)&&d.closesAtGameMs===convert(d.closesAt)&&
   d.opensAtGameMs>c.worldMs&&d.closesAtGameMs>d.opensAtGameMs,'source-window');
  const text=await readPrivatePackage(index.manifest);
  need(typeof text==='string'&&text.length<=524288,'source-package');
  const roll=JSON.parse(text),pkg=await encodeC38RollPackage(roll),f=roll.fence;
  need(pkg.text===text&&pkg.manifest===index.manifest&&roll.id===id&&f.clockRevision===c.revision&&
   f.cutoffWorldMs>=c.anchorWorldMs&&f.cutoffWorldMs<=c.worldMs&&f.districts.length===8&&
   f.districts.every((x,i)=>x===i),'source-fence');
  const a=await readApprovedPreset({id,registry:roll.registry,worldMs:f.cutoffWorldMs,text:d.title});
  need(a?.verified===true&&a.id===id&&a.text===d.title&&a.registry===roll.registry&&
   a.worldMs===f.cutoffWorldMs&&a.authorityPin===roll.authorityPin&&a.snapshotRoot===roll.snapshotRoot&&
   a.identityRoot===roll.identityRoot&&a.sourceContext?.clockRevision===c.revision&&
   a.population===f.population,'source-authority-proof');
  // The referenced manifest is already cryptographically verified. Do not
  // allow the proposed release to outlive the approved technical snapshot.
  const row=await primary(db).prepare(`SELECT json_extract(n.manifest_json,'$.expiresAtUtcMs') AS expires
   FROM xile_ref_npc_v2_authority n WHERE n.contest_id=? AND n.manifest_digest=?
   AND NOT EXISTS(SELECT 1 FROM xile_ref_npc_v2_authority_revoked x WHERE x.contest_id=n.contest_id)
   AND NOT EXISTS(SELECT 1 FROM xile_ref_publication_revoked r WHERE r.election_id=n.contest_id)
   AND NOT EXISTS(SELECT 1 FROM xile_ref_owner_retired t WHERE t.target='trust-root' AND t.digest=?)`)
   .bind(id,roll.authorityPin,pins.trustRoot).first();
  need(epoch(row?.expires)&&index.expiresAtUtcMs<=row.expires,'source-expiry');
  const approvalPin=await sha(['xile-national-approval-evidence/1',id,rule.lawDigest,rule.mappingVersion,rule.directoryRoot,
   d.civicRevision,d.playerRollRoot,roll.authorityPin,index.manifest]);
  const proposal=F({id,kind:'referendum',status:'approved',scopeId:SCOPE,preview:false,approvalPin,
   eligibilityDigest:f.basisDigest,lawDigest:rule.lawDigest,proposalText:d.title,playerRollRoot:d.playerRollRoot,
   civicRevision:d.civicRevision,playerRoll:d.playerRoll,npcManifest:index.manifest,registry:roll.registry,commitment:roll.commitment,
   clockRevision:c.revision,clockAnchorWorldMs:c.anchorWorldMs,clockAnchorServerMs:c.anchorServerMs,
   frozenWorldMs:f.cutoffWorldMs,opensAt:d.opensAtGameMs,closesAt:d.closesAtGameMs,
   snapshotRoot:roll.snapshotRoot,authorityPin:roll.authorityPin});
  return F({proposal,law:F({...law,digest:rule.lawDigest,official:true,approved:true}),
   expiresAtUtcMs:index.expiresAtUtcMs,vaultRef:index.vaultRef});
 });
 const readLegacyVerifiedRosters=newOfficialNationalRosterReader({db,playerRollKey,
  readApprovedNationwidePlan:async id=>(await readVettedSource(id)).proposal,readApprovedPreset,
  readPrivatePackage,readUniquenessCertificate,trustedUniquenessKey});
 const readVerifiedRosters=async id=>(await readNative(id))?.rosters??readLegacyVerifiedRosters(id);
 return F({readBoundDraft,readVettedSource,readVerifiedRosters,readClock,publicPins,buildDigest});
}
// Deployment entry point must supply private providers. No default bindings.
export function bindOwnerApprovalWorkerV2(resolvePrivate){
 need(typeof resolvePrivate==='function','private-source');
 return createOwnerApprovalWorkerV2(async env=>createOwnerVettedSourceV2({...await resolvePrivate(env),env}));
}

