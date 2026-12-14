// Private service binding only. No public routes, generic sign operation or
// client-selected keys. Build verified-c38-origin-catalog.mjs OFFLINE using
// emitPinnedC38ServerModule against the ECDSA-verified repository Worker.
import {WorkerEntrypoint} from 'cloudflare:workers';
import source from './verified-c38-origin-catalog.mjs';
import {createC38WorldOrigin} from './official-c38-world-origin.mjs';
import {newCanonicalPublicationClock} from './publication-gate.mjs';
import {createNpcV2PresetAuthority} from './npc-v2-snapshot-authority.mjs';
const deny=()=>new Response(null,{status:403,headers:{'cache-control':'private,no-store'}});
const accepted=x=>{if(!x)throw Error('world-service-unavailable');};
const q=`SELECT f.basis_digest,l.lifecycle_digest,f.fence_json,a.manifest_digest,
 json_extract(a.manifest_json,'$.registry') AS registry FROM xile_ref_national_fences f
 JOIN xile_ref_national_lifecycle l USING(election_id,basis_digest)
 JOIN xile_ref_npc_v2_authority a ON a.contest_id=f.election_id
 WHERE f.election_id=? AND NOT EXISTS(SELECT 1 FROM xile_ref_publication_revoked WHERE election_id=f.election_id)
 AND NOT EXISTS(SELECT 1 FROM xile_ref_npc_v2_authority_revoked WHERE contest_id=f.election_id)`;
async function service(env){
 const db=env?.XILE_WORLD_DB,e=env?.XILE_ELECTION_DB,k=env?.C38_ORIGIN_ED25519_PKCS8;
 accepted(env?.ENVIRONMENT==='production'&&typeof db?.prepare==='function'&&
  typeof k==='string'&&/^302e020100300506032b657004220420[0-9a-f]{64}$/.test(k));
 const buf=Uint8Array.from(k.match(/../g),x=>parseInt(x,16));
 let signingKey;
 try{signingKey=await crypto.subtle.importKey('pkcs8',buf,'Ed25519',false,['sign']);}
 finally{buf.fill(0);}
 const readBoundDraft=id=>env.XILE_OWNER_DRAFTS.readBoundDraft(id);
 const readBoundSnapshot=async id=>{
  accepted(typeof e?.prepare==='function'&&e!==db);
  const server=typeof e.withSession==='function'?e.withSession('first-primary'):e;
  const [d,r]=await Promise.all([readBoundDraft(id),server.prepare(q).bind(id).first()]);
  accepted(d?.id===id&&r?.fence_json);
  const f=JSON.parse(r.fence_json),approvers=JSON.parse(env.C38_SNAPSHOT_APPROVERS);
  accepted(f.contestId===id&&f.basisDigest===r.basis_digest&&f.clockRevision===d.clockRevision&&
   approvers.every(a=>a.publicKey!==env.C38_ORIGIN_PUBLIC_KEY));
  const read=createNpcV2PresetAuthority({db:e,approvers,readClock:newCanonicalPublicationClock(db),readUtcNow:()=>Date.now()});
  const a=await read({id,registry:r.registry,text:d.title,worldMs:f.cutoffWorldMs});
  accepted(a?.verified&&a.authorityPin===r.manifest_digest&&a.population===f.population&&a.sourceContext.clockRevision===f.clockRevision);
  return {verified:true,id,worldMs:a.worldMs,clockRevision:f.clockRevision,registry:a.registry,population:a.population,
   identityRoot:a.identityRoot,snapshotRoot:a.snapshotRoot,basisDigest:f.basisDigest,lifecycleDigest:r.lifecycle_digest};
 };
 return createC38WorldOrigin({db,source,keyId:env.C38_ORIGIN_KEY_ID,publicKey:env.C38_ORIGIN_PUBLIC_KEY,
  signingKey,publishers:JSON.parse(env.C38_WORLD_PUBLISHERS??'[]'),readBoundDraft,readBoundSnapshot});
}
export default class C38WorldExport extends WorkerEntrypoint{
 async fetch(){return deny();}
 async readWater(){return (await service(this.env)).readWater();}
 async readCoverage(x){return (await service(this.env)).lifecycleAuthority.readCoverage(x);}
 async readBinding(x){return (await service(this.env)).lifecycleAuthority.readBinding(x);}
}
// Grant only to the authenticated simulator. Unsigned facts are never accepted.
export class C38WorldEvents extends WorkerEntrypoint{
 async fetch(){return deny();}
 async publish(envelope){return (await service(this.env)).publish(envelope);}
}
// One-use deployment binding. Remove the binding and the one-shot permission
// after checking the returned origin receipt; retries never change the epoch.
export class C38WorldActivation extends WorkerEntrypoint{
 async fetch(){return deny();}
 async activate(){
  accepted(this.env.C38_ALLOW_GENESIS==='approved-c38-activation-no-backfill-v1');
  return (await service(this.env)).activate();
 }
}
