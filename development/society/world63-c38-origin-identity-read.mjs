// Private service-binding-only C38 source identity read. The old origin
// catalog is reused by dependency injection inside its existing private Worker;
// no old voter, political preference, ballot or live state is exposed.
export const C38_CATALOG_MANIFEST='5c0037c5c05a28870e8263ede5f55529ed28695da7f8ecc482bdbcf2f24b054e';
const C38_CATALOG_ADAPTER='91b5dc6fdd390411ae9cd2ca7f3185714b103830d67f719a5c0b41ee2030367e';
const C38_ARCHIVE_SCOPE='nationwide-referendum-only',DOMAIN='formal-c38-population-allocation-v1',TARGET=25000000;
const hash=x=>typeof x==='string'&&/^[0-9a-f]{64}$/.test(x),pn=x=>typeof x==='string'&&/^PN[0-9]{9}$/.test(x);
const int=(x,min=0,max=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(x)&&x>=min&&x<=max;
const text=x=>typeof x==='string'&&x.length>0&&x.length<=160;
const OFFSET=8*3600000,DATE_LIMIT=8640000000000000;
export function ageFromC38Birth(birthMs,worldMs){
 if(!int(worldMs,0,DATE_LIMIT-OFFSET)||!int(birthMs,-DATE_LIMIT+OFFSET,worldMs))return null;
 const birth=new Date(birthMs+OFFSET),now=new Date(worldMs+OFFSET);
 const n=now.getUTCFullYear()-birth.getUTCFullYear()-Number(now.getUTCMonth()<birth.getUTCMonth()||now.getUTCMonth()===birth.getUTCMonth()&&now.getUTCDate()<birth.getUTCDate());
 return int(n,0,160)?n:null;
}
export function c38BirthDate(birthMs){
 if(!int(birthMs,-DATE_LIMIT+OFFSET,DATE_LIMIT-OFFSET))return null;
 const d=new Date(birthMs+OFFSET),y=d.getUTCFullYear();return y>=1&&y<=9999?String(y).padStart(4,'0')+'-'+String(d.getUTCMonth()+1).padStart(2,'0')+'-'+String(d.getUTCDate()).padStart(2,'0'):null;
}
const allowedScopeKeys=['domain','scope','manifestId','sourceArchiveManifest','sourceIdentityRoot','sourceCatalogManifest','sourceCutoffWorldMs'];
function validScope(s){
 return s&&Object.keys(s).length===allowedScopeKeys.length&&allowedScopeKeys.every(k=>Object.hasOwn(s,k))&&s.domain===DOMAIN&&s.scope==='identity-alias-only'&&[s.manifestId,s.sourceArchiveManifest,s.sourceIdentityRoot,s.sourceCatalogManifest].every(hash)&&s.sourceCatalogManifest===C38_CATALOG_MANIFEST&&int(s.sourceCutoffWorldMs,1767225600000,DATE_LIMIT-OFFSET);
}
export function parseC38IdentitySourceScope(input){try{const s=typeof input==='string'?JSON.parse(input):input;return validScope(s)?Object.freeze({...s}):null}catch{return null}}
const wanted=(q,s)=>q&&Object.keys(q).length===6&&q.manifestId===s.manifestId&&q.sourceArchiveManifest===s.sourceArchiveManifest&&q.sourceIdentityRoot===s.sourceIdentityRoot&&q.sourceCatalogManifest===s.sourceCatalogManifest&&q.sourceCutoffWorldMs===s.sourceCutoffWorldMs&&
 ((Object.hasOwn(q,'ordinal')&&int(q.ordinal,1,TARGET))||(Object.hasOwn(q,'sourcePn')&&pn(q.sourcePn)));
const wantedBatch=(q,s)=>q&&Object.keys(q).length===6&&q.manifestId===s.manifestId&&q.sourceArchiveManifest===s.sourceArchiveManifest&&q.sourceIdentityRoot===s.sourceIdentityRoot&&q.sourceCatalogManifest===s.sourceCatalogManifest&&q.sourceCutoffWorldMs===s.sourceCutoffWorldMs&&Array.isArray(q.ordinals)&&q.ordinals.length>=1&&q.ordinals.length<=512&&Array.from(q.ordinals).every(o=>int(o,1,TARGET))&&new Set(q.ordinals).size===q.ordinals.length;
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
export function createC38OriginIdentityRead({source,approvedScope}={}){
 const s=typeof approvedScope==='string'?(()=>{try{return JSON.parse(approvedScope)}catch{return null}})():approvedScope;
 if(!validScope(s)||source?.pins?.schema!=='c38-census-1'||source.pins.total!==TARGET||source.pins.sourceCount!==37881356||source.pins.manifestDigest!==s.sourceCatalogManifest||source.pins.adapterSha256!==C38_CATALOG_ADAPTER||source.pins.purpose!=='signed-fictional-census-baseline-only'||source.pins.officialVoting!==false||source.pins.liveState!==false||typeof source.read!=='function')return Object.freeze({async readIdentity(){return null},async readIdentityBatch(){return null},async fetch(){return new Response(null,{status:404})}});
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
 async function readIdentityBatch(q){
  if(!wantedBatch(q,pinned))return null;
  try{const rows=q.ordinals.map(read);if(rows.some(r=>!r))return null;
   return {domain:DOMAIN,scope:'identity-alias-only',archiveScope:C38_ARCHIVE_SCOPE,manifestId:pinned.manifestId,sourceArchiveManifest:pinned.sourceArchiveManifest,sourceIdentityRoot:pinned.sourceIdentityRoot,sourceCatalogManifest:pinned.sourceCatalogManifest,sourceCutoffWorldMs:pinned.sourceCutoffWorldMs,rows,authorizesVoting:false,authorizesAssets:false,authorizesEmployment:false,liveState:false};
  }catch{return null}
 }
 return Object.freeze({readIdentity,readIdentityBatch,async fetch(){return new Response(null,{status:404})}});
}
// Server-side formal consumer adapter. It accepts only a private service
// binding with a minimal RPC method and exact signed-manifest scope. No
// external URL, no public fetch, no voter enrollment or political authority.
export const validBatchArchiveReceipt=(a,s)=>a?.verified===true&&a.active===true&&a.permanent===true&&a.scope===C38_ARCHIVE_SCOPE&&a.namespace==='political-cid'&&a.population===TARGET&&a.registered===19176433&&a.manifest===s.sourceArchiveManifest&&a.identityRoot===s.sourceIdentityRoot&&a.catalogManifest===s.sourceCatalogManifest&&a.cutoffWorldMs===s.sourceCutoffWorldMs&&a.historicalOnly===true&&a.fence?.rule==='c38-adult-resident/2'&&a.fence.eventHighWater===0&&a.fence.birthHighWater===0&&Array.isArray(a.fence.districts)&&a.fence.districts.length===8&&a.fence.districts.every((d,i)=>d===i);
export function createC38IdentitySourceClient(binding,verifiedScope){
 if(!binding?.readIdentity||!validScope(verifiedScope))return null;
 const s=Object.freeze({...verifiedScope});
 const get=async q=>{try{const r=await binding.readIdentity({manifestId:s.manifestId,sourceArchiveManifest:s.sourceArchiveManifest,sourceIdentityRoot:s.sourceIdentityRoot,sourceCatalogManifest:s.sourceCatalogManifest,sourceCutoffWorldMs:s.sourceCutoffWorldMs,...q});
  if(r?.domain!==DOMAIN||r.scope!==s.scope||r.archiveScope!==C38_ARCHIVE_SCOPE||r.manifestId!==s.manifestId||r.sourceArchiveManifest!==s.sourceArchiveManifest||r.sourceIdentityRoot!==s.sourceIdentityRoot||r.sourceCatalogManifest!==s.sourceCatalogManifest||r.sourceCutoffWorldMs!==s.sourceCutoffWorldMs||r.authorizesVoting!==false||r.authorizesAssets!==false||r.authorizesEmployment!==false||r.liveState!==false)return null;
  const row=minimize(r.row,s,r.row?.ordinal);return row&&(q.ordinal==null||row.ordinal===q.ordinal)&&(q.sourcePn==null||row.uid===q.sourcePn)?row:null;
 }catch{return null}};
 const getBatch=async (ordinals,withReceipt=false)=>{try{
  const q={manifestId:s.manifestId,sourceArchiveManifest:s.sourceArchiveManifest,sourceIdentityRoot:s.sourceIdentityRoot,sourceCatalogManifest:s.sourceCatalogManifest,sourceCutoffWorldMs:s.sourceCutoffWorldMs,ordinals};
  if(!wantedBatch(q,s)||typeof (withReceipt?binding.readIdentityBatchVerified:binding.readIdentityBatch)!=='function')return null;
  const r=withReceipt?await binding.readIdentityBatchVerified(q):await binding.readIdentityBatch(q);
  if(withReceipt&&!validBatchArchiveReceipt(r?.archiveReceipt,s))return null;
  if(r?.domain!==DOMAIN||r.scope!==s.scope||r.archiveScope!==C38_ARCHIVE_SCOPE||r.manifestId!==s.manifestId||r.sourceArchiveManifest!==s.sourceArchiveManifest||r.sourceIdentityRoot!==s.sourceIdentityRoot||r.sourceCatalogManifest!==s.sourceCatalogManifest||r.sourceCutoffWorldMs!==s.sourceCutoffWorldMs||r.authorizesVoting!==false||r.authorizesAssets!==false||r.authorizesEmployment!==false||r.liveState!==false||!Array.isArray(r.rows)||r.rows.length!==ordinals.length)return null;
  const rows=r.rows.map((row,i)=>minimize(row,s,ordinals[i]));return rows.every(Boolean)?rows:null;
 }catch{return null}};
 const getGroups=async groups=>{try{
  const pins={manifestId:s.manifestId,sourceArchiveManifest:s.sourceArchiveManifest,sourceIdentityRoot:s.sourceIdentityRoot,sourceCatalogManifest:s.sourceCatalogManifest,sourceCutoffWorldMs:s.sourceCutoffWorldMs};
  if(!Array.isArray(groups)||groups.length<2||groups.length>3||Array.from(groups).some(ordinals=>!wantedBatch({...pins,ordinals},s))||new Set(groups.flat()).size!==groups.flat().length||typeof binding.readIdentityGroupsVerified!=='function')return null;
  const r=await binding.readIdentityGroupsVerified({...pins,mode:'owner-formal-group-v1',groups});
  if(r?.mode!=='owner-formal-group-v1'||Object.keys(pins).some(k=>r[k]!==pins[k])||r.authorizesVoting!==false||r.authorizesAssets!==false||r.authorizesEmployment!==false||r.liveState!==false||!validBatchArchiveReceipt(r.archiveReceipt,s)||!Array.isArray(r.groups)||r.groups.length!==groups.length)return null;
  const rows=r.groups.map((v,i)=>{
   if(v?.domain!==DOMAIN||v.scope!==s.scope||v.archiveScope!==C38_ARCHIVE_SCOPE||Object.keys(pins).some(k=>v[k]!==pins[k])||v.authorizesVoting!==false||v.authorizesAssets!==false||v.authorizesEmployment!==false||v.liveState!==false||!Array.isArray(v.rows)||v.rows.length!==groups[i].length)return null;
   const rs=v.rows.map((row,j)=>minimize(row,s,groups[i][j]));return rs.every(Boolean)?rs:null;
  });
  if(!rows.every(Boolean))return null;
  const timing={};for(const k of ['archiveMs','catalogMs','privateTotalMs']){const v=r.phaseTimings?.[k];if(Number.isSafeInteger(v)&&v>=0&&v<=120000)timing[k]=v}
  if(Object.keys(timing).length)Object.defineProperty(rows,'phaseTimings',{value:Object.freeze(timing),enumerable:false});
  return rows
 }catch{return null}};
 return Object.freeze({readSource:(ordinal,cutoff)=>cutoff===s.sourceCutoffWorldMs?get({ordinal}):null,resolveSourcePn:(sourcePn,cutoff)=>cutoff===s.sourceCutoffWorldMs?get({sourcePn}):null,readSourceBatch:(ordinals,cutoff)=>cutoff===s.sourceCutoffWorldMs?getBatch(ordinals):null,readVerifiedSourceBatch:(ordinals,cutoff)=>cutoff===s.sourceCutoffWorldMs?getBatch(ordinals,true):null,readVerifiedSourceGroups:(groups,cutoff)=>cutoff===s.sourceCutoffWorldMs?getGroups(groups):null});
}
