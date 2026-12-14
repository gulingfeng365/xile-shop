
import {WorkerEntrypoint} from 'cloudflare:workers';
import catalog from './verified-c38-origin-catalog.mjs';
const REF='ref-0fdd478a-4707-403d-9799-46f222f51564',BASE='c38-ref-d177e98b-8c94-4583-a982-8be501c92abb';
const pinBase='5c0037c5c05a28870e8263ede5f55529ed28695da7f8ecc482bdbcf2f24b054e';
const expectedPkg='3b82451f01288fd0d7e67bf9520a6af791d42a212283e892fba91f6930adaf10';
const enc=new TextEncoder(),H=/^[a-f0-9]{64}$/,CID=/^PN[0-9]{9}$/;
const sha=async s=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',enc.encode(s))),x=>x.toString(16).padStart(2,'0')).join('');
const need=(x,m)=>{if(!x)throw Error('verified-draft-identity:'+m);};
export function lookupCatalogIdentity(catalog,cid,cutoffMs,memo){
 if(!CID.test(cid))return null;
 let low=1, high=catalog.pins.total;
 while(low<=high){
  const pos=Math.floor((low+high)/2);
  let r=memo.get(pos);
  if(!r){r=catalog.read(pos,cutoffMs);if(memo.size<30000)memo.set(pos,r);}
  need(r?.ordinal===pos&&CID.test(r.uid)&&r.profile?.cid===r.uid,'catalog row shape');
  if(r.uid===cid)return r;
  if(r.uid<cid)low=pos+1;else high=pos-1;
 }
 return null;
}
export class ChamberDraftNpcIdentity extends WorkerEntrypoint {
 async fetch(){return new Response(null,{status:403,headers:{'cache-control':'no-store'}});}
 async resolveDraftNpcs(refs){
  need(arguments.length===1&&Array.isArray(refs)&&refs.length>0&&refs.length<=800&&new Set(refs).size===refs.length&&refs.every(s=>CID.test(s)),'exact bounded known references');
  const q=await this.env.ELECTIONS.prepare(`SELECT b.roster_manifest,b.authority_pin,p.package_json,a.manifest_json,a.manifest_digest
   FROM xile_mixed_ref_binding b JOIN xile_ref_national_packages p ON p.election_id=b.roster_id JOIN xile_ref_npc_v2_authority a ON a.contest_id=b.roster_id
   WHERE b.election_id=? AND b.roster_id=? AND NOT EXISTS(SELECT 1 FROM xile_ref_npc_v2_authority_revoked x WHERE x.contest_id=b.roster_id)`).bind(REF,BASE).first();
  need(q&&q.roster_manifest===expectedPkg&&await sha(q.package_json)===expectedPkg&&q.authority_pin===q.manifest_digest,'signed base not available');
  const f=JSON.parse(q.package_json),a=JSON.parse(q.manifest_json);
  need(f.id===BASE&&f.authorityPin===q.authority_pin&&f.identityRoot===a.identityRoot&&H.test(a.identityRoot)&&f.fence?.censusManifest===catalog.pins.manifestDigest&&catalog.pins.manifestDigest===pinBase
   &&Number.isSafeInteger(f.fence?.cutoffWorldMs)&&f.fence.cutoffWorldMs===a.worldMs&&catalog.pins.total===25000000,'identity authority changed');
  const cache=new Map(),base=[];
  for(const ref of refs){
   const r=lookupCatalogIdentity(catalog,ref,f.fence.cutoffWorldMs,cache);
   if(r?.profile?.alive===false||r?.profile?.aliveInBaseline===false||!r||!Number.isInteger(r.profile.age)||r.profile.age<18)continue;
   base.push([r.ordinal,r.uid]);
  }
  if(!base.length)return [];
  const d=await this.env.WORLD.prepare(`WITH input AS (SELECT json_extract(value,'$[0]') ordinal,json_extract(value,'$[1]') cid FROM json_each(?)),
    c AS (SELECT world_ms,revision FROM xile_world_now)
    SELECT x.cid,
     (SELECT e.kind FROM xile_c38_civic_events e WHERE e.ordinal=x.ordinal AND e.cid=x.cid
      AND e.world_ms<=c.world_ms AND e.clock_revision<=c.revision ORDER BY e.world_ms DESC,e.seq DESC LIMIT 1) current_kind
    FROM input x CROSS JOIN c`).bind(JSON.stringify(base)).all();
  need(d.success&&d.results.length===base.length,'verified identity snapshot not ready');
  return d.results.filter(x=>x.current_kind!=='deceased').map(x=>({reference:x.cid,label:'政治 NPC · '+x.cid,
   source:'signed-political-npc-identity',snapshotRevision:a.identityRoot}));
 }
}
export default {fetch(){return new Response(null,{status:403,headers:{'cache-control':'no-store'}});}};
