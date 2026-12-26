// Physically isolated, short-lived C38 identity review receipt pilot.
// No production bindings/migration, no endpoint, no authority to activate NPCs
// or write official person/household/job/asset/location/clock records.
import {formalCompactIdentityReviewAuthority,compactIdentityReviewCampaignHash,buildCompactIdentityReviewCommitment,readCompactIdentityReviewLiveScope,reconstructCompactIdentityReviewWitness,verifyCompactIdentityReviewWitness} from './world63-pop-compact-identity-review.mjs';
export const isolatedC38ReviewPilotAuthority=Symbol('independently authorized physically isolated C38 review pilot');
export const isolatedC38ReviewPilotSlices=Object.freeze([
 Object.freeze({originDistrict:'YD-BC-01-D01',city:33,firstOrdinal:1,count:512}),
 Object.freeze({originDistrict:'YD-XL-XLC-D05',city:0,firstOrdinal:17630001,count:512}),
 Object.freeze({originDistrict:'YD-YL-05-D04',city:21,firstOrdinal:24990237,count:512})
]);
const N=n=>Number.isSafeInteger(n)&&n>=0,H=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x),K=x=>typeof x==='string'&&x.length>0&&x.length<=128&&x.trim()===x;
const pins=['epochId','epochAt','manifestId','sourceIdentityRoot','allocationHash','baseRangePlanHash','appendTrancheId'];
const scopeFields=['mode','pilotId','issuedRealMs','expiresRealMs',...pins,'approvalReceipt','isolatedDatabaseHash','officialDatabaseHash','markerNonceHash','slices'];
const same=(a,b,keys)=>keys.every(k=>a?.[k]===b?.[k]),keys=(x,a)=>x&&Object.getPrototypeOf(x)===Object.prototype&&Object.keys(x).length===a.length&&a.every(k=>Object.hasOwn(x,k));
const sha=async x=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(x)))),b=>b.toString(16).padStart(2,'0')).join('');
const fail=(code,retryable=false)=>({ok:false,code,retryable,officialWrites:0,identityMembersAdded:0,actualEmploymentAdded:0,domainEventsAdded:0,newIsolatedReviewed:0});
const get=(db,sql,...a)=>db.prepare(sql).bind(...a).first();
export async function isolatedC38ReviewPilotScopeDigest(c){if(!c||!scopeFields.every(k=>Object.hasOwn(c,k)))return null;return sha(['isolated-c38-review-pilot-scope-v1',...scopeFields.map(k=>c[k])])}
export async function parseIsolatedC38ReviewPilotScope(raw,now=Date.now()){
 try{const c=typeof raw==='string'&&raw.length<=8192?JSON.parse(raw):null;
 if(!keys(c,[...scopeFields,'scopeDigest'])||c.mode!=='isolated-c38-review-pilot-v1'||!K(c.pilotId)||!K(c.approvalReceipt)||!N(c.issuedRealMs)||!N(c.expiresRealMs)||c.issuedRealMs>now||c.expiresRealMs<=now||c.expiresRealMs-c.issuedRealMs>1800000||!K(c.epochId)||!N(c.epochAt)||!pins.slice(2).every(k=>H(c[k]))||![c.isolatedDatabaseHash,c.officialDatabaseHash,c.markerNonceHash,c.scopeDigest].every(H)||c.isolatedDatabaseHash===c.officialDatabaseHash||!Array.isArray(c.slices)||c.slices.length!==3)return null;
 if(c.slices.some((s,i)=>!keys(s,['originDistrict','city','firstOrdinal','count'])||!same(s,isolatedC38ReviewPilotSlices[i],['originDistrict','city','firstOrdinal','count'])))return null;
 return await isolatedC38ReviewPilotScopeDigest(c)===c.scopeDigest?c:null}catch{return null}
}
// Strip literals/comments before rejecting all mutating SQL keywords or
// multiple statements. Only the existing C38 SELECT/WITH read paths are allowed.
// Prepared handles are opaque; db.batch accepts only handles minted here.
export function isolateFormalReviewReadOnlyDb(db){
 if(!db?.prepare||!db?.batch)throw Error('formal read binding required');const handles=new WeakMap();
 function assertRead(sql){if(typeof sql!=='string')throw Error('formal read only');const clean=sql.replace(/--[^\n]*|\/\*[\s\S]*?\*\/|'(?:''|[^'])*'|"(?:""|[^"])*"/g,' ').trim();
 if(!/^(?:SELECT|WITH)\b/i.test(clean)||/;/.test(clean.replace(/;\s*$/,''))||/\b(?:INSERT|UPDATE|DELETE|REPLACE|CREATE|DROP|ALTER|ATTACH|DETACH|PRAGMA|VACUUM|REINDEX|BEGIN|COMMIT|ROLLBACK|SAVEPOINT|RELEASE|ANALYZE)\b/i.test(clean))throw Error('formal read only');}
 const wrap=stmt=>{const x=Object.freeze({bind:(...a)=>wrap(stmt.bind(...a)),first:(...a)=>stmt.first(...a),all:()=>stmt.all(),run:()=>{throw Error('formal read only')}});handles.set(x,stmt);return x};
 return Object.freeze({prepare(sql){assertRead(sql);return wrap(db.prepare(sql))},batch(stmts){if(!Array.isArray(stmts)||stmts.length<1||stmts.length>16||stmts.some(s=>!handles.has(s)))throw Error('formal read only');return db.batch(stmts.map(s=>handles.get(s)))}});
}
const roEnvs=new WeakMap();
function makeReadOnlyEnv(env){
 const old=roEnvs.get(env.XILE_DB);if(old&&old.origin===env.C38_FORMAL_ORIGIN&&old.clock===env.WORLD_CLOCK&&old.scope===env.WORLD63_C38_ALIAS_SCOPE&&old.society===env.SOCIETY&&old.phase===env.WORLD63_DUAL_PHASE)return old.value;
 const binding=env.C38_FORMAL_ORIGIN,clock=env.WORLD_CLOCK;if(!binding||typeof binding.readArchiveReceipt!=='function'||typeof binding.readIdentityBatchVerified!=='function'||typeof binding.readIdentity!=='function'||typeof binding.readIdentityBatch!=='function'||typeof clock?.fetch!=='function')throw Error('formal private read binding required');
 const origin=Object.freeze(Object.fromEntries(['readIdentity','readIdentityBatch','readIdentityBatchVerified','readArchiveReceipt'].map(k=>[k,(...a)=>binding[k](...a)])));
 const clockRead=Object.freeze({fetch(r){const req=r instanceof Request?r:new Request(r);if(req.method!=='GET'||req.url!=='https://xn--fjqs1p.shop/api/world/clock')throw Error('clock read only');return clock.fetch(req)}});
 const value=Object.freeze({XILE_DB:isolateFormalReviewReadOnlyDb(env.XILE_DB),C38_FORMAL_ORIGIN:origin,WORLD63_C38_ALIAS_SCOPE:env.WORLD63_C38_ALIAS_SCOPE,WORLD_CLOCK:clockRead,SOCIETY:env.SOCIETY,WORLD63_DUAL_PHASE:env.WORLD63_DUAL_PHASE});roEnvs.set(env.XILE_DB,{origin:binding,clock,scope:env.WORLD63_C38_ALIAS_SCOPE,society:env.SOCIETY,phase:env.WORLD63_DUAL_PHASE,value});return value
}
const markerSQL='SELECT pilot_id pilotId,purpose,scope_digest scopeDigest,isolated_db_hash isolatedDatabaseHash,official_db_hash officialDatabaseHash,marker_nonce_hash markerNonceHash,issued_real_ms issuedRealMs,expires_real_ms expiresRealMs FROM world63_compact_review_isolated_marker_v1 WHERE pilot_id=?';
const campaignSQL='SELECT campaign_id campaignId,epoch_id epochId,epoch_at epochAt,manifest_id manifestId,source_identity_root sourceIdentityRoot,allocation_hash allocationHash,base_range_plan_hash baseRangePlanHash,append_tranche_id appendTrancheId,origin_district originDistrict,first_ordinal firstOrdinal,last_ordinal lastOrdinal,approval_receipt approvalReceipt,campaign_hash campaignHash FROM world63_pop_compact_review_campaign_v1 WHERE campaign_id=? AND origin_district=?';
const receiptSQL='SELECT * FROM world63_pop_compact_identity_review_v1 WHERE campaign_id=? AND origin_district=? AND first_ordinal=?';
const campaignFields=['campaignId',...pins,'originDistrict','firstOrdinal','lastOrdinal','approvalReceipt','campaignHash'];
const verifiedFields=['pilotId','scopeDigest','isolatedDatabaseHash','officialDatabaseHash','markerNonceHash','issuedRealMs','expiresRealMs'];
const view=(r,q,replayed,phases=null)=>r&&r.campaign_id===q.pilotId&&r.origin_district===q.originDistrict&&r.first_ordinal===q.firstOrdinal&&r.last_ordinal===q.firstOrdinal+q.count-1&&r.reviewed_count===q.count&&r.manifest_id===q.manifestId&&r.append_tranche_id===q.appendTrancheId&&r.source_identity_root===q.sourceIdentityRoot&&r.allocation_hash===q.allocationHash&&r.base_range_plan_hash===q.baseRangePlanHash&&H(r.receipt_id)&&H(r.merkle_root)&&H(r.source_batch_receipt)?{ok:true,contract:'isolated-c38-review-pilot-receipt-v1',isolatedOnly:true,formalCheckpoint:false,sourceScopeVerifiedAt:r.observed_world_ms,sourceWorldVersion:r.observed_world_version,originDistrict:q.originDistrict,firstOrdinal:q.firstOrdinal,count:q.count,receiptId:r.receipt_id,merkleRoot:r.merkle_root,replayed,newIsolatedReviewed:replayed?0:q.count,isolatedReceiptWrites:replayed?0:1,officialWrites:0,identityMembersAdded:0,actualEmploymentAdded:0,domainEventsAdded:0,rightsAuthority:false,phases}:null;
const nowMs=()=>Date.now();
export function createIsolatedC38ReviewPilot({c38:C,readVerifiedIsolationApproval,now=nowMs}={}){
 const busy=new Set();
 async function resolve(env,authority){
  if(authority!==isolatedC38ReviewPilotAuthority||typeof readVerifiedIsolationApproval!=='function'||!C?.readFormalPopIdentityBatch)return null;
  const raw=env?.WORLD63_POP_COMPACT_ISOLATED_PILOT_SCOPE,c=await parseIsolatedC38ReviewPilotScope(raw,now());
  const db=env?.COMPACT_REVIEW_PILOT_DB,formal=env?.XILE_DB;if(!c||!db?.prepare||!db?.batch||!formal?.prepare||db===formal||env.SOCIETY!=='enabled'||env.WORLD63_OWNER_ROLLOUT!=='owner-approved-v1')return null;
  // This approval is an independent trusted control-plane proof of distinct
  // physical D1 IDs and exact owner scope. No internal route accepts client IDs.
  const p=await readVerifiedIsolationApproval(env,c);
  if(p?.verified!==true||p.physicallyDistinct!==true||p.approvalReceipt!==c.approvalReceipt||!same(p,c,verifiedFields))return null;
  const m=await get(db,markerSQL,c.pilotId);if(!m||m.purpose!=='isolated-c38-review-only'||!same(m,c,verifiedFields))return null;
  if(await get(db,'SELECT 1 ok FROM world63_pop_compact_review_revocation_v1 WHERE campaign_id=?',c.pilotId))return null;
  const ro=makeReadOnlyEnv(env);return {c,db,ro,raw};
 }
 async function activeArchive(ro,c){const b=await C.readFormalC38Bridge(ro),v=await b?.bridge?.readVerifiedManifestSummary(C.identityBridgeAuthority);return v&&same(v,c,['epochId','epochAt','manifestId','sourceIdentityRoot','allocationHash'])&&v.rangePlanHash===c.baseRangePlanHash&&v.aliasOnly===true&&v.authorizesEmployment===false&&v.authorizesAssets===false}
 async function plan(c,s){const base={campaignId:c.pilotId,...Object.fromEntries(pins.map(k=>[k,c[k]])),originDistrict:s.originDistrict,firstOrdinal:s.firstOrdinal,lastOrdinal:s.firstOrdinal+s.count-1,approvalReceipt:c.approvalReceipt};return {...base,campaignHash:await compactIdentityReviewCampaignHash(base)}}
 async function seed(env,authority){
  try{const r=await resolve(env,authority);if(!r)return fail('isolated-pilot-not-approved');
   const {c,db,ro}=r;if(!await activeArchive(ro,c))return fail('source-scope-unverified');
   const plans=[];for(const s of c.slices){const h=await readCompactIdentityReviewLiveScope(ro,c,s.originDistrict,formalCompactIdentityReviewAuthority);if(!h||s.firstOrdinal<h.districtFirst||s.firstOrdinal+s.count-1>h.districtLast)return fail('approved-district-unverified');plans.push(await plan(c,s))}
   const existing=(await db.prepare('SELECT count(*) n FROM world63_pop_compact_review_campaign_v1 WHERE campaign_id=?').bind(c.pilotId).first())?.n;
   if(existing===3){for(const p of plans){const x=await get(db,campaignSQL,p.campaignId,p.originDistrict);if(!same(x,p,campaignFields))return fail('seed-conflict')}return {ok:true,isolatedOnly:true,replayed:true,campaignSlices:3,isolatedCampaignWrites:0,officialWrites:0}}
   if(existing!==0)return fail('seed-conflict');
   if(!await resolve(env,authority))return fail('isolated-pilot-closed');
   await db.batch(plans.map(p=>db.prepare('INSERT INTO world63_pop_compact_review_campaign_v1 VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)').bind(p.campaignId,p.epochId,p.epochAt,p.manifestId,p.sourceIdentityRoot,p.allocationHash,p.baseRangePlanHash,p.appendTrancheId,p.originDistrict,p.firstOrdinal,p.lastOrdinal,p.approvalReceipt,p.campaignHash)));
   for(const p of plans){const x=await get(db,campaignSQL,p.campaignId,p.originDistrict);if(!same(x,p,campaignFields))return fail('seed-unverified')}
   return {ok:true,isolatedOnly:true,replayed:false,campaignSlices:3,isolatedCampaignWrites:3,officialWrites:0};
  }catch{return fail('isolated-seed-unavailable',true)}
 }
 async function runSlice(env,sample,authority){
  if(!N(sample)||sample>=3)return fail('sample-not-approved');
  if(busy.has(sample))return fail('sample-busy',true);busy.add(sample);
  let r,q,attempted=false;
  try{const start=now();r=await resolve(env,authority);if(!r)return fail('isolated-pilot-not-approved');const {c,db,ro}=r,s=c.slices[sample],p=await plan(c,s),saved=await get(db,campaignSQL,p.campaignId,p.originDistrict);
   if(!same(saved,p,campaignFields))return fail('isolated-campaign-not-seeded');
   q={...c,...s};const old=await get(db,receiptSQL,c.pilotId,s.originDistrict,s.firstOrdinal);
   if(old){if(!await activeArchive(ro,c))return fail('source-scope-unverified');return view(old,q,true)??fail('isolated-receipt-conflict')}
   const h=await readCompactIdentityReviewLiveScope(ro,c,s.originDistrict,formalCompactIdentityReviewAuthority);if(!h||s.firstOrdinal<h.districtFirst||s.firstOrdinal+s.count-1>h.districtLast)return fail('source-scope-unverified');
   q={...q,worldVersion:h.worldVersion,worldMs:h.processedMs};const beforeSource=now(),v=await C.readFormalPopIdentityBatch(ro,q,C.formalPopIdentityBatchAuthority),afterSource=now();
   const proof=await buildCompactIdentityReviewCommitment(C,v,q,formalCompactIdentityReviewAuthority);if(!proof)return fail('source-batch-unverified',v?.retryable===true);const afterMerkle=now();
   const final=await readCompactIdentityReviewLiveScope(ro,c,s.originDistrict,formalCompactIdentityReviewAuthority);if(!final||final.worldVersion<proof.reviewedWorldVersion||!await resolve(env,authority))return fail('source-or-pilot-closed',true);const beforeSink=now();
   // Historical isolated observation only; source and sink are deliberately
   // distinct transactions. Never claim live/current rights from this receipt.
   attempted=true;
   try{await db.prepare('INSERT INTO world63_pop_compact_identity_review_v1(receipt_id,campaign_id,campaign_hash,identity_scope_hash,epoch_id,epoch_at,manifest_id,source_identity_root,allocation_hash,base_range_plan_hash,append_tranche_id,origin_district,first_ordinal,last_ordinal,reviewed_count,reviewed_bitmap,observed_world_version,observed_world_ms,source_batch_receipt,merkle_root) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)').bind(proof.receiptId,p.campaignId,p.campaignHash,proof.scopeHash,c.epochId,c.epochAt,c.manifestId,c.sourceIdentityRoot,c.allocationHash,c.baseRangePlanHash,c.appendTrancheId,s.originDistrict,s.firstOrdinal,s.firstOrdinal+s.count-1,s.count,proof.reviewedBitmap,proof.reviewedWorldVersion,proof.reviewedWorldMs,proof.sourceBatchReceipt,proof.merkleRoot).run()}catch{const row=await get(db,receiptSQL,c.pilotId,s.originDistrict,s.firstOrdinal);return view(row,q,true)??fail('isolated-commit-conflict',true)}
   const row=await get(db,receiptSQL,c.pilotId,s.originDistrict,s.firstOrdinal),end=now();
   if(!row||row.receipt_id!==proof.receiptId||row.merkle_root!==proof.merkleRoot)return {...fail('isolated-receipt-unknown'),isolatedReceiptWrites:null};
   return view(row,q,false,{preflightMs:Math.max(0,beforeSource-start),verifiedSourceMs:Math.max(0,afterSource-beforeSource),merkleMs:Math.max(0,afterMerkle-afterSource),finalScopeMs:Math.max(0,beforeSink-afterMerkle),isolatedCommitMs:Math.max(0,end-beforeSink),totalMs:Math.max(0,end-start)})??{...fail('isolated-receipt-unknown'),isolatedReceiptWrites:null}
  }catch{if(attempted&&r&&q){try{const row=await get(r.db,receiptSQL,r.c.pilotId,q.originDistrict,q.firstOrdinal);const v=view(row,q,true);if(v)return v}catch{}return {...fail('isolated-receipt-unknown'),isolatedReceiptWrites:null}}return fail('isolated-source-unavailable',true)}finally{busy.delete(sample)}
 }
 async function lookup(env,sample,ordinal,authority){
  try{if(!N(sample)||sample>=3||!N(ordinal))return null;const r=await resolve(env,authority);if(!r)return null;const {c,db,ro}=r,s=c.slices[sample];if(ordinal<s.firstOrdinal||ordinal>=s.firstOrdinal+s.count||!await activeArchive(ro,c)||!await readCompactIdentityReviewLiveScope(ro,c,s.originDistrict,formalCompactIdentityReviewAuthority))return null;
   const row=await get(db,receiptSQL,c.pilotId,s.originDistrict,s.firstOrdinal);if(!view(row,{...c,...s},true))return null;
   const w=await reconstructCompactIdentityReviewWitness({scopeHash:row.identity_scope_hash,merkleRoot:row.merkle_root,firstOrdinal:row.first_ordinal,count:row.reviewed_count},c,ordinal,formalCompactIdentityReviewAuthority);
   return w&&await verifyCompactIdentityReviewWitness(w)?{...w,isolatedOnly:true,formalCheckpoint:false,rightsAuthority:false,currentGameplayState:null,officialWrites:0}:null
  }catch{return null}
 }
 return Object.freeze({seed,runSlice,lookup})
}

