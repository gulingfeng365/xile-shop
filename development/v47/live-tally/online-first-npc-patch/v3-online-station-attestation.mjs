// Private, separate signing domain for official native releases whose NPC
// station proofs are constructed AFTER the exact native publication seal.
// This module does not import private keys, cast votes or accept an HTTP time.
export const ONLINE_STATION_FORMAT='xile-c38-v3-online-derived-station-attestation/1';
const KIND=['crosswalk','station-plan','partitions'],ROLE=['directory','roll-witness'];
const ID=/^c38-ref-[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/;
const H=/^[a-f0-9]{64}$/,SIG=/^[a-f0-9]{128}$/,KEY=/^[A-Za-z0-9_-]{1,64}$/;
const te=new TextEncoder(),F=Object.freeze;
const is=(x,r)=>typeof x==='string'&&r.test(x);
const t=x=>Number.isSafeInteger(x)&&x>=0&&x<=253402271999999;
const n=(x,l,h)=>Number.isSafeInteger(x)&&x>=l&&x<=h;
const need=(ok,m)=>{if(!ok)throw Error('online-npc-station-authority:'+m);};
const bytes=h=>Uint8Array.from(h.match(/../g),x=>parseInt(x,16));
const hex=x=>Array.from(new Uint8Array(x),y=>y.toString(16).padStart(2,'0')).join('');
const digest=async s=>hex(await crypto.subtle.digest('SHA-256',te.encode(s)));
const pick=(o,ks)=>Object.fromEntries(ks.map(k=>[k,o?.[k]]));
const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const releaseFields=['id','registry','commitment','planDigest','npcManifest','authorityPin','snapshotRoot','playerRollRoot',
 'frozenWorldMs','clockRevision','opensAtUtcMs','closesAtUtcMs','npcRegistered','playerRegistered','partCount',
 'directoryRoot','crosswalkRoot','publicationSealRoot','publishedAtUtcMs','onlineReleaseIssueDigest','processingExpiresAtUtcMs'];
const hashFields=['registry','commitment','planDigest','npcManifest','authorityPin','snapshotRoot','playerRollRoot',
 'directoryRoot','crosswalkRoot','publicationSealRoot','onlineReleaseIssueDigest'];
const validRoots=(kind,v)=>{
 need(v&&typeof v==='object'&&!Array.isArray(v),'candidate-roots');
 const keys=kind==='crosswalk'?[]:kind==='station-plan'?['planRoot']:['planRoot','partitionRoot'];
 need(Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k)&&is(v[k],H)),'candidate-root-shape');
 return pick(v,keys);
};
function normalizedRelease(pin){
 need(pin?.phase==='npc-background'&&pin.processingOnly===true&&pin.verified===true&&pin.published===true&&
  pin.publicationSealVerified===true&&pin.revoked===false&&is(pin.id,ID)&&
  pin.onlineReleasePlanDigest===pin.planDigest&&hashFields.every(k=>is(pin[k],H))&&
  t(pin.nowUtcMs)&&t(pin.publishedAtUtcMs)&&t(pin.opensAtUtcMs)&&t(pin.closesAtUtcMs)&&t(pin.frozenWorldMs)&&
  pin.publishedAtUtcMs<pin.opensAtUtcMs&&pin.opensAtUtcMs<pin.closesAtUtcMs&&pin.publishedAtUtcMs<=pin.nowUtcMs&&
  t(pin.processingExpiresAtUtcMs)&&pin.closesAtUtcMs<pin.processingExpiresAtUtcMs&&pin.nowUtcMs<pin.processingExpiresAtUtcMs&&
  n(pin.clockRevision,1,2147483647)&&n(pin.npcRegistered,0,100000000)&&n(pin.playerRegistered,0,1000)&&
  n(pin.partCount,500,2000)&&Array.isArray(pin.activeKeyIds)&&pin.activeKeyIds.length===2&&
  new Set(pin.activeKeyIds).size===2&&pin.activeKeyIds.every(x=>is(x,KEY)),'native-release-marker-proof');
 return pick(pin,releaseFields);
}
function challenge(kind,pin,roots){
 need(KIND.includes(kind),'signing-purpose');
 return F({format:ONLINE_STATION_FORMAT,kind,release:normalizedRelease(pin),...validRoots(kind,roots)});
}
function message(c,{role,keyId,signedAtUtcMs}){
 need(ROLE.includes(role)&&is(keyId,KEY)&&t(signedAtUtcMs)&&signedAtUtcMs>=c.release.publishedAtUtcMs&&signedAtUtcMs<c.release.processingExpiresAtUtcMs,'online-signer-time');
 return te.encode(JSON.stringify([ONLINE_STATION_FORMAT,'native-seal-only',c.kind,role,keyId,signedAtUtcMs,c]));
}
function roleTrust(roles){
 need(Array.isArray(roles)&&roles.length===2,'independent-roles');
 const out=[];
 for(const role of ROLE){
  const k=roles.find(x=>x?.role===role);
  need(k&&is(k.keyId,KEY)&&is(k.custodianId,KEY)&&is(k.publicKey,H)&&t(k.notBeforeUtcMs)&&
   t(k.notAfterUtcMs)&&k.notAfterUtcMs>k.notBeforeUtcMs&&
   (k.revokedAtUtcMs===null||t(k.revokedAtUtcMs)),'exact-role-scope');
  out.push(k);
 }
 need(['keyId','custodianId','publicKey'].every(k=>out[0][k]!==out[1][k]),'independent-role-ids');
 return out;
}
function allowedTime(k,pin,at){
 return t(at)&&pin.activeKeyIds.includes(k.keyId)&&at>=k.notBeforeUtcMs&&at<k.notAfterUtcMs&&at<pin.processingExpiresAtUtcMs&&
  pin.nowUtcMs<k.notAfterUtcMs&&at<=pin.nowUtcMs&&(k.revokedAtUtcMs===null||pin.nowUtcMs<k.revokedAtUtcMs);
}
async function decodeCandidate(kind,pin,candidate){
 const p=normalizedRelease(pin);
 need(candidate?.verified===true&&candidate.id===pin.id&&candidate.kind===kind&&
  equal(p,pick(candidate.release,releaseFields)),'independently-verified-background-candidate-required');
 const roots={};
 if(kind==='station-plan'||kind==='partitions')roots.planRoot=candidate.planRoot;
 if(kind==='partitions')roots.partitionRoot=candidate.partitionRoot;
 const domain=challenge(kind,pin,roots);
 let payload=null;
 if(kind==='station-plan'){
  payload=candidate.payload;
  need(typeof payload==='string'&&te.encode(payload).length<=1_900_000&&await digest(payload)===domain.planRoot,
   'station-index-payload-root-changed');
 }
 return {domain,payload};
}
function samePin(a,b){
 return equal(normalizedRelease(a),normalizedRelease(b))&&equal([...a.activeKeyIds].sort(),[...b.activeKeyIds].sort())&&b.nowUtcMs>=a.nowUtcMs;
}

/** Role signer. Explicitly-minted station roles bind independently verifying readers.
 * The only arguments an RPC caller should supply are the enum kind and exact contest id.
 */
export function createV3OnlineStationRoleSigner({role,keyId,roleKeys,readPrimaryPin,readIndependentCandidate,signBytes,enabled=false}={}){
 need(enabled===true&&typeof readPrimaryPin==='function'&&typeof readIndependentCandidate==='function'&&typeof signBytes==='function','explicit-online-signing-scope-required');
 const k=roleTrust(roleKeys).find(y=>y.role===role&&y.keyId===keyId);
 need(k,'role-scope-key');
 const publicKey=crypto.subtle.importKey('raw',bytes(k.publicKey),'Ed25519',false,['verify']);
 return async function attestOnline(kind,id){
  need(arguments.length===2&&KIND.includes(kind)&&is(id,ID),'one-exact-contest');
  const p=await readPrimaryPin(id);
  need(normalizedRelease(p).id===id,'same-primary-contest');
  const proof=await decodeCandidate(kind,p,await readIndependentCandidate(kind,id,p));
  const fresh=await readPrimaryPin(id),signedAtUtcMs=fresh.nowUtcMs;
  need(samePin(p,fresh)&&allowedTime(k,fresh,signedAtUtcMs),'revoked-or-raced-online-role');
  const meta={role,keyId,signedAtUtcMs};
  const wire=message(proof.domain,meta), signature=await signBytes(wire);
  need(is(signature,SIG)&&await crypto.subtle.verify('Ed25519',await publicKey,bytes(signature),wire),'online-role-signature');
  const after=await readPrimaryPin(id);
  need(samePin(fresh,after)&&allowedTime(k,after,signedAtUtcMs),'revoked-during-online-signature');
  const recomputed=await decodeCandidate(kind,after,await readIndependentCandidate(kind,id,after));
  need(equal(proof,recomputed),'source-drift-during-authorized-signing');
  return F({...meta,signature});
 };
}

export async function verifyV3OnlineStationProof({kind,pin,candidate,proofs,roleKeys}={}){
 const checked=await decodeCandidate(kind,pin,candidate);
 const ring=roleTrust(roleKeys),used=new Set(),verified=[];
 need(Array.isArray(proofs)&&proofs.length===2,'two-proofs-required');
 for(const proof of proofs){
  const k=ring.find(x=>x?.role===proof?.role&&x.keyId===proof.keyId);
  need(k&&!used.has(k.role)&&Object.keys(proof).length===4&&is(proof.signature,SIG)&&
   allowedTime(k,pin,proof.signedAtUtcMs),'online-role-proof-context');
  const pk=await crypto.subtle.importKey('raw',bytes(k.publicKey),'Ed25519',false,['verify']);
  need(await crypto.subtle.verify('Ed25519',pk,bytes(proof.signature),message(checked.domain,proof)),'independent-online-proof-invalid');
  used.add(k.role);verified.push(pick(proof,['role','keyId','signedAtUtcMs','signature']));
 }
 verified.sort((a,b)=>ROLE.indexOf(a.role)-ROLE.indexOf(b.role));
 return F({binding:checked.domain,payload:checked.payload,proofs:verified});
}

/** Non-public controller. Candidate reads and D1 inserts preserve existing separation. */
export function createV3OnlineStationAttestationAuthority({readPrimaryPin,readCandidate,readRecord,writeRecord,roleKeys}={}){
 need([readPrimaryPin,readCandidate,readRecord,writeRecord].every(x=>typeof x==='function'),'online-independent-bindings');
 async function input(kind,id){
  need(KIND.includes(kind)&&is(id,ID),'one-exact-contest');
  const pin=await readPrimaryPin(id),release=normalizedRelease(pin);
  need(release.id===id,'same-primary-contest');
  const c=await readCandidate(kind,id,pin);
  return {id,kind,pin,c,prepared:await decodeCandidate(kind,pin,c)};
 }
 async function verifySaved(ready,r){
  need(r&&r.binding?.format===ONLINE_STATION_FORMAT&&r.binding.kind===ready.kind,'not-a-post-release-proof');
  const expected=await verifyV3OnlineStationProof({kind:ready.kind,pin:ready.pin,candidate:ready.c,proofs:r.proofs,roleKeys});
  need(equal(expected,r),'stored-online-proof-changed');
  return r;
 }
 async function read(kind,id){
  const ready=await input(kind,id),r=await verifySaved(ready,await readRecord(id,kind));
  need(samePin(ready.pin,await readPrimaryPin(id)),'authority-changed-before-read');
  return F({verified:true,id,kind,planRoot:r.binding.planRoot??null,partitionRoot:r.binding.partitionRoot??null,
   binding:r.binding,payload:r.payload});
 }
 return F({
  prepare:async(kind,id)=>{const a=await input(kind,id);return a.prepared.domain;},
  read,
  async register(kind,id,proofs){
   const ready=await input(kind,id);
   const old=await readRecord(id,kind);
   if(old){await verifySaved(ready,old);return read(kind,id);}
   const r=await verifyV3OnlineStationProof({kind,pin:ready.pin,candidate:ready.c,proofs,roleKeys});
   need(samePin(ready.pin,await readPrimaryPin(id)),'authority-changed-before-persist');
   await writeRecord({id,kind},r);
   return read(kind,id);
  }
 });
}
