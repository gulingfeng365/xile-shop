// New identity-only C38 allocation approval and read bridge. No public
// mutation route, no political D1 writes, no source/asset/clock changes.
import {bridgeHash,bridgeManifestBytes,createFormalC38IdentityBridge,identityBridgeAuthority} from './world63-c38-identity-bridge.mjs';
import {allocationResolver} from './world63-c38-compact-allocation.mjs';
import {createFormalPopIdentityBatchReader,formalPopIdentityBatchAuthority} from './world63-formal-pop-identity-batch.mjs';
import {readClock} from './worker.mjs';
export {formalPopIdentityBatchAuthority};
import {createC38IdentitySourceClient} from './world63-c38-origin-identity-read.mjs';
import {populationIndexInfo} from './world63-pop-generated-index.mjs';
import {readGeneratedAdmission,generatedAdmissionAuthority} from './world63-pop-formal-generated-admission.mjs';
import {readUnifiedGeneratedAdmission,unifiedGeneratedAdmissionAuthority} from './world63-pop-unified-generated-admission.mjs';
import {ensureUnifiedGeneratedMember} from './world63-pop-formal-append-lazy.mjs';
import {ensureAdmittedGeneratedMember,generatedMaterializationAuthority} from './world63-pop-formal-generated-lazy.mjs';
export const c38AllocationApprovalAuthority=Symbol('formal explicit owner C38 allocation approval');
export const c38IdentityLifecycleAuthority=Symbol('formal business owner using approved C38 identity');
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
 const baseline=populationIndexInfo();if(rows?.length!==296||baseline.districts.length!==296)return null;let admitted=0;
 const districts=baseline.districts.map((d,i)=>{const r=rows[i];if(r.origin_district!==d.district||r.ordinal_first!==d.ordinalFirst||r.ordinal_last!==d.ordinalLast)throw Error('actual immutable district mismatch');
  const ranges=JSON.parse(r.ranges_json);let prior=d.ordinalFirst-1;for(const p of ranges){if(!Array.isArray(p)||p.length!==2||!nat(p[0])||!nat(p[1])||p[0]<=prior||p[1]<p[0]||p[1]>d.ordinalLast)throw Error('actual range invalid');admitted+=p[1]-p[0]+1;prior=p[1]}
  return {originDistrict:d.district,city:d.city,ordinalFirst:d.ordinalFirst,ordinalLast:d.ordinalLast,ranges}});
 if(admitted!==600000)return null;const after=await rangeHead(db,m);if(!after||after.version<head.version)return null;
 return {districts,districtRangesHash:await bridgeHash(districts),head:after};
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
export async function describeFormalC38AllocationApproval(db,input,authority){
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
export async function commitFormalC38AllocationApproval(db,input,authority){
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
export async function revokeFormalC38Allocation(db,{manifestId,approvalId,operatorUid,reason,nowMs}={},authority){
 if(authority!==c38AllocationApprovalAuthority||!h(manifestId)||!key(approvalId)||!key(operatorUid)||!key(reason)||!nat(nowMs)||!nowMs)return fail('invalid-revocation');
 try{await db.prepare('INSERT INTO world63_c38_allocation_revocations(manifest_id,approval_id,operator_uid,reason,revoked_at_ms) VALUES(?,?,?,?,?)').bind(manifestId,approvalId,operatorUid,reason,nowMs).run();return {ok:true,writes:1}}
 catch{const r=await get(db,'SELECT approval_id,operator_uid,reason FROM world63_c38_allocation_revocations WHERE manifest_id=?',manifestId).catch(()=>null);return r?.approval_id===approvalId&&r.operator_uid===operatorUid&&r.reason===reason?{ok:true,replayed:true,writes:0}:fail('revocation-conflict')}
}
function pinnedScope(rawScope){
 try{const p=typeof rawScope==='string'?JSON.parse(rawScope):rawScope;if(!p||Object.keys(p).length!==3||!h(p.manifestId)||!h(p.publicKeyRawHex)||!key(p.ownerKeyId))return null;return p}catch{return null}
}
const cached=new WeakMap();
async function readPinned(db,p,origin){
 const r=await get(db,'SELECT * FROM world63_c38_allocation_manifest WHERE manifest_id=? AND owner_key_id=? AND public_key_raw_hex=?',p.manifestId,p.ownerKeyId,p.publicKeyRawHex);if(!r)return null;
 const m=JSON.parse(r.manifest_json),allocation=JSON.parse(r.allocation_json),verified=await verifyManifest(m,r.signature_hex,p.publicKeyRawHex);
 if(!verified||verified.manifestId!==p.manifestId||await bridgeHash(allocation)!==r.allocation_hash)return null;
 const live=await actualDistricts(db,m);if(!live||live.districtRangesHash!==r.district_ranges_hash)return null;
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
  readFormalAdmission:async q=>{const f=await readUnifiedGeneratedAdmission(db,q,unifiedGeneratedAdmissionAuthority);return f??null}
 });
 let batchMap;return {bridge,manifest:m,manifestId:p.manifestId,sourceScope:scope,batchAllocation:()=>batchMap??=allocationResolver(allocation,live.districts),batchDistricts:new Map(live.districts.map(d=>[d.originDistrict,d])),batchDistrictRangesHash:live.districtRangesHash,batchSource:source};
}
// Default off, no public route. Per request archive receipt and revocation
// remain live; immutable exact allocation+district range geometry can be
// cached in one isolate. Scope mismatch or private RPC failure is fail-closed.
export async function readFormalC38Bridge(env){
 const p=pinnedScope(env?.WORLD63_C38_ALIAS_SCOPE);if(!p||!env.XILE_DB?.prepare||!env.C38_FORMAL_ORIGIN?.readIdentity||!env.C38_FORMAL_ORIGIN?.readArchiveReceipt)return null;
 const db=env.XILE_DB;try{
  const c=cached.get(db);if(c&&c.manifestId===p.manifestId&&c.ownerKeyId===p.ownerKeyId&&c.keyHex===p.publicKeyRawHex&&c.origin===env.C38_FORMAL_ORIGIN)return c.value;
  const value=await readPinned(db,p,env.C38_FORMAL_ORIGIN);if(value)cached.set(db,{manifestId:p.manifestId,ownerKeyId:p.ownerKeyId,keyHex:p.publicKeyRawHex,origin:env.C38_FORMAL_ORIGIN,value});return value;
 }catch{return null}
}
const groupBatchContext=new WeakMap();
const batchIdentityReader=createFormalPopIdentityBatchReader({resolveVerifiedContext:async(env,q)=>{
 const group=groupBatchContext.get(q);if(group)return group.env===env?group.context:null;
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
export async function readFormalPopIdentityBatches(env,queries,authority){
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
  const m=bound.manifest,local=await measure('localPinMs',()=>bound.bridge.readVerifiedBatchLocalSummary(identityBridgeAuthority));
  if(!local||local.localOnly!==true||local.archiveVerified!==false||local.manifestId!==bound.manifestId||local.manifestId!==q0.manifestId||local.epochId!==q0.epochId||local.epochAt!==q0.epochAt||local.rangePlanHash!==m.rangePlanHash||local.rangePlanHash!==q0.baseRangePlanHash||local.allocationHash!==m.allocationHash||local.allocationHash!==q0.allocationHash||local.sourceIdentityRoot!==m.sourceIdentityRoot||local.sourceIdentityRoot!==q0.sourceIdentityRoot||local.aliasOnly!==true||local.authorizesAssets!==false||local.authorizesEmployment!==false)return null;
  const allocation=bound.batchAllocation(),ds=queries.map(q=>bound.batchDistricts.get(q.originDistrict));if(ds.some((d,i)=>!d||queries[i].firstOrdinal<d.ordinalFirst||queries[i].firstOrdinal+queries[i].count-1>d.ordinalLast))return null;
  const valid=async()=>{const v=await bound.bridge.readVerifiedManifestSummary(identityBridgeAuthority);return !!v&&v.manifestId===bound.manifestId&&v.epochId===q0.epochId&&v.epochAt===q0.epochAt&&v.rangePlanHash===m.rangePlanHash&&v.allocationHash===m.allocationHash&&v.sourceIdentityRoot===m.sourceIdentityRoot&&v.aliasOnly===true&&v.authorizesAssets===false&&v.authorizesEmployment===false};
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
  const initialScope=phase('initialScope',stmts=>env.XILE_DB.batch(stmts));
  const privateGroup=phase('privateGroup',async ordinals=>{const rows=await bound.batchSource.readVerifiedSourceGroups(ordinals,m.sourceCutoffWorldMs);for(const k of ['archiveMs','catalogMs','privateTotalMs'])if(Number.isSafeInteger(rows?.phaseTimings?.[k]))timing[k==='privateTotalMs'?k:'private'+k[0].toUpperCase()+k.slice(1)]=rows.phaseTimings[k];return rows});
  const initialCollision=phase('initialCollision',stmts=>env.XILE_DB.batch(stmts));
  const finalCheckpoint=phase('finalCheckpoint',async lists=>{if(lists.some(x=>!Array.isArray(x)||x.length!==2))return null;const a=await env.XILE_DB.batch(lists.flat());if(!Array.isArray(a)||a.length!==queries.length*2)return null;return queries.map((_,i)=>a.slice(i*2,i*2+2))});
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
export const readFormalPopIdentityBatch=batchIdentityReader;
export const verifyFormalPopIdentityBatchReceipt=(batch,q,authority)=>batchIdentityReader.verify(batch,q,authority);

// Once approved, ensure the same signed historical alias is durably attached
// before the first true generated business state write. Database trigger
// prevents an older owner from skipping this prerequisite.
export async function ensureC38GeneratedMember(env,q,authority,recovery){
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
   if(!p||p.formalCid!==receipt.npc_cid||p.formalOrdinal!==receipt.ordinal||p.manifestId!==receipt.manifest_id||p.sourceBirthMs!==receipt.source_birth_ms||p.generation!==1||p.admissionSource==='append-only-tranche-v1'&&(!p.materializationOpen||p.rangeApprovalId!==q.rangeApprovalId))return null;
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
 if(historical.admissionSource==='append-only-tranche-v1'&&(!historical.materializationOpen||historical.rangeApprovalId!==q.rangeApprovalId))return fail('range-not-approved');
 const indexed=await bound.bridge.ensureSparseIndex({formalOrdinal:q.ordinal,formalCid:historical.formalCid},identityBridgeAuthority);if(!indexed.ok)return fail('source-alias-commit-unverified');
 return historical.admissionSource==='append-only-tranche-v1'?ensureUnifiedGeneratedMember(env.XILE_DB,q,generatedMaterializationAuthority):ensureAdmittedGeneratedMember(env.XILE_DB,q,generatedMaterializationAuthority);
}
