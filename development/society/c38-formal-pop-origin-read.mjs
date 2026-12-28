// Generated private read-only origin RPC from exact reviewed sources.
const identity=(()=>{
// Private service-binding-only C38 source identity read. The old origin
// catalog is reused by dependency injection inside its existing private Worker;
// no old voter, political preference, ballot or live state is exposed.
const C38_CATALOG_MANIFEST='5c0037c5c05a28870e8263ede5f55529ed28695da7f8ecc482bdbcf2f24b054e';
const C38_CATALOG_ADAPTER='91b5dc6fdd390411ae9cd2ca7f3185714b103830d67f719a5c0b41ee2030367e';
const C38_ARCHIVE_SCOPE='nationwide-referendum-only',DOMAIN='formal-c38-population-allocation-v1',TARGET=25000000;
const hash=x=>typeof x==='string'&&/^[0-9a-f]{64}$/.test(x),pn=x=>typeof x==='string'&&/^PN[0-9]{9}$/.test(x);
const int=(x,min=0,max=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(x)&&x>=min&&x<=max;
const text=x=>typeof x==='string'&&x.length>0&&x.length<=160;
const OFFSET=8*3600000,DATE_LIMIT=8640000000000000;
function ageFromC38Birth(birthMs,worldMs){
 if(!int(worldMs,0,DATE_LIMIT-OFFSET)||!int(birthMs,-DATE_LIMIT+OFFSET,worldMs))return null;
 const birth=new Date(birthMs+OFFSET),now=new Date(worldMs+OFFSET);
 const n=now.getUTCFullYear()-birth.getUTCFullYear()-Number(now.getUTCMonth()<birth.getUTCMonth()||now.getUTCMonth()===birth.getUTCMonth()&&now.getUTCDate()<birth.getUTCDate());
 return int(n,0,160)?n:null;
}
function c38BirthDate(birthMs){
 if(!int(birthMs,-DATE_LIMIT+OFFSET,DATE_LIMIT-OFFSET))return null;
 const d=new Date(birthMs+OFFSET),y=d.getUTCFullYear();return y>=1&&y<=9999?String(y).padStart(4,'0')+'-'+String(d.getUTCMonth()+1).padStart(2,'0')+'-'+String(d.getUTCDate()).padStart(2,'0'):null;
}
const allowedScopeKeys=['domain','scope','manifestId','sourceArchiveManifest','sourceIdentityRoot','sourceCatalogManifest','sourceCutoffWorldMs'];
function validScope(s){
 return s&&Object.keys(s).length===allowedScopeKeys.length&&allowedScopeKeys.every(k=>Object.hasOwn(s,k))&&s.domain===DOMAIN&&s.scope==='identity-alias-only'&&[s.manifestId,s.sourceArchiveManifest,s.sourceIdentityRoot,s.sourceCatalogManifest].every(hash)&&s.sourceCatalogManifest===C38_CATALOG_MANIFEST&&int(s.sourceCutoffWorldMs,1767225600000,DATE_LIMIT-OFFSET);
}
function parseC38IdentitySourceScope(input){try{const s=typeof input==='string'?JSON.parse(input):input;return validScope(s)?Object.freeze({...s}):null}catch{return null}}
const wanted=(q,s)=>q&&Object.keys(q).length===6&&q.manifestId===s.manifestId&&q.sourceArchiveManifest===s.sourceArchiveManifest&&q.sourceIdentityRoot===s.sourceIdentityRoot&&q.sourceCatalogManifest===s.sourceCatalogManifest&&q.sourceCutoffWorldMs===s.sourceCutoffWorldMs&&
 ((Object.hasOwn(q,'ordinal')&&int(q.ordinal,1,TARGET))||(Object.hasOwn(q,'sourcePn')&&pn(q.sourcePn)));
function minimize(r,s,ordinal){
 const p=r?.profile,age=ageFromC38Birth(p?.birthMs,s.sourceCutoffWorldMs);
 if(r?.ordinal!==ordinal||r.worldMs!==s.sourceCutoffWorldMs||r.total!==TARGET||r.schema!=='c38-census-1'||!pn(r.uid)||p?.cid!==r.uid||
 !int(p.sourceIndex,0,37881355)||r.uid!=='PN'+String(p.sourceIndex+1).padStart(9,'0')||!int(p.householdIndex,0,37881355)||age===null||p.age!==age||p.adult!==(age>=18)||typeof p.aliveInBaseline!=='boolean'||!int(p.district,0,7)||!text(p.occupation)||!text(p.education))return null;
 return {ordinal:r.ordinal,uid:r.uid,worldMs:r.worldMs,total:r.total,schema:r.schema,profile:{cid:r.uid,sourceIndex:p.sourceIndex,householdIndex:p.householdIndex,
 birthMs:p.birthMs,age,adult:p.adult,aliveInBaseline:p.aliveInBaseline,occupation:p.occupation,education:p.education,district:p.district}};
}
// This service is enabled only by a separately approved private config.
// The formal consumer MUST independently validate an owner-signed new-domain
// allocation manifest and trusted archival receipt before making a request.
function createC38OriginIdentityRead({source,approvedScope}={}){
 const s=typeof approvedScope==='string'?(()=>{try{return JSON.parse(approvedScope)}catch{return null}})():approvedScope;
 if(!validScope(s)||source?.pins?.schema!=='c38-census-1'||source.pins.total!==TARGET||source.pins.sourceCount!==37881356||source.pins.manifestDigest!==s.sourceCatalogManifest||source.pins.adapterSha256!==C38_CATALOG_ADAPTER||source.pins.purpose!=='signed-fictional-census-baseline-only'||source.pins.officialVoting!==false||source.pins.liveState!==false||typeof source.read!=='function')return Object.freeze({async readIdentity(){return null},async fetch(){return new Response(null,{status:404})}});
 const pinned=Object.freeze({...s}),read=o=>minimize(source.read(o,pinned.sourceCutoffWorldMs),pinned,o);
 async function readIdentity(q){
  if(!wanted(q,pinned))return null;
  try{
   let row;
   if(q.ordinal!=null)row=read(q.ordinal);
   else{
    const target=Number(q.sourcePn.slice(2))-1;if(!int(target,0,37881355))return null;
    let lo=1,hi=TARGET;
    while(lo<=hi){const mid=(lo+hi)>>1,r=read(mid);if(!r)return null;if(r.profile.sourceIndex<target)lo=mid+1;else if(r.profile.sourceIndex>target)hi=mid-1;else{row=r;break}}
    if(row?.uid!==q.sourcePn)return null;
   }
   if(!row)return null;
   return {domain:DOMAIN,scope:'identity-alias-only',archiveScope:C38_ARCHIVE_SCOPE,manifestId:pinned.manifestId,sourceArchiveManifest:pinned.sourceArchiveManifest,sourceIdentityRoot:pinned.sourceIdentityRoot,sourceCatalogManifest:pinned.sourceCatalogManifest,sourceCutoffWorldMs:pinned.sourceCutoffWorldMs,row,authorizesVoting:false,authorizesAssets:false,authorizesEmployment:false,liveState:false};
  }catch{return null}
 }
 return Object.freeze({readIdentity,async fetch(){return new Response(null,{status:404})}});
}
// Server-side formal consumer adapter. It accepts only a private service
// binding with a minimal RPC method and exact signed-manifest scope. No
// external URL, no public fetch, no voter enrollment or political authority.
function createC38IdentitySourceClient(binding,verifiedScope){
 if(!binding?.readIdentity||!validScope(verifiedScope))return null;
 const s=Object.freeze({...verifiedScope});
 const get=async q=>{try{const r=await binding.readIdentity({manifestId:s.manifestId,sourceArchiveManifest:s.sourceArchiveManifest,sourceIdentityRoot:s.sourceIdentityRoot,sourceCatalogManifest:s.sourceCatalogManifest,sourceCutoffWorldMs:s.sourceCutoffWorldMs,...q});
  if(r?.domain!==DOMAIN||r.scope!==s.scope||r.archiveScope!==C38_ARCHIVE_SCOPE||r.manifestId!==s.manifestId||r.sourceArchiveManifest!==s.sourceArchiveManifest||r.sourceIdentityRoot!==s.sourceIdentityRoot||r.sourceCatalogManifest!==s.sourceCatalogManifest||r.sourceCutoffWorldMs!==s.sourceCutoffWorldMs||r.authorizesVoting!==false||r.authorizesAssets!==false||r.authorizesEmployment!==false||r.liveState!==false)return null;
  const row=minimize(r.row,s,r.row?.ordinal);return row&&(q.ordinal==null||row.ordinal===q.ordinal)&&(q.sourcePn==null||row.uid===q.sourcePn)?row:null;
 }catch{return null}};
 return Object.freeze({readSource:(ordinal,cutoff)=>cutoff===s.sourceCutoffWorldMs?get({ordinal}):null,resolveSourcePn:(sourcePn,cutoff)=>cutoff===s.sourceCutoffWorldMs?get({sourcePn}):null});
}

return {C38_CATALOG_MANIFEST,ageFromC38Birth,c38BirthDate,parseC38IdentitySourceScope,createC38OriginIdentityRead,createC38IdentitySourceClient};})();
const archive=(()=>{const {parseC38IdentitySourceScope,C38_CATALOG_MANIFEST}=identity;
// Private C38 archived aggregate receipt; reuse the existing named permanent
// archive verifier RPC, check live revocations and exact package hash. No
// elector rows, ballots, preferences or political writes are read/performed.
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
function createC38PrivateArchiveReceiptReader({electionDb,permanentArchive,approvedScope}={}){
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

return {createC38PrivateArchiveReceiptReader};})();
export const createC38OriginIdentityRead=identity.createC38OriginIdentityRead;
export const parseC38IdentitySourceScope=identity.parseC38IdentitySourceScope;
export const createC38PrivateArchiveReceiptReader=archive.createC38PrivateArchiveReceiptReader;
