// Approval verifier for the fictional NPC model. Only server code can configure signing authorities.
import {ISSUE_AXES,NPC_POLITICAL_PROFILE_VERSION} from './npc-political-profile.mjs';
const FORMAT='xile-fictional-npc-authority/1';
const ROLES=['simulation-curator','election-auditor'];
const ID=/^[A-Za-z0-9_-]{1,64}$/;
const H32=/^[a-f0-9]{64}$/;
const H64=/^[a-f0-9]{128}$/;
const utf8=new TextEncoder();
const exact=(o,keys)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===keys.length&&keys.every(k=>Object.hasOwn(o,k));
const nat=(v,min,max)=>Number.isSafeInteger(v)&&v>=min&&v<=max;
const hex=(v,r=H32)=>typeof v==='string'&&r.test(v);
const raw=s=>Uint8Array.from(s.match(/../g),b=>parseInt(b,16));
const asHex=b=>Array.from(new Uint8Array(b),x=>x.toString(16).padStart(2,'0')).join('');
const sha=async x=>asHex(await crypto.subtle.digest('SHA-256',utf8.encode(JSON.stringify(x))));
const FIELDS=['format','scope','id','text','worldMs','clockRevision','registry','identityRoot','snapshotRoot','profileLogicDigest','privateTraitsRoot',
 'memoryRoot','population','model','effects','approvedAtUtcMs','expiresAtUtcMs'];
const validId=x=>typeof x==='string'&&ID.test(x);
const TIME_MAX=253402271999999;
function canonical(v){
 if(!exact(v,FIELDS)||v.format!==FORMAT||v.scope!=='fictional-npc-only'||!validId(v.id)
   ||typeof v.text!=='string'||!v.text.trim()||v.text.length>750||v.text!==v.text.normalize('NFC')||/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/.test(v.text)
   ||!nat(v.worldMs,1767225600000,TIME_MAX)||!nat(v.clockRevision,1,Number.MAX_SAFE_INTEGER)
   ||v.model!==NPC_POLITICAL_PROFILE_VERSION||!nat(v.population,25_000_000,100_000_000)
   ||!nat(v.approvedAtUtcMs,1767225600000,TIME_MAX)||!nat(v.expiresAtUtcMs,v.approvedAtUtcMs+1,TIME_MAX)
   ||![v.registry,v.identityRoot,v.snapshotRoot,v.profileLogicDigest,v.privateTraitsRoot,v.memoryRoot].every(x=>hex(x))
   ||!Array.isArray(v.effects)||!nat(v.effects.length,1,ISSUE_AXES.length))
   throw Error('npc-v2-authority:invalid-canonical-manifest');
 const seen=new Set(),effects=[];
 for(const e of v.effects){
   if(!exact(e,['axis','change'])||!ISSUE_AXES.includes(e.axis)||seen.has(e.axis)
      ||!nat(e.change,-2,2)||e.change===0)throw Error('npc-v2-authority:invalid-canonical-effects');
   seen.add(e.axis); effects.push({axis:e.axis,change:e.change});
 }
 effects.sort((a,b)=>ISSUE_AXES.indexOf(a.axis)-ISSUE_AXES.indexOf(b.axis));
 return Object.fromEntries(FIELDS.map(k=>[k,k==='effects'?effects:v[k]]));
}
export async function npcV2AuthorityDigest(v){return sha(canonical(v));}
export function npcV2AuthorityMessage(role,keyId,digest){
 if(!ROLES.includes(role)||!validId(keyId)||!hex(digest))throw Error('npc-v2-authority:invalid-signature-contract');
 return utf8.encode(JSON.stringify([FORMAT,'role-approved',role,keyId,digest]));
}
export function createNpcV2PresetAuthority({db,approvers,readClock,readUtcNow}={}){
 if(typeof db?.prepare!=='function'||typeof readClock!=='function'||typeof readUtcNow!=='function'
  ||!Array.isArray(approvers)||!nat(approvers.length,2,32))throw Error('npc-v2-authority:unconfigured');
 const keys=new Map(),seen=new Set();
 for(const k of approvers){
  if(!validId(k?.keyId)||!ROLES.includes(k.role)||!hex(k.publicKey)||keys.has(k.keyId)||seen.has(k.publicKey))
   throw Error('npc-v2-authority:non-independent-approvers');
  seen.add(k.publicKey);
  keys.set(k.keyId,{role:k.role,key:crypto.subtle.importKey('raw',raw(k.publicKey),'Ed25519',false,['verify'])});
 }
 async function verify(role,keyId,sig,digest){
  const key=keys.get(keyId);
  return key?.role===role&&hex(sig,H64)&&await crypto.subtle.verify('Ed25519',await key.key,raw(sig),npcV2AuthorityMessage(role,keyId,digest));
 }
 return async function readApprovedPreset(input){
  if(!validId(input?.id))return null;
  const primary=typeof db.withSession==='function'?db.withSession('first-primary'):db;
  const row=await primary.prepare('SELECT a.* FROM xile_ref_npc_v2_authority a LEFT JOIN xile_ref_npc_v2_authority_revoked r USING(contest_id) WHERE a.contest_id=? AND r.contest_id IS NULL').bind(input.id).first();
  if(!row||typeof row.manifest_json!=='string'||row.manifest_json.length>16000)return null;
  const signed=canonical(JSON.parse(row.manifest_json));
  if(signed.id!==input.id||signed.text!==input.text||signed.worldMs!==input.worldMs||signed.registry!==input.registry)return null;
  const digest=await npcV2AuthorityDigest(signed);
  if(row.manifest_digest!==digest||!await verify(ROLES[0],row.curator_key_id,row.curator_signature,digest)
   ||!await verify(ROLES[1],row.auditor_key_id,row.auditor_signature,digest))return null;
  const [clock,now]=await Promise.all([readClock(),readUtcNow()]);
  if(clock?.source!=='xile_world_now'||clock?.rate!==50||clock.revision!==signed.clockRevision
    ||!nat(clock.worldMs,signed.worldMs,TIME_MAX)||!nat(now,signed.approvedAtUtcMs,signed.expiresAtUtcMs-1))return null;
  const current=await primary.prepare('SELECT a.manifest_digest FROM xile_ref_npc_v2_authority a LEFT JOIN xile_ref_npc_v2_authority_revoked r USING(contest_id) WHERE a.contest_id=? AND r.contest_id IS NULL').bind(signed.id).first();
  if(current?.manifest_digest!==digest)return null;
  return Object.freeze({verified:true,id:signed.id,text:signed.text,worldMs:signed.worldMs,registry:signed.registry,
   authorityPin:digest,snapshotRoot:signed.snapshotRoot,identityRoot:signed.identityRoot,population:signed.population,
   memoryRoot:signed.memoryRoot,sourceContext:Object.freeze({clockRevision:signed.clockRevision,profileLogicDigest:signed.profileLogicDigest,privateTraitsRoot:signed.privateTraitsRoot}),effects:Object.freeze(signed.effects.map(x=>Object.freeze({...x,verified:true})))});
 };
}
