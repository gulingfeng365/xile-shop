// A contest-specific authorization for an existing immutable roster. This
// signs only the relationship, never copies records or reuses source ballots.
const PREFIX='xile-c38-v3-roster-reuse/1';
const ID=/^c38-ref-[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/;
const HASH=/^[0-9a-f]{64}$/, SIG=/^[0-9a-f]{128}$/;
const enc=new TextEncoder();
const bytes=s=>Uint8Array.from(s.match(/../g),x=>parseInt(x,16));
const positive=n=>Number.isSafeInteger(n)&&n>=0;
const need=(ok,m)=>{if(!ok)throw Error('v3-roster-reuse:'+m);};
const fields=['targetId','targetPlanDigest','sourceId','manifest','identityRoot','membershipRoot','registered','parts','issued','expires','keyId'];
const shape=x=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===fields.length&&fields.every(k=>Object.hasOwn(x,k));
export function rosterReuseBytes(x){
 need(shape(x)&&ID.test(x.targetId)&&ID.test(x.sourceId)&&x.targetId!==x.sourceId&&
   [x.targetPlanDigest,x.manifest,x.identityRoot,x.membershipRoot].every(s=>typeof s==='string'&&HASH.test(s))&&
   positive(x.registered)&&x.registered>0&&positive(x.parts)&&x.parts>=500&&x.parts<=2000&&
   positive(x.issued)&&positive(x.expires)&&x.issued<x.expires&&typeof x.keyId==='string'&&/^[A-Za-z0-9.:-]{1,120}$/.test(x.keyId),'invalid binding');
 return enc.encode(JSON.stringify([PREFIX,...fields.map(k=>x[k])]));
}
export function createV3RosterReuseVerifier({readOriginalRoster,readTarget,readGrant,now=Date.now}={}){
 need([readOriginalRoster,readTarget,readGrant].every(v=>typeof v==='function'),'trusted providers required');
 return async function verify(envelope,targetId){
  const x=envelope?.binding;
  need(typeof targetId==='string'&&x?.targetId===targetId&&typeof envelope.signature==='string'&&SIG.test(envelope.signature),'exact target and signature required');
  const wire=rosterReuseBytes(x), t=now();
  const [old,target,grant]=await Promise.all([
    readOriginalRoster(x.sourceId,x.manifest),
    readTarget(x.targetId),
    readGrant(x.keyId)
  ]);
  need(old?.verified===true&&old.official===true&&old.revoked===false&&old.id===x.sourceId&&
    ['manifest','identityRoot','membershipRoot','registered','parts'].every(k=>old[k]===x[k]),'uploaded roster does not match original verified bytes');
  need(target?.verified===true&&target.official===true&&target.kind==='referendum'&&target.id===x.targetId&&
    target.planDigest===x.targetPlanDigest&&positive(target.opensAt)&&positive(target.closesAt)&&
    x.issued<=t&&x.issued<target.opensAt&&target.opensAt<target.closesAt&&t<x.expires&&target.closesAt<x.expires,'stale or mismatched target');
  need(grant?.verified===true&&grant.role==='owner-roster-reuse'&&grant.keyId===x.keyId&&grant.ownerId===target.ownerId&&
    typeof grant.publicKey==='string'&&HASH.test(grant.publicKey)&&positive(grant.startsAt)&&positive(grant.expiresAt)&&
    grant.startsAt<=x.issued&&x.expires<=grant.expiresAt&&(grant.revokedAt===null||positive(grant.revokedAt)&&t<grant.revokedAt),'owner scope not authorized');
  const key=await crypto.subtle.importKey('raw',bytes(grant.publicKey),{name:'Ed25519'},false,['verify']);
  need(await crypto.subtle.verify('Ed25519',key,bytes(envelope.signature),wire),'invalid reuse signature');
  return Object.freeze({verified:true,sourceId:x.sourceId,targetId:x.targetId,manifest:x.manifest,identityRoot:x.identityRoot,
    membershipRoot:x.membershipRoot,registered:x.registered,parts:x.parts});
 };
}
