// A private, pinned technical artifact provider. It is not a human reviewer
// and has no permission to create a contest, nominate candidates, or cast votes.
import {normalizeTerritoryManifest,territoryManifestRoot} from './chamber-directory.mjs';
import {ownerTerritoryMachineMessage} from './official-owner-territory-directory.mjs';
const REFERENCE='ba04700f1aefa96583fc2cca9bd999bd586d1f98f3fb75adfdb7bbbe6e332210';
const ROOT='911a6be8904fb0bcc5419d88167abd672511c7dacdda63d6507ddf578ae48156';
const VERSION='federal-owner-20261215-v1';
const TYPES=Object.freeze({federal:1,state:12,city:63,district:296});
const lower=(n)=>Array.from(new Uint8Array(n),x=>x.toString(16).padStart(2,'0')).join('');
const decode=s=>Uint8Array.from(s.match(/../g),x=>parseInt(x,16));
const hex=(x,size)=>typeof x==='string'&&x.length===size&&/^[0-9a-f]+$/.test(x);
const positive=n=>Number.isSafeInteger(n)&&n>0;
const firstError=code=>Error('territory-material:'+code);
function need(ok,code){if(!ok)throw firstError(code);}
export function createOfficialTerritoryMaterialProvider({db,ownerUid,candidate,trustedKey,privatePkcs8Hex,readUtcMs}={}){
 need(typeof db?.prepare==='function'&&typeof ownerUid==='string'&&ownerUid.length>0&&typeof readUtcMs==='function','bindings-unavailable');
 const k=trustedKey;
 need(typeof k?.id==='string'&&/^[A-Za-z0-9][A-Za-z0-9._-]{0,79}$/.test(k.id)&&hex(k.publicKey,64)&&
  positive(k.notBeforeUtcMs)&&positive(k.notAfterUtcMs)&&k.notAfterUtcMs>k.notBeforeUtcMs&&
  k.revoked!==true&&typeof privatePkcs8Hex==='string'&&privatePkcs8Hex.length>=96&&privatePkcs8Hex.length<=512&&
  privatePkcs8Hex.length%2===0&&/^[0-9a-f]+$/.test(privatePkcs8Hex),'trusted-key-unavailable');
 const readHead=()=>{const p=typeof db.withSession==='function'?db.withSession('first-primary'):db;
  return p.prepare(`SELECT revision,decision,decided_utc_ms at FROM xile_federal_owner_review_v1
    WHERE owner_uid=? AND subject='territory' AND subject_digest=? ORDER BY revision DESC LIMIT 1`).bind(ownerUid,REFERENCE).first();};
 return async function issue(expectedRoot){
  need(expectedRoot===ROOT,'unexpected-root');
  const m=normalizeTerritoryManifest(candidate?.manifest), digest=await territoryManifestRoot(m);
  need(digest===ROOT&&candidate.root===ROOT&&m.revision===VERSION&&m.basisDigest===REFERENCE&&m.units.length===372&&
   Object.entries(TYPES).every(([tier,count])=>m.units.filter(x=>x.tier===tier).length===count),'bad-candidate-snapshot');
  const now=await readUtcMs(),owner=await readHead();
  need(positive(now)&&now>=k.notBeforeUtcMs&&now<k.notAfterUtcMs,'machine-key-outside-validity');
  need(owner?.decision==='approve'&&owner.revision===1&&positive(owner.at)&&owner.at<=now&&
   candidate.ownerReview?.revision===owner.revision&&candidate.ownerReview?.decidedUtcMs===owner.at,'exact-owner-approval-missing');
  const row={revision:m.revision,root:digest,basisDigest:m.basisDigest,reviewRevision:owner.revision,reviewedAtUtcMs:owner.at};
  const message=ownerTerritoryMachineMessage(row);
  const [privateKey,publicKey]=await Promise.all([
   crypto.subtle.importKey('pkcs8',decode(privatePkcs8Hex),'Ed25519',false,['sign']),
   crypto.subtle.importKey('raw',decode(k.publicKey),'Ed25519',false,['verify'])
  ]);
  const sig=await crypto.subtle.sign('Ed25519',privateKey,message);
  need(await crypto.subtle.verify('Ed25519',publicKey,sig,message),'private-key-does-not-match-configured-trust');
  const latest=await readHead();
  need(latest?.revision===owner.revision&&latest.decision==='approve'&&latest.at===owner.at,'owner-review-changed');
  return {manifest:m,root:digest,reviewRevision:owner.revision,reviewedAtUtcMs:owner.at,keyId:k.id,signature:lower(sig)};
 };
}
