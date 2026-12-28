// Private C38 archived aggregate receipt; reuse the existing named permanent
// archive verifier RPC, check live revocations and exact package hash. No
// elector rows, ballots, preferences or political writes are read/performed.
import {parseC38IdentitySourceScope,C38_CATALOG_MANIFEST} from './world63-c38-origin-identity-read.mjs';
const H=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x),nat=x=>Number.isSafeInteger(x)&&x>=0;
const hex=x=>Array.from(new Uint8Array(x),b=>b.toString(16).padStart(2,'0')).join('');
const hash=async s=>hex(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s)));
const get=(db,sql,...a)=>db.prepare(sql).bind(...a).first();
const archiveSQL=`SELECT p.election_id sourceId,p.manifest,p.package_json,a.authority_pin,a.station_seal_root,a.source_signer_key_id,a.archive_key_id,a.source_evidence_version,
 s.part_count stationPartCount,json_extract(s.header_json,'$.scope') stationScope,json_extract(s.header_json,'$.sourceManifest') stationManifest,json_extract(s.header_json,'$.basisDigest') stationBasisDigest,
 z.manifest_digest, json_extract(z.manifest_json,'$.identityRoot') authorityIdentityRoot,json_extract(z.manifest_json,'$.worldMs') authorityWorldMs,json_extract(z.manifest_json,'$.population') authorityPopulation
 FROM xile_ref_national_packages p JOIN xile_ref_v3_permanent_roster_archive a ON a.source_manifest=p.manifest AND a.source_id=p.election_id
 JOIN xile_ref_npc_v2_authority z ON z.contest_id=p.election_id AND z.manifest_digest=a.authority_pin
 JOIN xile_ref_v3_source_station_epoch_seals s ON s.source_manifest=p.manifest AND s.source_id=p.election_id AND s.evidence_version=a.source_evidence_version AND s.signer_key_id=a.source_signer_key_id
 WHERE p.manifest=?
 AND NOT EXISTS(SELECT 1 FROM xile_ref_v3_permanent_roster_revocation r WHERE r.source_manifest=p.manifest)
 AND NOT EXISTS(SELECT 1 FROM xile_ref_publication_revoked r WHERE r.election_id=p.election_id)
 AND NOT EXISTS(SELECT 1 FROM xile_ref_npc_v2_authority_revoked r WHERE r.contest_id=p.election_id)
 AND NOT EXISTS(SELECT 1 FROM xile_ref_signer_revocation r WHERE r.key_id IN (a.source_signer_key_id,a.archive_key_id))`;
function sameScope(a,b){return a&&b&&Object.keys(a).length===Object.keys(b).length&&Object.keys(a).every(k=>Object.hasOwn(b,k)&&a[k]===b[k])}
function aggregatePackage(p,q,s){
 if(p?.format!=='xile-c38-approved-roll-package/1'||p.id!==q.sourceId||p.identityRoot!==s.sourceIdentityRoot||p.authorityPin!==q.authority_pin||q.manifest_digest!==q.authority_pin||
  q.stationPartCount!==500||q.stationScope!=='nationwide-referendum-only'||q.stationManifest!==s.sourceArchiveManifest||q.stationBasisDigest!==p.fence?.basisDigest||q.authorityIdentityRoot!==s.sourceIdentityRoot||q.authorityWorldMs!==s.sourceCutoffWorldMs||q.authorityPopulation!==25000000||
  p.fence?.censusManifest!==s.sourceCatalogManifest||p.fence.censusManifest!==C38_CATALOG_MANIFEST||p.fence.cutoffWorldMs!==s.sourceCutoffWorldMs||p.fence.population!==25000000||
  p.fence.rule!=='c38-adult-resident/2'||p.fence.eventHighWater!==0||p.fence.birthHighWater!==0||!Array.isArray(p.fence.districts)||p.fence.districts.length!==8||p.fence.districts.some((d,i)=>d!==i)||
  !Array.isArray(p.parts)||p.parts.length!==500)return null;
 let next=1,total=0,registered=0;
 for(const [i,r] of p.parts.entries()){if(r.part!==i||r.first!==next||r.count!==50000||!nat(r.registered)||r.registered>r.count||!H(r.rollRoot))return null;next+=r.count;total+=r.count;registered+=r.registered;}
 return total===25000000&&registered===19176433?{total,registered,fence:{rule:p.fence.rule,eventHighWater:0,birthHighWater:0,districts:[0,1,2,3,4,5,6,7]}}:null;
}
export function createC38PrivateArchiveReceiptReader({electionDb,permanentArchive,approvedScope}={}){
 const pinned=parseC38IdentitySourceScope(approvedScope);
 if(!pinned||!electionDb?.prepare||typeof permanentArchive?.readVerified!=='function')return async()=>null;
 return async function readArchiveReceipt(requestedScope){
  const s=parseC38IdentitySourceScope(requestedScope);if(!sameScope(s,pinned))return null;
  try{
   const q=await get(electionDb,archiveSQL,s.sourceArchiveManifest);if(!q||q.manifest!==s.sourceArchiveManifest||typeof q.package_json!=='string')return null;
   // Existing private archive verifier checks the historical Ed25519 archive
   // signature, permanent receipt, source validity/revocation and station
   // seal root. We do not use that key to sign a new population manifest.
   const old=await permanentArchive.readVerified(q.sourceId,s.sourceArchiveManifest);
   if(old?.verified!==true||old.validUntilUtcMs!==null||old.sourceId!==q.sourceId||old.manifest!==q.manifest||old.authorityPin!==q.authority_pin||
    old.stationSealRoot!==q.station_seal_root||old.sourceSignerKeyId!==q.source_signer_key_id||old.sourceEvidenceVersion!==q.source_evidence_version)return null;
   if(await hash(q.package_json)!==s.sourceArchiveManifest)return null;
   const agg=aggregatePackage(JSON.parse(q.package_json),q,s);if(!agg)return null;
   // Recheck live revocations and same immutable package after the private
   // RPC; no raw package or electorate rows leave the private service.
   const after=await get(electionDb,archiveSQL,s.sourceArchiveManifest);if(!after||after.package_json!==q.package_json||after.sourceId!==q.sourceId||after.manifest!==q.manifest||after.authority_pin!==q.authority_pin||after.station_seal_root!==q.station_seal_root||after.source_signer_key_id!==q.source_signer_key_id||after.archive_key_id!==q.archive_key_id)return null;
   return {verified:true,active:true,permanent:true,scope:'nationwide-referendum-only',namespace:'political-cid',population:agg.total,registered:agg.registered,manifest:s.sourceArchiveManifest,identityRoot:s.sourceIdentityRoot,catalogManifest:s.sourceCatalogManifest,cutoffWorldMs:s.sourceCutoffWorldMs,fence:agg.fence,historicalOnly:true};
  }catch{return null}
 }
}
