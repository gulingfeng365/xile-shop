// Compact identity-review receipts (not person state or employment authority).
// Every ordinal remains independently resolvable from the existing approved
// signed C38 allocation and deterministic CID. Only actual verified batch
// observations are durably checkpointed; no alias/member/event/asset writes.
import {populationIndexInfo,resolveGeneratedPopulation} from './world63-pop-generated-index.mjs';
import {generatedFormalCidProposal} from './world63-pop-formal-durable.mjs';
export const formalCompactIdentityReviewAuthority=Symbol('server-owned compact identity review/checkpoint');
const N=n=>Number.isSafeInteger(n)&&n>=0,K=x=>typeof x==='string'&&x.length>0&&x.length<=128&&x.trim()===x,H=x=>typeof x==='string'&&/^[0-9a-f]{64}$/.test(x);
const enc=new TextEncoder(),hash=async x=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',enc.encode(JSON.stringify(x)))),b=>b.toString(16).padStart(2,'0')).join('');
const get=(db,s,...a)=>db.prepare(s).bind(...a).first(),districts=new Map(populationIndexInfo().districts.map(x=>[x.district,x]));
const pins=['epochId','epochAt','manifestId','sourceIdentityRoot','allocationHash','baseRangePlanHash','appendTrancheId'],same=(a,b,keys)=>keys.every(k=>a?.[k]===b?.[k]);
const campaignKeys=['campaignId',...pins,'originDistrict','firstOrdinal','lastOrdinal','approvalReceipt'];
const fail=(code,retryable=false)=>({ok:false,code,retryable,identityReviewed:0,newReviewed:0,actualEmploymentAdded:0,identityMembersAdded:0,writes:0});
export async function compactIdentityReviewScopeHash(s){if(!s||!pins.every(k=>Object.hasOwn(s,k))||!K(s.epochId)||!N(s.epochAt)||!pins.slice(2).every(k=>H(s[k])))return null;return hash(['formal-compact-identity-scope-v1',...pins.map(k=>s[k])])}
export async function compactIdentityReviewCampaignHash(c){if(!c||!campaignKeys.every(k=>Object.hasOwn(c,k)))return null;return hash(['formal-compact-review-campaign-v1',...campaignKeys.map(k=>c[k])])}
const epochSQL=`SELECT request_id,world_ms FROM society_receipts WHERE actor='' AND command='initial-national-world' AND delta=0 AND ((request_id='national-initial-world.formal.v1' AND version=1) OR (request_id='national-initial-world.formal.v2' AND version=2)) ORDER BY version DESC LIMIT 1`;
const liveSQL=`SELECT w.version worldVersion,json_extract(w.body,'$.now') processedMs,e.request_id epochId,e.world_ms epochAt,m.manifest_id manifestId,json_extract(m.manifest_json,'$.sourceIdentityRoot') sourceIdentityRoot,m.allocation_hash allocationHash,p.plan_hash baseRangePlanHash,t.tranche_id appendTrancheId,s.origin_district originDistrict,s.ordinal_first districtFirst,s.ordinal_last districtLast
 FROM society_world w CROSS JOIN (${epochSQL}) e JOIN society_pop_generated_policy p ON p.epoch_id=e.request_id AND p.epoch_at=e.world_ms
 JOIN world63_c38_allocation_manifest m ON m.epoch_id=p.epoch_id AND m.epoch_at=p.epoch_at AND m.range_plan_hash=p.plan_hash
 JOIN society_pop_append_tranche_scope t ON t.c38_manifest_id=m.manifest_id AND t.epoch_id=p.epoch_id AND t.epoch_at=p.epoch_at AND t.old_allocation_hash=m.allocation_hash AND t.old_range_hash=m.district_ranges_hash AND t.old_range_plan_hash=p.plan_hash
 JOIN society_pop_append_tranche_activations v ON v.tranche_id=t.tranche_id AND v.epoch_id=p.epoch_id AND v.epoch_at=p.epoch_at
 JOIN society_pop_append_tranche_approvals a ON a.approval_id=v.approval_id AND a.tranche_id=t.tranche_id AND a.expected_world_version=v.world_version
 JOIN society_pop_append_tranche_shards s ON s.tranche_id=t.tranche_id
 WHERE w.singleton=1 AND json_extract(w.body,'$.format')=2 AND e.request_id=?1 AND e.world_ms=?2 AND m.manifest_id=?3 AND t.tranche_id=?4 AND s.origin_district=?5 AND w.version>=p.world_version AND w.version>=v.world_version AND p.generated_count=600000 AND p.linked_old_count=0 AND t.scope_kind='all-complement' AND t.selected_count=24400000 AND t.total_admitted=25000000
 AND NOT EXISTS(SELECT 1 FROM world63_c38_allocation_revocations z WHERE z.manifest_id=m.manifest_id)
 AND NOT EXISTS(SELECT 1 FROM society_pop_append_tranche_revocations z WHERE z.approval_id=v.approval_id OR z.tranche_id=t.tranche_id)`;
const campaignSQL=`SELECT campaign_id campaignId,epoch_id epochId,epoch_at epochAt,manifest_id manifestId,source_identity_root sourceIdentityRoot,allocation_hash allocationHash,base_range_plan_hash baseRangePlanHash,append_tranche_id appendTrancheId,origin_district originDistrict,first_ordinal firstOrdinal,last_ordinal lastOrdinal,approval_receipt approvalReceipt,campaign_hash campaignHash
 FROM world63_pop_compact_review_campaign_v1 c WHERE c.campaign_id=? AND c.origin_district=? AND NOT EXISTS(SELECT 1 FROM world63_pop_compact_review_revocation_v1 z WHERE z.campaign_id=c.campaign_id)`;
const receiptSQL='SELECT * FROM world63_pop_compact_identity_review_v1 WHERE receipt_id=?';
const coverageSQL=`SELECT * FROM world63_pop_compact_identity_review_v1 WHERE epoch_id=? AND epoch_at=? AND manifest_id=? AND append_tranche_id=? AND origin_district=? AND first_ordinal<=? AND last_ordinal>=? ORDER BY first_ordinal DESC LIMIT 2`;
const live=(db,s,d)=>get(db,liveSQL,s.epochId,s.epochAt,s.manifestId,s.appendTrancheId,d);
export async function readCompactIdentityReviewLiveScope(env,s,originDistrict,authority){
 if(authority!==formalCompactIdentityReviewAuthority||!env?.XILE_DB?.prepare||!districts.has(originDistrict)||!s||!pins.slice(2).every(k=>H(s[k])))return null;
 try{const h=await live(env.XILE_DB,s,originDistrict),d=districts.get(originDistrict);return h&&same(h,s,pins)&&h.districtFirst===d.ordinalFirst&&h.districtLast===d.ordinalLast&&N(h.worldVersion)&&N(h.processedMs)?h:null}catch{return null}
}

const bitmap=count=>{const a=new Uint8Array(Math.ceil(count/8));a.fill(255);if(count%8)a[a.length-1]=(1<<(count%8))-1;return a};
const bitmapHex=x=>Array.from(new Uint8Array(x),b=>b.toString(16).padStart(2,'0')).join('');
const leaf=(scopeHash,r)=>hash(['formal-compact-review-leaf-v1',scopeHash,r.ordinal,r.cid,1]);
const pair=(a,b)=>hash(['formal-compact-review-node-v1',a,b]);
async function tree(scopeHash,first,count,epoch,verifiedRows=null){
 const rows=verifiedRows??await Promise.all(Array.from({length:count},async(_,i)=>{const ordinal=first+i,cid=await generatedFormalCidProposal({...epoch,ordinal});if(!K(cid))throw Error('canonical-cid');return {ordinal,cid,generation:1}}));
 if(new Set(rows.map(x=>x.cid)).size!==count)throw Error('cid-collision');
 const levels=[await Promise.all(rows.map(r=>leaf(scopeHash,r)))];
 while(levels.at(-1).length>1){const x=levels.at(-1);levels.push(await Promise.all(Array.from({length:Math.ceil(x.length/2)},(_,i)=>pair(x[2*i],x[2*i+1]??x[2*i]))))}
 return {rows,levels,root:levels.at(-1)[0]}
}
function witness(t,index){let i=index,path=[];for(const level of t.levels.slice(0,-1)){path.push({side:i%2?'left':'right',hash:level[i%2?i-1:i+1]??level[i]});i=Math.floor(i/2)}return path}
export async function verifyCompactIdentityReviewWitness(v){
 if(!v||!H(v.scopeHash)||!H(v.merkleRoot)||!K(v.cid)||!N(v.ordinal)||v.generation!==1||!N(v.firstOrdinal)||!N(v.count)||v.count<1||v.count>512||v.ordinal<v.firstOrdinal||v.ordinal>=v.firstOrdinal+v.count||!Array.isArray(v.witness))return false;
 let n=v.count,i=v.ordinal-v.firstOrdinal,h=await leaf(v.scopeHash,v),depth=0;
 while(n>1){const p=v.witness[depth++],side=i%2?'left':'right';if(!p||p.side!==side||!H(p.hash)||i%2===0&&i+1===n&&p.hash!==h)return false;h=side==='left'?await pair(p.hash,h):await pair(h,p.hash);i=Math.floor(i/2);n=Math.ceil(n/2)}
 return depth===v.witness.length&&h===v.merkleRoot
}
// Reusable exact commitment for a verified in-memory C38 batch; no rights or writes.
export async function buildCompactIdentityReviewCommitment(C,v,q,authority){
 if(authority!==formalCompactIdentityReviewAuthority||!v?.ok||!same(v.scope,q,pins)||v.scope.worldVersion<q.worldVersion||v.scope.worldMs<q.worldMs||v.originDistrict!==q.originDistrict||v.firstOrdinal!==q.firstOrdinal||v.count!==q.count||v.writes!==0||v.actualEmploymentAdded!==0||!Array.isArray(v.rows)||v.rows.length!==q.count||v.rows.some((r,i)=>r.ordinal!==q.firstOrdinal+i||!/^npc-cid-[0-9a-f]{64}$/.test(r.registeredCid)||r.generation!==1))return null;
 const proof=await C?.verifyFormalPopIdentityBatchReceipt(v,q,C.formalPopIdentityBatchAuthority);if(!proof?.ok||!H(proof.batchReceipt))return null;
 const scopeHash=await compactIdentityReviewScopeHash(q);if(!scopeHash||!N(q.count)||q.count<1||q.count>512)return null;
 const receiptId=await hash(['formal-compact-review-slice-v1',scopeHash,q.originDistrict,q.firstOrdinal,q.count]),t=await tree(scopeHash,q.firstOrdinal,q.count,q,v.rows.map(r=>({ordinal:r.ordinal,cid:r.registeredCid,generation:1})));
 return {scopeHash,receiptId,merkleRoot:t.root,sourceBatchReceipt:proof.batchReceipt,reviewedBitmap:bitmap(q.count),reviewedWorldVersion:v.scope.worldVersion,reviewedWorldMs:v.scope.worldMs,reviewedCount:q.count};
}
export async function reconstructCompactIdentityReviewWitness(r,s,ordinal,authority){
 if(authority!==formalCompactIdentityReviewAuthority||!r||!N(ordinal)||!N(r.firstOrdinal)||!N(r.count)||r.count<1||r.count>512||ordinal<r.firstOrdinal||ordinal>=r.firstOrdinal+r.count||!H(r.scopeHash)||!H(r.merkleRoot)||r.scopeHash!==await compactIdentityReviewScopeHash(s))return null;
 const t=await tree(r.scopeHash,r.firstOrdinal,r.count,s);if(t.root!==r.merkleRoot)return null;const x=t.rows[ordinal-r.firstOrdinal],v={...x,scopeHash:r.scopeHash,merkleRoot:r.merkleRoot,firstOrdinal:r.firstOrdinal,count:r.count,witness:witness(t,ordinal-r.firstOrdinal)};
 return await verifyCompactIdentityReviewWitness(v)?v:null
}
const valid=(q,d)=>d&&K(q.campaignId)&&K(q.epochId)&&N(q.epochAt)&&N(q.worldVersion)&&q.worldVersion>=1&&N(q.worldMs)&&q.worldMs>=q.epochAt&&N(q.firstOrdinal)&&N(q.count)&&q.count>=1&&q.count<=512&&q.firstOrdinal>=d.ordinalFirst&&q.firstOrdinal+q.count-1<=d.ordinalLast&&pins.slice(2).every(k=>H(q[k]));
const authorizedSummary=async(C,env,s)=>{const b=await C.readFormalC38Bridge(env),v=await b?.bridge?.readVerifiedManifestSummary(C.identityBridgeAuthority);return v&&same(v,s,['epochId','epochAt','manifestId','sourceIdentityRoot','allocationHash'])&&v.rangePlanHash===s.baseRangePlanHash&&v.aliasOnly===true&&v.authorizesAssets===false&&v.authorizesEmployment===false?true:false};
function receiptView(r,q,scopeHash,id,replayed){
 if(!r||r.receipt_id!==id||r.identity_scope_hash!==scopeHash||r.epoch_id!==q.epochId||r.epoch_at!==q.epochAt||r.manifest_id!==q.manifestId||r.source_identity_root!==q.sourceIdentityRoot||r.allocation_hash!==q.allocationHash||r.base_range_plan_hash!==q.baseRangePlanHash||r.append_tranche_id!==q.appendTrancheId||r.origin_district!==q.originDistrict||r.first_ordinal!==q.firstOrdinal||r.last_ordinal!==q.firstOrdinal+q.count-1||r.reviewed_count!==q.count||!H(r.merkle_root)||!H(r.source_batch_receipt))return null;
 return {ok:true,contract:'formal-compact-identity-review-receipt-v1',receiptId:id,scopeHash,originDistrict:q.originDistrict,firstOrdinal:q.firstOrdinal,count:q.count,identityReviewed:q.count,newReviewed:replayed?0:q.count,reviewedWorldVersion:r.observed_world_version,reviewedWorldMs:r.observed_world_ms,merkleRoot:r.merkle_root,replayed,identityMembersAdded:0,actualEmploymentAdded:0,householdEventsAdded:0,writes:replayed?0:1,stateAuthority:false}
}
export function createCompactIdentityReviewLedger({c38:C,readApprovedReviewScope}={}){
 const busy=new Set(),cache=new Map();let active=0;
 async function commit(env,q,authority){
  if(authority!==formalCompactIdentityReviewAuthority||typeof readApprovedReviewScope!=='function'||!C?.readFormalPopIdentityBatch||!C?.verifyFormalPopIdentityBatchReceipt)return fail('internal-owner-required');
  const d=districts.get(q?.originDistrict);if(!valid(q,d)||!env?.XILE_DB?.prepare)return fail('invalid-review-slice');
  const lock=q.campaignId+':'+q.originDistrict;if(active>=4||busy.has(lock))return fail('district-busy',true);busy.add(lock);active++;
  const db=env.XILE_DB;let id,scopeHash,attempted=false;
  try{
   const c=await get(db,campaignSQL,q.campaignId,q.originDistrict),approved=await readApprovedReviewScope(env,q);
   if(!c||approved?.verified!==true||!same(c,approved,campaignKeys)||approved.campaignHash!==c.campaignHash||await compactIdentityReviewCampaignHash(c)!==c.campaignHash||!same(c,q,pins)||q.firstOrdinal<c.firstOrdinal||q.firstOrdinal+q.count-1>c.lastOrdinal)return fail('review-campaign-not-approved');
   const h=await live(db,q,q.originDistrict);if(!h||!same(h,q,pins)||h.worldVersion<q.worldVersion||h.districtFirst!==d.ordinalFirst||h.districtLast!==d.ordinalLast)return fail('review-scope-unavailable');
   scopeHash=await compactIdentityReviewScopeHash(q);id=await hash(['formal-compact-review-slice-v1',scopeHash,q.originDistrict,q.firstOrdinal,q.count]);
   const prior=await get(db,receiptSQL,id);
   if(prior){if(!await authorizedSummary(C,env,q))return fail('identity-source-revoked');return receiptView(prior,q,scopeHash,id,true)??fail('review-receipt-conflict')}
   const v=await C.readFormalPopIdentityBatch(env,q,C.formalPopIdentityBatchAuthority);
   if(!v?.ok||!same(v.scope,q,pins)||v.scope.worldVersion<q.worldVersion||v.scope.worldMs<q.worldMs||v.originDistrict!==q.originDistrict||v.firstOrdinal!==q.firstOrdinal||v.count!==q.count||v.writes!==0||v.actualEmploymentAdded!==0||!Array.isArray(v.rows)||v.rows.length!==q.count)return fail('source-review-unverified',v?.retryable===true);
   const proof=await C.verifyFormalPopIdentityBatchReceipt(v,q,C.formalPopIdentityBatchAuthority);if(!proof?.ok||!H(proof.batchReceipt))return fail('source-review-proof-unverified');
   // The same-instance verified C38 receipt has already checked every canonical CID.
   // Build from those exact verified leaves; independent lookup recomputes via the canonical resolver.
   if(v.rows.some((r,i)=>r.ordinal!==q.firstOrdinal+i||!/^npc-cid-[0-9a-f]{64}$/.test(r.registeredCid)||r.generation!==1))return fail('canonical-identity-mismatch');
   const t=await tree(scopeHash,q.firstOrdinal,q.count,q,v.rows.map(r=>({ordinal:r.ordinal,cid:r.registeredCid,generation:1})));
   const again=await readApprovedReviewScope(env,q);if(again?.verified!==true||!same(c,again,campaignKeys)||again.campaignHash!==c.campaignHash)return fail('review-campaign-changed',true);
   attempted=true;
   try{await db.prepare('INSERT INTO world63_pop_compact_identity_review_v1(receipt_id,campaign_id,campaign_hash,identity_scope_hash,epoch_id,epoch_at,manifest_id,source_identity_root,allocation_hash,base_range_plan_hash,append_tranche_id,origin_district,first_ordinal,last_ordinal,reviewed_count,reviewed_bitmap,observed_world_version,observed_world_ms,source_batch_receipt,merkle_root) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)').bind(id,c.campaignId,c.campaignHash,scopeHash,q.epochId,q.epochAt,q.manifestId,q.sourceIdentityRoot,q.allocationHash,q.baseRangePlanHash,q.appendTrancheId,q.originDistrict,q.firstOrdinal,q.firstOrdinal+q.count-1,q.count,bitmap(q.count),v.scope.worldVersion,v.scope.worldMs,proof.batchReceipt,t.root).run()}catch{const row=await get(db,receiptSQL,id);return receiptView(row,q,scopeHash,id,true)??fail('review-commit-conflict',true)}
   const result=receiptView(await get(db,receiptSQL,id),q,scopeHash,id,false);if(!result||result.merkleRoot!==t.root)return {...fail('review-receipt-unknown'),writes:null,receiptCommitUnknown:true};
   cache.set(id,t);if(cache.size>16)cache.delete(cache.keys().next().value);return result
  }catch{if(attempted){try{const v=receiptView(await get(db,receiptSQL,id),q,scopeHash,id,true);if(v)return v}catch{}return {...fail('review-receipt-unknown'),writes:null,receiptCommitUnknown:true}}return fail('review-source-unavailable',true)}
  finally{busy.delete(lock);active--;}
 }
 async function lookup(env,q,authority){
  if(authority!==formalCompactIdentityReviewAuthority||!q||!N(q.ordinal)||q.ordinal<1||q.ordinal>25000000||!env?.XILE_DB?.prepare||!pins.slice(2).every(k=>H(q[k])))return null;
  try{const b=resolveGeneratedPopulation(q.ordinal,q);if(!b)return null;const db=env.XILE_DB,h=await live(db,q,b.baselineDistrict);if(!h||!same(h,q,pins)||!await authorizedSummary(C,env,q))return null;
   const rows=(await db.prepare(coverageSQL).bind(q.epochId,q.epochAt,q.manifestId,q.appendTrancheId,b.baselineDistrict,q.ordinal,q.ordinal).all()).results;if(rows.length!==1)return null;const r=rows[0],scopeHash=await compactIdentityReviewScopeHash(q);
   if(r.identity_scope_hash!==scopeHash||r.source_identity_root!==q.sourceIdentityRoot||r.allocation_hash!==q.allocationHash||r.base_range_plan_hash!==q.baseRangePlanHash||r.observed_world_version>h.worldVersion||r.receipt_id!==await hash(['formal-compact-review-slice-v1',scopeHash,b.baselineDistrict,r.first_ordinal,r.reviewed_count])||r.reviewed_count!==r.last_ordinal-r.first_ordinal+1||r.reviewed_count<1||r.reviewed_count>512||bitmapHex(r.reviewed_bitmap)!==bitmapHex(bitmap(r.reviewed_count)))return null;
   let t=cache.get(r.receipt_id);if(!t||t.root!==r.merkle_root){t=await tree(scopeHash,r.first_ordinal,r.reviewed_count,q);if(t.root!==r.merkle_root)return null;cache.set(r.receipt_id,t);if(cache.size>16)cache.delete(cache.keys().next().value)}
   const i=q.ordinal-r.first_ordinal,x=t.rows[i];if(!x)return null;
   const v={ok:true,contract:'formal-compact-individual-review-witness-v1',ordinal:x.ordinal,cid:x.cid,generation:1,scopeHash,receiptId:r.receipt_id,firstOrdinal:r.first_ordinal,count:r.reviewed_count,merkleRoot:r.merkle_root,witness:witness(t,i),reviewedWorldVersion:r.observed_world_version,reviewedWorldMs:r.observed_world_ms,identityReviewed:true,actualCurrentState:null,stateAuthority:false,rightsAuthority:false,identityMembersAdded:0,writes:0};
   return await verifyCompactIdentityReviewWitness(v)?v:null
  }catch{return null}
 }
 return Object.freeze({commit,lookup})
}
// Individual current household/occupation/attendance/life state continues to
// come only from the existing owners' sparse durable canonical event ledger.
