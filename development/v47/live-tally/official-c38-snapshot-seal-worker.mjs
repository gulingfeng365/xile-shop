// Private production-only bridge. Only an existing site-authorized draft ID is
// accepted. UNSEALED source returns compiled pages from the verified inputs;
// read-side after official close still uses the existing sealed builder.
import {WorkerEntrypoint} from 'cloudflare:workers';
import {prepareNpcPoliticalMemory} from '../voting-model/npc-political-memory.mjs';
import {newCanonicalPublicationClock} from './publication-gate.mjs';
import {c38EligibilityBasisDigest} from './c38-eligibility-freeze.mjs';
import {createLifecycleGate} from './official-r-launch-lifecycle.mjs';
import {npcV2AuthorityDigest,npcV2AuthorityMessage} from './npc-v2-snapshot-authority.mjs';
import {NPC_POLITICAL_PROFILE_VERSION} from './npc-political-profile.mjs';
import {npcV2ProfileDocumentHash as sha} from './npc-v2-frozen-profile-source.mjs';
const F=Object.freeze,H=/^[a-f0-9]{64}$/,S=/^[a-f0-9]{128}$/,ID=/^c38-ref-[0-9a-f-]{36}$/,K=/^[A-Za-z0-9_-]{1,64}$/;
const fmt='xile-c38-world-profile-input-authorization/1',roles=['simulation-curator','election-auditor'];
const ids=['c38-snapshot-curator-live-01','c38-snapshot-auditor-live-01'];
const is=(r,x)=>typeof x==='string'&&r.test(x),n=(x,a,b)=>Number.isSafeInteger(x)&&x>=a&&x<=b;
const req=(x,c)=>{if(!x)throw Error('official-snapshot-seal:'+c);};
const exact=(x,k)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===k.length&&k.every(y=>Object.hasOwn(x,y));
const raw=h=>Uint8Array.from(h.match(/../g),x=>Number.parseInt(x,16));
const hex=b=>Array.from(new Uint8Array(b),x=>x.toString(16).padStart(2,'0')).join('');
const bytes=v=>new TextEncoder().encode(JSON.stringify(v));
const q=(p,s,...a)=>a.length?p.prepare(s).bind(...a):p.prepare(s);
const primary=db=>typeof db.withSession==='function'?db.withSession('first-primary'):db;
const deny=()=>new Response(null,{status:403,headers:{'cache-control':'private,no-store'}});
const fields=['id','basisDigest','title','worldMs','clockRevision','population','registry','identityRoot','profileLogicDigest','privateTraitsRoot','memoryRoot','effects','approvedAtUtcMs','expiresAtUtcMs'];
const equivalent=(a,b,fields)=>fields.every(k=>a?.[k]===b?.[k]);
const unhexKey=x=>crypto.subtle.importKey('raw',raw(x),'Ed25519',false,['verify']);
const exactPart=(d,x,part)=>{
 const first=part*50000+1,count=Math.min(50000,x.population-first+1);
 return exact(d,['format','contestId','identityRoot','frozenWorldMs','part','first','count','pages'])&&
  d.format==='xile-npc-v2-profile-directory/1'&&d.contestId===x.id&&d.identityRoot===x.identityRoot&&d.frozenWorldMs===x.worldMs&&
  d.part===part&&d.first===first&&d.count===count&&Array.isArray(d.pages)&&d.pages.length===Math.ceil(count/500)&&
  d.pages.every(h=>is(H,h))&&new Set(d.pages).size===d.pages.length;
};
function cfg(env,mode){
 const db=env?.XILE_ELECTION_DB,world=env?.XILE_WORLD_DB,dr=env?.XILE_OWNER_DRAFT_READ,w=env?.XILE_C38_WORLD_EXPORT;
 req(env?.ENVIRONMENT==='production'&&env.XILE_C38_SNAPSHOT_MODE===mode&&db?.prepare&&world?.prepare&&db!==world&&!env.XILE_DB&&
  dr?.readBoundDraft&&w?.readCoverage&&w?.readBinding&&is(K,env.XILE_C38_ORIGIN_KID)&&is(H,env.XILE_C38_ORIGIN_PUB)&&
  is(K,env.C38_PROFILE_SOURCE_KEY_ID)&&is(H,env.C38_PROFILE_SOURCE_PUBLIC_KEY)&&is(H,env.XILE_C38_MEMORY_PUBLIC_KEY)&&
  is(K,env.XILE_C38_MEMORY_KEY_ID)&&!env.XILE_C38_ENTROPY_VAULT_HEX&&!env.CUSTODY_ED25519_PKCS8,'bindings');
 const pins=JSON.parse(env.XILE_C38_SNAPSHOT_PINS??'null');
 req(Array.isArray(pins)&&pins.length===2&&roles.every((role,i)=>pins.some(p=>p.role===role&&p.keyId===ids[i]&&is(H,p.publicKey))),'role-pins');
 const pk=[...pins.map(p=>p.publicKey),env.XILE_C38_ORIGIN_PUB,env.C38_PROFILE_SOURCE_PUBLIC_KEY,env.XILE_C38_MEMORY_PUBLIC_KEY];
 req(new Set(pk).size===pk.length,'key-reuse');
 const p=()=>primary(db),readClock=newCanonicalPublicationClock(world);
 const lifecycle=createLifecycleGate({env,lifecycleAuthority:{keyId:env.XILE_C38_ORIGIN_KID,publicKey:env.XILE_C38_ORIGIN_PUB,
  readCoverage:x=>w.readCoverage(x),readBinding:x=>w.readBinding(x)}});
 async function evidence(id,candidate){
  req(is(ID,id),'draft-id');
  const [d,c,row]=await Promise.all([dr.readBoundDraft(id),readClock(),q(p(),
   'SELECT f.fence_json,l.lifecycle_digest,t.input_json,t.signature FROM xile_ref_national_fences f'+
   ' JOIN xile_ref_national_lifecycle l ON l.election_id=f.election_id AND l.basis_digest=f.basis_digest'+
   ' LEFT JOIN xile_c38_snapshot_plan t ON t.election_id=f.election_id AND t.basis_digest=f.basis_digest'+
   ' WHERE f.election_id=? AND NOT EXISTS(SELECT 1 FROM xile_ref_publication_revoked WHERE election_id=f.election_id)'+
   ' AND NOT EXISTS(SELECT 1 FROM xile_ref_npc_v2_authority_revoked WHERE contest_id=f.election_id)',id).first()]);
  req(d?.id===id&&d.kind==='referendum'&&row&&typeof d.title==='string'&&c?.rate===50&&c.worldMs<d.opensAtGameMs,'unavailable-draft');
  const text=candidate?candidate.inputJson:row.input_json,sig=candidate?candidate.signature:row.signature;
  req(typeof text==='string'&&text.length<=16384,'missing-input');
  const x=F(JSON.parse(text)),f=F(JSON.parse(row.fence_json));
  req(exact(x,fields)&&x.id===id&&x.title===d.title&&x.basisDigest===f.basisDigest&&x.basisDigest===await c38EligibilityBasisDigest(f)&&
   x.worldMs===f.cutoffWorldMs&&x.clockRevision===f.clockRevision&&x.clockRevision===d.clockRevision&&x.population===f.population&&
   [x.registry,x.identityRoot,x.profileLogicDigest,x.privateTraitsRoot,x.memoryRoot].every(h=>is(H,h))&&
   n(x.approvedAtUtcMs,1767225600000,c.serverMs)&&n(x.expiresAtUtcMs,Date.parse(d.closesAt)+9*3600000,253402271999999)&&
   is(S,sig)&&await crypto.subtle.verify('Ed25519',await unhexKey(env.C38_PROFILE_SOURCE_PUBLIC_KEY),raw(sig),
    bytes([fmt,env.C38_PROFILE_SOURCE_KEY_ID,...fields.map(k=>x[k])])),'unsigned-or-stale-input');
  req(is(H,row.lifecycle_digest)&&row.lifecycle_digest===await lifecycle.verify(f,d,{storedDigest:row.lifecycle_digest}),'unsigned-freeze');
  const immutable=(kind,h)=>q(p(),'SELECT document FROM xile_c38_profile_inputs WHERE kind=? AND digest=?',kind,h).first();
  const [life,traits,mem]=await Promise.all([immutable('life-policy',x.profileLogicDigest),immutable('trait-policy',x.privateTraitsRoot),
   q(p(),'SELECT * FROM xile_c38_signed_political_memory WHERE memory_root=? AND cutoff_world_ms=? AND clock_revision=?',x.memoryRoot,x.worldMs,x.clockRevision).first()]);
  req(typeof life?.document==='string'&&await sha(life.document)===x.profileLogicDigest&&typeof traits?.document==='string'&&
   await sha(traits.document)===x.privateTraitsRoot&&mem?.key_id===env.XILE_C38_MEMORY_KEY_ID&&mem.public_key===env.XILE_C38_MEMORY_PUBLIC_KEY,
   'missing-real-traits-life-or-memory');
  for(const text of [life.document,traits.document]){
   const doc=JSON.parse(text);
   req(equivalent(doc,x,['identityRoot','population','clockRevision'])&&doc.frozenWorldMs===x.worldMs,'unbound-policy');
  }
  const m=JSON.parse(mem.bundle_json);
  req(exact(m,['manifest','signature','publicKey','pin'])&&m.publicKey===mem.public_key&&is(S,m.signature)&&
   m.pin?.root===x.memoryRoot&&m.pin.keyId===mem.key_id&&m.pin.cutoffWorldMs===x.worldMs&&m.pin.clockRevision===x.clockRevision,'wrong-memory-envelope');
  // Independently validate the real archived detached signature, canonical
  // event stream and cutoff exactly as the eventual production counter does.
  const memory=await prepareNpcPoliticalMemory(m);
  req(memory?.fence?.root===x.memoryRoot&&memory.fence.keyId===mem.key_id&&
   memory.fence.cutoffWorldMs===x.worldMs&&memory.fence.clockRevision===x.clockRevision,'memory-authority');
  return x;
 }
 async function assemble(id,x){
  const count=Math.ceil(x.population/50000),rows=await q(p(),
   'SELECT part,directory_digest,directory_json FROM xile_c38_snapshot_pending_directory WHERE election_id=? ORDER BY part LIMIT 2001',id).all();
  req(rows?.success===true&&rows.results.length===count,'incomplete-directories');
  const parts=[];
  for(const [i,r] of rows.results.entries()){
   req(i===r.part&&is(H,r.directory_digest)&&typeof r.directory_json==='string'&&r.directory_json.length<=16384&&
    exactPart(JSON.parse(r.directory_json),x,i)&&await sha(r.directory_json)===r.directory_digest,'invalid-directory');
   parts.push(r.directory_digest);
  }
  req(new Set(parts).size===count,'duplicate-directory');
  const sourceContext={clockRevision:x.clockRevision,profileLogicDigest:x.profileLogicDigest,privateTraitsRoot:x.privateTraitsRoot};
  const manifestText=JSON.stringify({format:'xile-npc-v2-profile-manifest/1',scope:'fictional-npc-only',contestId:id,
   identityRoot:x.identityRoot,frozenWorldMs:x.worldMs,population:x.population,parts,sourceContext});
  const snapshotRoot=await sha(manifestText);
  const a={format:'xile-fictional-npc-authority/1',scope:'fictional-npc-only',id,text:x.title,worldMs:x.worldMs,
   clockRevision:x.clockRevision,registry:x.registry,identityRoot:x.identityRoot,snapshotRoot,profileLogicDigest:x.profileLogicDigest,
   privateTraitsRoot:x.privateTraitsRoot,memoryRoot:x.memoryRoot,population:x.population,model:NPC_POLITICAL_PROFILE_VERSION,
   effects:x.effects,approvedAtUtcMs:x.approvedAtUtcMs,expiresAtUtcMs:x.expiresAtUtcMs};
  return F({a,authorityPin:await npcV2AuthorityDigest(a),manifestText,parts:count});
 }
 return {p,evidence,assemble,pins};
}
export default {fetch:deny};
export class C38SnapshotSigner extends WorkerEntrypoint{
 async fetch(){return deny();}
 async approve(id){
  req(arguments.length===1&&is(ID,id),'draft-id');
  const env=this.env,role=env.C38_SNAPSHOT_ROLE;
  req(roles.includes(role)&&env.C38_SNAPSHOT_KEY_ID===ids[roles.indexOf(role)]&&
   is(/^302e020100300506032b657004220420[0-9a-f]{64}$/,env.C38_SNAPSHOT_ED25519_PKCS8),'signer-mode');
  const {evidence,assemble,pins}=cfg(env,'signer'),x=await evidence(id),z=await assemble(id,x),pin=pins.find(p=>p.role===role);
  const wire=npcV2AuthorityMessage(role,pin.keyId,z.authorityPin),buf=raw(env.C38_SNAPSHOT_ED25519_PKCS8);
  let key;try{key=await crypto.subtle.importKey('pkcs8',buf,'Ed25519',false,['sign']);}finally{buf.fill(0);}
  const sig=await crypto.subtle.sign('Ed25519',key,wire);
  req(await crypto.subtle.verify('Ed25519',await unhexKey(pin.publicKey),sig,wire),'signer-pin');
  return F({id,keyId:pin.keyId,role,authorityPin:z.authorityPin,signature:hex(sig)});
 }
}
export class C38SnapshotSealer extends WorkerEntrypoint{
 async fetch(){return deny();}
 async stageInput(id){
  req(arguments.length===1&&is(ID,id)&&!this.env.C38_SNAPSHOT_ED25519_PKCS8,'sealer-mode');
  const {evidence,p}=cfg(this.env,'assembly'),rpc=this.env.XILE_C38_PROFILE_INPUT_AUTHORITY;
  req(typeof rpc?.readAuthorized==='function','profile-input-producer-unbound');
  const a=await rpc.readAuthorized(id);
  req(exact(a,['inputJson','signature']),'wrong-input-envelope');
  const x=await evidence(id,a),d=p();
  try{await q(d,'INSERT INTO xile_c38_snapshot_plan VALUES(?,?,?,?)',id,x.basisDigest,a.inputJson,a.signature).run();}
  catch(e){const o=await q(d,'SELECT input_json,signature FROM xile_c38_snapshot_plan WHERE election_id=?',id).first();
   if(o?.input_json!==a.inputJson||o.signature!==a.signature)throw e;}
  await evidence(id);
  return F({id,status:'input-verified',basisDigest:x.basisDigest});
 }
 async advance(id){
  req(arguments.length===1&&is(ID,id)&&!this.env.C38_SNAPSHOT_ED25519_PKCS8,'sealer-mode');
  const {evidence,p}=cfg(this.env,'assembly'),x=await evidence(id),session=p();
  const prior=await q(session,'SELECT max(part) AS part FROM xile_c38_snapshot_pending_directory WHERE election_id=?',id).first();
  const part=(prior?.part??-1)+1;
  if(part===Math.ceil(x.population/50000))return F({id,status:'ready-for-two-role-seal',parts:part});
  req(n(part,0,1999)&&part<Math.ceil(x.population/50000)&&typeof this.env.XILE_C38_UNSEALED_PROFILE_SOURCE?.compileDirectory==='function','private-compiler');
  const d=await this.env.XILE_C38_UNSEALED_PROFILE_SOURCE.compileDirectory(F({id,part,basisDigest:x.basisDigest}));
  req(d?.part===part&&typeof d.profileDirectoryText==='string'&&d.profileDirectoryText.length<=16384&&
   exactPart(JSON.parse(d.profileDirectoryText),x,part)&&await sha(d.profileDirectoryText)===d.profileDirectoryDigest,'wrong-compiled-directory');
  try{await q(session,'INSERT INTO xile_c38_snapshot_pending_directory VALUES(?,?,?,?)',id,part,d.profileDirectoryDigest,d.profileDirectoryText).run();}
  catch(e){const r=await q(session,'SELECT directory_digest FROM xile_c38_snapshot_pending_directory WHERE election_id=? AND part=?',id,part).first();
   if(r?.directory_digest!==d.profileDirectoryDigest)throw e;}
  return F({id,status:'checkpointed',part});
 }
 async seal(id){
  req(arguments.length===1&&is(ID,id)&&!this.env.C38_SNAPSHOT_ED25519_PKCS8,'sealer-mode');
  const env=this.env,{evidence,assemble,p,pins}=cfg(env,'assembly'),x=await evidence(id),z=await assemble(id,x);
  req(env.XILE_C38_SNAPSHOT_CURATOR!==env.XILE_C38_SNAPSHOT_AUDITOR&&env.XILE_C38_SNAPSHOT_CURATOR?.approve&&env.XILE_C38_SNAPSHOT_AUDITOR?.approve,'independent-rpc-bindings');
  const rr=await Promise.all([env.XILE_C38_SNAPSHOT_CURATOR.approve(id),env.XILE_C38_SNAPSHOT_AUDITOR.approve(id)]);
  for(const [i,r] of rr.entries()){
   const k=pins.find(v=>v.role===roles[i]);
   req(r?.id===id&&r.keyId===k.keyId&&r.role===k.role&&r.authorityPin===z.authorityPin&&is(S,r.signature)&&
    await crypto.subtle.verify('Ed25519',await unhexKey(k.publicKey),raw(r.signature),npcV2AuthorityMessage(k.role,k.keyId,z.authorityPin)),'bad-role-proof');
  }
  const fresh=await evidence(id);
  req(await sha(JSON.stringify(fresh))===await sha(JSON.stringify(x)),'changed-before-commit');
  const db=p(),ma=JSON.stringify(z.a),[cur,au]=rr;
  try{
   await db.batch([
    q(db,'INSERT INTO xile_ref_npc_v2_authority SELECT ?,?,?,?,?,?,? WHERE EXISTS(SELECT 1 FROM civic_elections WHERE id=? AND kind=\'referendum\' AND opens_at>strftime(\'%Y-%m-%dT%H:%M:%fZ\',\'now\'))',id,ma,z.authorityPin,cur.keyId,cur.signature,au.keyId,au.signature,id),
    q(db,'INSERT INTO xile_c38_live_profile_manifest VALUES(?,?,?,?,?,?,?,?)',id,x.basisDigest,z.authorityPin,z.a.snapshotRoot,x.identityRoot,x.worldMs,x.population,z.manifestText),
    q(db,'INSERT INTO xile_c38_live_profile_directory SELECT election_id,part,directory_digest,directory_json FROM xile_c38_snapshot_pending_directory WHERE election_id=? ORDER BY part',id)
   ]);
  }catch(e){
   const old=await q(db,'SELECT authority_pin FROM xile_c38_live_profile_manifest WHERE election_id=?',id).first();
   if(old?.authority_pin!==z.authorityPin)throw e;
  }
  const checked=await q(db,'SELECT b.snapshot_root,a.manifest_digest,(SELECT count(*) FROM xile_c38_live_profile_directory WHERE election_id=b.election_id) AS parts FROM xile_c38_live_profile_manifest b JOIN xile_ref_npc_v2_authority a ON a.contest_id=b.election_id WHERE b.election_id=? AND NOT EXISTS(SELECT 1 FROM xile_ref_npc_v2_authority_revoked WHERE contest_id=b.election_id) AND NOT EXISTS(SELECT 1 FROM xile_ref_publication_revoked WHERE election_id=b.election_id)',id).first();
  req(checked?.snapshot_root===z.a.snapshotRoot&&checked.manifest_digest===z.authorityPin&&checked.parts===z.parts,'sealed-state-not-confirmed');
  return F({id,status:'signed-and-sealed',authorityPin:z.authorityPin,snapshotRoot:z.a.snapshotRoot,parts:z.parts});
 }
}
