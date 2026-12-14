import {prepareNpcPoliticalMemory} from '../voting-model/npc-political-memory.mjs';
// Private profile reconstruction. The approved immutable input documents pin
// the synthetic-game baseline recipe and legitimate overlays at the official
// cutoff; they do not treat unknown new adults as existing baseline records.
import {WorkerEntrypoint} from 'cloudflare:workers';
import catalog from './verified-c38-origin-catalog.mjs';
import {newCanonicalPublicationClock} from './publication-gate.mjs';
import {newC38EligibilityFreezeReader,c38EligibilityBasisDigest} from './c38-eligibility-freeze.mjs';
import {newC38ProfilePartCompiler} from './c38-profile-part-compiler.mjs';
import {newC38PinnedTraitProvider} from './c38-pinned-political-traits.mjs';
import {createNpcV2PresetAuthority} from './npc-v2-snapshot-authority.mjs';
import {npcV2ProfileDocumentHash} from './npc-v2-frozen-profile-source.mjs';
const H=/^[a-f0-9]{64}$/,ID=/^c38-ref-[A-Za-z0-9_-]{1,54}$/,CID=/^PN[0-9]{9}$/;
const fit=(r,x)=>typeof x==='string'&&r.test(x);
const n=(x,a,b)=>Number.isSafeInteger(x)&&x>=a&&x<=b;
const need=(x,c)=>{if(!x)throw Error('c38-profile-rebuild:'+c);};
const exact=(x,keys)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===keys.length&&keys.every(k=>Object.hasOwn(x,k));
const db=(x)=>typeof x.withSession==='function'?x.withSession('first-primary'):x;
const deny=()=>new Response(null,{status:403,headers:{'cache-control':'private,no-store'}});
const hexes=['identityRoot','profileLogicDigest','privateTraitsRoot'];
const epoch=['clockRevision','frozenWorldMs','population'];
const reality=['occupation','incomeBand','educationLevel','trustBp','serviceBp'];
const sql=`SELECT f.fence_json,f.basis_digest,d.title,w.manifest_digest,w.manifest_json,b.manifest_json AS profiles
 FROM xile_new_referendum e
 JOIN civic_elections d ON d.id=e.id
 JOIN xile_ref_publication_approval a ON a.election_id=e.id AND a.registry=e.registry AND a.commitment=e.commitment
 JOIN xile_ref_publication_seal s ON s.election_id=e.id AND s.plan_digest=a.plan_digest
 JOIN xile_ref_national_fences f ON f.election_id=e.id
 JOIN xile_ref_national_lifecycle l ON l.election_id=e.id AND l.basis_digest=f.basis_digest
 JOIN xile_ref_npc_v2_authority w ON w.contest_id=e.id
 JOIN xile_c38_live_profile_manifest b ON b.election_id=e.id AND b.authority_pin=w.manifest_digest AND b.basis_digest=f.basis_digest
 WHERE e.id=? AND e.closed_by_ms>=e.end_ms AND e.rule='xile-next-referendum-equal-v1'
 AND NOT EXISTS(SELECT 1 FROM xile_ref_publication_revoked WHERE election_id=e.id)
 AND NOT EXISTS(SELECT 1 FROM xile_ref_npc_v2_authority_revoked WHERE contest_id=e.id)`;
const bp=x=>{need(typeof x==='number'&&x>=0&&x<=1,'baseline-basis-points');return Math.round(x*10000);};
async function runtime(env){
 const world=env.XILE_WORLD_DB,e=env.XILE_ELECTION_DB;
 need(env.ENVIRONMENT==='production'&&env.XILE_C38_PROFILES==='approved'&&typeof world?.prepare==='function'&&
  typeof e?.prepare==='function'&&world!==e&&!env.XILE_DB&&typeof env.XILE_C38_SNAPSHOT_PINS==='string','isolation');
 const readClock=newCanonicalPublicationClock(world),approvers=JSON.parse(env.XILE_C38_SNAPSHOT_PINS);
 const eligibility=newC38EligibilityFreezeReader({db:world,source:catalog,readClock});
 const preset=createNpcV2PresetAuthority({db:e,approvers,readClock,readUtcNow:Date.now});
 async function read(kind,root,cap=524288){
  need(fit(H,root),'input-root');
  const row=await db(e).prepare("SELECT document FROM xile_c38_profile_inputs WHERE kind=? AND digest=?").bind(kind,root).first();
  const source=row?.document;
  need(typeof source==='string'&&source.length<=cap&&new TextEncoder().encode(source).length<=cap&&
   await npcV2ProfileDocumentHash(source)===root,'profile-input-unavailable');return source;
 }
 const prepareTraits=newC38PinnedTraitProvider({
  readPolicyText:root=>read('trait-policy',root,262144),readOverridesText:({root})=>read('trait-overrides',root)});
 const prepareLifeFacts=async({pin,part,expectedBasis})=>{
  need(hexes.every(k=>fit(H,pin[k]))&&n(part,0,Math.ceil(pin.population/50000)-1),'life-configuration');
  const p=JSON.parse(await read('life-policy',pin.profileLogicDigest,262144));
  need(exact(p,['format','identityRoot',...epoch,'incomeCeilings','overlayRoots'])&&p.format==='xile-c38-provenanced-life-policy/1'&&
   ['identityRoot',...epoch].every(k=>p[k]===pin[k])&&p.incomeCeilings?.join(',')==='2500,4500,7000,10000'&&
   Array.isArray(p.overlayRoots)&&p.overlayRoots.length===Math.ceil(pin.population/50000)&&
   p.overlayRoots.every(x=>x===null||fit(H,x)),'life-policy');
  const overlays=new Map(),first=part*50000+1,last=Math.min(pin.population,first+49999),root=p.overlayRoots[part];
  if(root!==null){
   const batch=JSON.parse(await read('life-overrides',root));
   need(exact(batch,['format','part','rows'])&&batch.format==='xile-c38-provenanced-life-overrides/1'&&
    batch.part===part&&Array.isArray(batch.rows)&&batch.rows.length<=1000,'life-overlay');
   let prior=first-1;
   for(const x of batch.rows){
    need(exact(x,['ordinal','cid','district','age','sourceRoot',...reality])&&n(x.ordinal,prior+1,last)&&
     fit(CID,x.cid)&&fit(H,x.sourceRoot),'life-overlay-subject');
    overlays.set(x.ordinal,x);prior=x.ordinal;
   }
  }
  function get(row){
   const {ordinal,cid,district,age,baseline}=row,x=overlays.get(ordinal);
   need(n(ordinal,first,last)&&fit(CID,cid)&&(!x||(x.cid===cid&&x.district===district&&x.age===age)),'life-subject');
   let facts,evidenceRoot;
   if(x){facts=Object.fromEntries(reality.map(k=>[k,x[k]]));evidenceRoot=x.sourceRoot;}
   else {
    need(ordinal<=25000000&&baseline&&n(baseline.income,0,100000000),'unrecorded-life-facts');
    const band=p.incomeCeilings.findIndex(q=>baseline.income<q);
    facts={occupation:baseline.occupation,incomeBand:band===-1?4:band,educationLevel:baseline.education,
     trustBp:bp(baseline.trust),serviceBp:bp(baseline.service)};
    evidenceRoot=catalog.pins.manifestDigest;
   }
   return Object.freeze({...facts,verified:true,ordinal,cid,district,age,profileLogicDigest:pin.profileLogicDigest,evidenceRoot});
  }
  return Object.freeze({verified:true,part,expectedBasis,clockRevision:pin.clockRevision,
   profileLogicDigest:pin.profileLogicDigest,privateTraitsRoot:pin.privateTraitsRoot,get});
 };
 const compiler=newC38ProfilePartCompiler({eligibility,prepareTraits,prepareLifeFacts});
 async function readPage(x){
  need(fit(ID,x?.contestId)&&fit(H,x.pageDigest)&&fit(H,x.snapshotRoot)&&fit(H,x.identityRoot),'page-routing');
  const row=await db(e).prepare(sql).bind(x.contestId).first();
  need(row&&fit(H,row.basis_digest)&&fit(H,row.manifest_digest),'unsealed-source');
  const f=JSON.parse(row.fence_json),m=JSON.parse(row.manifest_json),p=JSON.parse(row.profiles);
  need(f.contestId===x.contestId&&await c38EligibilityBasisDigest(f)===row.basis_digest&&f.basisDigest===row.basis_digest&&
   f.cutoffWorldMs===x.frozenWorldMs&&f.population===x.population&&m.snapshotRoot===x.snapshotRoot&&m.identityRoot===x.identityRoot&&
   p?.parts?.[x.part]===x.directoryDigest&&await npcV2ProfileDocumentHash(row.profiles)===x.snapshotRoot,'unbound-profile-page');
  const approved=await preset({id:x.contestId,text:row.title,worldMs:f.cutoffWorldMs,registry:m.registry});
  need(approved?.verified===true&&approved.authorityPin===row.manifest_digest&&approved.sourceContext.clockRevision===f.clockRevision&&
   approved.identityRoot===x.identityRoot&&approved.snapshotRoot===x.snapshotRoot,'revoked-or-invalid-profile');
  const pin=Object.freeze({...approved.sourceContext,scope:'fictional-npc-only',identityRoot:x.identityRoot,snapshotRoot:x.snapshotRoot,
   frozenWorldMs:f.cutoffWorldMs,population:f.population});
  return compiler.readPage({fence:f,expectedBasis:f.basisDigest,part:x.part,page:x.page,pin,expectedPageDigest:x.pageDigest});
 }
 // Snapshot preparation has no entropy lock and no input supplied by Pages.
 // It consumes the candidate already verified and immutably journalled by
 // C38SnapshotSealer from the real draft, same world, policy and cutoff.
 async function compileDirectory(x){
  need(exact(x,['id','part','basisDigest'])&&fit(ID,x.id)&&fit(H,x.basisDigest)&&n(x.part,0,1999),'unsealed-request');
  const row=await db(e).prepare(`SELECT f.fence_json,p.input_json,l.lifecycle_digest
   FROM xile_c38_snapshot_plan p JOIN xile_ref_national_fences f ON f.election_id=p.election_id AND f.basis_digest=p.basis_digest
   JOIN xile_ref_national_lifecycle l ON l.election_id=f.election_id AND l.basis_digest=f.basis_digest
   JOIN civic_elections c ON c.id=f.election_id
   WHERE f.election_id=? AND f.basis_digest=? AND c.kind='referendum' AND c.opens_at>strftime('%Y-%m-%dT%H:%M:%fZ','now')
   AND c.title=json_extract(p.input_json,'$.title')
   AND NOT EXISTS (SELECT 1 FROM xile_ref_publication_revoked WHERE election_id=f.election_id)
   AND NOT EXISTS (SELECT 1 FROM xile_ref_npc_v2_authority WHERE contest_id=f.election_id)`)
   .bind(x.id,x.basisDigest).first();
  need(row&&fit(H,row.lifecycle_digest),'unsealed-approved-world-input-missing');
  const f=JSON.parse(row.fence_json),d=JSON.parse(row.input_json);
  need(f.contestId===x.id&&f.basisDigest===x.basisDigest&&await c38EligibilityBasisDigest(f)===x.basisDigest&&d.id===x.id&&
   d.basisDigest===f.basisDigest&&d.worldMs===f.cutoffWorldMs&&d.clockRevision===f.clockRevision&&d.population===f.population&&
   [...hexes,'memoryRoot'].every(k=>fit(H,d[k])),'unsealed-source-drift');
  const pin=Object.freeze({scope:'fictional-npc-only',identityRoot:d.identityRoot,profileLogicDigest:d.profileLogicDigest,
   privateTraitsRoot:d.privateTraitsRoot,frozenWorldMs:f.cutoffWorldMs,clockRevision:f.clockRevision,population:f.population});
  return compiler.compileProfiles({fence:f,expectedBasis:f.basisDigest,part:x.part,pin});
 }
 return Object.freeze({readPage,compileDirectory});
}
export default {fetch:deny};
export class C38ProfileBuilder extends WorkerEntrypoint{
 async fetch(){return deny();}
 async readPage(x){return (await runtime(this.env)).readPage(x);}
}
export class C38UnsealedProfileSource extends WorkerEntrypoint{
 async fetch(){return deny();}
 async compileDirectory(x){return (await runtime(this.env)).compileDirectory(x);}
}

// This reader cannot sign or invent a "no changes" memory ledger. The NPC
// counter independently verifies the detached signature and the pinned bytes.
export class C38MemoryAuthorityRead extends WorkerEntrypoint{
 async fetch(){return deny();}
 // Pre-seal bridge: independently verifies the signed historical archive for
 // the exact real draft's already frozen cutoff. It neither selects a memory
 // root on its own nor fills an empty/unknown history.
 async verifyArchived(x){
  const e=this.env?.XILE_ELECTION_DB;
  need(this.env?.ENVIRONMENT==='production'&&this.env.XILE_C38_PROFILES==='approved'&&typeof e?.prepare==='function'&&
   exact(x,['id','memoryRoot','worldMs','clockRevision','identityRoot'])&&fit(ID,x.id)&&fit(H,x.memoryRoot)&&fit(H,x.identityRoot)&&
   n(x.worldMs,1767225600000,253402271999999)&&n(x.clockRevision,1,2147483647),'preseal-memory-scope');
  const m=await db(e).prepare(`SELECT m.bundle_json,m.public_key,m.key_id
    FROM xile_ref_national_fences f JOIN xile_ref_national_lifecycle l ON l.election_id=f.election_id AND l.basis_digest=f.basis_digest
    JOIN xile_ref_national_drafts d ON d.election_id=f.election_id JOIN civic_elections c ON c.id=f.election_id
    JOIN xile_c38_signed_political_memory m ON m.memory_root=? AND m.cutoff_world_ms=? AND m.clock_revision=?
    WHERE f.election_id=? AND c.kind='referendum' AND c.opens_at>strftime('%Y-%m-%dT%H:%M:%fZ','now')
    AND json_extract(f.fence_json,'$.cutoffWorldMs')=m.cutoff_world_ms AND json_extract(f.fence_json,'$.clockRevision')=m.clock_revision
    AND NOT EXISTS(SELECT 1 FROM xile_ref_publication_revoked r WHERE r.election_id=f.election_id)
    AND NOT EXISTS(SELECT 1 FROM xile_ref_npc_v2_authority_revoked r WHERE r.contest_id=f.election_id)`)
    .bind(x.memoryRoot,x.worldMs,x.clockRevision,x.id).first();
  need(typeof m?.bundle_json==='string'&&m.bundle_json.length<=1000000&&m.public_key===this.env.XILE_C38_MEMORY_PUBLIC_KEY&&
   m.key_id===this.env.XILE_C38_MEMORY_KEY_ID,'missing-memory-signing-authority');
  const bundle=JSON.parse(m.bundle_json);
  need(exact(bundle,['manifest','signature','publicKey','pin'])&&bundle.publicKey===m.public_key&&bundle.pin?.keyId===m.key_id&&
   bundle.pin.root===x.memoryRoot&&bundle.pin.cutoffWorldMs===x.worldMs&&bundle.pin.clockRevision===x.clockRevision,'unbound-memory-proof');
  const model=await prepareNpcPoliticalMemory(bundle);
  need(model.fence.root===x.memoryRoot&&model.fence.clockRevision===x.clockRevision,'invalid-memory-signature');
  return Object.freeze({...x,verified:true});
 }
 async readAuthority({root,pin,contestId}={}){
  const e=this.env?.XILE_ELECTION_DB;
  need(this.env?.ENVIRONMENT==='production'&&this.env.XILE_C38_PROFILES==='approved'&&typeof e?.prepare==='function'&&
   fit(H,root)&&fit(ID,contestId)&&fit(H,pin?.identityRoot)&&fit(H,pin?.snapshotRoot)&&n(pin?.clockRevision,1,2147483647)&&
   n(pin?.frozenWorldMs,1767225600000,253402271999999),'memory-archive-scope');
  const r=await db(e).prepare(`SELECT b.bundle_json,b.public_key,b.key_id
    FROM xile_c38_signed_political_memory b JOIN xile_ref_npc_v2_authority a
    ON b.memory_root=json_extract(a.manifest_json,'$.memoryRoot')
    JOIN xile_ref_publication_seal s ON s.election_id=a.contest_id
    JOIN xile_new_referendum e ON e.id=a.contest_id AND e.closed_by_ms>=e.end_ms
    WHERE a.contest_id=? AND b.memory_root=? AND b.cutoff_world_ms=? AND b.clock_revision=?
    AND json_extract(a.manifest_json,'$.identityRoot')=? AND json_extract(a.manifest_json,'$.snapshotRoot')=?
    AND NOT EXISTS(SELECT 1 FROM xile_ref_publication_revoked r WHERE r.election_id=a.contest_id)
    AND NOT EXISTS(SELECT 1 FROM xile_ref_npc_v2_authority_revoked r WHERE r.contest_id=a.contest_id)`)
    .bind(contestId,root,pin.frozenWorldMs,pin.clockRevision,pin.identityRoot,pin.snapshotRoot).first();
  need(typeof r?.bundle_json==='string'&&r.bundle_json.length<=1000000&&r.public_key===this.env.XILE_C38_MEMORY_PUBLIC_KEY&&
   r.key_id===this.env.XILE_C38_MEMORY_KEY_ID,'missing-or-retired-memory');
  const v=JSON.parse(r.bundle_json);
  need(exact(v,['manifest','signature','publicKey','pin'])&&fit(/^[a-f0-9]{128}$/,v.signature)&&v.publicKey===r.public_key&&
   v.pin?.root===root&&v.pin.keyId===r.key_id&&v.pin.cutoffWorldMs===pin.frozenWorldMs&&v.pin.clockRevision===pin.clockRevision,
   'memory-archive-evidence');
  return v;
 }
}
