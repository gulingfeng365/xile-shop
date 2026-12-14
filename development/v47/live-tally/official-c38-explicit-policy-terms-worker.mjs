// Interprets only deliberately explicit, authenticated proposal text. It
// signs the prospective policy direction, not a result or a measured effect.
import {WorkerEntrypoint} from 'cloudflare:workers';
import {newCanonicalPublicationClock} from './publication-gate.mjs';
import {createLifecycleGate} from './official-r-launch-lifecycle.mjs';
import {c38EligibilityBasisDigest} from './c38-eligibility-freeze.mjs';
const H=/^[a-f0-9]{64}$/,S=/^[a-f0-9]{128}$/,K=/^[A-Za-z0-9_-]{1,64}$/,ID=/^c38-ref-[a-f0-9-]{36}$/;
const need=(v,e)=>{if(!v)throw Error('c38-explicit-policy:'+e);};
const fit=(p,s)=>typeof s==='string'&&p.test(s);
const fields=['id','basisDigest','title','effects','approvedAtUtcMs','expiresAtUtcMs'];
const toWire=(key,x)=>new TextEncoder().encode(JSON.stringify(['xile-c38-approved-policy-effects/1',key,...fields.map(f=>x[f])]));
const main=d=>typeof d.withSession==='function'?d.withSession('first-primary'):d;
const raw=s=>Uint8Array.from(s.match(/../g),x=>parseInt(x,16));
const hex=z=>Array.from(new Uint8Array(z),b=>b.toString(16).padStart(2,'0')).join('');
const deny=()=>new Response(null,{status:403,headers:{'cache-control':'private,no-store'}});
const liveSQL="SELECT f.fence_json,f.basis_digest,l.lifecycle_digest FROM xile_ref_national_fences f JOIN xile_ref_national_lifecycle l ON l.election_id=f.election_id AND l.basis_digest=f.basis_digest WHERE f.election_id=? AND NOT EXISTS(SELECT 1 FROM xile_ref_publication_revoked WHERE election_id=f.election_id) AND NOT EXISTS(SELECT 1 FROM xile_ref_npc_v2_authority_revoked WHERE contest_id=f.election_id)";
const oldSQL="SELECT basis_digest,effect_json,signature FROM xile_c38_confirmed_policy_effect WHERE election_id=?";
function effectsFromExplicitText(title){
 if(typeof title!=='string'||title!==title.normalize('NFC')||title.length>150)return null;
 // Exact grammar includes the funding party, the beneficiary and the
 // direction of change. Don't infer taxes, budgets, coverage, or cost.
 if(/^是否同意由联邦预算为[\p{L}\p{N}·]{1,20}支付餐费[？?]?$/u.test(title))
  return [{axis:'redistribution',change:1}];
 if(/^是否同意由全体餐厅为[\p{L}\p{N}·]{1,20}承担餐费[？?]?$/u.test(title))
  return [{axis:'business',change:-1},{axis:'redistribution',change:1}];
 return null;
}
export default {fetch:deny};
export class C38ExplicitPolicyTerms extends WorkerEntrypoint{
 async fetch(){return deny();}
 async inspect(id){
  const env=this.env;
  need(arguments.length===1&&fit(ID,id)&&env.ENVIRONMENT==='production'&&env.XILE_C38_POLICY_TERMS_MODE==='authenticated-exact-policy-text/1','private-inspection');
  const d=await env.XILE_OWNER_DRAFT_READ.readBoundDraft(id);
  need(d?.id===id&&d.kind==='referendum'&&Date.parse(d.opensAt)>Date.now(),'live-owner-draft-unavailable');
  return {id,supported:effectsFromExplicitText(d.title)!==null};
 }
 async ensure(id){
  const env=this.env,E=env.XILE_ELECTION_DB,W=env.XILE_WORLD_DB,D=env.XILE_OWNER_DRAFT_READ,O=env.XILE_C38_WORLD_EXPORT;
  need(arguments.length===1&&fit(ID,id)&&env.ENVIRONMENT==='production'&&env.XILE_C38_POLICY_TERMS_MODE==='authenticated-exact-policy-text/1'&&
    E?.prepare&&W?.prepare&&E!==W&&!env.XILE_DB&&!env.OWNER_APPROVAL_ED25519_PKCS8&&!env.CUSTODY_ED25519_PKCS8&&
    D?.readBoundDraft&&O?.readCoverage&&O?.readBinding&&fit(H,env.C38_POLICY_EFFECTS_PUBLIC_KEY)&&fit(K,env.C38_POLICY_EFFECTS_KEY_ID)&&
    fit(H,env.XILE_C38_ORIGIN_PUB)&&fit(K,env.XILE_C38_ORIGIN_KID)&&env.C38_POLICY_EFFECTS_PUBLIC_KEY!==env.XILE_C38_ORIGIN_PUB,'private-role-pins');
  const P=main(E),clock=newCanonicalPublicationClock(W),read=()=>P.prepare(oldSQL).bind(id).first();
  const [d,c,r]=await Promise.all([D.readBoundDraft(id),clock(),P.prepare(liveSQL).bind(id).first()]);
  need(d?.id===id&&d.kind==='referendum'&&c?.rate===50&&c.revision===d.clockRevision&&c.worldMs<d.opensAtGameMs&&r&&fit(H,r.basis_digest)&&fit(H,r.lifecycle_digest),'live-owner-draft-unavailable');
  const f=JSON.parse(r.fence_json);
  need(f.contestId===id&&f.basisDigest===r.basis_digest&&f.basisDigest===await c38EligibilityBasisDigest(f)&&f.clockRevision===c.revision&&f.cutoffWorldMs<=c.worldMs,'wrong-frozen-context');
  const l=createLifecycleGate({env,lifecycleAuthority:{keyId:env.XILE_C38_ORIGIN_KID,publicKey:env.XILE_C38_ORIGIN_PUB,readCoverage:x=>O.readCoverage(x),readBinding:x=>O.readBinding(x)}});
  need(await l.verify(f,d,{storedDigest:r.lifecycle_digest})===r.lifecycle_digest,'invalid-world-coverage');
  const effects=effectsFromExplicitText(d.title);
  need(effects,'owner-policy-terms-ambiguous-or-unsupported');
  const keyId=env.C38_POLICY_EFFECTS_KEY_ID,pub=await crypto.subtle.importKey('raw',raw(env.C38_POLICY_EFFECTS_PUBLIC_KEY),'Ed25519',false,['verify']);
  async function verify(row){
   need(row?.basis_digest===f.basisDigest&&fit(S,row.signature)&&typeof row.effect_json==='string'&&row.effect_json.length<=4096,'missing-proof');
   const x=JSON.parse(row.effect_json);
   need(Object.keys(x).length===fields.length&&fields.every(k=>Object.hasOwn(x,k))&&x.id===id&&x.basisDigest===f.basisDigest&&x.title===d.title&&
    JSON.stringify(x.effects)===JSON.stringify(effects)&&Number.isSafeInteger(x.approvedAtUtcMs)&&x.approvedAtUtcMs<=c.serverMs&&
    Number.isSafeInteger(x.expiresAtUtcMs)&&x.expiresAtUtcMs>=Date.parse(d.closesAt)+9*3600000&&
    await crypto.subtle.verify('Ed25519',pub,raw(row.signature),toWire(keyId,x)),'invalid-policy-signature');
   return {id,basisDigest:f.basisDigest,verified:true};
  }
  const existing=await read();if(existing)return verify(existing);
  const expiresAtUtcMs=Date.parse(d.closesAt)+9*3600000;
  need(Number.isSafeInteger(expiresAtUtcMs)&&expiresAtUtcMs>c.serverMs&&c.serverMs>=1767225600000,'invalid-expiry');
  const x={id,basisDigest:f.basisDigest,title:d.title,effects,approvedAtUtcMs:c.serverMs,expiresAtUtcMs};
  const material=env.C38_POLICY_EFFECTS_PRIVATE_KEY;
  need(fit(/^302e020100300506032b657004220420[a-f0-9]{64}$/,material),'wrong-ed25519-material');
  const b=raw(material);let privateKey;
  try{privateKey=await crypto.subtle.importKey('pkcs8',b,'Ed25519',false,['sign']);}finally{b.fill(0);}
  const signature=hex(await crypto.subtle.sign('Ed25519',privateKey,toWire(keyId,x)));
  await verify({basis_digest:f.basisDigest,effect_json:JSON.stringify(x),signature});
  const again=await D.readBoundDraft(id);
  need(again?.id===id&&again.title===d.title&&again.opensAt===d.opensAt&&again.closesAt===d.closesAt,'owner-draft-changed');
  try{await P.prepare('INSERT INTO xile_c38_confirmed_policy_effect(election_id,basis_digest,effect_json,signature) VALUES(?,?,?,?)').bind(id,f.basisDigest,JSON.stringify(x),signature).run();}
  catch(e){if(!(await read()))throw e;}
  return verify(await read());
 }
}
