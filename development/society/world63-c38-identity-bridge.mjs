import {allocationResolver} from './world63-c38-compact-allocation.mjs';
// Narrow candidate. No public route, no production DDL, no asset/employment permission.
export const identityBridgeAuthority=Symbol('formal-c38-population-identity-only');
const DOMAIN='formal-c38-population-allocation-v1',H=/^[0-9a-f]{64}$/,CID=/^npc-cid-[0-9a-f]{64}$/,PN=/^PN[0-9]{9}$/,D=/^[A-Z0-9-]{3,40}$/;
const fit=(r,x)=>typeof x==='string'&&r.test(x),k=x=>typeof x==='string'&&x.length>0&&x.length<=160,xn=(x,a=1,b=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(x)&&x>=a&&x<=b;
const E=x=>new TextEncoder().encode(JSON.stringify(x)),raw=x=>Uint8Array.from(x.match(/../g),s=>parseInt(s,16)),hex=x=>Array.from(new Uint8Array(x),b=>b.toString(16).padStart(2,'0')).join('');
export async function bridgeHash(x){return hex(await crypto.subtle.digest('SHA-256',E(x)))}
const keys=['domain','scope','sourceArchiveManifest','sourceIdentityRoot','sourceCatalogManifest','sourceCutoffWorldMs','epochId','epochAt','rangePlanHash','allocationHash','population','admitted','geography','ownerKeyId','approvalId','issuedAt'];
const exact=(x,a)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===a.length&&a.every(k=>Object.hasOwn(x,k));
export function bridgeManifestBytes(m){
 if(!exact(m,keys)||m.domain!==DOMAIN||m.scope!=='identity-alias-only'||m.population!==25000000||m.admitted!==600000||
 ![m.sourceArchiveManifest,m.sourceIdentityRoot,m.sourceCatalogManifest,m.rangePlanHash,m.allocationHash].every(x=>fit(H,x))||![m.epochId,m.ownerKeyId,m.approvalId].every(k)||
 !xn(m.epochAt)||!xn(m.sourceCutoffWorldMs)||!xn(m.issuedAt)||m.geography!=='new-authorized-world63-assignment-not-historical-voting-geography')throw Error('manifest-invalid');
 return E([DOMAIN,...keys.map(x=>m[x])]);
}
const ownerValid=x=>x?.active===true&&x.domain===DOMAIN&&x.key?.type==='public'&&x.key.algorithm?.name==='Ed25519'&&x.key.usages.includes('verify');
const archiveValid=(a,m)=>a?.verified===true&&a.active===true&&a.permanent===true&&a.scope==='nationwide-referendum-only'&&a.namespace==='political-cid'&&a.population===m.population&&a.manifest===m.sourceArchiveManifest&&a.identityRoot===m.sourceIdentityRoot&&a.catalogManifest===m.sourceCatalogManifest&&a.cutoffWorldMs===m.sourceCutoffWorldMs;
export const sparseAliasSchema=`
CREATE TABLE world63_c38_alias_index(
 manifest_id TEXT NOT NULL, source_pn TEXT NOT NULL UNIQUE, source_ordinal INTEGER NOT NULL UNIQUE,
 formal_cid TEXT PRIMARY KEY, formal_ordinal INTEGER NOT NULL UNIQUE, generation INTEGER NOT NULL CHECK(generation=1),
 origin_district TEXT NOT NULL);
CREATE TRIGGER world63_c38_alias_index_no_update BEFORE UPDATE ON world63_c38_alias_index BEGIN SELECT RAISE(ABORT,'immutable alias'); END;
CREATE TRIGGER world63_c38_alias_index_no_delete BEFORE DELETE ON world63_c38_alias_index BEGIN SELECT RAISE(ABORT,'immutable alias'); END;
`;
const b=(db,s,...a)=>db.prepare(s).bind(...a);
export function createFormalC38IdentityBridge({allocation,districts,manifest,signature,readTrustedOwnerKey,readArchive,readCurrentRange,readRevocation,readSource,readSourceOrdinalByPn,readFormalAdmission,db,now=Date.now}={}){
 if(![readTrustedOwnerKey,readArchive,readCurrentRange,readRevocation,readSource,readFormalAdmission,now].every(f=>typeof f==='function')||!db?.prepare||(readSourceOrdinalByPn!==undefined&&typeof readSourceOrdinalByPn!=='function'))throw Error('unconfigured');
 const stableAllocation=JSON.parse(JSON.stringify(allocation)),stableDistricts=JSON.parse(JSON.stringify(districts)),stableManifest=JSON.parse(JSON.stringify(manifest));const allocationDigest=bridgeHash(stableAllocation),districtDigest=bridgeHash(stableDistricts);let map=null;
 async function permit(){
  try{const m=stableManifest,bytes=bridgeManifestBytes(m);if(!fit(/^[0-9a-f]{128}$/,signature)||m.issuedAt>now()||await allocationDigest!==m.allocationHash)return null;
   const owner=await readTrustedOwnerKey(m.ownerKeyId);if(!ownerValid(owner)||!await crypto.subtle.verify('Ed25519',owner.key,raw(signature),bytes))return null;
   const id=await bridgeHash([DOMAIN,'signed-manifest',...keys.map(x=>m[x])]);if(await readRevocation(id)!==false)return null;const archive=await readArchive(m.sourceArchiveManifest);if(!archiveValid(archive,m))return null;
   const live=await readCurrentRange();if(live?.verified!==true||live.epochId!==m.epochId||live.epochAt!==m.epochAt||live.planHash!==m.rangePlanHash||live.admitted!==600000||live.linkedOld!==0)return null;
   // This binds the exact supplied district ranges, not merely a matching claimed string.
   if(live.districtRangesHash!==await districtDigest)return null;
   if(!map)map=allocationResolver(stableAllocation,stableDistricts);return {m,id,map,archive};
  }catch{return null}
 }
 const projectSource=(r,m,ordinal)=>r?.ordinal===ordinal&&r?.profile?.cid===r.uid&&fit(PN,r.uid)&&r.uid==='PN'+String(r.profile.sourceIndex+1).padStart(9,'0')&&r.worldMs===m.sourceCutoffWorldMs;
 function sourceView(ctx,r){const a=ctx.archive?.fence,eligible=a?.rule==='c38-adult-resident/2'&&a.eventHighWater===0&&a.birthHighWater===0&&Array.isArray(a.districts)&&a.districts.length===8&&a.districts.every((d,i)=>d===i)&&typeof r.profile.adult==='boolean'&&typeof r.profile.aliveInBaseline==='boolean'?r.profile.adult&&r.profile.aliveInBaseline&&a.districts.includes(r.profile.district):null;return {sourceBirthMs:r.profile.birthMs,sourceAgeAtArchive:r.profile.age,sourceHouseholdReference:'c38:'+ctx.m.sourceCatalogManifest+':'+r.profile.householdIndex,sourceOccupationBaseline:r.profile.occupation,sourceEducationBaseline:r.profile.education,sourceLegacyDistrict:r.profile.district,sourceAdultAtArchive:typeof r.profile.adult==='boolean'?r.profile.adult:null,sourceAliveAtArchive:typeof r.profile.aliveInBaseline==='boolean'?r.profile.aliveInBaseline:null,sourceEligibilityAtArchive:eligible,sourceEligibilityBasis:eligible===null?null:'verified-zero-event-archive-frozen-adult-resident-rule-derived-not-ballot',sourceRegisteredVoter:null};}
 async function sourceByPn(ctx,pn){
  if(readSourceOrdinalByPn){const r=await readSourceOrdinalByPn({sourcePn:pn,archiveManifest:ctx.m.sourceArchiveManifest,identityRoot:ctx.m.sourceIdentityRoot,worldMs:ctx.m.sourceCutoffWorldMs});return r&&xn(r.ordinal,1,25000000)&&projectSource(r,ctx.m,r.ordinal)&&r.uid===pn?r:null}
  // Local trusted resolver fallback, bounded 25 reads. Remote RPC must supply
  // readSourceOrdinalByPn to avoid multiplying network requests.
  if(!fit(PN,pn))return null;const target=Number(pn.slice(2))-1;if(target<0||target>=37881356)return null;let lo=1,hi=25000000;
  while(lo<=hi){const i=(lo+hi)>>1,r=await readSource(i,ctx.m.sourceCutoffWorldMs);if(!projectSource(r,ctx.m,i))return null;if(r.profile.sourceIndex<target)lo=i+1;else if(r.profile.sourceIndex>target)hi=i-1;else return r.uid===pn?r:null}return null;
 }
 // This is only a current formal allocation check, NOT archive verification.
 // The dedicated private batch RPC must independently verify the archive before
 // deriving any rows; the consumer then validates its exact scoped receipt.
 async function readVerifiedBatchLocalSummary(authority){
  if(authority!==identityBridgeAuthority)return null;
  try{const m=stableManifest,bytes=bridgeManifestBytes(m);if(!fit(/^[0-9a-f]{128}$/,signature)||m.issuedAt>now()||await allocationDigest!==m.allocationHash)return null;
   const owner=await readTrustedOwnerKey(m.ownerKeyId);if(!ownerValid(owner)||!await crypto.subtle.verify('Ed25519',owner.key,raw(signature),bytes))return null;
   const id=await bridgeHash([DOMAIN,'signed-manifest',...keys.map(x=>m[x])]);
   const [revoked,live]=await Promise.all([readRevocation(id),readCurrentRange()]);
   if(revoked!==false||live?.verified!==true||live.epochId!==m.epochId||live.epochAt!==m.epochAt||live.planHash!==m.rangePlanHash||live.admitted!==600000||live.linkedOld!==0||live.districtRangesHash!==await districtDigest)return null;
   return {manifestId:id,epochId:m.epochId,epochAt:m.epochAt,rangePlanHash:m.rangePlanHash,allocationHash:m.allocationHash,sourceIdentityRoot:m.sourceIdentityRoot,localOnly:true,archiveVerified:false,aliasOnly:true,authorizesAssets:false,authorizesEmployment:false};
  }catch{return null}
 }
 async function readVerifiedManifestSummary(authority){
  if(authority!==identityBridgeAuthority)return null;const ctx=await permit();if(!ctx)return null;
  const historicalRegistered=xn(ctx.archive.registered,0,25000000)?ctx.archive.registered:null;
  return {manifestId:ctx.id,approvalId:ctx.m.approvalId,sourceArchiveManifest:ctx.m.sourceArchiveManifest,sourceIdentityRoot:ctx.m.sourceIdentityRoot,sourceCatalogManifest:ctx.m.sourceCatalogManifest,sourceCutoffWorldMs:ctx.m.sourceCutoffWorldMs,epochId:ctx.m.epochId,epochAt:ctx.m.epochAt,rangePlanHash:ctx.m.rangePlanHash,allocationHash:ctx.m.allocationHash,population:25000000,admitted:600000,historicalRegistered,registeredScope:historicalRegistered===null?null:'historical-verified-national-referendum-archive-only',currentRegistered:null,addedPopulation:0,aliasOnly:true,authorizesAssets:false,authorizesEmployment:false};
 }
 async function pair(ctx,o,sourceRow=null){
  const x=ctx.map.fromFormal(o);if(!x)return null;
  const f=await readFormalAdmission({epochId:ctx.m.epochId,epochAt:ctx.m.epochAt,ordinal:o});
  if(f?.formalRangeAdmitted!==true||f.epochId!==ctx.m.epochId||f.epochAt!==ctx.m.epochAt||f.ordinal!==o||!fit(CID,f.registeredCid)||f.registeredGeneration!==1||f.originDistrict!==x.originDistrict||
    (x.admitted?f.rangePlanHash!==ctx.m.rangePlanHash:(f.admissionSource!=='append-only-tranche-v1'||f.baseRangePlanHash!==ctx.m.rangePlanHash||f.registeredRangeAdmitted!==true||(!f.materializationOpen&&!f.materialized)))||!fit(D,f.originDistrict))return null;
  const r=sourceRow??await readSource(x.sourceOrdinal,ctx.m.sourceCutoffWorldMs);if(!projectSource(r,ctx.m,x.sourceOrdinal))return null;
  const existing=await b(db,'SELECT * FROM world63_c38_alias_index WHERE formal_cid=? OR source_pn=? OR formal_ordinal=? OR source_ordinal=?',f.registeredCid,r.uid,o,x.sourceOrdinal).all();
  if(existing.results.length>1)return null;const prior=existing.results[0];
  if(prior&&(prior.manifest_id!==ctx.id||prior.source_pn!==r.uid||prior.source_ordinal!==x.sourceOrdinal||prior.formal_cid!==f.registeredCid||prior.formal_ordinal!==o||prior.origin_district!==x.originDistrict||prior.generation!==1))return null;
  if(f.materialized!==false&&!prior)return null;
  return {manifestId:ctx.id,sourcePn:r.uid,sourceOrdinal:x.sourceOrdinal,formalCid:f.registeredCid,formalOrdinal:o,generation:1,originDistrict:x.originDistrict,...sourceView(ctx,r),admitted:true,geographyProvenance:ctx.m.geography,aliasOnly:true,materialized:f.materialized,...(x.admitted?{}:{materializationOpen:f.materializationOpen===true,admissionSource:'append-only-tranche-v1',rangeApprovalId:f.rangeApprovalId}),addedPopulation:0,authorizesAssets:false,authorizesEmployment:false,indexed:!!prior};
 }
 async function lookup(query,authority){
  if(authority!==identityBridgeAuthority||!query||Object.keys(query).length!==1)return null;
  try{const ctx=await permit();if(!ctx)return null;
   let ordinal,sourceRow=null;if(fit(PN,query.sourcePn)){sourceRow=await sourceByPn(ctx,query.sourcePn);if(!sourceRow)return null;ordinal=ctx.map.fromSource(sourceRow.ordinal)?.formalOrdinal}
   else if(xn(query.formalOrdinal,1,25000000))ordinal=query.formalOrdinal;
   else if(fit(CID,query.formalCid)){const ix=await b(db,'SELECT formal_ordinal FROM world63_c38_alias_index WHERE formal_cid=? AND manifest_id=?',query.formalCid,ctx.id).first();if(!ix)return {requiresFormalOrdinal:true,aliasOnly:true,addedPopulation:0};ordinal=ix.formal_ordinal}
   if(!ordinal)return null;const r=await pair(ctx,ordinal,sourceRow);if(!r||query.sourcePn&&r.sourcePn!==query.sourcePn||query.formalCid&&r.formalCid!==query.formalCid)return null;return r;
  }catch{return null}
 }
 async function lookupHistoricalAllocation(query,authority){
  if(authority!==identityBridgeAuthority||!query||Object.keys(query).length!==1)return null;
  try{const ctx=await permit();if(!ctx)return null;let x,sourceRow=null;
   if(fit(PN,query.sourcePn)){sourceRow=await sourceByPn(ctx,query.sourcePn);if(!sourceRow)return null;x=ctx.map.fromSource(sourceRow.ordinal)}
   else if(xn(query.formalOrdinal,1,25000000))x=ctx.map.fromFormal(query.formalOrdinal);else return null;
   if(!x)return null;const admitted=await pair(ctx,x.formalOrdinal,sourceRow);if(admitted)return admitted;if(x.admitted)return null;
   const r=sourceRow??await readSource(x.sourceOrdinal,ctx.m.sourceCutoffWorldMs);if(!projectSource(r,ctx.m,x.sourceOrdinal)||query.sourcePn&&r.uid!==query.sourcePn)return null;
   return {manifestId:ctx.id,sourcePn:r.uid,sourceOrdinal:x.sourceOrdinal,formalCid:null,formalOrdinal:x.formalOrdinal,generation:null,originDistrict:x.originDistrict,...sourceView(ctx,r),admitted:false,geographyProvenance:ctx.m.geography,aliasOnly:true,materialized:false,addedPopulation:0,authorizesAssets:false,authorizesEmployment:false,indexed:false};
  }catch{return null}
 }
 async function ensureSparseIndex({formalOrdinal,formalCid}={},authority,recoveryFence){
  if(authority!==identityBridgeAuthority||!fit(CID,formalCid)||!xn(formalOrdinal,1,25000000))return {ok:false,writes:0};
  try{const ctx=await permit();if(!ctx)return {ok:false,writes:0};const p=await pair(ctx,formalOrdinal);if(!p||p.formalCid!==formalCid)return {ok:false,writes:0};if(p.admissionSource==='append-only-tranche-v1'&&!p.materializationOpen&&!p.indexed)return {ok:false,writes:0};
   // Only an internal encounter owner may supply a fresh authoritative fence.
   // Keep the verified signed pair, but do not write across stale world heads.
   if(typeof recoveryFence==='function'){
    const f=await recoveryFence(p);if(!f||!xn(f.worldVersion)||!xn(f.processedMs,0))return {ok:false,writes:0,code:'recovery-fence-required'};
    if(p.indexed)return {ok:true,replay:true,writes:0,historical:p};
    try{await b(db,`INSERT INTO world63_c38_alias_index SELECT ?,?,?,?,?,?,? WHERE EXISTS(SELECT 1 FROM society_world w WHERE singleton=1 AND version=? AND json_extract(body,'$.now')=? AND json_extract(body,'$.format')=2) AND EXISTS(SELECT 1 FROM world63_c38_allocation_manifest m WHERE m.manifest_id=? AND m.epoch_id=? AND m.epoch_at=? AND NOT EXISTS(SELECT 1 FROM world63_c38_allocation_revocations r WHERE r.manifest_id=m.manifest_id))`,p.manifestId,p.sourcePn,p.sourceOrdinal,p.formalCid,p.formalOrdinal,1,p.originDistrict,f.worldVersion,f.processedMs,p.manifestId,ctx.m.epochId,ctx.m.epochAt).run()}catch{}
    const exact=await b(db,'SELECT 1 ok FROM world63_c38_alias_index WHERE manifest_id=? AND source_pn=? AND source_ordinal=? AND formal_cid=? AND formal_ordinal=? AND generation=1 AND origin_district=?',p.manifestId,p.sourcePn,p.sourceOrdinal,p.formalCid,p.formalOrdinal,p.originDistrict).first();
    return exact?.ok===1?{ok:true,historical:p,writes:null}:{ok:false,writes:0,code:'recovery-alias-CAS'};
   }
   if(p.indexed)return {ok:true,replay:true,writes:0};
   try{await b(db,'INSERT INTO world63_c38_alias_index VALUES(?,?,?,?,?,?,?)',p.manifestId,p.sourcePn,p.sourceOrdinal,p.formalCid,p.formalOrdinal,1,p.originDistrict).run()}catch{
    const q=await pair(ctx,formalOrdinal);return q?.indexed&&q.formalCid===formalCid?{ok:true,replay:true,writes:0}:{ok:false,writes:0}}
   const q=await pair(ctx,formalOrdinal);return q?.indexed?{ok:true,writes:1,addedPopulation:0}:{ok:false,writes:null,commitUnknown:true};
  }catch{return {ok:false,writes:0}}
 }
 return Object.freeze({lookup,lookupHistoricalAllocation,readVerifiedManifestSummary,readVerifiedBatchLocalSummary,ensureSparseIndex});
}
