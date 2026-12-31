// Server-only unactivated append tranche store. National owner must integrate
// trusted C38 archive/selection and actual collision clearance; no public route.
// The original 600k admission resolver and C38 alias guard remain independent.
import {populationBaselineV1} from './world63-pop-generated-baseline-v1.mjs';
import {verifyAppendTrancheCandidate} from './world63-c38-append-tranche-resolver.mjs';
import {buildCapacityCandidate} from './world63-c38-full-complement-capacity.mjs';
export const generatedTrancheAuthority=Symbol('verified formal append tranche owner');
const DOMAIN='world63-c38-append-tranche-v1',APPROVAL=DOMAIN+'-approval',REVOCATION=DOMAIN+'-revocation',P=25000000,OLD=600000;
const H=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x),S=x=>typeof x==='string'&&x.length>0&&x.length<=160&&x.trim()===x,N=x=>Number.isSafeInteger(x)&&x>=0;
const kinds=new Set(['all-complement','historical-selected-subset']),enc=new TextEncoder(),dec=new TextDecoder();
const hash=async x=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',typeof x==='string'?enc.encode(x):x)),b=>b.toString(16).padStart(2,'0')).join('');
const bytes=x=>x instanceof Uint8Array?x:new Uint8Array(x),hex=x=>Array.from(bytes(x),b=>b.toString(16).padStart(2,'0')).join('');
const unhex=x=>{if(typeof x!=='string'||x.length%2||!/^[a-f0-9]+$/.test(x))throw Error('invalid bitmap');return Uint8Array.from(x.match(/../g),b=>parseInt(b,16))};
const fail=code=>({ok:false,code,writes:0}),q=(db,s,...a)=>db.prepare(s).bind(...a),first=(db,s,...a)=>q(db,s,...a).first(),all=async(db,s,...a)=>(await q(db,s,...a).all()).results;
const run=(db,s,...a)=>q(db,s,...a).run(),bit=(b,i)=>(b[i>>3]>>(i&7))&1;
const pop=new Uint8Array(256);for(let i=1;i<256;i++)pop[i]=pop[i>>1]+(i&1);
const epochSql="SELECT request_id,world_ms FROM society_receipts WHERE actor='' AND command='initial-national-world' AND delta=0 ORDER BY version DESC LIMIT 1";
async function oldHead(db,epochId,epochAt){
 const x=await first(db,`SELECT w.version,e.request_id epoch_id,e.world_ms epoch_at,p.plan_hash,p.generated_count,p.linked_old_count,p.world_version
 FROM society_world w CROSS JOIN (${epochSql}) e JOIN society_pop_generated_policy p ON p.epoch_id=e.request_id AND p.epoch_at=e.world_ms
 WHERE w.singleton=1 AND json_extract(w.body,'$.format')=2`);
 return x&&x.epoch_id===epochId&&x.epoch_at===epochAt&&x.generated_count===OLD&&x.linked_old_count===0&&x.version>=x.world_version&&H(x.plan_hash)?x:null;
}
async function oldBaseline(db,epochId,epochAt){
 const h=await oldHead(db,epochId,epochAt);if(!h)return null;
 const r=await all(db,'SELECT origin_district,ranges_json FROM society_pop_generated_ranges WHERE epoch_id=? AND epoch_at=?',epochId,epochAt),by=new Map(r.map(x=>[x.origin_district,JSON.parse(x.ranges_json)]));
 let p=1,n=0;const districts=populationBaselineV1.map(([originDistrict,city,size])=>{const d={originDistrict,city,ordinalFirst:p,ordinalLast:p+size-1,ranges:by.get(originDistrict)};p+=size;let prior=d.ordinalFirst-1;if(!Array.isArray(d.ranges))throw Error('missing old district');for(const [a,b] of d.ranges){if(!N(a)||!N(b)||a<=prior||a<d.ordinalFirst||b<a||b>d.ordinalLast)throw Error('bad old ranges');prior=b;n+=b-a+1}return d});
 if(r.length!==296||by.size!==296||p!==P+1||n!==OLD)return null;return {...h,districts,rangeHash:await hash(JSON.stringify(districts))};
}
const contextMatch=(ctx,old)=>ctx?.verified===true&&ctx.epochId===old.epoch_id&&ctx.epochAt===old.epoch_at&&ctx.oldRangePlanHash===old.plan_hash&&ctx.oldRangeHash===old.rangeHash&&[ctx.manifestId,ctx.allocationHash,ctx.sourceCatalogHash].every(H);
const contextScopeMatch=(ctx,s)=>ctx?.verified===true&&ctx.epochId===s.epoch_id&&ctx.epochAt===s.epoch_at&&ctx.oldRangePlanHash===s.old_range_plan_hash&&ctx.oldRangeHash===s.old_range_hash&&ctx.manifestId===s.c38_manifest_id&&ctx.allocationHash===s.old_allocation_hash&&ctx.sourceCatalogHash===s.source_catalog_hash;
const scopeKeys=['epochId','epochAt','scopeKind','oldRangePlanHash','oldRangeHash','allocationHash','manifestId','sourceCatalogHash','sourceBitmapRoot','bitmapRoot','selectedCount','totalAdmitted'];
function scopeValues(s){return scopeKeys.map(k=>s[k])}
function scopeFromRow(s){return {epochId:s.epoch_id,epochAt:s.epoch_at,scopeKind:s.scope_kind,oldRangePlanHash:s.old_range_plan_hash,oldRangeHash:s.old_range_hash,allocationHash:s.old_allocation_hash,manifestId:s.c38_manifest_id,sourceCatalogHash:s.source_catalog_hash,sourceBitmapRoot:s.source_bitmap_root,bitmapRoot:s.bitmap_root,selectedCount:s.selected_count,totalAdmitted:s.total_admitted}}
async function scopeId(s){return hash(JSON.stringify([DOMAIN,...scopeValues(s)]))}
async function checkedShard(row,d){
 const a=bytes(row.data),n=d.ordinalLast-d.ordinalFirst+1;if(row.originDistrict!==d.originDistrict||row.first!==d.ordinalFirst||row.last!==d.ordinalLast||a.length!==Math.ceil(n/8)||!N(row.selectedCount))throw Error('district scope mismatch');
 let count=0;for(const b of a)count+=pop[b];if(count!==row.selectedCount)throw Error('bitmap count mismatch');for(let i=n;i<a.length*8;i++)if(bit(a,i))throw Error('padding selected');for(const [x,y] of d.ranges)for(let i=x;i<=y;i++)if(bit(a,i-d.ordinalFirst))throw Error('old 600k overlap');
 const bitmapSha=await hash(a);if(row.bitmapSha&&row.bitmapSha!==bitmapSha)throw Error('shard hash mismatch');
 return {originDistrict:row.originDistrict,first:row.first,last:row.last,selectedCount:count,bitmapSha,data:a};
}
const shardRoot=async rows=>hash(JSON.stringify(rows.map(r=>[r.originDistrict,r.first,r.last,r.selectedCount,r.bitmapSha])));
async function snapshot(db){
 const rows=await all(db,'SELECT kind,row_key,cid,generation,ordinal,epoch_id,epoch_at,source_kind,manifest_id,source_ordinal FROM society_pop_append_identity_snapshot_v1 ORDER BY kind,row_key,cid,generation,ordinal,epoch_id,epoch_at,source_kind,manifest_id,source_ordinal');
 const stable=rows.map(r=>Object.fromEntries(['kind','row_key','cid','generation','ordinal','epoch_id','epoch_at','source_kind','manifest_id','source_ordinal'].map(k=>[k,r[k]]))),json=JSON.stringify(stable);
 if(new Set(stable.map(r=>r.kind+'\u0000'+r.row_key)).size!==stable.length||enc.encode(json).length>1500000)throw Error('identity clearance snapshot invalid or too large');
 return {rows:stable.length,json,hash:await hash(json)}
}
export async function readAppendIdentityClearanceSnapshot(db,authority){if(authority!==generatedTrancheAuthority)return null;try{const x=await snapshot(db);return {identitySnapshotHash:x.hash,namespaceRows:x.rows,writes:0}}catch{return null}}
const approvalKeys=['approvalId','trancheId',...scopeKeys,'expectedWorldVersion','collisionSweepSha','identitySnapshotHash','ownerKeyId','issuedAt','expiresAt'];
const revokeKeys=['revocationId','approvalId','trancheId','ownerKeyId','revokedAt'];
function exact(x,keys){return x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===keys.length&&keys.every(k=>Object.hasOwn(x,k))}
export function appendApprovalManifestBytes(p){
 if(!exact(p,approvalKeys)||!S(p.approvalId)||!H(p.trancheId)||!S(p.epochId)||!N(p.epochAt)||!kinds.has(p.scopeKind)||![p.oldRangePlanHash,p.oldRangeHash,p.allocationHash,p.manifestId,p.sourceCatalogHash,p.sourceBitmapRoot,p.bitmapRoot,p.collisionSweepSha,p.identitySnapshotHash].every(H)||!N(p.selectedCount)||p.selectedCount<1||p.selectedCount>P-OLD||p.totalAdmitted!==OLD+p.selectedCount||p.scopeKind==='all-complement'&&p.selectedCount!==P-OLD||!N(p.expectedWorldVersion)||p.expectedWorldVersion<1||!S(p.ownerKeyId)||!N(p.issuedAt)||!N(p.expiresAt)||p.expiresAt<=p.issuedAt)throw Error('invalid approval payload');
 return enc.encode(JSON.stringify([APPROVAL,...approvalKeys.map(k=>p[k])]));
}
export function appendRevocationManifestBytes(p){if(!exact(p,revokeKeys)||!S(p.revocationId)||!S(p.approvalId)||!H(p.trancheId)||!S(p.ownerKeyId)||!N(p.revokedAt))throw Error('invalid revocation');return enc.encode(JSON.stringify([REVOCATION,...revokeKeys.map(k=>p[k])]))}
function approvalFromRows(a,s){return {approvalId:a.approval_id,trancheId:a.tranche_id,...scopeFromRow(s),expectedWorldVersion:a.expected_world_version,collisionSweepSha:a.collision_sweep_sha,identitySnapshotHash:a.identity_snapshot_hash,ownerKeyId:a.owner_key_id,issuedAt:a.issued_at,expiresAt:a.expires_at}}
const signatureHash=(manifest,sig)=>hash(dec.decode(manifest)+':'+sig);
async function verifySigned(readOwner,keyId,manifest,sig){if(typeof sig!=='string'||!/^[a-f0-9]{128}$/.test(sig))return false;const owner=await readOwner(keyId);return owner?.active===true&&owner.domain===DOMAIN&&owner.key?.type==='public'&&owner.key.algorithm?.name==='Ed25519'&&owner.key.usages.includes('verify')&&await crypto.subtle.verify('Ed25519',owner.key,unhex(sig),manifest)}
const sameManifest=(s,p)=>scopeKeys.every(k=>scopeFromRow(s)[k]===p[k]);
const scopeInsert='INSERT INTO society_pop_append_tranche_scope VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)';
const shardInsert='INSERT INTO society_pop_append_tranche_shards VALUES(?,?,?,?,?,?,?)';
const approvalInsert='INSERT INTO society_pop_append_tranche_approvals VALUES(?,?,?,?,?,?,?,?,?,?,?)';
const activationInsert='INSERT INTO society_pop_append_tranche_activations VALUES(?,?,?,?,?,?,?,?)';
const revokeInsert='INSERT INTO society_pop_append_tranche_revocations VALUES(?,?,?,?,?,?,?)';
async function readScope(db,id){return first(db,'SELECT * FROM society_pop_append_tranche_scope WHERE tranche_id=?',id)}
async function persistedScope(db,s,old){
 const rows=await all(db,'SELECT origin_district,ordinal_first,ordinal_last,selected_count,bitmap_sha,length(bitmap_blob) bytes FROM society_pop_append_tranche_shards WHERE tranche_id=? ORDER BY ordinal_first',s.tranche_id);
 if(rows.length!==296||old.rangeHash!==s.old_range_hash||old.plan_hash!==s.old_range_plan_hash)return false;
 const checked=[];let n=0;
 // Bound each actual D1 read batch by payload bytes instead of exporting all
 // 3.1MB bitmaps in one response. Hash stored bytes, not only claimed metadata.
 for(let i=0;i<rows.length;){let j=i,raw=0;while(j<rows.length&&j<i+8&&(j===i||raw+rows[j].bytes<=400000)){raw+=rows[j].bytes;j++}
  const batch=await db.batch(rows.slice(i,j).map(r=>q(db,'SELECT bitmap_blob FROM society_pop_append_tranche_shards WHERE tranche_id=? AND origin_district=?',s.tranche_id,r.origin_district)));
  if(batch.length!==j-i)return false;for(let k=i;k<j;k++){const r=rows[k],result=batch[k-i];if(result.success===false||result.results?.length!==1)return false;const x=await checkedShard({originDistrict:r.origin_district,first:r.ordinal_first,last:r.ordinal_last,selectedCount:r.selected_count,bitmapSha:r.bitmap_sha,data:result.results[0].bitmap_blob},old.districts[k]);checked.push({originDistrict:x.originDistrict,first:x.first,last:x.last,selectedCount:x.selectedCount,bitmapSha:x.bitmapSha});n+=x.selectedCount}i=j
 }
 return n===s.selected_count&&await shardRoot(checked)===s.bitmap_root&&await scopeId(scopeFromRow(s))===s.tranche_id;
}
export function createAppendTrancheStore({db,readTrustedContext,readTrustedSelection,readTrustedOwnerKey,readCollisionClearance,now=Date.now}={}){
 if(!db?.prepare||!db?.batch||![readTrustedContext,readTrustedOwnerKey,readCollisionClearance,now].every(x=>typeof x==='function'))throw Error('unconfigured append owner');
 async function stage({epochId,epochAt,scopeKind,candidate}={},authority){
  if(authority!==generatedTrancheAuthority||!kinds.has(scopeKind))return fail('append-owner-required');
  try{
   const old=await oldBaseline(db,epochId,epochAt);if(!old)return fail('append-old-policy-unavailable');const ctx=await readTrustedContext({epochId,epochAt});if(!contextMatch(ctx,old))return fail('append-source-context-invalid');
   let rows,sourceBitmapRoot;
   if(scopeKind==='all-complement'){
    if(candidate!==undefined)return fail('append-full-scope-candidate-not-accepted');const full=buildCapacityCandidate(old.districts);rows=full.shards.map(s=>({originDistrict:s.originDistrict,first:s.first,last:s.last,selectedCount:s.proposed,data:s.bytes}));
   }else{
    if(typeof readTrustedSelection!=='function'||!candidate?.meta)return fail('append-source-selection-required');
    const cert=await readTrustedSelection({epochId,epochAt,manifestId:ctx.manifestId,sourceBitmapRoot:candidate.meta.bitmapRoot});
    if(cert?.verified!==true||cert.manifestId!==ctx.manifestId||cert.bitmapRoot!==candidate.meta.bitmapRoot||cert.sourceHash!==ctx.sourceCatalogHash)return fail('append-selection-proof-invalid');
    const checked=await verifyAppendTrancheCandidate(candidate,{epochId,epochAt,districts:old.districts},{manifestId:ctx.manifestId,rangePlanHash:old.plan_hash,allocationHash:ctx.allocationHash,sourceHash:ctx.sourceCatalogHash,bitmapRoot:cert.bitmapRoot});
    if(checked.newProposed!==cert.selectedCount)return fail('append-selection-count-mismatch');
    rows=candidate.rows.map(r=>({originDistrict:r.originDistrict,first:r.first,last:r.last,selectedCount:r.newCount,data:unhex(r.bitmapHex),bitmapSha:r.bitmapSha}));sourceBitmapRoot=cert.bitmapRoot;
   }
   const checked=[];let selectedCount=0;for(let i=0;i<296;i++){const x=await checkedShard(rows[i],old.districts[i]);checked.push(x);selectedCount+=x.selectedCount}
   if(!N(selectedCount)||selectedCount<1||selectedCount>P-OLD||scopeKind==='all-complement'&&selectedCount!==P-OLD)return fail('append-population-conservation');
   const root=await shardRoot(checked);const desc={epochId,epochAt,scopeKind,oldRangePlanHash:old.plan_hash,oldRangeHash:old.rangeHash,allocationHash:ctx.allocationHash,manifestId:ctx.manifestId,sourceCatalogHash:ctx.sourceCatalogHash,sourceBitmapRoot:sourceBitmapRoot??root,bitmapRoot:root,selectedCount,totalAdmitted:OLD+selectedCount};const trancheId=await scopeId(desc);
   let stored=await readScope(db,trancheId),writes=0;if(!stored){await run(db,scopeInsert,trancheId,...scopeValues(desc));writes++;stored=await readScope(db,trancheId)}
   if(!stored||!sameManifest(stored,desc))return fail('append-scope-conflict');
   const prev=new Map((await all(db,'SELECT origin_district,ordinal_first,ordinal_last,selected_count,bitmap_sha FROM society_pop_append_tranche_shards WHERE tranche_id=?',trancheId)).map(r=>[r.origin_district,r]));
   const pending=[];for(const r of checked){const old=prev.get(r.originDistrict);if(old){if(old.ordinal_first!==r.first||old.ordinal_last!==r.last||old.selected_count!==r.selectedCount||old.bitmap_sha!==r.bitmapSha)return fail('append-staged-shard-conflict');continue}pending.push(q(db,shardInsert,trancheId,r.originDistrict,r.first,r.last,r.selectedCount,r.data.buffer.slice(r.data.byteOffset,r.data.byteOffset+r.data.byteLength),r.bitmapSha))}
   for(let i=0;i<pending.length;i+=8){const out=await db.batch(pending.slice(i,i+8));if(out.some(x=>x.success===false))throw Error('append staging write failed');writes+=out.length}
   if(!await persistedScope(db,stored,old))return fail('append-persisted-scope-invalid');
   return {ok:true,trancheId,scope:desc,shards:296,staged:true,activated:false,writes};
  }catch{return {ok:false,code:'append-stage-incomplete-or-conflict',writes:null,requiresRecheck:true}}
 }
 async function approve({payload:p,signature}={},authority){
  if(authority!==generatedTrancheAuthority)return fail('append-owner-required');try{
   const m=appendApprovalManifestBytes(p),approvalHash=await signatureHash(m,signature),s=await readScope(db,p.trancheId);if(!s||!sameManifest(s,p)||await scopeId(scopeFromRow(s))!==p.trancheId)return fail('append-scope-mismatch');
   if(!await verifySigned(readTrustedOwnerKey,p.ownerKeyId,m,signature))return fail('append-approval-signature-invalid');
   const prior=await first(db,'SELECT approval_hash,tranche_id FROM society_pop_append_tranche_approvals WHERE approval_id=?',p.approvalId);if(prior)return prior.approval_hash===approvalHash&&prior.tranche_id===p.trancheId?{ok:true,replay:true,writes:0}:fail('append-approval-conflict');
   if(now()<p.issuedAt||now()>=p.expiresAt)return fail('append-approval-expired');
   const old=await oldBaseline(db,p.epochId,p.epochAt),ctx=await readTrustedContext({epochId:p.epochId,epochAt:p.epochAt});if(!old||old.version!==p.expectedWorldVersion||!contextScopeMatch(ctx,s)||!await persistedScope(db,s,old))return fail('append-scope-version-mismatch');
   const live=await snapshot(db),clear=await readCollisionClearance({epochId:p.epochId,epochAt:p.epochAt,trancheId:p.trancheId,scopeHash:p.trancheId,collisionSweepSha:p.collisionSweepSha,identitySnapshotHash:p.identitySnapshotHash});
   if(live.hash!==p.identitySnapshotHash||clear?.verified!==true||clear.fullDomainPopulation!==P||clear.collisionSweepSha!==p.collisionSweepSha||clear.identitySnapshotHash!==live.hash)return fail('append-collision-clearance-invalid');
   const wr=await run(db,approvalInsert,p.approvalId,p.trancheId,p.ownerKeyId,p.issuedAt,p.expiresAt,p.expectedWorldVersion,p.collisionSweepSha,p.identitySnapshotHash,live.json,signature,approvalHash);if(wr?.success===false)throw Error('approval write rejected');
   return {ok:true,approvalId:p.approvalId,approvalHash,activated:false,writes:1};
  }catch{return {ok:false,code:'append-approval-rejected-or-unknown',writes:null,requiresRecheck:true}}
 }
 async function activate({approvalId,activationId}={},authority){
  if(authority!==generatedTrancheAuthority||!S(approvalId)||!S(activationId))return fail('append-owner-required');
  try{
   const a=await first(db,'SELECT * FROM society_pop_append_tranche_approvals WHERE approval_id=?',approvalId),s=a&&await readScope(db,a.tranche_id);if(!a||!s)return fail('append-approval-not-found');
   const revoked=await first(db,'SELECT revocation_id FROM society_pop_append_tranche_revocations WHERE approval_id=?',approvalId);if(revoked)return fail('append-approval-revoked');
   const p=approvalFromRows(a,s),m=appendApprovalManifestBytes(p);if(await signatureHash(m,a.signature_hex)!==a.approval_hash||!await verifySigned(readTrustedOwnerKey,p.ownerKeyId,m,a.signature_hex))return fail('append-approval-signature-invalid');
   const prior=await first(db,'SELECT * FROM society_pop_append_tranche_activations WHERE epoch_id=? AND epoch_at=?',p.epochId,p.epochAt);if(prior)return prior.approval_id===approvalId&&prior.activation_id===activationId&&prior.tranche_id===p.trancheId?{ok:true,replay:true,receiptHash:prior.receipt_hash,writes:0}:fail('append-epoch-already-activated');
   const t=now(),old=await oldHead(db,p.epochId,p.epochAt),ctx=await readTrustedContext({epochId:p.epochId,epochAt:p.epochAt});if(t<p.issuedAt||t>=p.expiresAt||!old||old.version!==p.expectedWorldVersion||old.plan_hash!==p.oldRangePlanHash||!contextScopeMatch(ctx,s))return fail('append-activation-version-invalid');
   const live=await snapshot(db),clear=await readCollisionClearance({epochId:p.epochId,epochAt:p.epochAt,trancheId:p.trancheId,scopeHash:p.trancheId,collisionSweepSha:p.collisionSweepSha,identitySnapshotHash:p.identitySnapshotHash});
   if(live.hash!==p.identitySnapshotHash||clear?.verified!==true||clear.fullDomainPopulation!==P||clear.collisionSweepSha!==p.collisionSweepSha||clear.identitySnapshotHash!==live.hash)return fail('append-collision-clearance-invalid');
   const receiptHash=await hash(JSON.stringify([DOMAIN,'activation',activationId,approvalId,p.trancheId,p.epochId,p.epochAt,p.expectedWorldVersion,t,a.approval_hash]));
   const wr=await run(db,activationInsert,activationId,p.trancheId,approvalId,p.epochId,p.epochAt,p.expectedWorldVersion,t,receiptHash);if(wr?.success===false)throw Error('activation rejected');
   return {ok:true,activationId,trancheId:p.trancheId,selectedCount:p.selectedCount,totalAdmitted:p.totalAdmitted,receiptHash,addedPopulation:0,writes:1};
  }catch{
   try{const prior=await first(db,'SELECT * FROM society_pop_append_tranche_activations WHERE activation_id=? AND approval_id=?',activationId,approvalId);if(prior&&!await first(db,'SELECT revocation_id FROM society_pop_append_tranche_revocations WHERE approval_id=?',approvalId))return {ok:true,replay:true,receiptHash:prior.receipt_hash,writes:0,receiptRecovered:true}}catch{}
   return {ok:false,code:'append-activation-CAS-rejected-or-unknown',writes:null,requiresRecheck:true};
  }
 }
 async function revoke({payload:p,signature}={},authority){
  if(authority!==generatedTrancheAuthority)return fail('append-owner-required');try{
   const m=appendRevocationManifestBytes(p),rh=await signatureHash(m,signature);if(!await verifySigned(readTrustedOwnerKey,p.ownerKeyId,m,signature)||p.revokedAt>now())return fail('append-revocation-signature-invalid');
   const a=await first(db,'SELECT tranche_id,issued_at FROM society_pop_append_tranche_approvals WHERE approval_id=?',p.approvalId);if(!a||a.tranche_id!==p.trancheId||p.revokedAt<a.issued_at)return fail('append-revocation-scope-mismatch');
   const old=await first(db,'SELECT revocation_hash FROM society_pop_append_tranche_revocations WHERE approval_id=?',p.approvalId);if(old)return old.revocation_hash===rh?{ok:true,replay:true,writes:0}:fail('append-revocation-conflict');
   const wr=await run(db,revokeInsert,p.revocationId,p.approvalId,p.trancheId,p.ownerKeyId,p.revokedAt,signature,rh);if(wr?.success===false)throw Error('append revoke rejected');return {ok:true,revoked:true,existingIdentitiesPreserved:true,writes:1};
  }catch{return {ok:false,code:'append-revocation-rejected-or-unknown',writes:null,requiresRecheck:true}}
 }
 return Object.freeze({stage,approve,activate,revoke,readMembership:(q,a)=>readActiveGeneratedTrancheMembership(db,q,a),readCounts:(q,a)=>readGeneratedTrancheCounts(db,q,a)});
}
const bitExpr="((instr('0123456789ABCDEF',substr(hex(substr(s.bitmap_blob,CAST((?3-s.ordinal_first)/8 AS INTEGER)+1,1)),CASE WHEN ((?3-s.ordinal_first)%8)<4 THEN 2 ELSE 1 END,1))-1)>>(((?3-s.ordinal_first)%8)%4))&1=1";
export async function readActiveGeneratedTrancheMembership(db,{epochId,epochAt,ordinal,originDistrict,generation=1,worldVersion}={},authority){
 if(authority!==generatedTrancheAuthority||!S(epochId)||!N(epochAt)||!N(ordinal)||ordinal<1||ordinal>P||generation!==1||originDistrict!==undefined&&!S(originDistrict)||worldVersion!==undefined&&!N(worldVersion))return null;
 try{
  const h=await oldHead(db,epochId,epochAt);if(!h||worldVersion!==undefined&&h.version!==worldVersion)return null;
  const r=await first(db,`WITH a AS (SELECT v.activation_id,v.approval_id,t.tranche_id,t.bitmap_root,t.old_range_plan_hash FROM society_pop_append_tranche_activations v JOIN society_pop_append_tranche_scope t USING(tranche_id) WHERE v.epoch_id=?1 AND v.epoch_at=?2 AND v.world_version<=?4 AND t.old_range_plan_hash=?5 AND NOT EXISTS(SELECT 1 FROM society_pop_append_tranche_revocations x WHERE x.approval_id=v.approval_id)),
   s AS (SELECT q.origin_district,q.ordinal_first,q.ordinal_last,q.bitmap_blob FROM society_pop_append_tranche_shards q WHERE q.tranche_id=(SELECT tranche_id FROM a) AND q.ordinal_first<=?3 ORDER BY q.ordinal_first DESC LIMIT 1)
   SELECT a.activation_id,a.approval_id,a.tranche_id,a.bitmap_root,s.origin_district FROM a CROSS JOIN s WHERE ?3 BETWEEN s.ordinal_first AND s.ordinal_last AND (${bitExpr})`,epochId,epochAt,ordinal,h.version,h.plan_hash);
  const after=await oldHead(db,epochId,epochAt);if(!r||!after||after.version!==h.version||after.plan_hash!==h.plan_hash||originDistrict!==undefined&&originDistrict!==r.origin_district||await first(db,'SELECT revocation_id FROM society_pop_append_tranche_revocations WHERE approval_id=?',r.approval_id))return null;
  return {trancheId:r.tranche_id,approvalId:r.approval_id,activationId:r.activation_id,scopeHash:r.tranche_id,bitmapRoot:r.bitmap_root,originDistrict:r.origin_district,epochId,epochAt,ordinal,generation:1,worldVersion:h.version,formalRangeAdmitted:true,source:'append-only-tranche-v1',addedPopulation:0,writes:0};
 }catch{return null}
}
export async function readGeneratedTrancheCounts(db,{epochId,epochAt}={},authority){
 if(authority!==generatedTrancheAuthority)return null;try{const h=await oldHead(db,epochId,epochAt);if(!h)return null;const a=await first(db,'SELECT t.tranche_id,t.selected_count,t.total_admitted,t.bitmap_root,EXISTS(SELECT 1 FROM society_pop_append_tranche_revocations r WHERE r.approval_id=v.approval_id) revoked FROM society_pop_append_tranche_activations v JOIN society_pop_append_tranche_scope t USING(tranche_id) WHERE v.epoch_id=? AND v.epoch_at=? AND t.old_range_plan_hash=? AND v.world_version<=?',epochId,epochAt,h.plan_hash,h.version);return {epochId,epochAt,existingAdmitted:OLD,newAdmitted:a?.selected_count??0,totalAdmitted:a?.total_admitted??OLD,scopeHash:a?.tranche_id??null,bitmapRoot:a?.bitmap_root??null,newMaterializationOpen:!!a&&!a.revoked,revoked:!!a?.revoked,addedPopulation:0,writes:0}}catch{return null}
}
