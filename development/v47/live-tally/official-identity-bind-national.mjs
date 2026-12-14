// Private pre-seal reader for publication-gate.mjs (nationwide referendum only).
// readApprovedNationwidePlan must resolve immutable pins from approved server
// records, never from the request. readApprovedPreset is the existing two-key
// createNpcV2PresetAuthority reader. No CID derivation from user IDs or zones.
import {freezePlayerCivicBasis} from './player-proof.mjs';
import {encodeC38RollPackage} from './c38-sealed-roll-adapter.mjs';
import {npcV2ProfileDocumentHash} from './npc-v2-frozen-profile-source.mjs';
const need=(ok,code)=>{if(!ok) throw Error('official-identity-bind:'+code);};
const hash=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const frozen=Object.freeze;
// One dedicated audit key supplied from server custody, not the package,
// caller, or proof. Signing is isolated to the exhaustive freeze audit job.
export function nationalUniquenessBytes(p){
 return new TextEncoder().encode(JSON.stringify(['xile-national-c38-exhaustive-cid-uniqueness/1',
  p.id,p.registry,p.identityRoot,p.manifest,p.commitment,p.basisDigest,p.parts,p.scanned,p.distinctRegistered]));
}
export function newOfficialNationalRosterReader({db,playerRollKey,readApprovedNationwidePlan,readApprovedPreset,readPrivatePackage,readUniquenessCertificate,trustedUniquenessKey}={}){
 need(typeof db?.prepare==='function'&&playerRollKey&&[readApprovedNationwidePlan,readApprovedPreset,readPrivatePackage,readUniquenessCertificate].every(f=>typeof f==='function')&&
  trustedUniquenessKey?.type==='public'&&trustedUniquenessKey.algorithm?.name==='Ed25519'&&trustedUniquenessKey.usages?.includes('verify'),'missing-services');
 return async function readVerifiedRosters(id){
  need(typeof id==='string'&&/^c38-ref-[A-Za-z0-9_-]{1,54}$/.test(id),'id');
  const p=frozen({...await readApprovedNationwidePlan(id)});
  need(p.id===id&&p.kind==='referendum'&&p.status==='approved'&&p.preview===false&&
   typeof p.scopeId==='string'&&/^[A-Za-z0-9][A-Za-z0-9._-]{0,79}$/.test(p.scopeId)&&
   [p.registry,p.commitment,p.eligibilityDigest,p.npcManifest,p.playerRollRoot,p.civicRevision].every(hash),'missing-approved-plan');
  const [player,text]=await Promise.all([
    freezePlayerCivicBasis({db,playerRollKey},id), readPrivatePackage(p.npcManifest)
  ]);
  need(player.kind==='referendum'&&player.civicRevision===p.civicRevision&&player.playerRollRoot===p.playerRollRoot&&
   player.playerRoll===p.playerRoll&&p.playerRollRoot!==p.npcManifest,'player-pin');
  need(await npcV2ProfileDocumentHash(text)===p.npcManifest,'package-hash');
  const roll=JSON.parse(text);
  const checked=await encodeC38RollPackage(roll);
  const f=roll.fence;
  need(checked.text===text&&roll.id===id&&roll.registry===p.registry&&roll.commitment===p.commitment&&
   f.basisDigest===p.eligibilityDigest&&f.clockRevision===p.clockRevision&&f.cutoffWorldMs===p.frozenWorldMs&&
   f.districts.length===8&&f.districts.every((d,i)=>d===i),'national-scope-or-fence');
  const a=await readApprovedPreset({id,text:p.proposalText,worldMs:f.cutoffWorldMs,registry:p.registry});
  need(a?.verified===true&&a.id===id&&a.registry===p.registry&&a.text===p.proposalText&&
   a.sourceContext?.clockRevision===f.clockRevision&&a.worldMs===f.cutoffWorldMs&&a.population===f.population&&
   a.authorityPin===roll.authorityPin&&a.identityRoot===roll.identityRoot&&a.snapshotRoot===roll.snapshotRoot,'npc-approval');
  const proof=frozen({...await readUniquenessCertificate(id,checked.manifest)});
  need(proof.id===id&&proof.registry===p.registry&&proof.identityRoot===roll.identityRoot&&proof.manifest===checked.manifest&&
   proof.commitment===roll.commitment&&proof.basisDigest===f.basisDigest&&proof.parts===roll.parts.length&&
   proof.scanned===f.population&&proof.distinctRegistered===checked.registered&&
   typeof proof.signature==='string'&&/^[a-f0-9]{128}$/.test(proof.signature)&&
   await crypto.subtle.verify('Ed25519',trustedUniquenessKey,Uint8Array.from(proof.signature.match(/../g),x=>parseInt(x,16)),
    nationalUniquenessBytes(proof)),'missing-or-invalid-exhaustive-cid-proof');
  return frozen({verified:true,frozen:true,pollId:id,scope:p.scopeId,registry:p.registry,commitment:p.commitment,
   clockRevision:f.clockRevision,frozenAt:f.cutoffWorldMs,eligibilityDigest:f.basisDigest,
   player:frozen({namespace:'account-uid',root:player.playerRollRoot,registered:player.playerRoll,distinct:player.playerRoll}),
   politicalNpc:frozen({namespace:'political-cid',root:checked.manifest,identityRoot:roll.identityRoot,
    population:f.population,registered:checked.registered,distinct:proof.distinctRegistered,
    parts:frozen(roll.parts.map(({first,count,registered,rollRoot})=>frozen({first,count,registered,root:rollRoot})))})});
 };
}
