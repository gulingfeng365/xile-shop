// Deterministic approved-source runtime factory. Keep existing formal POP CID and range runtime authoritative.
export function createFormalC38PopulationRuntime(baselineImports,formalPopulationImports,{readClock}={}){
if(typeof baselineImports?.populationIndexInfo!=='function'||typeof formalPopulationImports?.readGeneratedAdmission!=='function')throw Error('verified formal dependencies unavailable');
const allocation=(()=>{
// Compact proposed allocation. Never infer an existing same-person relation from ordinal equality.
// Old C38 origin resolver must be privately authenticated against signed archive and identityRoot.
const P=25000000,n=(x,a=1,b=P)=>Number.isSafeInteger(x)&&x>=a&&x<=b;
const size=r=>r[1]-r[0]+1;
const sum=r=>r.reduce((a,x)=>a+size(x),0);
const merged=rows=>{let out=[];for(const [a,b]of [...rows].sort((x,y)=>x[0]-y[0])){if(!n(a)||!n(b,a))throw Error('bad interval');const t=out.at(-1);if(t&&t[1]+1>=a){if(t[1]>=a)throw Error('overlap');t[1]=b}else out.push([a,b]);}return out};
function minus(ranges,first,last){let out=[],remaining=last-first+1;for(const [a,b]of ranges){if(b<first||a>last)out.push([a,b]);else{remaining-=Math.min(last,b)-Math.max(first,a)+1;if(a<first)out.push([a,first-1]);if(b>last)out.push([last+1,b]);}}if(remaining)throw Error('range not owned');return out}
function complement(a,b,ranges){let out=[],cursor=a;for(const [x,y]of ranges){if(x<cursor||y<x||y>b)throw Error('invalid existing range');if(x>cursor)out.push([cursor,x-1]);cursor=y+1;}if(cursor<=b)out.push([cursor,b]);return out}
const find=(ranges,ordinal)=>{let lo=0,hi=ranges.length-1;while(lo<=hi){let mid=(lo+hi)>>1,r=ranges[mid];if(ordinal<r[0])hi=mid-1;else if(ordinal>r[1])lo=mid+1;else return mid;}return -1};
const prefix=r=>{let n=0;return r.map(x=>{let p=n;n+=size(x);return p})};
const rank=(r,p,x)=>{let i=find(r,x);return i<0?null:p[i]+x-r[i][0]};
const select=(r,p,x)=>{if(!Number.isSafeInteger(x)||x<0)return null;let lo=0,hi=p.length-1;while(lo<=hi){let m=(lo+hi)>>1;if(x<p[m])hi=m-1;else if(x>=p[m]+size(r[m]))lo=m+1;else return r[m][0]+x-p[m]}return null};
function buildC38Allocation({districts,readHousehold}={}){
 if(!Array.isArray(districts)||districts.length!==296||typeof readHousehold!=='function')throw Error('real frozen districts and source household resolver required');
 let groups=[],cursor=1,formalCursor=1,totalAdmitted=0;
 for(const d of districts){if(d.ordinalFirst!==formalCursor||!n(d.ordinalLast,d.ordinalFirst)||typeof d.originDistrict!=='string')throw Error('unfrozen district order');
  const ranges=merged(d.ranges),other=complement(d.ordinalFirst,d.ordinalLast,ranges);let count=sum(ranges);totalAdmitted+=count;
  for(const [admitted,target]of [[true,ranges],[false,other]]){let length=sum(target);if(!length)continue;groups.push({originDistrict:d.originDistrict,admitted,formalRanges:target,sourceRanges:[[cursor,cursor+length-1]],nominalFirst:cursor,nominalLast:cursor+length-1});cursor+=length;}
  formalCursor=d.ordinalLast+1;
 }
 if(cursor!==P+1||formalCursor!==P+1||totalAdmitted!==600000)throw Error('population or approved range mismatch');
 const cache=new Map(),hh=i=>{if(i<1||i>P)return null;if(!cache.has(i)){const v=readHousehold(i);if(!Number.isSafeInteger(v)||v<0)throw Error('unverified source household');cache.set(i,v)}return cache.get(i)};
 let swaps=0,boundarySplits=0;
 for(let i=0;i<groups.length-1;i++){
  const left=groups[i],right=groups[i+1],b=left.nominalLast,h=hh(b);
  if(h!==hh(b+1))continue;
  boundarySplits++;
  let end=b+1;while(end<P&&hh(end+1)===h)end++;
  const amount=end-b;if(amount>3||end>=right.nominalLast)throw Error('source household or tiny quota unsupported');
  const singles=[];for(let p=b-1;p>=Math.max(left.nominalFirst+5,b-500)&&singles.length<amount;p--){const x=hh(p);if(x!==h&&hh(p-1)!==x&&hh(p+1)!==x&&find(left.sourceRanges,p)>=0)singles.push(p)}
  if(singles.length!==amount)throw Error('incomplete whole-family boundary correction');
  right.sourceRanges=minus(right.sourceRanges,b+1,end);
  for(const p of singles){left.sourceRanges=minus(left.sourceRanges,p,p);right.sourceRanges=merged([...right.sourceRanges,[p,p]])}
  left.sourceRanges=merged([...left.sourceRanges,[b+1,end]]);swaps+=amount;
 }
 let all=[];for(const g of groups){if(sum(g.sourceRanges)!==sum(g.formalRanges))throw Error('cohort size mismatch');for(const r of g.sourceRanges)all.push([...r,g.originDistrict,g.admitted]);delete g.nominalFirst;delete g.nominalLast}
 all.sort((a,b)=>a[0]-b[0]);let at=1;for(const [a,b,d,m]of all){if(a!==at)throw Error('source coverage gap/overlap');if(a>1&&hh(a-1)===hh(a))throw Error('source family split');at=b+1;}
 if(at!==P+1)throw Error('source coverage incomplete');
 return {format:'c38-world63-approved-allocation-v1',population:P,admitted:600000,boundarySplitsCorrected:boundarySplits,swaps,groups:groups.map(({originDistrict,admitted,sourceRanges})=>({originDistrict,admitted,sourceRanges}))};
}
function allocationResolver(plan,districts){
 if(plan?.format!=='c38-world63-approved-allocation-v1'||plan.population!==P||plan.admitted!==600000||!Array.isArray(plan.groups))throw Error('invalid proposal');
 const by=new Map(districts.map(d=>[d.originDistrict,d])),groups=[],sourceRows=[],formalRows=[];
 for(const g of plan.groups){const d=by.get(g.originDistrict);if(!d)throw Error('unknown district');const ranges=merged(d.ranges),target=g.admitted?ranges:complement(d.ordinalFirst,d.ordinalLast,ranges),source=merged(g.sourceRanges);if(sum(target)!==sum(source))throw Error('allocation-count');const q={...g,source,target,sourcePrefix:prefix(source),targetPrefix:prefix(target)};groups.push(q);for(const x of source)sourceRows.push([x[0],x[1],q]);}
 sourceRows.sort((a,b)=>a[0]-b[0]);let at=1,total=0;for(const x of sourceRows){if(x[0]!==at)throw Error('source coverage');at=x[1]+1;if(x[2].admitted)total+=size(x)}if(at!==P+1||total!==600000)throw Error('source count');
 const districtRows=[...districts].map(x=>[x.ordinalFirst,x.ordinalLast,x]);const gmap=new Map(groups.map(g=>[g.originDistrict+':'+g.admitted,g]));if(gmap.size!==groups.length)throw Error('duplicate group');
 return {fromSource(o){let i=find(sourceRows,o);if(i<0)return null;const g=sourceRows[i][2],r=rank(g.source,g.sourcePrefix,o),formalOrdinal=select(g.target,g.targetPrefix,r);return {sourceOrdinal:o,formalOrdinal,originDistrict:g.originDistrict,admitted:g.admitted}},
 fromFormal(o){let i=find(districtRows,o);if(i<0)return null;const d=districtRows[i][2],a=find(d.ranges,o)>=0,g=gmap.get(d.originDistrict+':'+a);if(!g)return null;const r=rank(g.target,g.targetPrefix,o),sourceOrdinal=select(g.source,g.sourcePrefix,r);return {sourceOrdinal,formalOrdinal:o,originDistrict:g.originDistrict,admitted:a}}}
}
function findC38OrdinalByPn(pn,read,worldMs){
 if(!/^PN[0-9]{9}$/.test(pn)||typeof read!=='function')return null;const target=Number(pn.slice(2))-1;if(target<0||target>=37881356)return null;
 let lo=1,hi=P,steps=0;while(lo<=hi){let i=(lo+hi)>>1,row=read(i,worldMs);steps++;if(row.ordinal!==i||row.uid!==row.profile.cid||row.profile.cid!=='PN'+String(row.profile.sourceIndex+1).padStart(9,'0'))throw Error('source identity mismatch');if(row.profile.sourceIndex<target)lo=i+1;else if(row.profile.sourceIndex>target)hi=i-1;else return {ordinal:i,steps};}return null;
}

return {buildC38Allocation,allocationResolver,findC38OrdinalByPn};})();
const identityBridge=(()=>{const {allocationResolver,findC38OrdinalByPn}=allocation;
// Narrow candidate. No public route, no production DDL, no asset/employment permission.
const identityBridgeAuthority=Symbol('formal-c38-population-identity-only');
const DOMAIN='formal-c38-population-allocation-v1',H=/^[0-9a-f]{64}$/,CID=/^npc-cid-[0-9a-f]{64}$/,PN=/^PN[0-9]{9}$/,D=/^[A-Z0-9-]{3,40}$/;
const fit=(r,x)=>typeof x==='string'&&r.test(x),k=x=>typeof x==='string'&&x.length>0&&x.length<=160,xn=(x,a=1,b=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(x)&&x>=a&&x<=b;
const E=x=>new TextEncoder().encode(JSON.stringify(x)),raw=x=>Uint8Array.from(x.match(/../g),s=>parseInt(s,16)),hex=x=>Array.from(new Uint8Array(x),b=>b.toString(16).padStart(2,'0')).join('');
async function bridgeHash(x){return hex(await crypto.subtle.digest('SHA-256',E(x)))}
const keys=['domain','scope','sourceArchiveManifest','sourceIdentityRoot','sourceCatalogManifest','sourceCutoffWorldMs','epochId','epochAt','rangePlanHash','allocationHash','population','admitted','geography','ownerKeyId','approvalId','issuedAt'];
const exact=(x,a)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===a.length&&a.every(k=>Object.hasOwn(x,k));
function bridgeManifestBytes(m){
 if(!exact(m,keys)||m.domain!==DOMAIN||m.scope!=='identity-alias-only'||m.population!==25000000||m.admitted!==600000||
 ![m.sourceArchiveManifest,m.sourceIdentityRoot,m.sourceCatalogManifest,m.rangePlanHash,m.allocationHash].every(x=>fit(H,x))||![m.epochId,m.ownerKeyId,m.approvalId].every(k)||
 !xn(m.epochAt)||!xn(m.sourceCutoffWorldMs)||!xn(m.issuedAt)||m.geography!=='new-authorized-world63-assignment-not-historical-voting-geography')throw Error('manifest-invalid');
 return E([DOMAIN,...keys.map(x=>m[x])]);
}
const ownerValid=x=>x?.active===true&&x.domain===DOMAIN&&x.key?.type==='public'&&x.key.algorithm?.name==='Ed25519'&&x.key.usages.includes('verify');
const archiveValid=(a,m)=>a?.verified===true&&a.active===true&&a.permanent===true&&a.scope==='nationwide-referendum-only'&&a.namespace==='political-cid'&&a.population===m.population&&a.manifest===m.sourceArchiveManifest&&a.identityRoot===m.sourceIdentityRoot&&a.catalogManifest===m.sourceCatalogManifest&&a.cutoffWorldMs===m.sourceCutoffWorldMs;
const sparseAliasSchema=`
CREATE TABLE world63_c38_alias_index(
 manifest_id TEXT NOT NULL, source_pn TEXT NOT NULL UNIQUE, source_ordinal INTEGER NOT NULL UNIQUE,
 formal_cid TEXT PRIMARY KEY, formal_ordinal INTEGER NOT NULL UNIQUE, generation INTEGER NOT NULL CHECK(generation=1),
 origin_district TEXT NOT NULL);
CREATE TRIGGER world63_c38_alias_index_no_update BEFORE UPDATE ON world63_c38_alias_index BEGIN SELECT RAISE(ABORT,'immutable alias'); END;
CREATE TRIGGER world63_c38_alias_index_no_delete BEFORE DELETE ON world63_c38_alias_index BEGIN SELECT RAISE(ABORT,'immutable alias'); END;
`;
const b=(db,s,...a)=>db.prepare(s).bind(...a);
function createFormalC38IdentityBridge({allocation,districts,manifest,signature,readTrustedOwnerKey,readArchive,readCurrentRange,readRevocation,readSource,readSourceOrdinalByPn,readFormalAdmission,db,now=Date.now}={}){
 if(![readTrustedOwnerKey,readArchive,readCurrentRange,readRevocation,readSource,readFormalAdmission,now].every(f=>typeof f==='function')||!db?.prepare||(readSourceOrdinalByPn!==undefined&&typeof readSourceOrdinalByPn!=='function'))throw Error('unconfigured');
 const stableAllocation=JSON.parse(JSON.stringify(allocation)),stableDistricts=JSON.parse(JSON.stringify(districts)),stableManifest=JSON.parse(JSON.stringify(manifest));const allocationDigest=bridgeHash(stableAllocation),districtDigest=bridgeHash(stableDistricts);let map=null;
 // Keep the pre-archive live revocation check and the exact signed archive
 // proof. Group-only callers may defer the post-archive current-range check
 // to the same atomic D1 snapshot as final lane collision/member checks.
 async function permitArchive(){
  try{const m=stableManifest,bytes=bridgeManifestBytes(m);if(!fit(/^[0-9a-f]{128}$/,signature)||m.issuedAt>now()||await allocationDigest!==m.allocationHash)return null;
   const owner=await readTrustedOwnerKey(m.ownerKeyId);if(!ownerValid(owner)||!await crypto.subtle.verify('Ed25519',owner.key,raw(signature),bytes))return null;
   const id=await bridgeHash([DOMAIN,'signed-manifest',...keys.map(x=>m[x])]);if(await readRevocation(id)!==false)return null;const archive=await readArchive(m.sourceArchiveManifest);if(!archiveValid(archive,m))return null;
   return {m,id,archive};
  }catch{return null}
 }
 async function permit(){
  try{const ctx=await permitArchive();if(!ctx)return null;const {m}=ctx,live=await readCurrentRange();if(live?.verified!==true||live.epochId!==m.epochId||live.epochAt!==m.epochAt||live.planHash!==m.rangePlanHash||live.admitted!==600000||live.linkedOld!==0)return null;
   // This binds the exact supplied district ranges, not merely a matching claimed string.
   if(live.districtRangesHash!==await districtDigest)return null;
   if(!map)map=allocationResolver(stableAllocation,stableDistricts);return {...ctx,map};
  }catch{return null}
 }
 // This intentionally incomplete object cannot be used as a manifest
 // summary or a batch receipt. Its only consumer must validate the exact
 // post-archive live head in the group checkpoint before returning any rows.
 async function readVerifiedBatchFinalArchiveOnly(authority){
  if(authority!==identityBridgeAuthority)return null;
  try{const ctx=await permitArchive();if(!ctx)return null;const {m,id}=ctx;
   return Object.freeze({manifestId:id,epochId:m.epochId,epochAt:m.epochAt,rangePlanHash:m.rangePlanHash,allocationHash:m.allocationHash,sourceIdentityRoot:m.sourceIdentityRoot,districtRangesHash:await districtDigest,archiveVerified:true,localHeadVerified:false,aliasOnly:true,authorizesAssets:false,authorizesEmployment:false});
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
 // Immutable signature and geometry only. Never source authorization:
 // the per-group caller must verify live revocation and the full current
 // range head atomically with initial scopes before private source access.
 async function readVerifiedBatchInitialPinOnly(authority){
  if(authority!==identityBridgeAuthority)return null;
  try{const m=stableManifest,bytes=bridgeManifestBytes(m);if(!fit(/^[0-9a-f]{128}$/,signature)||m.issuedAt>now()||await allocationDigest!==m.allocationHash)return null;
   const owner=await readTrustedOwnerKey(m.ownerKeyId);if(!ownerValid(owner)||!await crypto.subtle.verify('Ed25519',owner.key,raw(signature),bytes))return null;
   const id=await bridgeHash([DOMAIN,'signed-manifest',...keys.map(x=>m[x])]);
   return Object.freeze({manifestId:id,epochId:m.epochId,epochAt:m.epochAt,rangePlanHash:m.rangePlanHash,allocationHash:m.allocationHash,sourceIdentityRoot:m.sourceIdentityRoot,districtRangesHash:await districtDigest,localOnly:true,archiveVerified:false,localHeadVerified:false,aliasOnly:true,authorizesAssets:false,authorizesEmployment:false});
  }catch{return null}
 }
 async function readVerifiedBatchLocalSummary(authority){
  try{const v=await readVerifiedBatchInitialPinOnly(authority);if(!v)return null;const m=stableManifest;
   const [revoked,live]=await Promise.all([readRevocation(v.manifestId),readCurrentRange()]);
   if(revoked!==false||live?.verified!==true||live.epochId!==m.epochId||live.epochAt!==m.epochAt||live.planHash!==m.rangePlanHash||live.admitted!==600000||live.linkedOld!==0||live.districtRangesHash!==v.districtRangesHash)return null;
   // Retain the exact existing single-lane contract.
   const {districtRangesHash,localHeadVerified,...result}=v;return result;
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
 return Object.freeze({lookup,lookupHistoricalAllocation,readVerifiedManifestSummary,readVerifiedBatchLocalSummary,readVerifiedBatchInitialPinOnly,readVerifiedBatchFinalArchiveOnly,ensureSparseIndex});
}

return {identityBridgeAuthority,bridgeHash,bridgeManifestBytes,sparseAliasSchema,createFormalC38IdentityBridge};})();
const originRead=(()=>{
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
function createC38OriginIdentityRead({source,approvedScope}={}){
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
const validBatchArchiveReceipt=(a,s)=>a?.verified===true&&a.active===true&&a.permanent===true&&a.scope===C38_ARCHIVE_SCOPE&&a.namespace==='political-cid'&&a.population===TARGET&&a.registered===19176433&&a.manifest===s.sourceArchiveManifest&&a.identityRoot===s.sourceIdentityRoot&&a.catalogManifest===s.sourceCatalogManifest&&a.cutoffWorldMs===s.sourceCutoffWorldMs&&a.historicalOnly===true&&a.fence?.rule==='c38-adult-resident/2'&&a.fence.eventHighWater===0&&a.fence.birthHighWater===0&&Array.isArray(a.fence.districts)&&a.fence.districts.length===8&&a.fence.districts.every((d,i)=>d===i);
function createC38IdentitySourceClient(binding,verifiedScope){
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

return {C38_CATALOG_MANIFEST,ageFromC38Birth,c38BirthDate,parseC38IdentitySourceScope,createC38OriginIdentityRead,createC38IdentitySourceClient};})();
const verifiedBatch=(()=>{const {resolveGeneratedPopulation,populationIndexInfo}=baselineImports;const {generatedFormalCidProposal,readFormalPopMember,formalPopDurableAuthority}=formalPopulationImports;const {ageFromC38Birth}=originRead;
// Internal read-only formal population batch. No HTTP entry and no proof issuance.
// Only the existing signed C38 allocation owner may supply the verified context.
// A batch is one district, at most 512 consecutive ordinals; any inconsistency
// fails the whole slice. Never convert historical birth/identity into real duty.
const formalPopIdentityBatchAuthority=Symbol('private verified C38 formal batch reader');
const nat=n=>Number.isSafeInteger(n)&&n>=0,H=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x),S=x=>typeof x==='string'&&x.length>0&&x.length<=160;
const districts=new Map(populationIndexInfo().districts.map(d=>[d.district,d])),fail=code=>({ok:false,code,writes:0,actualEmploymentAdded:0});
const epochSQL=`SELECT request_id,world_ms FROM society_receipts WHERE actor='' AND command='initial-national-world' AND delta=0 AND ((request_id='national-initial-world.formal.v1' AND version=1) OR (request_id='national-initial-world.formal.v2' AND version=2)) ORDER BY version DESC LIMIT 1`;
const batchScopeSQL=`SELECT w.version,json_extract(w.body,'$.now') processed_ms,e.request_id epoch_id,e.world_ms epoch_at,
 p.plan_hash,p.generated_count,p.linked_old_count,p.world_version,m.manifest_id,m.allocation_hash,m.district_ranges_hash,
 json_extract(m.manifest_json,'$.sourceIdentityRoot') identity_root,
 t.tranche_id,t.bitmap_root,t.selected_count,t.total_admitted,v.activation_id,v.approval_id,
 s.origin_district,s.ordinal_first,s.ordinal_last,s.selected_count shard_selected,
 hex(substr(s.bitmap_blob,CAST((?4-s.ordinal_first)/8 AS INTEGER)+1,CAST((?5-s.ordinal_first)/8 AS INTEGER)-CAST((?4-s.ordinal_first)/8 AS INTEGER)+1)) selected_bytes
 FROM society_world w CROSS JOIN (${epochSQL}) e
 JOIN society_pop_generated_policy p ON p.epoch_id=e.request_id AND p.epoch_at=e.world_ms
 JOIN world63_c38_allocation_manifest m ON m.epoch_id=p.epoch_id AND m.epoch_at=p.epoch_at AND m.range_plan_hash=p.plan_hash
 JOIN society_pop_append_tranche_scope t ON t.c38_manifest_id=m.manifest_id AND t.old_allocation_hash=m.allocation_hash AND t.old_range_hash=m.district_ranges_hash AND t.old_range_plan_hash=p.plan_hash AND t.epoch_id=p.epoch_id AND t.epoch_at=p.epoch_at
 JOIN society_pop_append_tranche_activations v ON v.tranche_id=t.tranche_id AND v.epoch_id=e.request_id AND v.epoch_at=e.world_ms
 JOIN society_pop_append_tranche_approvals ap ON ap.approval_id=v.approval_id AND ap.tranche_id=t.tranche_id AND ap.expected_world_version=v.world_version
 JOIN society_pop_append_tranche_shards s ON s.tranche_id=t.tranche_id
 WHERE w.singleton=1 AND json_extract(w.body,'$.format')=2 AND e.request_id=?1 AND e.world_ms=?2 AND s.origin_district=?3
 AND ?4>=s.ordinal_first AND ?5<=s.ordinal_last AND w.version>=?6 AND w.version>=p.world_version AND w.version>=v.world_version AND t.scope_kind='all-complement' AND t.selected_count=24400000 AND t.total_admitted=25000000
 AND NOT EXISTS(SELECT 1 FROM world63_c38_allocation_revocations z WHERE z.manifest_id=m.manifest_id)
 AND NOT EXISTS(SELECT 1 FROM society_pop_append_tranche_revocations z WHERE z.approval_id=v.approval_id OR z.tranche_id=t.tranche_id)`;
const batchCollisionSQL=`WITH i AS (SELECT json_extract(value,'$.ordinal') ordinal,json_extract(value,'$.cid') cid,json_extract(value,'$.populationRef') population_ref,json_extract(value,'$.sourcePn') source_pn,json_extract(value,'$.sourceOrdinal') source_ordinal FROM json_each(?1))
 SELECT i.ordinal,EXISTS(SELECT 1 FROM society_pop_members m WHERE m.epoch_id=?2 AND m.epoch_at=?3 AND m.ordinal=i.ordinal) stored,EXISTS(SELECT 1 FROM world63_c38_alias_index a WHERE a.manifest_id=?4 AND a.formal_cid=i.cid AND a.formal_ordinal=i.ordinal AND a.source_pn=i.source_pn AND a.source_ordinal=i.source_ordinal AND a.generation=1 AND a.origin_district=?5) AS alias_indexed,
 (SELECT m.revision FROM society_pop_members m WHERE m.epoch_id=?2 AND m.epoch_at=?3 AND m.ordinal=i.ordinal) member_revision,
 (SELECT m.state_hash FROM society_pop_members m WHERE m.epoch_id=?2 AND m.epoch_at=?3 AND m.ordinal=i.ordinal) member_state_hash,
 (SELECT m.current_json FROM society_pop_members m WHERE m.epoch_id=?2 AND m.epoch_at=?3 AND m.ordinal=i.ordinal) member_current_json,
 (SELECT m.last_request FROM society_pop_members m WHERE m.epoch_id=?2 AND m.epoch_at=?3 AND m.ordinal=i.ordinal) member_last_request,
 (SELECT m.last_world_ms FROM society_pop_members m WHERE m.epoch_id=?2 AND m.epoch_at=?3 AND m.ordinal=i.ordinal) member_last_world_ms,
 (SELECT e.next_state_hash FROM society_pop_members m JOIN society_pop_events e ON e.epoch_id=m.epoch_id AND e.epoch_at=m.epoch_at AND e.ordinal=m.ordinal AND e.request_id=m.last_request AND e.revision=m.revision AND e.world_ms=m.last_world_ms WHERE m.epoch_id=?2 AND m.epoch_at=?3 AND m.ordinal=i.ordinal) member_last_event_hash
 FROM i WHERE NOT EXISTS(SELECT 1 FROM society_entities s WHERE s.kind IN ('people','npcs') AND json_type(s.body,'$.cid')='text' AND json_extract(s.body,'$.cid')=i.cid)
 AND NOT EXISTS(SELECT 1 FROM society_pop_legacy_identity l WHERE l.cid=i.cid)
 AND NOT EXISTS(SELECT 1 FROM society_pop_members m WHERE ((m.epoch_id=?2 AND m.epoch_at=?3 AND m.ordinal=i.ordinal) OR m.cid=i.cid) AND (m.epoch_id<>?2 OR m.epoch_at<>?3 OR m.ordinal<>i.ordinal OR m.cid<>i.cid OR m.generation<>1 OR m.source_kind<>'generated-npc' OR m.source_revision<>0 OR m.source_key<>i.population_ref OR m.population_ref<>i.population_ref))
 AND NOT EXISTS(SELECT 1 FROM world63_c38_alias_index a WHERE (a.formal_cid=i.cid OR a.formal_ordinal=i.ordinal OR a.source_pn=i.source_pn OR a.source_ordinal=i.source_ordinal) AND (a.manifest_id<>?4 OR a.formal_cid<>i.cid OR a.formal_ordinal<>i.ordinal OR a.source_pn<>i.source_pn OR a.source_ordinal<>i.source_ordinal OR a.generation<>1 OR a.origin_district<>?5))
 ORDER BY i.ordinal`;
const get=(db,sql,...a)=>db.prepare(sql).bind(...a).first();
function valid(q){const d=districts.get(q?.originDistrict);return d&&S(q.epochId)&&nat(q.epochAt)&&nat(q.worldVersion)&&q.worldVersion>0&&nat(q.worldMs)&&q.worldMs>=q.epochAt&&nat(q.firstOrdinal)&&nat(q.count)&&q.count>=1&&q.count<=512&&q.firstOrdinal>=d.ordinalFirst&&q.firstOrdinal+q.count-1<=d.ordinalLast?d:null}
const scopeArgs=q=>[q.epochId,q.epochAt,q.originDistrict,q.firstOrdinal,q.firstOrdinal+q.count-1,q.worldVersion];
async function scope(db,q,d,ctx){return checkedScope(await get(db,batchScopeSQL,...scopeArgs(q)),q,d,ctx)}
function checkedScope(r,q,d,ctx){
 if(!r||!nat(r.version)||r.version<q.worldVersion||!nat(r.processed_ms)||r.epoch_id!==q.epochId||r.epoch_at!==q.epochAt||r.generated_count!==600000||r.linked_old_count!==0||r.selected_count!==24400000||r.total_admitted!==25000000||r.origin_district!==q.originDistrict||r.ordinal_first!==d.ordinalFirst||r.ordinal_last!==d.ordinalLast||!H(r.plan_hash)||!H(r.manifest_id)||!H(r.allocation_hash)||!H(r.district_ranges_hash)||!H(r.identity_root)||!H(r.tranche_id)||!H(r.bitmap_root)||!S(r.activation_id)||!S(r.approval_id))return null;
 if(r.manifest_id!==ctx.manifestId||r.plan_hash!==ctx.baseRangePlanHash||r.allocation_hash!==ctx.allocationHash||r.district_ranges_hash!==ctx.districtRangesHash||r.identity_root!==ctx.sourceIdentityRoot||r.shard_selected!==d.population-ctx.firstRangeDistrictCount)return null;
 const startByte=Math.floor((q.firstOrdinal-r.ordinal_first)/8),endByte=Math.floor((q.firstOrdinal+q.count-1-r.ordinal_first)/8);
 if(typeof r.selected_bytes!=='string'||r.selected_bytes.length!==2*(endByte-startByte+1)||!/^[0-9A-Fa-f]+$/.test(r.selected_bytes))return null;
 return r;
}
function appendBit(r,q,ordinal){const startByte=Math.floor((q.firstOrdinal-r.ordinal_first)/8),offset=ordinal-r.ordinal_first,byte=Number.parseInt(r.selected_bytes.slice((Math.floor(offset/8)-startByte)*2,(Math.floor(offset/8)-startByte+1)*2),16);return !!(byte&(1<<(offset%8)))}
function headSame(a,b){return !!a&&!!b&&b.version>=a.version&&b.processed_ms>=a.processed_ms&&['epoch_id','epoch_at','plan_hash','manifest_id','allocation_hash','district_ranges_hash','identity_root','tranche_id','bitmap_root','activation_id','approval_id','origin_district','ordinal_first','ordinal_last','shard_selected','selected_bytes'].every(k=>a[k]===b[k])}
const sameChecked=(a,b)=>a.length===b.length&&a.every((r,i)=>['ordinal','stored','alias_indexed','member_revision','member_state_hash','member_current_json','member_last_request','member_last_world_ms','member_last_event_hash'].every(k=>r[k]===b[i][k]));
const canonical=x=>Array.isArray(x)?'['+x.map(canonical).join(',')+']':x&&typeof x==='object'?'{'+Object.keys(x).sort().map(k=>JSON.stringify(k)+':'+canonical(x[k])).join(',')+'}':JSON.stringify(x);
const digest=async x=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(canonical(x)))),n=>n.toString(16).padStart(2,'0')).join('');
function createFormalPopIdentityBatchReader({resolveVerifiedContext}={}){
 const issued=new WeakMap();
 async function readFormalPopIdentityBatch(env,q,authority){
  if(authority!==formalPopIdentityBatchAuthority||typeof resolveVerifiedContext!=='function')return fail('server-owner-required');
  const d=valid(q);if(!d||!env?.XILE_DB?.prepare)return fail('invalid-batch');
  const db=env.XILE_DB;
  try{
   const ctx=await resolveVerifiedContext(env,q);if(!ctx||ctx.verified!==true||typeof ctx.fromFormal!=='function'||typeof ctx.fromSource!=='function'||typeof ctx.readSourceBatch!=='function'||!H(ctx.manifestId)||!H(ctx.baseRangePlanHash)||!H(ctx.allocationHash)||!H(ctx.districtRangesHash)||!H(ctx.sourceIdentityRoot)||!nat(ctx.sourceCutoffWorldMs)||!nat(ctx.firstRangeDistrictCount)||!nat(ctx.clockWorldMs)||ctx.clockWorldMs<q.worldMs||typeof ctx.readCurrentClock!=='function')return fail('verified-batch-source-unavailable');
   const before=typeof ctx.readGroupScope==='function'?checkedScope((await ctx.readGroupScope(db.prepare(batchScopeSQL).bind(...scopeArgs(q))))?.results?.[0],q,d,ctx):await scope(db,q,d,ctx);if(!before)return fail('batch-scope-unavailable');
   const input=[];for(let i=0;i<q.count;i++){const ordinal=q.firstOrdinal+i,m=ctx.fromFormal(ordinal),base=resolveGeneratedPopulation(ordinal,q);
    if(!m||m.formalOrdinal!==ordinal||m.originDistrict!==q.originDistrict||!nat(m.sourceOrdinal)||m.sourceOrdinal<1||m.sourceOrdinal>25000000||ctx.fromSource(m.sourceOrdinal)?.formalOrdinal!==ordinal||typeof m.admitted!=='boolean'||m.admitted===appendBit(before,q,ordinal)||!base||base.baselineDistrict!==q.originDistrict)return fail('identity-allocation-mismatch');
    input.push({ordinal,sourceOrdinal:m.sourceOrdinal,admissionSource:m.admitted?'first-batch-range-v1':'append-only-tranche-v1',populationRef:base.populationReference});
   }
   const [sources,cids]=await Promise.all([ctx.readSourceBatch(input.map(x=>x.sourceOrdinal),ctx.sourceCutoffWorldMs),Promise.all(input.map(x=>generatedFormalCidProposal({...q,ordinal:x.ordinal})))]);
   if(!Array.isArray(sources)||sources.length!==input.length||new Set(cids).size!==input.length)return fail('source-batch-unavailable');
   for(let i=0;i<input.length;i++){const x=input[i],r=sources[i],birth=r?.profile?.birthMs,historicalAge=ageFromC38Birth(birth,ctx.sourceCutoffWorldMs);
    if(r?.ordinal!==x.sourceOrdinal||r.worldMs!==ctx.sourceCutoffWorldMs||r.total!==25000000||r.schema!=='c38-census-1'||r.uid!==r.profile?.cid||r.uid!=='PN'+String(r.profile?.sourceIndex+1).padStart(9,'0')||!nat(r.profile?.sourceIndex)||r.profile.sourceIndex>37881355||historicalAge===null||r.profile.age!==historicalAge||r.profile.adult!==(historicalAge>=18)||!/^npc-cid-[a-f0-9]{64}$/.test(cids[i]))return fail('source-identity-or-age-mismatch');
    x.sourcePn=r.uid;x.cid=cids[i];
   }
   if(new Set(input.map(x=>x.sourcePn)).size!==input.length)return fail('source-duplicate');
   const collisionArgs=[JSON.stringify(input),q.epochId,q.epochAt,ctx.manifestId,q.originDistrict],collisionStmt=db.prepare(batchCollisionSQL).bind(...collisionArgs),checked=(await (typeof ctx.readGroupCollision==='function'?ctx.readGroupCollision(collisionStmt):collisionStmt.all()))?.results;if(!Array.isArray(checked))return fail('formal-collision-unavailable');
   if(checked.length!==input.length||checked.some((r,i)=>r.ordinal!==input[i].ordinal||![0,1].includes(r.stored)||![0,1].includes(r.alias_indexed)||r.stored===1&&r.alias_indexed!==1))return fail('formal-identity-collision');
   const rows=[];for(let i=0;i<input.length;i++){const x=input[i],stored=checked[i].stored===1,member=stored?await readFormalPopMember(db,{epochId:q.epochId,epochAt:q.epochAt,ordinal:x.ordinal},formalPopDurableAuthority):null;
    if(stored&&(!member||member.registeredCid!==x.cid||member.registeredGeneration!==1||member.sourceKind!=='generated-npc'||member.populationReference!==x.populationRef||member.overlayRevision!==checked[i].member_revision||!H(checked[i].member_state_hash)||await digest(member.current)!==checked[i].member_state_hash||canonical(member.current)!==checked[i].member_current_json||member.overlayRevision===1&&checked[i].member_last_request!==null||member.overlayRevision>1&&checked[i].member_last_event_hash!==checked[i].member_state_hash))return fail('materialized-state-unverified');
    const life=member?.current?.lifeState;rows.push({ordinal:x.ordinal,registeredCid:x.cid,generation:1,admissionSource:x.admissionSource,materialized:stored,lifeState:['active','injured','recovering','incapacitated'].includes(life)?life:'unknown',adultQualification:null,currentOccupation:member?.current?.occupation??null,currentQualification:null});
   }
   if(typeof ctx.recheckVerifiedSource!=='function'||!await ctx.recheckVerifiedSource(q))return fail('historical-source-revoked-or-changed');
   // One actual SQLite batch snapshot observes current world head, immutable
   // scope/bit window, and every candidate collision/member state together.
   // An unrelated tick cannot invalidate a cohort. Actual changed member
   // state or revoked range must still fail closed for this bounded slice.
   const statements=[db.prepare(batchScopeSQL).bind(...scopeArgs(q)),db.prepare(batchCollisionSQL).bind(...collisionArgs)],checkpoints=await (typeof ctx.readGroupCheckpoint==='function'?ctx.readGroupCheckpoint(statements):db.batch(statements));if(!Array.isArray(checkpoints)||checkpoints.length!==2)return fail('batch-checkpoint-unavailable');
   const after=checkedScope(checkpoints[0]?.results?.[0],q,d,ctx),finalRows=checkpoints[1]?.results;
   if(!headSame(before,after))return {...fail('batch-scope-changed'),retryable:true};
   if(!Array.isArray(finalRows)||!sameChecked(checked,finalRows))return {...fail('batch-member-changed'),retryable:true};
   let observedMs=ctx.clockWorldMs;
   if(observedMs<after.processed_ms){const clock=await ctx.readCurrentClock(q);if(!clock||clock.paused||!nat(clock.worldMs)||clock.worldMs<observedMs||clock.worldMs<after.processed_ms)return {...fail('batch-clock-behind'),retryable:true};observedMs=clock.worldMs}
   for(let i=0;i<rows.length;i++){const age=ageFromC38Birth(sources[i].profile.birthMs,observedMs);if(age===null)return fail('current-age-unavailable');rows[i].adultQualification=Object.freeze({adult:age>=18,source:'verified-c38-current-birth',worldMs:observedMs});Object.freeze(rows[i]);}
   const result={ok:true,contract:'formal-pop-identity-batch-v1',scope:Object.freeze({epochId:q.epochId,epochAt:q.epochAt,worldVersion:after.version,worldMs:observedMs,manifestId:ctx.manifestId,sourceIdentityRoot:ctx.sourceIdentityRoot,allocationHash:ctx.allocationHash,baseRangePlanHash:ctx.baseRangePlanHash,appendTrancheId:after.tranche_id}),originDistrict:q.originDistrict,firstOrdinal:q.firstOrdinal,count:q.count,rows:Object.freeze(rows),writes:0,actualEmploymentAdded:0};
   const receipt=await digest(result);issued.set(result,receipt);result.batchReceipt=receipt;return Object.freeze(result);
  }catch{return fail('batch-read-failed')}
 }
 readFormalPopIdentityBatch.verify=async(v,q,authority)=>{
  if(authority!==formalPopIdentityBatchAuthority||!v||issued.get(v)!==v.batchReceipt||!H(v.batchReceipt)||v.scope?.epochId!==q?.epochId||v.scope?.epochAt!==q?.epochAt||v.scope.worldVersion<q.worldVersion||v.scope.worldMs<q.worldMs||v.originDistrict!==q.originDistrict||v.firstOrdinal!==q.firstOrdinal||v.count!==q.count)return null;
  const {batchReceipt,...body}=v;return await digest(body)===batchReceipt?{ok:true,batchReceipt}:null;
 };
 return Object.freeze(readFormalPopIdentityBatch);
}

return {formalPopIdentityBatchAuthority,createFormalPopIdentityBatchReader};})();
const approval=(()=>{const {createFormalPopIdentityBatchReader,formalPopIdentityBatchAuthority}=verifiedBatch;const {bridgeHash,bridgeManifestBytes,createFormalC38IdentityBridge,identityBridgeAuthority}=identityBridge;const {allocationResolver}=allocation;const {createC38IdentitySourceClient}=originRead;const {populationIndexInfo}=baselineImports;const {readGeneratedAdmission,generatedAdmissionAuthority,ensureAdmittedGeneratedMember,generatedMaterializationAuthority,readUnifiedGeneratedAdmission,unifiedGeneratedAdmissionAuthority,ensureUnifiedGeneratedMember}=formalPopulationImports;
// New identity-only C38 allocation approval and read bridge. No public
// mutation route, no political D1 writes, no source/asset/clock changes.
const c38AllocationApprovalAuthority=Symbol('formal explicit owner C38 allocation approval');
const c38IdentityLifecycleAuthority=Symbol('formal business owner using approved C38 identity');
const DOMAIN='formal-c38-population-allocation-v1',H=/^[a-f0-9]{64}$/,SIG=/^[a-f0-9]{128}$/;
const h=x=>typeof x==='string'&&H.test(x),nat=x=>Number.isSafeInteger(x)&&x>=0,key=x=>typeof x==='string'&&x.length>0&&x.length<=160&&x.trim()===x;
const raw=x=>Uint8Array.from(x.match(/../g),s=>parseInt(s,16)),hex=x=>Array.from(new Uint8Array(x),b=>b.toString(16).padStart(2,'0')).join('');
const get=(db,sql,...a)=>db.prepare(sql).bind(...a).first(),all=async(db,sql,...a)=>(await db.prepare(sql).bind(...a).all()).results;
const fail=code=>({ok:false,code,writes:0}),decode=b=>new TextDecoder().decode(b);
const epochSQL=`SELECT request_id,world_ms FROM society_receipts WHERE actor='' AND command='initial-national-world' AND delta=0 AND ((request_id='national-initial-world.formal.v1' AND version=1) OR (request_id='national-initial-world.formal.v2' AND version=2)) ORDER BY version DESC LIMIT 1`;
const headSQL=`SELECT w.version, m.baseline_population population,m.materialized_count materialized,m.generated_count generated,m.event_count eventCount,p.plan_hash,p.generated_count admitted,p.linked_old_count linkedOld,
 (SELECT count(*) FROM society_pop_generated_ranges r WHERE r.epoch_id=p.epoch_id AND r.epoch_at=p.epoch_at) shards,
 (SELECT count(*) FROM society_pop_members r WHERE r.epoch_id=p.epoch_id AND r.epoch_at=p.epoch_at) memberRows,
 (SELECT count(*) FROM society_pop_events r WHERE r.epoch_id=p.epoch_id AND r.epoch_at=p.epoch_at) eventRows
 FROM society_world w JOIN society_pop_registry_meta m ON m.epoch_id=? AND m.epoch_at=?
 JOIN society_pop_generated_policy p USING(epoch_id,epoch_at) JOIN society_pop_generated_approvals a USING(epoch_id,epoch_at,approval_id)
 WHERE w.singleton=1 AND json_extract(w.body,'$.format')=2 AND a.consumed=1 AND EXISTS(SELECT 1 FROM (${epochSQL}) e WHERE e.request_id=m.epoch_id AND e.world_ms=m.epoch_at)`;
async function rangeHead(db,m){const x=await get(db,headSQL,m.epochId,m.epochAt);return x&&x.population===25000000&&x.admitted===600000&&x.linkedOld===0&&x.shards===296&&x.plan_hash===m.rangePlanHash&&nat(x.version)?x:null}
async function actualDistricts(db,m){
 const head=await rangeHead(db,m);if(!head)return null;
 const rows=await all(db,'SELECT origin_district,ordinal_first,ordinal_last,ranges_json FROM society_pop_generated_ranges WHERE epoch_id=? AND epoch_at=? ORDER BY ordinal_first',m.epochId,m.epochAt);
 const districts=validatedDistrictGeometry(rows);if(!districts)return null;const after=await rangeHead(db,m);if(!after||after.version<head.version)return null;
 return {districts,districtRangesHash:await bridgeHash(districts),head:after};
}
function validatedDistrictGeometry(rows){
 const baseline=populationIndexInfo();if(rows?.length!==296||baseline.districts.length!==296)return null;let admitted=0;
 const districts=baseline.districts.map((d,i)=>{const r=rows[i];if(r.origin_district!==d.district||r.ordinal_first!==d.ordinalFirst||r.ordinal_last!==d.ordinalLast)throw Error('actual immutable district mismatch');
  const ranges=JSON.parse(r.ranges_json);let prior=d.ordinalFirst-1;for(const p of ranges){if(!Array.isArray(p)||p.length!==2||!nat(p[0])||!nat(p[1])||p[0]<=prior||p[1]<p[0]||p[1]>d.ordinalLast)throw Error('actual range invalid');admitted+=p[1]-p[0]+1;prior=p[1]}
  return {originDistrict:d.district,city:d.city,ordinalFirst:d.ordinalFirst,ordinalLast:d.ordinalLast,ranges}});
 return admitted===600000?districts:null;
}
const archiveOk=(a,m)=>a?.verified===true&&a.active===true&&a.permanent===true&&a.scope==='nationwide-referendum-only'&&a.namespace==='political-cid'&&a.population===25000000&&a.registered===19176433&&a.manifest===m.sourceArchiveManifest&&a.identityRoot===m.sourceIdentityRoot&&a.catalogManifest===m.sourceCatalogManifest&&a.cutoffWorldMs===m.sourceCutoffWorldMs;
async function verifyManifest(manifest,signature,publicKeyRawHex){
 if(!h(publicKeyRawHex)||typeof signature!=='string'||!SIG.test(signature))return null;
 const bytes=bridgeManifestBytes(manifest),publicKeyBytes=raw(publicKeyRawHex),keyHash=hex(await crypto.subtle.digest('SHA-256',publicKeyBytes));
 if(manifest.ownerKeyId!=='formal-c38-allocation-v1-'+keyHash.slice(0,32))return null;
 const publicKey=await crypto.subtle.importKey('raw',publicKeyBytes,{name:'Ed25519'},false,['verify']);
 if(!await crypto.subtle.verify('Ed25519',publicKey,raw(signature),bytes))return null;
 const values=JSON.parse(decode(bytes));if(values[0]!==DOMAIN)return null;
 return {manifestId:await bridgeHash([DOMAIN,'signed-manifest',...values.slice(1)]),publicKey};
}
async function describeFormalC38AllocationApproval(db,input,authority){
 // Operator is supplied only by an already authorized owner/maintenance
 // service, never a public request. Signature is from the independently
 // pinned new-domain, not the historical referendum issuer.
 if(authority!==c38AllocationApprovalAuthority||typeof input?.readVerifiedArchive!=='function'||!key(input.operatorUid)||!nat(input.approvedWorldVersion)||!input.approvedWorldVersion||!nat(input.nowMs))return null;
 try{
  const m=input.manifest,verified=await verifyManifest(m,input.signature,input.publicKeyRawHex);
  if(!verified||m.issuedAt>input.nowMs||await bridgeHash(input.allocation)!==m.allocationHash)return null;
  const sourceArchive=await input.readVerifiedArchive(m.sourceArchiveManifest);if(!archiveOk(sourceArchive,m))return null;
  const live=await actualDistricts(db,m);if(!live||live.head.version<input.approvedWorldVersion||live.head.materialized!==0||live.head.memberRows!==0||live.head.eventCount!==0||live.head.eventRows!==0||live.head.generated!==0)return null;
  // Validate the complete bidirectional allocation against actual immutable
  // 296 formal shards and all group intervals, not a caller claimed count.
  const map=allocationResolver(input.allocation,live.districts);if(!map.fromFormal(1)||!map.fromFormal(25000000)||!map.fromSource(1)||!map.fromSource(25000000))return null;
  const operator=await get(db,'SELECT 1 ok FROM users WHERE id=?',input.operatorUid);if(operator?.ok!==1)return null;
  const archiveReceipt={verified:true,active:true,permanent:true,scope:sourceArchive.scope,namespace:sourceArchive.namespace,population:sourceArchive.population,registered:sourceArchive.registered,manifest:sourceArchive.manifest,identityRoot:sourceArchive.identityRoot,catalogManifest:sourceArchive.catalogManifest,cutoffWorldMs:sourceArchive.cutoffWorldMs,...(sourceArchive.fence?{fence:sourceArchive.fence}:{})};
  return {manifestId:verified.manifestId,districtRangesHash:live.districtRangesHash,ownerKeyId:m.ownerKeyId,operatorUid:input.operatorUid,approvalId:m.approvalId,epochId:m.epochId,epochAt:m.epochAt,
   sql:"INSERT INTO world63_c38_allocation_manifest(manifest_id,epoch_id,epoch_at,approval_id,operator_uid,approved_world_version,owner_key_id,public_key_raw_hex,signature_hex,range_plan_hash,allocation_hash,district_ranges_hash,manifest_json,allocation_json,archive_receipt_json,committed_at_ms) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
   params:[verified.manifestId,m.epochId,m.epochAt,m.approvalId,input.operatorUid,input.approvedWorldVersion,m.ownerKeyId,input.publicKeyRawHex,input.signature,m.rangePlanHash,m.allocationHash,live.districtRangesHash,JSON.stringify(m),JSON.stringify(input.allocation),JSON.stringify(archiveReceipt),input.nowMs],
   admitted:600000,population:25000000,newPopulation:0,materializedAtApproval:0};
 }catch{return null}
}
async function commitFormalC38AllocationApproval(db,input,authority){
 if(authority!==c38AllocationApprovalAuthority)return fail('owner-approval-required');
 try{
  // A response-loss retry may arrive after the first genuine event. Confirm
  // an exact already committed active manifest before requiring zero-state
  // preconditions for a new allocation. Never replay a revoked policy.
  const signed=await verifyManifest(input.manifest,input.signature,input.publicKeyRawHex);
  if(signed){const prior=await get(db,'SELECT approval_id,operator_uid,signature_hex,allocation_hash FROM world63_c38_allocation_manifest WHERE manifest_id=?',signed.manifestId);
   if(prior){const revoked=await get(db,'SELECT 1 ok FROM world63_c38_allocation_revocations WHERE manifest_id=?',signed.manifestId);const live=await rangeHead(db,input.manifest);
    return !revoked&&live&&prior.approval_id===input.manifest.approvalId&&prior.operator_uid===input.operatorUid&&prior.signature_hex===input.signature&&prior.allocation_hash===input.manifest.allocationHash?{ok:true,replayed:true,writes:0,manifestId:signed.manifestId}:fail('immutable-or-revoked-allocation-conflict')}}
  const q=await describeFormalC38AllocationApproval(db,input,authority);if(!q)return fail('allocation-proof-or-current-state-invalid');
  const confirm=()=>get(db,'SELECT approval_id,operator_uid,signature_hex,allocation_hash,district_ranges_hash FROM world63_c38_allocation_manifest WHERE manifest_id=?',q.manifestId);
  const matches=r=>r?.approval_id===q.approvalId&&r.operator_uid===q.operatorUid&&r.signature_hex===input.signature&&r.allocation_hash===input.manifest.allocationHash&&r.district_ranges_hash===q.districtRangesHash;
  try{await db.prepare(q.sql).bind(...q.params).run()}catch{try{if(matches(await confirm()))return {ok:true,replayed:true,writes:0,manifestId:q.manifestId}}catch{return {ok:false,code:'allocation-commit-unknown',writes:null}}return fail('allocation-commit-rejected')}
  return matches(await confirm())?{ok:true,replayed:false,writes:1,manifestId:q.manifestId}: {ok:false,code:'allocation-receipt-unverified',writes:null};
 }catch{return fail('allocation-commit-rejected')}
}
async function revokeFormalC38Allocation(db,{manifestId,approvalId,operatorUid,reason,nowMs}={},authority){
 if(authority!==c38AllocationApprovalAuthority||!h(manifestId)||!key(approvalId)||!key(operatorUid)||!key(reason)||!nat(nowMs)||!nowMs)return fail('invalid-revocation');
 try{await db.prepare('INSERT INTO world63_c38_allocation_revocations(manifest_id,approval_id,operator_uid,reason,revoked_at_ms) VALUES(?,?,?,?,?)').bind(manifestId,approvalId,operatorUid,reason,nowMs).run();return {ok:true,writes:1}}
 catch{const r=await get(db,'SELECT approval_id,operator_uid,reason FROM world63_c38_allocation_revocations WHERE manifest_id=?',manifestId).catch(()=>null);return r?.approval_id===approvalId&&r.operator_uid===operatorUid&&r.reason===reason?{ok:true,replayed:true,writes:0}:fail('revocation-conflict')}
}
function pinnedScope(rawScope){
 try{const p=typeof rawScope==='string'?JSON.parse(rawScope):rawScope;if(!p||Object.keys(p).length!==3||!h(p.manifestId)||!h(p.publicKeyRawHex)||!key(p.ownerKeyId))return null;return p}catch{return null}
}
const cached=new WeakMap();
async function readPinned(db,p,origin){
 // Cold only: one D1 atomic batch reads the signed manifest, its consumed
 // range head and all 296 immutable ranges. Do not cache authorization:
 // the bridge's per-request revocation/head/archive checks remain unchanged.
 const pinSQL=`SELECT * FROM world63_c38_allocation_manifest m WHERE manifest_id=? AND owner_key_id=? AND public_key_raw_hex=?
 AND NOT EXISTS(SELECT 1 FROM world63_c38_allocation_revocations r WHERE r.manifest_id=m.manifest_id)`;
 const pinned=`WITH pinned AS (${pinSQL}) `;
 const params=[p.manifestId,p.ownerKeyId,p.publicKeyRawHex];
 if(typeof db.batch!=='function')return null;
 const snapshot=await db.batch([
  db.prepare(pinSQL).bind(...params),
  db.prepare(pinned+headSQL.replace('m.epoch_id=? AND m.epoch_at=?','m.epoch_id=(SELECT epoch_id FROM pinned) AND m.epoch_at=(SELECT epoch_at FROM pinned)')).bind(...params),
  db.prepare(pinned+'SELECT origin_district,ordinal_first,ordinal_last,ranges_json FROM society_pop_generated_ranges WHERE epoch_id=(SELECT epoch_id FROM pinned) AND epoch_at=(SELECT epoch_at FROM pinned) ORDER BY ordinal_first').bind(...params)
 ]);
 if(snapshot?.length!==3||snapshot.some(x=>x?.success!==true||!Array.isArray(x.results))||snapshot[0].results.length!==1||snapshot[1].results.length!==1)return null;
 const [r]=snapshot[0].results,[head]=snapshot[1].results;
 const m=JSON.parse(r.manifest_json),allocation=JSON.parse(r.allocation_json),verified=await verifyManifest(m,r.signature_hex,p.publicKeyRawHex);
 if(!verified||verified.manifestId!==p.manifestId||r.epoch_id!==m.epochId||r.epoch_at!==m.epochAt||r.range_plan_hash!==m.rangePlanHash||await bridgeHash(allocation)!==r.allocation_hash||r.allocation_hash!==m.allocationHash)return null;
 if(head.population!==25000000||head.admitted!==600000||head.linkedOld!==0||head.shards!==296||head.plan_hash!==m.rangePlanHash||!nat(head.version))return null;
 const districts=validatedDistrictGeometry(snapshot[2].results);
 if(!districts)return null;
 const live={districts,districtRangesHash:await bridgeHash(districts),head};
 if(live.districtRangesHash!==r.district_ranges_hash)return null;
 const scope={domain:DOMAIN,scope:'identity-alias-only',manifestId:p.manifestId,sourceArchiveManifest:m.sourceArchiveManifest,sourceIdentityRoot:m.sourceIdentityRoot,sourceCatalogManifest:m.sourceCatalogManifest,sourceCutoffWorldMs:m.sourceCutoffWorldMs};
 const source=createC38IdentitySourceClient(origin,scope);if(!source||typeof origin.readArchiveReceipt!=='function')return null;
 const archive=async manifest=>manifest===m.sourceArchiveManifest?await origin.readArchiveReceipt(scope):null;
 const bridge=createFormalC38IdentityBridge({allocation,districts:live.districts,manifest:m,signature:r.signature_hex,db,
  readTrustedOwnerKey:async id=>id===p.ownerKeyId?{active:true,domain:DOMAIN,key:verified.publicKey}:null,
  readArchive:archive,
  readRevocation:async id=>id===p.manifestId?!!await get(db,'SELECT 1 ok FROM world63_c38_allocation_revocations WHERE manifest_id=?',id):true,
  readCurrentRange:async()=>{const fresh=await rangeHead(db,m);return fresh?{verified:true,epochId:m.epochId,epochAt:m.epochAt,planHash:fresh.plan_hash,admitted:fresh.admitted,linkedOld:fresh.linkedOld,districtRangesHash:live.districtRangesHash}:null},
  readSource:source.readSource,
  readSourceOrdinalByPn:async q=>q.archiveManifest===m.sourceArchiveManifest&&q.identityRoot===m.sourceIdentityRoot?source.resolveSourcePn(q.sourcePn,q.worldMs):null,
  readFormalAdmission:async q=>{if(typeof readUnifiedGeneratedAdmission==='function'){const f=await readUnifiedGeneratedAdmission(db,q,unifiedGeneratedAdmissionAuthority);return f??null}const f=await readGeneratedAdmission(db,q,generatedAdmissionAuthority);return f?{...f,rangePlanHash:f.rangeId.split(':')[0]}:null}
 });
 let batchMap;return {bridge,manifest:m,manifestId:p.manifestId,sourceScope:scope,batchAllocation:()=>batchMap??=allocationResolver(allocation,live.districts),batchDistricts:new Map(live.districts.map(d=>[d.originDistrict,d])),batchDistrictRangesHash:live.districtRangesHash,batchSource:source};
}
// Default off, no public route. Per request archive receipt and revocation
// remain live; immutable exact allocation+district range geometry can be
// cached in one isolate. Scope mismatch or private RPC failure is fail-closed.
async function readFormalC38Bridge(env){
 const p=pinnedScope(env?.WORLD63_C38_ALIAS_SCOPE);if(!p||!env.XILE_DB?.prepare||!env.C38_FORMAL_ORIGIN?.readIdentity||!env.C38_FORMAL_ORIGIN?.readArchiveReceipt)return null;
 const db=env.XILE_DB;try{
  const c=cached.get(db);if(c&&c.manifestId===p.manifestId&&c.ownerKeyId===p.ownerKeyId&&c.keyHex===p.publicKeyRawHex&&c.origin===env.C38_FORMAL_ORIGIN)return c.value;
  const value=await readPinned(db,p,env.C38_FORMAL_ORIGIN);if(value)cached.set(db,{manifestId:p.manifestId,ownerKeyId:p.ownerKeyId,keyHex:p.publicKeyRawHex,origin:env.C38_FORMAL_ORIGIN,value});return value;
 }catch{return null}
}
const groupBatchContext=new WeakMap();
const batchIdentityReader=createFormalPopIdentityBatchReader({resolveVerifiedContext:async(env,q)=>{
 const group=groupBatchContext.get(q);if(group)return group.env===env?group.context:null;
 if(typeof readClock!=='function'||typeof baselineImports.resolveGeneratedPopulation!=='function'||typeof formalPopulationImports.generatedFormalCidProposal!=='function'||typeof formalPopulationImports.readFormalPopMember!=='function')return null;
 const now=await readClock(env);if(!now||now.paused||!nat(now.worldMs)||q.worldMs>now.worldMs)return null;
 const bound=await readFormalC38Bridge(env);if(!bound||!env.C38_FORMAL_ORIGIN?.readIdentityBatch)return null;
 const district=bound.batchDistricts.get(q.originDistrict),m=bound.manifest;
 const valid=async()=>{const v=await bound.bridge.readVerifiedManifestSummary(identityBridgeAuthority);return !!v&&v.manifestId===bound.manifestId&&v.epochId===q.epochId&&v.epochAt===q.epochAt&&v.rangePlanHash===m.rangePlanHash&&v.allocationHash===m.allocationHash&&v.sourceIdentityRoot===m.sourceIdentityRoot&&v.aliasOnly===true&&v.authorizesAssets===false&&v.authorizesEmployment===false};
 const local=await bound.bridge.readVerifiedBatchLocalSummary(identityBridgeAuthority);
 // Only the current local pin is established here. The private verified batch
 // call must still perform archival authorization and return its receipt.
 if(!district||!local||local.localOnly!==true||local.archiveVerified!==false||local.manifestId!==bound.manifestId||local.epochId!==q.epochId||local.epochAt!==q.epochAt||local.rangePlanHash!==m.rangePlanHash||local.allocationHash!==m.allocationHash||local.sourceIdentityRoot!==m.sourceIdentityRoot||local.aliasOnly!==true||local.authorizesAssets!==false||local.authorizesEmployment!==false)return null;const allocation=bound.batchAllocation();
 return {verified:true,manifestId:bound.manifestId,baseRangePlanHash:m.rangePlanHash,allocationHash:m.allocationHash,districtRangesHash:bound.batchDistrictRangesHash,sourceIdentityRoot:m.sourceIdentityRoot,sourceCutoffWorldMs:m.sourceCutoffWorldMs,firstRangeDistrictCount:district.ranges.reduce((n,[a,b])=>n+b-a+1,0),clockWorldMs:now.worldMs,readCurrentClock:()=>readClock(env),fromFormal:allocation.fromFormal,fromSource:allocation.fromSource,readSourceBatch:bound.batchSource.readVerifiedSourceBatch,recheckVerifiedSource:valid};
}});
// Request-local group context. The WeakMap holds only fresh query objects
// created inside this call and is cleared in finally; it is not an auth cache.
async function readFormalPopIdentityBatches(env,queries,authority){
 if(authority!==formalPopIdentityBatchAuthority||!Array.isArray(queries)||queries.length<2||queries.length>3||typeof readClock!=='function')return null;
 const ks=['epochId','epochAt','manifestId','sourceIdentityRoot','allocationHash','baseRangePlanHash','appendTrancheId'],q0=queries[0];
 if(!q0||queries.some(q=>!q||ks.some(k=>q[k]!==q0[k])||!nat(q.worldVersion)||q.worldVersion<1||!nat(q.worldMs)||q.worldMs<q.epochAt||!key(q.originDistrict)||!nat(q.firstOrdinal)||q.firstOrdinal<1||!nat(q.count)||q.count<1||q.count>512)||new Set(queries.map(q=>q.originDistrict)).size!==queries.length)return null;
 try{
  const began=Date.now(),timing={},elapsed=t=>Math.max(0,Math.min(120000,Date.now()-t));
  const measure=async(k,f)=>{const t=Date.now();try{return await f()}finally{timing[k]=elapsed(t)}};
  const now=await measure('contextClockMs',()=>readClock(env));if(!now||now.paused||!nat(now.worldMs)||queries.some(q=>q.worldMs>now.worldMs))return null;
  const p=pinnedScope(env?.WORLD63_C38_ALIAS_SCOPE),prior=env?.XILE_DB?cached.get(env.XILE_DB):null;
  timing.bridgeCold=!(p&&prior&&prior.manifestId===p.manifestId&&prior.ownerKeyId===p.ownerKeyId&&prior.keyHex===p.publicKeyRawHex&&prior.origin===env.C38_FORMAL_ORIGIN);
  const bound=await measure('bridgeMs',()=>readFormalC38Bridge(env));if(!bound||!env.C38_FORMAL_ORIGIN?.readIdentityGroupsVerified||typeof env.XILE_DB?.batch!=='function')return null;
  const m=bound.manifest,local=await measure('localPinMs',()=>bound.bridge.readVerifiedBatchInitialPinOnly(identityBridgeAuthority));
  if(!local||local.localOnly!==true||local.archiveVerified!==false||local.localHeadVerified!==false||local.districtRangesHash!==bound.batchDistrictRangesHash||local.manifestId!==bound.manifestId||local.manifestId!==q0.manifestId||local.epochId!==q0.epochId||local.epochAt!==q0.epochAt||local.rangePlanHash!==m.rangePlanHash||local.rangePlanHash!==q0.baseRangePlanHash||local.allocationHash!==m.allocationHash||local.allocationHash!==q0.allocationHash||local.sourceIdentityRoot!==m.sourceIdentityRoot||local.sourceIdentityRoot!==q0.sourceIdentityRoot||local.aliasOnly!==true||local.authorizesAssets!==false||local.authorizesEmployment!==false)return null;
  const allocation=bound.batchAllocation(),ds=queries.map(q=>bound.batchDistricts.get(q.originDistrict));if(ds.some((d,i)=>!d||queries[i].firstOrdinal<d.ordinalFirst||queries[i].firstOrdinal+queries[i].count-1>d.ordinalLast))return null;
  // The final archive check still checks live revocation before contacting
  // the archive. The exact post-archive range head is checked below, inside
  // the same D1 snapshot as all final collision and scope rows.
  const valid=async()=>{const v=await bound.bridge.readVerifiedBatchFinalArchiveOnly(identityBridgeAuthority);return !!v&&v.archiveVerified===true&&v.localHeadVerified===false&&v.manifestId===bound.manifestId&&v.epochId===q0.epochId&&v.epochAt===q0.epochAt&&v.rangePlanHash===m.rangePlanHash&&v.allocationHash===m.allocationHash&&v.sourceIdentityRoot===m.sourceIdentityRoot&&v.districtRangesHash===bound.batchDistrictRangesHash&&v.aliasOnly===true&&v.authorizesAssets===false&&v.authorizesEmployment===false};
  let stopped=false,resolveGate;const reached=new Set(),gate=new Promise(r=>resolveGate=r),phases=[];
  const abort=()=>{if(!stopped){stopped=true;resolveGate(false);for(const p of phases)p.cancel()}};
  // Each phase collects exactly one internally prepared read from each lane,
  // then executes one bounded RPC/atomic read-only D1 batch. An early failure
  // releases every waiting phase; no per-group result survives cancellation.
  const phase=(name,execute)=>{
   let firstAt=null;const queued=new Map(),resolvers=new Map(),waits=queries.map((_,i)=>new Promise(r=>resolvers.set(i,r)));
   const cancel=()=>{for(const r of resolvers.values())r(null)};
   const join=(i,v)=>{if(stopped)return Promise.resolve(null);if(queued.has(i)){abort();return waits[i]}if(firstAt===null)firstAt=Date.now();queued.set(i,v);
    if(queued.size===queries.length){timing[name+'QueueMs']=elapsed(firstAt);Promise.resolve().then(()=>measure(name+'Ms',()=>execute(queries.map((_,i)=>queued.get(i))))).then(out=>{if(!Array.isArray(out)||out.length!==queries.length||out.some(x=>x==null))abort();else if(!stopped)for(let i=0;i<out.length;i++)resolvers.get(i)(out[i])},abort)}
    return waits[i]
   };phases.push({cancel});return join
  };
  // The same full local head/revocation proof as the initial bridge
  // summary, now in the actual initial scope snapshot. Do not release any
  // lane until both immutable pin and local head/revocation are verified.
  const groupHeadStmt=()=>env.XILE_DB.prepare(headSQL+' AND NOT EXISTS(SELECT 1 FROM world63_c38_allocation_revocations r WHERE r.manifest_id=?)').bind(m.epochId,m.epochAt,bound.manifestId);
  const groupHeadValid=hr=>{const h=hr?.results?.[0];return hr?.success===true&&hr.results.length===1&&!!h&&h.population===25000000&&h.admitted===600000&&h.linkedOld===0&&h.shards===296&&h.plan_hash===m.rangePlanHash&&nat(h.version)};
  const initialScope=phase('initialScope',async stmts=>{const a=await env.XILE_DB.batch([...stmts,groupHeadStmt()]);if(!Array.isArray(a)||a.length!==queries.length+1||!groupHeadValid(a.at(-1)))return null;return a.slice(0,-1)});
  const privateGroup=phase('privateGroup',async ordinals=>{const rows=await bound.batchSource.readVerifiedSourceGroups(ordinals,m.sourceCutoffWorldMs);for(const k of ['archiveMs','catalogMs','privateTotalMs'])if(Number.isSafeInteger(rows?.phaseTimings?.[k]))timing[k==='privateTotalMs'?k:'private'+k[0].toUpperCase()+k.slice(1)]=rows.phaseTimings[k];return rows});
  const initialCollision=phase('initialCollision',stmts=>env.XILE_DB.batch(stmts));
  const finalCheckpoint=phase('finalCheckpoint',async lists=>{
   if(lists.some(x=>!Array.isArray(x)||x.length!==2))return null;
   // The same headSQL and checks as rangeHead(), now after the independent
   // final archive receipt in one atomic D1 snapshot. Recheck manifest
   // revocation in this snapshot as well; no read or output is retried.
   const a=await env.XILE_DB.batch([...lists.flat(),groupHeadStmt()]);if(!Array.isArray(a)||a.length!==queries.length*2+1||!groupHeadValid(a.at(-1)))return null;
   return queries.map((_,i)=>a.slice(i*2,i*2+2))
  });
  const arrive=i=>{if(stopped)return Promise.resolve(false);if(reached.has(i)){abort();return gate}reached.add(i);
   // Reverify only *after every private source read and initial collision
   // check completes*. Any earlier failed lane aborts all others.
   if(reached.size===queries.length)Promise.resolve().then(()=>measure('finalArchiveMs',valid)).then(v=>{if(!v)abort();else if(!stopped)resolveGate(true)},abort);
   return gate
  };
  const copies=queries.map(q=>Object.freeze({...q}));
  for(let i=0;i<copies.length;i++)groupBatchContext.set(copies[i],{env,context:{verified:true,manifestId:bound.manifestId,baseRangePlanHash:m.rangePlanHash,allocationHash:m.allocationHash,districtRangesHash:bound.batchDistrictRangesHash,sourceIdentityRoot:m.sourceIdentityRoot,sourceCutoffWorldMs:m.sourceCutoffWorldMs,firstRangeDistrictCount:ds[i].ranges.reduce((n,[a,b])=>n+b-a+1,0),clockWorldMs:now.worldMs,readCurrentClock:()=>readClock(env),fromFormal:allocation.fromFormal,fromSource:allocation.fromSource,readSourceBatch:(ordinals,cutoff)=>cutoff===m.sourceCutoffWorldMs?privateGroup(i,ordinals):Promise.resolve(null),readGroupScope:stmt=>initialScope(i,stmt),readGroupCollision:stmt=>initialCollision(i,stmt),readGroupCheckpoint:stmts=>finalCheckpoint(i,stmts),recheckVerifiedSource:()=>arrive(i)}});
  try{const results=await Promise.all(copies.map(q=>Promise.resolve(batchIdentityReader(env,q,formalPopIdentityBatchAuthority)).then(v=>{if(!v?.ok)abort();return v},()=>{abort();return fail('group-lane-failed')})));
   // Do not return any verified rows/receipts from a partially failed group.
   if(stopped||!results.every(v=>v?.ok===true))return null;timing.formalGroupTotalMs=elapsed(began);Object.defineProperty(results,'phaseTimings',{value:Object.freeze(timing),enumerable:false});return results;
  }finally{for(const q of copies)groupBatchContext.delete(q)}
 }catch{return null}
}
const readFormalPopIdentityBatch=batchIdentityReader;
const verifyFormalPopIdentityBatchReceipt=(batch,q,authority)=>batchIdentityReader.verify(batch,q,authority);

// Once approved, ensure the same signed historical alias is durably attached
// before the first true generated business state write. Database trigger
// prevents an older owner from skipping this prerequisite.
async function ensureC38GeneratedMember(env,q,authority,recovery){
 if(authority!==c38IdentityLifecycleAuthority)return fail('server-authority-required');
 if(!q||!nat(q.worldVersion)||q.worldVersion<1)return fail('invalid-formal-head');
 const bound=await readFormalC38Bridge(env);
 if(!bound)return fail('approved-C38-identity-bridge-unavailable');
 // Existing business owners retain exact-version semantics. A saved physical
 // greeting can only resume from its immutable receipt and trusted refresh callback.
 if(recovery){
  const db=env.XILE_DB;if(typeof recovery.refresh!=='function'||!key(recovery.requestId)||!key(recovery.actorUid)||!key(recovery.npcCid))return fail('invalid-recovery');
  const receipt=await get(db,`SELECT * FROM world63_formal_encounter_receipts WHERE epoch_id=? AND epoch_at=? AND request_id=? AND actor_uid=? AND ordinal=? AND npc_cid=? AND npc_generation=1 AND manifest_id=?`,q.epochId,q.epochAt,recovery.requestId,recovery.actorUid,q.ordinal,recovery.npcCid,bound.manifestId);
  if(!receipt)return fail('saved-encounter-required');
  async function fresh(p){
   if(!p||p.formalCid!==receipt.npc_cid||p.formalOrdinal!==receipt.ordinal||p.manifestId!==receipt.manifest_id||p.sourceBirthMs!==receipt.source_birth_ms||p.generation!==1||p.admissionSource==='append-only-tranche-v1'&&(!p.materializationOpen||p.rangeApprovalId!==q.rangeApprovalId||typeof ensureUnifiedGeneratedMember!=='function'))return null;
   const f=await recovery.refresh(receipt,p);if(!f||!nat(f.worldVersion)||f.worldVersion<q.worldVersion||!nat(f.processedMs)||f.processedMs<receipt.world_ms)return null;
   return f; // Exact world and manifest are still checked within the alias INSERT itself.
  }
  const indexed=await bound.bridge.ensureSparseIndex({formalOrdinal:q.ordinal,formalCid:receipt.npc_cid},identityBridgeAuthority,fresh);
  if(!indexed.ok||!indexed.historical)return fail('recovery-alias-pending');
  return {ok:true,recoveryAliasReady:true,historical:indexed.historical};
 }
 const before=await rangeHead(env.XILE_DB,bound.manifest);if(!before||before.version!==q.worldVersion)return fail('stale-formal-head-before-alias');
 const historical=await bound.bridge.lookup({formalOrdinal:q?.ordinal},identityBridgeAuthority);
 if(!historical||!historical.admitted||historical.formalCid===null||bound.manifest.epochId!==q.epochId||bound.manifest.epochAt!==q.epochAt)return fail('source-alias-unverified');
 const after=await rangeHead(env.XILE_DB,bound.manifest);if(!after||after.version!==q.worldVersion)return fail('stale-formal-head-before-alias');
 if(historical.admissionSource==='append-only-tranche-v1'&&(!historical.materializationOpen||historical.rangeApprovalId!==q.rangeApprovalId||typeof ensureUnifiedGeneratedMember!=='function'))return fail('range-not-approved');
 const indexed=await bound.bridge.ensureSparseIndex({formalOrdinal:q.ordinal,formalCid:historical.formalCid},identityBridgeAuthority);if(!indexed.ok)return fail('source-alias-commit-unverified');
 return historical.admissionSource==='append-only-tranche-v1'?ensureUnifiedGeneratedMember(env.XILE_DB,q,generatedMaterializationAuthority):ensureAdmittedGeneratedMember(env.XILE_DB,q,generatedMaterializationAuthority);
}

return {c38AllocationApprovalAuthority,c38IdentityLifecycleAuthority,describeFormalC38AllocationApproval,commitFormalC38AllocationApproval,revokeFormalC38Allocation,readFormalC38Bridge,ensureC38GeneratedMember,formalPopIdentityBatchAuthority,readFormalPopIdentityBatch,readFormalPopIdentityBatches,verifyFormalPopIdentityBatchReceipt};})();
const lifecycle=(()=>{const {ageFromC38Birth,c38BirthDate}=originRead;const {identityBridgeAuthority}=identityBridge;
// Read-only lifecycle view of a separately approved historical identity
// allocation. Historical source birth and archive eligibility are never
// converted into current residence, job, assets, ballot or legal qualification.
const H=x=>typeof x==='string'&&/^[0-9a-f]{64}$/.test(x),PN=x=>typeof x==='string'&&/^PN[0-9]{9}$/.test(x),CID=x=>typeof x==='string'&&/^npc-cid-[0-9a-f]{64}$/.test(x);
const nat=x=>Number.isSafeInteger(x)&&x>=0,ordinal=x=>nat(x)&&x>=1&&x<=25000000,text=x=>typeof x==='string'&&x.length>0&&x.length<=160;
function validC38AllocationSummary(s,epoch){
 return s?.aliasOnly===true&&s.addedPopulation===0&&s.authorizesAssets===false&&s.authorizesEmployment===false&&
 s.population===25000000&&s.admitted===600000&&s.currentRegistered===null&&s.epochId===epoch?.epochId&&s.epochAt===epoch?.epochAt&&
 H(s.manifestId)&&H(s.sourceArchiveManifest)&&H(s.sourceIdentityRoot)&&H(s.sourceCatalogManifest)&&H(s.rangePlanHash)&&H(s.allocationHash)&&nat(s.sourceCutoffWorldMs)&&
 (s.historicalRegistered===null||nat(s.historicalRegistered)&&s.historicalRegistered<=25000000&&s.registeredScope==='historical-verified-national-referendum-archive-only');
}
function publicSummary(s){
 return {manifestId:s.manifestId,sourceArchiveManifest:s.sourceArchiveManifest,sourceIdentityRoot:s.sourceIdentityRoot,sourceCatalogManifest:s.sourceCatalogManifest,sourceCutoffWorldMs:s.sourceCutoffWorldMs,allocationHash:s.allocationHash,population:s.population,admitted:s.admitted,historicalRegistered:s.historicalRegistered,registeredScope:s.registeredScope,currentRegistered:null,geography:'new-authorized-world63-assignment-not-historical-voting-geography',aliasOnly:true,addedPopulation:0,authorizesAssets:false,authorizesEmployment:false};
}
function projectC38HistoricalResident(row,resident,summary,worldMs){
 if(!row||!resident||!validC38AllocationSummary(summary,row)||row.manifestId!==summary.manifestId||row.aliasOnly!==true||row.addedPopulation!==0||row.authorizesAssets!==false||row.authorizesEmployment!==false||
 !PN(row.sourcePn)||!ordinal(row.sourceOrdinal)||row.formalOrdinal!==resident.ordinal||row.originDistrict!==resident.baselineDistrict||row.geographyProvenance!=='new-authorized-world63-assignment-not-historical-voting-geography'||
 typeof row.admitted!=='boolean'||row.admitted!== (resident.formalRangeAdmitted===true)||!nat(worldMs)||worldMs<summary.sourceCutoffWorldMs)return null;
 if(row.admitted){if(!CID(row.formalCid)||row.formalCid!==resident.registeredCid||row.generation!==resident.registeredGeneration||row.generation!==1||row.materialized!==resident.materialized)return null;}
 else if(row.formalCid!==null||row.generation!==null||resident.registeredCid!==null||resident.materialized!==false)return null;
 const atArchive=ageFromC38Birth(row.sourceBirthMs,summary.sourceCutoffWorldMs),derivedAge=ageFromC38Birth(row.sourceBirthMs,worldMs);
 if(atArchive===null||derivedAge===null||atArchive!==row.sourceAgeAtArchive||row.sourceAdultAtArchive!==null&&row.sourceAdultAtArchive!==(atArchive>=18)||!text(row.sourceHouseholdReference)||!text(row.sourceOccupationBaseline)||!text(row.sourceEducationBaseline))return null;
 const currentAge=resident.current?.age??null,currentLife=resident.current?.lifeState??null;
 const ageConflict=currentAge!==null&&currentAge!==derivedAge;
 const adultAtWorld=derivedAge>=18;
 return {source:'verified-signed-C38-archive-identity-allocation',manifestId:row.manifestId,sourcePn:row.sourcePn,sourceOrdinal:row.sourceOrdinal,
  historicalNamespace:'political-cid',formalOrdinal:row.formalOrdinal,formalCid:row.formalCid,admitted:row.admitted,indexed:!!row.indexed,materialized:row.materialized,
  birthMs:row.sourceBirthMs,birthDateUTC8:c38BirthDate(row.sourceBirthMs),ageAtArchive:atArchive,sourceCutoffWorldMs:summary.sourceCutoffWorldMs,
  ageAtAuthoritativeWorldMs:derivedAge,ageAsOfWorldMs:worldMs,ageBasis:'archive-birth-utc8-anniversary',actualRecordedAge:currentAge,ageConflict,
  historicalHouseholdReference:row.sourceHouseholdReference,historicalHouseholdBasis:'archive-model-group-not-verified-current-kinship',historicalOccupationBaseline:row.sourceOccupationBaseline,historicalEducationBaseline:row.sourceEducationBaseline,
  historicalAliveAtArchive:row.sourceAliveAtArchive,historicalAdultAtArchive:row.sourceAdultAtArchive,historicalEligibilityAtArchive:row.sourceEligibilityAtArchive===true||row.sourceEligibilityAtArchive===false?row.sourceEligibilityAtArchive:null,
  historicalEligibilityBasis:row.sourceEligibilityBasis??null,historicalRegisteredVoter:null,currentRegisteredVoter:null,
  qualification:{adultAgeThreshold:18,adultAgeGateSatisfied:ageConflict?null:adultAtWorld,ageGateBasis:'historical-birth-derived-at-authoritative-world-clock-not-appointment',actualLifeState:currentLife,
   employmentEligible:null,formalRoleEligible:null,schoolEnrollment:null,votingEligible:null,reason:'requires-current-domain-proof-no-conversion-from-historical-source'},
  geographyProvenance:row.geographyProvenance,addedPopulation:0,authorizesAssets:false,authorizesEmployment:false,authorizesVoting:false};
}
// This wrapper receives only an already-authorized new population index
// response and a trusted read-only verified bridge. It performs no D1 writes.
async function attachC38HistoricalPopulationIndex(result,{worldMs,bridge}={}){
 if(!result?.readOnly||!nat(worldMs)||worldMs<result.asOfWorldMs||!bridge?.readVerifiedManifestSummary||!bridge?.lookupHistoricalAllocation)return result;
 try{
  const s=await bridge.readVerifiedManifestSummary(identityBridgeAuthority);if(!validC38AllocationSummary(s,result))return result;
  const u=result.unifiedGeneratedAdmission,validUnified=u&&u.baselinePopulation===25000000&&u.firstRangeAdmitted===600000&&Number.isSafeInteger(u.registeredRangeTotal)&&u.registeredRangeTotal>=600000&&u.registeredRangeTotal<=25000000&&u.registeredRangeTotal===600000+u.appendRangeAdmitted;
  const base={...result,historicalC38Allocation:{...publicSummary(s),...(validUnified?{originalSignedAdmitted:600000,registeredRangeTotal:u.registeredRangeTotal,activeRangeTotal:u.activeRangeTotal,appendRangeAdmitted:u.appendRangeAdmitted,appendMaterializationOpen:u.appendMaterializationOpen}:{} )}};
  if(!result.resident)return base;
  const r=await bridge.lookupHistoricalAllocation({formalOrdinal:result.resident.ordinal},identityBridgeAuthority);
  // Bridge returns the same verified manifest's epoch; add explicit context
  // locally, not blindly from public caller input.
  const row=r?{...r,epochId:s.epochId,epochAt:s.epochAt}:null;
  const projected=validUnified&&u.resident?.ordinal===result.resident.ordinal?{...u.resident,registeredCid:u.resident.registeredCid??null}:null;
  if(projected?.admissionSource==='append-only-tranche-v1'){
   const view=projectC38HistoricalResident(row,projected,s,worldMs);
   return {...base,unifiedGeneratedAdmission:{...u,resident:{...u.resident,historicalC38Identity:view,historicalC38IdentityStatus:view?'verified-historical-alias':'unverified-or-unavailable'}}};
  }
  const view=projectC38HistoricalResident(row,result.resident,s,worldMs);
  return {...base,resident:{...result.resident,historicalC38Identity:view,historicalC38IdentityStatus:view?'verified-historical-alias':'unverified-or-unavailable'}};
 }catch{return result}
}
async function resolveApprovedC38PnQuery(pn,bridge){
 if(!PN(pn)||!bridge?.lookupHistoricalAllocation||!bridge?.readVerifiedManifestSummary)return null;
 try{const s=await bridge.readVerifiedManifestSummary(identityBridgeAuthority);if(!s)return null;const r=await bridge.lookupHistoricalAllocation({sourcePn:pn},identityBridgeAuthority);return r?.manifestId===s.manifestId&&r.sourcePn===pn&&ordinal(r.formalOrdinal)&&r.aliasOnly===true&&r.addedPopulation===0?r.formalOrdinal:null;}catch{return null}
}

return {validC38AllocationSummary,projectC38HistoricalResident,attachC38HistoricalPopulationIndex,resolveApprovedC38PnQuery};})();
return {...allocation,...identityBridge,...originRead,...approval,...lifecycle};
}
