// Select the verified uploaded roster namespace independently of the new contest.
const I=/^c38-ref-[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/,H=/^[0-9a-f]{64}$/;
const enc=new TextEncoder();
const hex=b=>Array.from(new Uint8Array(b),x=>x.toString(16).padStart(2,'0')).join('');
export function v3RosterSource(pin){
 if(pin?.rosterBinding){
  const b=pin.rosterBinding;
  const ok=b.format==='xile-c38-v3-roster-binding/1'&&b.targetId===pin.id&&b.targetPlanDigest===pin.planDigest&&
   b.manifest===pin.npcManifest&&I.test(b.sourceId)&&H.test(b.sourceRegistry)&&H.test(b.sourceCommitment)&&H.test(b.bindingRoot);
  if(!ok)throw Error('invalid targeted roster binding');
  return Object.freeze({id:b.sourceId,registry:b.sourceRegistry,commitment:b.sourceCommitment});
 }
 return Object.freeze({id:pin?.id,registry:pin?.registry,commitment:pin?.commitment});
}
// Both signatures have already been independently verified by the caller.
// This receipt commits to them; it is not a new signature or a substitute.
export async function bindVerifiedV3Roster({target,source,ownerReleaseDigest,extensionSignature,sourceAuditSignature}){
 if(!I.test(target?.id)||!I.test(source?.id)||![target?.planDigest,target?.npcManifest,source?.registry,source?.commitment,source?.manifest,ownerReleaseDigest].every(x=>H.test(x))||
 source.manifest!==target.npcManifest||![extensionSignature,sourceAuditSignature].every(x=>typeof x==='string'&&/^[a-f0-9]{128}$/.test(x)))throw Error('immutable exact roster binding required');
 const format='xile-c38-v3-roster-binding/1';
 const bindingRoot=hex(await crypto.subtle.digest('SHA-256',enc.encode(JSON.stringify([format,target.id,target.planDigest,source.id,source.registry,source.commitment,source.manifest,ownerReleaseDigest,extensionSignature,sourceAuditSignature]))));
 return Object.freeze({format,targetId:target.id,targetPlanDigest:target.planDigest,sourceId:source.id,sourceRegistry:source.registry,sourceCommitment:source.commitment,manifest:source.manifest,bindingRoot});
}
