import {normalizeTerritoryManifest,territoryManifestRoot} from './chamber-directory.mjs';
const VERSION='xile-owner-approved-territory/1';
const D=/^[a-f0-9]{64}$/, ID=/^[A-Za-z0-9][A-Za-z0-9._-]{0,79}$/;
const positive=n=>Number.isSafeInteger(n)&&n>0;
const key=(x,re)=>typeof x==='string'&&re.test(x);
const bytes=new TextEncoder();
const dbp=db=>typeof db.withSession==='function'?db.withSession('first-primary'):db;
const seats=Object.freeze({federal:[500,150],state:[250,100],city:[150,50],district:[50,20]});
function require(ok,code){if(!ok)throw Error('owner-territory:'+code);}
const approval=`SELECT revision,decision,decided_utc_ms reviewed_at FROM xile_federal_owner_review_v1
 WHERE owner_uid=? AND subject='territory' AND subject_digest=? ORDER BY revision DESC LIMIT 1`;
export function ownerTerritoryMachineMessage({revision,root,basisDigest,reviewRevision,reviewedAtUtcMs}){
 require(key(revision,ID)&&key(root,D)&&key(basisDigest,D)&&positive(reviewRevision)&&positive(reviewedAtUtcMs),'bad-attestation-fields');
 return bytes.encode(JSON.stringify([VERSION,revision,root,basisDigest,reviewRevision,reviewedAtUtcMs]));
}
export function createOwnerReviewedTerritoryDirectory({db,ownerUid,readServerUtcMs,verifyMachineAttestation}={}){
 require(typeof db?.prepare==='function'&&typeof ownerUid==='string'&&ownerUid&&
  typeof readServerUtcMs==='function'&&typeof verifyMachineAttestation==='function','missing-trusted-bindings');
 const first=(sql,...args)=>dbp(db).prepare(sql).bind(...args).first();
 const assertReview=async ({basisDigest,reviewRevision,reviewedAtUtcMs},now)=>{
  const r=await first(approval,ownerUid,basisDigest);
  require(r?.decision==='approve'&&r.revision===reviewRevision&&r.reviewed_at===reviewedAtUtcMs&&reviewedAtUtcMs<=now,'matching-owner-approval-required');
 };
 async function verify(row,manifest,now){
  const message=ownerTerritoryMachineMessage(row);
  require(key(row.keyId,ID)&&typeof row.signature==='string'&&/^[a-f0-9]{128}$/.test(row.signature)&&
   await verifyMachineAttestation({keyId:row.keyId,message,signature:row.signature})===true,'unverified-machine-attestation');
  require(manifest.revision===row.revision&&manifest.basisDigest===row.basisDigest&&await territoryManifestRoot(manifest)===row.root,'bad-manifest-root');
  await assertReview(row,now);
 }
 async function read({revision,expectedRoot,frozenWorldMs}={}){
  require(key(revision,ID)&&key(expectedRoot,D)&&positive(frozenWorldMs),'exact-territory-version-required');
  const [r,now]=await Promise.all([first(`SELECT v.revision,v.root,v.version_no,v.manifest_json,
   o.basis_digest basisDigest,o.review_revision reviewRevision,o.reviewed_utc_ms reviewedAtUtcMs,o.machine_key_id keyId,o.machine_signature signature
   FROM xile_official_territory_version v JOIN xile_official_owner_territory_proof o USING(revision)
   WHERE v.revision=? AND o.owner_uid=?`,revision,ownerUid),readServerUtcMs()]);
  require(r?.root===expectedRoot&&positive(now)&&typeof r.manifest_json==='string'&&r.manifest_json.length<=1500000,'official-owner-territory-not-found');
  const m=normalizeTerritoryManifest(JSON.parse(r.manifest_json));
  require(m.version===r.version_no&&m.fromWorldMs<=frozenWorldMs&&(m.untilWorldMs===null||frozenWorldMs<m.untilWorldMs),'territory-not-in-effect');
  await verify(r,m,now);
  const units=m.units,index=new Map(units.map(u=>[u.id,u]));
  return Object.freeze({verifierDirectory:Object.freeze({approved:true,revision,frozenWorldMs,units}),
   readTerritory(tier,id){const u=index.get(id);if(!u||u.tier!==tier)return null;
    const lineage=[];for(let p=u;p;p=index.get(p.parentId))lineage.unshift(p);
    return Object.freeze({official:true,root:expectedRoot,version:m.version,capacities:Object.freeze([...seats[tier]]),lineage:Object.freeze(lineage)});
   }});
 }
 async function register({manifest,root,reviewRevision,reviewedAtUtcMs,keyId,signature}={}){
  require(typeof db.batch==='function','atomic-batch-required');
  const m=normalizeTerritoryManifest(manifest),now=await readServerUtcMs();
  require(positive(now),'trusted-server-clock-required');
  const row={revision:m.revision,root,basisDigest:m.basisDigest,reviewRevision,reviewedAtUtcMs,keyId,signature};
  await verify(row,m,now);
  const info=await first(`SELECT v.root,o.review_revision rev,o.machine_key_id keyId,o.machine_signature signature
   FROM xile_official_territory_version v LEFT JOIN xile_official_owner_territory_proof o USING(revision) WHERE v.revision=?`,m.revision);
  if(info){require(info.root===root&&info.rev===reviewRevision&&info.keyId===keyId&&info.signature===signature,'official-owner-territory-revision-conflict');return {ok:true,revision:m.revision,root,replayed:true};}
  const r=await db.batch([
   db.prepare('INSERT INTO xile_official_territory_version(revision,version_no,root,manifest_json) VALUES (?,?,?,?)').bind(m.revision,m.version,root,JSON.stringify(m)),
   db.prepare('INSERT INTO xile_official_owner_territory_proof VALUES(?,?,?,?,?,?,?)').bind(m.revision,ownerUid,m.basisDigest,reviewRevision,reviewedAtUtcMs,keyId,signature)
  ]);
  require(r?.length===2&&r.every(x=>x.success===true),'territory-proof-not-committed');
  return {ok:true,revision:m.revision,root,replayed:false};
 }
 return Object.freeze({read,register});
}
