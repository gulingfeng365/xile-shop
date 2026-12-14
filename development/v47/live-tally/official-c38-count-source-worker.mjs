// Restricted production read-side: leaves profile page reconstruction with the
// authoritative private world builder. It does not store per-person pages or
// sign evidence. Only the named NPC counter may bind this entrypoint.
import {WorkerEntrypoint} from 'cloudflare:workers';
const H=/^[a-f0-9]{64}$/,ID=/^c38-ref-[A-Za-z0-9_-]{1,54}$/,PART=50000,PAGE=500;
const fit=(r,x)=>typeof x==='string'&&r.test(x);
const n=(x,lo,hi)=>Number.isSafeInteger(x)&&x>=lo&&x<=hi;
const need=(x,c)=>{if(!x)throw Error('c38-count-source:'+c);};
const q=(db,sql,...v)=>(typeof db.withSession==='function'?db.withSession('first-primary'):db).prepare(sql).bind(...v);
const authority=`FROM xile_ref_publication_approval a
 JOIN xile_ref_publication_seal s ON s.election_id=a.election_id AND s.plan_digest=a.plan_digest
 JOIN xile_new_referendum e ON e.id=a.election_id AND e.registry=a.registry AND e.commitment=a.commitment
 JOIN xile_ref_npc_v2_authority w ON w.contest_id=e.id
 JOIN xile_ref_national_fences f ON f.election_id=e.id
 JOIN xile_ref_national_lifecycle l ON l.election_id=f.election_id AND l.basis_digest=f.basis_digest
 JOIN xile_c38_live_profile_manifest b ON b.election_id=e.id AND b.authority_pin=w.manifest_digest AND b.basis_digest=f.basis_digest
 WHERE e.rule='xile-next-referendum-equal-v1' AND e.closed_by_ms>=e.end_ms
 AND b.snapshot_root=json_extract(w.manifest_json,'$.snapshotRoot')
 AND b.identity_root=json_extract(w.manifest_json,'$.identityRoot')
 AND b.world_ms=json_extract(w.manifest_json,'$.worldMs') AND b.world_ms=json_extract(f.fence_json,'$.cutoffWorldMs')
 AND b.population=a.political_population AND b.population=json_extract(w.manifest_json,'$.population')
 AND NOT EXISTS(SELECT 1 FROM xile_ref_publication_revoked x WHERE x.election_id=e.id)
 AND NOT EXISTS(SELECT 1 FROM xile_ref_npc_v2_authority_revoked x WHERE x.contest_id=e.id)`;
const doc=async(text,h,limit)=>{
 need(typeof text==='string'&&text.length>0&&text.length<=limit&&fit(H,h),'archive-document');
 const buf=new TextEncoder().encode(text);
 need(buf.length<=limit,'archive-size');
 const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',buf)),b=>b.toString(16).padStart(2,'0')).join('');
 need(digest===h,'archive-root');return JSON.parse(text);
};
function runtime(env){
 const db=env.XILE_ELECTION_DB;
 need(env.ENVIRONMENT==='production'&&env.XILE_C38_COUNT_SOURCE_MODE==='approved'&&typeof db?.prepare==='function'&&
  !env.XILE_DB&&!env.XILE_WORLD_DB,'environment');
 async function subject(x){
  need(fit(ID,x?.contestId)&&fit(H,x.snapshotRoot)&&fit(H,x.identityRoot)&&
   n(x.frozenWorldMs,1767225600000,253402271999999)&&n(x.population,25000000,100000000),'scope');
  const r=await q(db,`SELECT b.* ${authority} AND e.id=?`,x.contestId).first();
  need(r?.election_id===x.contestId&&r.snapshot_root===x.snapshotRoot&&r.identity_root===x.identityRoot&&
   r.world_ms===x.frozenWorldMs&&r.population===x.population,'unsigned-or-unsealed-source');
  const m=await doc(r.manifest_json,r.snapshot_root,262144);
  need(m?.format==='xile-npc-v2-profile-manifest/1'&&m.scope==='fictional-npc-only'&&m.contestId===x.contestId&&
   m.identityRoot===r.identity_root&&m.frozenWorldMs===r.world_ms&&m.population===r.population&&
   Array.isArray(m.parts)&&m.parts.length===Math.ceil(r.population/PART)&&
   m.parts.every(k=>fit(H,k))&&new Set(m.parts).size===m.parts.length,'manifest-scope');
  return {r,m};
 }
 async function directory(x){
  const {r,m}=await subject(x);
  need(n(x.part,0,m.parts.length-1)&&x.first===x.part*PART+1&&x.count===Math.min(PART,r.population-x.first+1)&&
   x.directoryDigest===m.parts[x.part],'directory-scope');
  const d=await q(db,"SELECT directory_json,directory_digest FROM xile_c38_live_profile_directory WHERE election_id=? AND part=?",x.contestId,x.part).first();
  need(d?.directory_digest===x.directoryDigest,'missing-directory');
  const v=await doc(d.directory_json,x.directoryDigest,16384);
  need(v?.format==='xile-npc-v2-profile-directory/1'&&v.contestId===x.contestId&&v.identityRoot===x.identityRoot&&
   v.frozenWorldMs===x.frozenWorldMs&&v.part===x.part&&v.first===x.first&&v.count===x.count&&
   Array.isArray(v.pages)&&v.pages.length===Math.ceil(x.count/PAGE)&&v.pages.every(k=>fit(H,k))&&new Set(v.pages).size===v.pages.length,'directory-evidence');
  return {r,d,v};
 }
 return Object.freeze({
  async readProfileManifest(x){return (await subject(x)).r.manifest_json;},
  async readProfileDirectory(x){return (await directory(x)).d.directory_json;},
  async readProfilePage(x){
   const {v}=await directory(x);
   need(n(x.page,0,v.pages.length-1)&&x.pageFirst===x.first+x.page*PAGE&&x.pageCount===Math.min(PAGE,x.count-x.page*PAGE)&&
    x.pageDigest===v.pages[x.page]&&typeof env.XILE_C38_PROFILE_BUILDER?.readPage==='function','page-source');
   const t=await env.XILE_C38_PROFILE_BUILDER.readPage(Object.freeze({...x}));
   const decoded=await doc(t,x.pageDigest,524288);
   need(decoded?.part===x.part&&decoded.page===x.page&&decoded.first===x.pageFirst&&
    Array.isArray(decoded.rows)&&decoded.rows.length===x.pageCount,'page-scope');
   return t;
  },
  async readMemoryAuthority({root,pin}={}){
   need(fit(H,root)&&pin?.scope==='fictional-npc-only'&&fit(H,pin.snapshotRoot)&&fit(H,pin.identityRoot)&&
    n(pin.frozenWorldMs,1767225600000,253402271999999)&&n(pin.clockRevision,1,2147483647)&&
    typeof env.XILE_C38_MEMORY_SOURCE?.readAuthority==='function','memory-scope');
   const r=await q(db,`SELECT e.id ${authority} AND b.snapshot_root=? AND b.identity_root=? AND b.world_ms=?
    AND json_extract(w.manifest_json,'$.memoryRoot')=? AND json_extract(w.manifest_json,'$.clockRevision')=? LIMIT 2`,
    pin.snapshotRoot,pin.identityRoot,pin.frozenWorldMs,root,pin.clockRevision).all();
   need(r?.success===true&&r.results?.length===1,'unbound-memory-root');
   return env.XILE_C38_MEMORY_SOURCE.readAuthority(Object.freeze({root,pin,contestId:r.results[0].id}));
  }
 });
}
const deny=()=>new Response(null,{status:403,headers:{'cache-control':'private,no-store'}});
export default {fetch:deny};
export class C38CountSource extends WorkerEntrypoint {
 async fetch(){return deny();}
 async readProfileManifest(x){return runtime(this.env).readProfileManifest(x);}
 async readProfileDirectory(x){return runtime(this.env).readProfileDirectory(x);}
 async readProfilePage(x){return runtime(this.env).readProfilePage(x);}
 async readMemoryAuthority(x){return runtime(this.env).readMemoryAuthority(x);}
}