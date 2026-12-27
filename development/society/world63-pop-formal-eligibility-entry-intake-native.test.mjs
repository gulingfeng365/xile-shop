// Actual native Workerd D1 for new eligibility dispatch and existing canonical
// business commit. Synthetic source/owner/seed only; no production accesses.
import test from 'node:test';import assert from 'node:assert/strict';
import {readFileSync,mkdtempSync,rmSync} from 'node:fs';import {tmpdir} from 'node:os';import {join} from 'node:path';import {pathToFileURL} from 'node:url';import {createHash} from 'node:crypto';
import {sandbox,guest} from './preview.mjs';
import {create,quote,act} from './model.mjs';import {runErrands} from './daybook.mjs';import {newBlankPlayer} from './player-shape.mjs';import {writeState,readState} from './storage.mjs';
import {address,shiftMs} from '../../site/city2d-jobs.js';import {identity,routinePhase} from '../../site/city2d-routine.js';
import {generatedAdmissionAuthority as A,describeGeneratedAdmissionApproval,activateGeneratedAdmission,readGeneratedAdmission,flattenGeneratedAdmissionRanges} from './world63-pop-formal-generated-admission.mjs';
import {sweepGeneratedAdmission} from './world63-pop-formal-generated-admission-sweep.mjs';
import {generatedFormalCidProposal,readFormalPopMember,formalPopDurableAuthority} from './world63-pop-formal-durable.mjs';
import {buildC38Allocation,allocationResolver} from './world63-c38-compact-allocation.mjs';import {bridgeHash,bridgeManifestBytes,identityBridgeAuthority} from './world63-c38-identity-bridge.mjs';
import {createC38OriginIdentityRead,ageFromC38Birth,C38_CATALOG_MANIFEST} from './world63-c38-origin-identity-read.mjs';
import * as c38Owner from './world63-c38-formal-allocation-owner.mjs';import {formalPopIdentityBatchAuthority} from './world63-formal-pop-identity-batch.mjs';
import {createAppendTrancheStore,generatedTrancheAuthority,appendApprovalManifestBytes,readAppendIdentityClearanceSnapshot} from './world63-pop-append-tranche-store.mjs';
import {createCompactSimulationAdmissionGroup,compactSimulationGroupAuthority} from './world63-pop-compact-simulation-admission-group.mjs';
import {compactIdentityReviewCampaignHash,compactIdentityReviewScopeHash} from './world63-pop-compact-identity-review.mjs';import {compactSimulationAdmissionApprovalHash} from './world63-pop-compact-simulation-admission.mjs';
import {entryEmployerApprovalBytes,createProtectedFormalEntryEmployer,formalEntryEmployerPath} from './world63-formal-entry-employer-owner.mjs';
import * as sourceIntake from './world63-pop-formal-eligibility-entry-intake.mjs';
const nativeIntake=process.env.ELIGIBILITY_ENTRY_PACKED_MODULE?await import(pathToFileURL(process.env.ELIGIBILITY_ENTRY_PACKED_MODULE).href):sourceIntake;
const {createFormalEligibilityEntryIntakeControl,formalEligibilityEntryIntakePath,formalEligibilityEntryScopeDigest}=nativeIntake;
const epochId='national-initial-world.formal.v2',epochAt=1800000000000,worldMs=epochAt+1000,scope={epochId,epochAt},host='https://xn--fjqs1p.shop';
const hex=x=>Buffer.from(x).toString('hex'),H=x=>createHash('sha256').update(typeof x==='string'?x:JSON.stringify(x)).digest('hex');
const ddl=n=>readFileSync(new URL(n,import.meta.url),'utf8');
const sqlName=n=>'"'+n.replace(/"/g,'""')+'"';
function nativeAdapter(raw){
 const conv=a=>a.map(v=>v instanceof ArrayBuffer?new Uint8Array(v):v);
 return {prepare(sql){const stmt=raw.prepare(sql);const wrap=a=>({read:/^\s*(SELECT|WITH|PRAGMA)/i.test(sql),first:async()=>stmt.get(...conv(a))??null,all:async()=>({success:true,results:stmt.all(...conv(a))}),run:async()=>({success:true,meta:{changes:stmt.run(...conv(a)).changes}})});return {bind:(...a)=>wrap(a),...wrap([])}},async batch(stmts){raw.exec('BEGIN IMMEDIATE');try{const out=[];for(const s of stmts)out.push(s.read?await s.all():await s.run());raw.exec('COMMIT');return out}catch(e){raw.exec('ROLLBACK');throw e}}};
}
// Only fixture initialization uses SQLite for speed. The exact source schema,
// indexes, rows, views and triggers are copied to actual Workerd D1; every
// dispatch/eligibility/canonical business write under test is native D1.
async function copyFixture(raw,db){
 const schema=raw.prepare("SELECT name,type,sql FROM sqlite_master WHERE sql IS NOT NULL AND name NOT LIKE 'sqlite_%' ORDER BY rowid").all(),tables=schema.filter(x=>x.type==='table');
 const schemaBatch=async rows=>{for(let i=0;i<rows.length;i+=64)await db.batch(rows.slice(i,i+64).map(x=>db.prepare(x.sql)))};
 await schemaBatch(tables);await schemaBatch(schema.filter(x=>x.type==='index'));
 const blob=x=>x instanceof Uint8Array?x.buffer.slice(x.byteOffset,x.byteOffset+x.byteLength):x;
 for(const x of tables){
  const cols=raw.prepare('PRAGMA table_info('+sqlName(x.name)+')').all().map(v=>v.name);
  const rows=raw.prepare('SELECT '+cols.map(sqlName).join(',')+' FROM '+sqlName(x.name)).all();if(!rows.length)continue;
  const s='INSERT INTO '+sqlName(x.name)+'('+cols.map(sqlName).join(',')+') VALUES('+cols.map(()=>'?').join(',')+')';
  for(let i=0;i<rows.length;){let j=i,bytes=0;while(j<rows.length&&j-i<256){const n=cols.reduce((v,k)=>v+(rows[j][k] instanceof Uint8Array?rows[j][k].byteLength:typeof rows[j][k]==='string'?rows[j][k].length:16),0);if(j>i&&bytes+n>750000)break;bytes+=n;j++}await db.batch(rows.slice(i,j).map(r=>db.prepare(s).bind(...cols.map(k=>blob(r[k])))));i=j}
 }
 await schemaBatch(schema.filter(x=>x.type==='view'||x.type==='trigger'));
}
async function seed(t){
 const initial=sandbox(),raw=initial.db,sql=n=>raw.exec(ddl(n));t.after(()=>raw.close());initial.XILE_DB=nativeAdapter(raw);const db=initial.XILE_DB;
 const manager=await guest(raw),other=await guest(raw);
 sql('./world63-pop-formal-durable-candidate.sql');sql('./world63-pop-formal-generated-admission-candidate.sql');sql('./world63-c38-formal-allocation-candidate.sql');
 const state=create(worldMs);Object.assign(state.people[manager.id]={...newBlankPlayer()},{cid:'fixture-manager-cid',generation:1,firm:0,role:4,work:{done:false,offSite:false,last:worldMs,elapsed:100}});
 state.people[other.id]={...newBlankPlayer(),cid:'fixture-other-cid',generation:1};state.firms[0].staff=[manager.id];state.labour={};state.seeking={};
 raw.prepare('INSERT INTO society_world VALUES(1,1,?)').run(JSON.stringify({now:worldMs,format:2}));raw.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)').run('',epochId,'initial-national-world',0,2,epochAt);await db.batch(writeState(db,state,7));
 raw.prepare('INSERT INTO society_pop_registry_meta(epoch_id,epoch_at,baseline_sha,baseline_population) VALUES(?,?,?,25000000)').run(epochId,epochAt,'44b6091f5789693b23c6cb6358d59ac4b2ae6cf23f225d2e548706f71130e7f6');
 const oldApproval='fixture-initial-600k',plan=await describeGeneratedAdmissionApproval(db,{...scope,worldVersion:7,operatorUid:manager.id,approvalId:oldApproval},A);assert.ok(plan);
 const sweep=await sweepGeneratedAdmission(plan.planJson);assert.equal(sweep.checkedGenerated,600000);
 raw.prepare('INSERT INTO society_pop_generated_approvals(epoch_id,epoch_at,approval_id,operator_uid,world_version,plan_json,plan_hash,collision_sweep_sha) VALUES(?,?,?,?,?,?,?,?)').run(epochId,epochAt,oldApproval,manager.id,7,plan.planJson,plan.planHash,sweep.collisionSweepSha);assert.equal((await activateGeneratedAdmission(db,{...scope,worldVersion:7,operatorUid:manager.id,approvalId:oldApproval,planHash:plan.planHash},A)).ok,true);
 const ranges=flattenGeneratedAdmissionRanges(JSON.parse(plan.planJson)),ordinal=ranges[0].first,old=await readGeneratedAdmission(db,{...scope,ordinal},A);assert.equal(old.materialized,false);
 const districts=JSON.parse(plan.planJson).districts,d0=districts.find(d=>d.originDistrict===old.originDistrict),start=Math.max(d0.ordinalFirst,Math.min(ordinal,d0.ordinalLast-511));const laneOld=d0.ranges.flatMap(([a,b])=>{const lo=Math.max(a,start),hi=Math.min(b,start+511);return hi>=lo?Array.from({length:hi-lo+1},(_,i)=>lo+i):[]});assert.ok(laneOld.length>=3);const seedLostOrdinal=laneOld.find(x=>x!==ordinal),minorOrdinal=laneOld.find(x=>x!==ordinal&&x!==seedLostOrdinal),roleOrdinal=laneOld.find(x=>![ordinal,seedLostOrdinal,minorOrdinal].includes(x));assert.ok(roleOrdinal);
 const allocation=buildC38Allocation({districts,readHousehold:o=>o-1}),mapping=allocationResolver(allocation,districts),minorSource=mapping.fromFormal(minorOrdinal).sourceOrdinal,sourceCutoff=1799643629042,adultBirth=Date.UTC(2009,0,13)-8*3600000,minorBirth=Date.UTC(2017,0,1)-8*3600000;
 const archive={verified:true,active:true,permanent:true,scope:'nationwide-referendum-only',namespace:'political-cid',population:25000000,registered:19176433,manifest:'1'.repeat(64),identityRoot:'2'.repeat(64),catalogManifest:C38_CATALOG_MANIFEST,cutoffWorldMs:sourceCutoff,fence:{rule:'c38-adult-resident/2',eventHighWater:0,birthHighWater:0,districts:[0,1,2,3,4,5,6,7]}};
 const pair=await crypto.subtle.generateKey('Ed25519',true,['sign','verify']),pub=hex(await crypto.subtle.exportKey('raw',pair.publicKey)),keyHash=createHash('sha256').update(Buffer.from(pub,'hex')).digest('hex');
 const manifest={domain:'formal-c38-population-allocation-v1',scope:'identity-alias-only',sourceArchiveManifest:archive.manifest,sourceIdentityRoot:archive.identityRoot,sourceCatalogManifest:archive.catalogManifest,sourceCutoffWorldMs:sourceCutoff,epochId,epochAt,rangePlanHash:plan.planHash,allocationHash:await bridgeHash(allocation),population:25000000,admitted:600000,geography:'new-authorized-world63-assignment-not-historical-voting-geography',ownerKeyId:'formal-c38-allocation-v1-'+keyHash.slice(0,32),approvalId:'fixture-c38-new-owner',issuedAt:Date.now()-1000};
 const signature=hex(await crypto.subtle.sign('Ed25519',pair.privateKey,bridgeManifestBytes(manifest))),committed=await c38Owner.commitFormalC38AllocationApproval(db,{manifest,signature,publicKeyRawHex:pub,allocation,operatorUid:manager.id,approvedWorldVersion:7,nowMs:Date.now(),readVerifiedArchive:async()=>archive},c38Owner.c38AllocationApprovalAuthority);assert.equal(committed.ok,true,JSON.stringify(committed));
 const sourceScope={domain:manifest.domain,scope:manifest.scope,manifestId:committed.manifestId,sourceArchiveManifest:archive.manifest,sourceIdentityRoot:archive.identityRoot,sourceCatalogManifest:archive.catalogManifest,sourceCutoffWorldMs:sourceCutoff};
 const fictionalSource={pins:{schema:'c38-census-1',total:25000000,sourceCount:37881356,manifestDigest:C38_CATALOG_MANIFEST,adapterSha256:'91b5dc6fdd390411ae9cd2ca7f3185714b103830d67f719a5c0b41ee2030367e',purpose:'signed-fictional-census-baseline-only',officialVoting:false,liveState:false},read(o,w){const uid='PN'+String(o).padStart(9,'0'),birthMs=o===minorSource?minorBirth:adultBirth,age=ageFromC38Birth(birthMs,w);return {ordinal:o,uid,worldMs:w,total:25000000,schema:'c38-census-1',profile:{cid:uid,sourceIndex:o-1,householdIndex:o-1,birthMs,age,adult:age>=18,aliveInBaseline:true,district:(o-1)%8,occupation:'fictional-history-not-job-proof',education:'fictional-history-not-qualification'}}}};
 const origin=createC38OriginIdentityRead({source:fictionalSource,approvedScope:sourceScope});let sourceReads=0,groupReads=0;
 initial.C38_FORMAL_ORIGIN={readIdentity:origin.readIdentity,readArchiveReceipt:async()=>archive,readIdentityBatch:origin.readIdentityBatch,async readIdentityBatchVerified(q){sourceReads++;const r=await origin.readIdentityBatch(q);return r?{...r,archiveReceipt:{...archive,historicalOnly:true}}:null},async readIdentityGroupsVerified(q){groupReads++;const p=Object.fromEntries(['manifestId','sourceArchiveManifest','sourceIdentityRoot','sourceCatalogManifest','sourceCutoffWorldMs'].map(k=>[k,q[k]]));return {mode:q.mode,...p,authorizesVoting:false,authorizesAssets:false,authorizesEmployment:false,liveState:false,archiveReceipt:{...archive,historicalOnly:true},groups:await Promise.all(q.groups.map(ordinals=>origin.readIdentityBatch({...p,ordinals})))}}};
 Object.assign(initial,{WORLD63_C38_ALIAS_SCOPE:JSON.stringify({manifestId:committed.manifestId,ownerKeyId:manifest.ownerKeyId,publicKeyRawHex:pub}),SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',XILE_OWNER_UID:manager.id,WORLD_CLOCK:{fetch:()=>Response.json({worldMs,paused:false,rate:50,revision:2})}});
 assert.ok(await c38Owner.readFormalC38Bridge(initial));sql('./world63-formal-job-choice-candidate.sql');sql('./world63-formal-entry-employer-candidate.sql');sql('./world63-pop-append-tranche-candidate.sql');
 // Real original daybook demand in the same synthetic game unit.
 const cur=await readState(db),city=old.baselineCity,firmKey=String(city*12+6),f=cur.state.firms[Number(firmKey)],legacy=identity('civic-'+(city*60+30));assert.ok(legacy);
 const stock=f.stock,cash=f.cash,back=worldMs-86400000,time=routinePhase(legacy,back,0).time,wait=(714-time+1728)%1728||1728,at=back+Math.round(wait*50000);assert.ok(at<=worldMs);assert.ok(runErrands(cur.state,at-1000,at+1000,quote));assert.ok(f.stock<stock&&f.cash>cash&&f.lastReceipt?.price>0);
 const demandReceiptId='npc-sale:'+H([firmKey,f.lastReceipt.at,f.lastReceipt.price]);
 // Persist two independent real observed sales before native fixture copy. Original
 // role0 uses the daybook sale; cashier scope uses actual game purchase ledger.
 const cashierDemand='fixture-current-cashier-player-shop',price=quote(f),purchase={type:'shop',request:cashierDemand,firm:Number(firmKey),price};
 const delta=act(cur.state,manager.id,purchase,()=>{},null);assert.equal(delta,-price);
 await db.batch([db.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)').bind(manager.id,cashierDemand,JSON.stringify(purchase),delta,8,worldMs),...writeState(db,cur.state,8,cur.previous)]);
 const free=(from,end)=>{for(let i=0;i<32&&from<end;i++){const p=routinePhase(legacy,from,0);if([0,1].includes(p.index))return false;from+=Math.max(1,Math.ceil(p.remainingMs))}return from>=end};
 let shiftStart=worldMs+300000;while(shiftStart<worldMs+72000000&&!free(shiftStart,shiftStart+shiftMs))shiftStart+=300000;assert.ok(shiftStart<worldMs+72000000);
 const legacy1=identity('civic-'+(city*60+31));assert.ok(legacy1);const free1=(from,end)=>{for(let i=0;i<32&&from<end;i++){const p=routinePhase(legacy1,from,0);if([0,1].includes(p.index))return false;from+=Math.max(1,Math.ceil(p.remainingMs))}return from>=end};let cashierStart=worldMs+300000;while(cashierStart<worldMs+72000000&&!free1(cashierStart,cashierStart+shiftMs))cashierStart+=300000;assert.ok(cashierStart<worldMs+72000000);
 // Existing real signed all-complement store on local pre-seed, not a
 // fabricated formal row or actual production approval.
 const manifestRow=raw.prepare('SELECT district_ranges_hash FROM world63_c38_allocation_manifest WHERE manifest_id=?').get(committed.manifestId),oldRangeHash=manifestRow.district_ranges_hash,appendKey=await crypto.subtle.generateKey('Ed25519',true,['sign','verify']),appendOwner='fixture-append-owner',collisionSweepSha=H('fixture-synthetic-full-clearance');
 let clearanceHash;const append=createAppendTrancheStore({db,now:()=>Date.now(),readTrustedContext:async()=>({verified:true,...scope,oldRangePlanHash:plan.planHash,oldRangeHash,allocationHash:manifest.allocationHash,manifestId:committed.manifestId,sourceCatalogHash:C38_CATALOG_MANIFEST}),readTrustedOwnerKey:async id=>id===appendOwner?{active:true,domain:'world63-c38-append-tranche-v1',key:appendKey.publicKey}:null,readCollisionClearance:async q=>({verified:q.collisionSweepSha===collisionSweepSha&&q.identitySnapshotHash===clearanceHash,fullDomainPopulation:25000000,collisionSweepSha,identitySnapshotHash:clearanceHash})});
 const staged=await append.stage({...scope,scopeKind:'all-complement'},generatedTrancheAuthority);assert.equal(staged.ok,true,JSON.stringify(staged));const snap=await readAppendIdentityClearanceSnapshot(db,generatedTrancheAuthority);clearanceHash=snap.identitySnapshotHash;
 const ap={approvalId:'fixture-append-approval',trancheId:staged.trancheId,...staged.scope,expectedWorldVersion:8,collisionSweepSha,identitySnapshotHash:clearanceHash,ownerKeyId:appendOwner,issuedAt:Date.now()-1000,expiresAt:Date.now()+600000};
 assert.equal((await append.approve({payload:ap,signature:hex(await crypto.subtle.sign('Ed25519',appendKey.privateKey,appendApprovalManifestBytes(ap)))},generatedTrancheAuthority)).ok,true);assert.equal((await append.activate({approvalId:ap.approvalId,activationId:'fixture-append-activation'},generatedTrancheAuthority)).ok,true);
 sql('./world63-pop-compact-identity-review-candidate.sql');sql('./world63-pop-compact-simulation-admission-candidate.sql');sql('./world63-pop-formal-eligibility-entry-intake-candidate.sql');
 let native;
 if(process.env.FORMAL_ENTRY_SOURCE_SQLITE_ONLY==='1'){native=initial.XILE_DB;console.log('source SQLite fixture ready (not Workerd)')}
 else{const Miniflare=(process.env.MINIFLARE_MODULE?await import(pathToFileURL(process.env.MINIFLARE_MODULE).href):await import('miniflare')).Miniflare,persist=mkdtempSync(join(tmpdir(),'eligibility-entry-synthetic-')),mf=new Miniflare({host:'127.0.0.1',port:0,telemetry:{enabled:false},compatibilityDate:'2025-04-01',modules:true,script:"export default {fetch(){return new Response('fixture only')}}",d1Databases:{DB:'formal-eligibility-intake-native-fixture'},d1Persist:persist});t.after(async()=>{await mf.dispose();rmSync(persist,{recursive:true,force:true})});native=await mf.getD1Database('DB');await copyFixture(raw,native);console.log('synthetic native D1 fixture copied')}
 const env={...initial,XILE_DB:native};delete env.db;
 const pins={...scope,manifestId:committed.manifestId,sourceIdentityRoot:archive.identityRoot,allocationHash:manifest.allocationHash,baseRangePlanHash:plan.planHash,appendTrancheId:staged.trancheId};
 const ds=[d0,...districts.filter(d=>d.originDistrict!==d0.originDistrict&&d.ordinalLast-d.ordinalFirst>512).slice(0,2)];
 const campaignId='fixture-review',approvalId='fixture-scheduler',approvals=new Map(),reviews=new Map(),queries=[];
 for(let i=0;i<3;i++){
  const d=ds[i],firstOrdinal=i===0?start:d.ordinalFirst,count=512,c={...pins,campaignId,originDistrict:d.originDistrict,firstOrdinal,lastOrdinal:firstOrdinal+count-1,approvalReceipt:'fixture-review-only'};c.campaignHash=await compactIdentityReviewCampaignHash(c);const a={...pins,approvalId,campaignId,campaignHash:c.campaignHash,originDistrict:d.originDistrict,firstOrdinal,lastOrdinal:c.lastOrdinal,approvalReceipt:'fixture-admission-only'};a.approvalHash=await compactSimulationAdmissionApprovalHash(a);reviews.set(d.originDistrict,{...c,verified:true});approvals.set(d.originDistrict,{...a,verified:true});
  await native.prepare('INSERT INTO world63_pop_compact_review_campaign_v1 VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)').bind(c.campaignId,...[c.epochId,c.epochAt,c.manifestId,c.sourceIdentityRoot,c.allocationHash,c.baseRangePlanHash,c.appendTrancheId],c.originDistrict,c.firstOrdinal,c.lastOrdinal,c.approvalReceipt,c.campaignHash).run();
  await native.prepare('INSERT INTO world63_pop_simulation_admission_approval_v1 VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)').bind(a.approvalId,a.campaignId,a.campaignHash,a.originDistrict,a.firstOrdinal,a.lastOrdinal,a.approvalReceipt,a.epochId,a.epochAt,a.manifestId,a.sourceIdentityRoot,a.allocationHash,a.baseRangePlanHash,a.appendTrancheId,a.approvalHash).run();
  queries.push({...pins,campaignId,approvalId,originDistrict:d.originDistrict,firstOrdinal,count,worldVersion:8,worldMs});
 }
 const C={...c38Owner,identityBridgeAuthority,formalPopIdentityBatchAuthority},group=createCompactSimulationAdmissionGroup({c38:C,readApprovedReviewScope:async(_e,q)=>reviews.get(q.originDistrict),readApprovedSimulationScope:async(_e,q)=>approvals.get(q.originDistrict)});
 const admitted=await group.admitGroup(env,queries,compactSimulationGroupAuthority);assert.equal(admitted.ok,true,JSON.stringify(admitted));assert.equal(admitted.newSimulationAdmitted,1536);console.log('synthetic eligibility 1536 complete');
 const entryKey=await crypto.subtle.generateKey('Ed25519',true,['sign','verify']);env.WORLD63_NPC_ENTRY_OWNER_KEY=hex(await crypto.subtle.exportKey('raw',entryKey.publicKey));const now=Date.now(),baseJob={ordinal,firmKey,shiftStart,shiftEnd:shiftStart+shiftMs,demandReceiptId,budgetMax:12,demandSource:'legacy-npc-daybook-observed-v1'};
 async function candidate(o,name,jobOverrides={}){
  const payload={domain:'world63-formal-npc-entry-employer-v1',approvalId:'fixture-entry-'+name,epochId,epochAt,issuedRealMs:now-1000,expiresRealMs:now+600000,jobs:[{...baseJob,...jobOverrides,ordinal:o}]};
  const signed=JSON.stringify({payload,signature:hex(await crypto.subtle.sign('Ed25519',entryKey.privateKey,entryEmployerApprovalBytes(payload)))});
  const s={mode:'formal-eligibility-entry-intake-one-shot-v1',pilotId:'fixture-'+name,dispatchApprovalReceipt:'fixture-dispatch-'+name,migrationApprovalReceipt:'fixture-migration-'+name,entryScopeDigest:H(signed),formalDatabaseHash:H('fixture-native-physical'),issuedRealMs:now-1000,expiresRealMs:now+600000,ordinal:o,cid:await generatedFormalCidProposal({...scope,ordinal:o}),generation:1,compactReceiptId:admitted.lanes[0].receiptId,identityScopeHash:await compactIdentityReviewScopeHash(pins),...pins};s.scopeDigest=await formalEligibilityEntryScopeDigest(s);
  const pin=Object.freeze({verified:true,verifiedFormalDatabase:true,...Object.fromEntries(['pilotId','scopeDigest','dispatchApprovalReceipt','migrationApprovalReceipt','entryScopeDigest','formalDatabaseHash','issuedRealMs','expiresRealMs'].map(k=>[k,s[k]]))});
  return {s,pin,env:{...env,WORLD63_POP_ELIGIBILITY_ENTRY_SCOPE:JSON.stringify(s),WORLD63_NPC_ENTRY_SCOPE:signed}}
 }
 return {db:native,env,C,manager,pins,candidate,ordinal,minorOrdinal,seedLostOrdinal,roleOrdinal,cashierStart,cashierDemand,firmKey,admitted,approvalId,groupReads:()=>groupReads,sourceReads:()=>sourceReads};
}
test('isolated D1/SQLite: admitted first-range NPC dispatch to actual protected original owner; sparse one-shot, real canonical proofs, unknown outcomes',{timeout:900000},async t=>{
 const f=await seed(t),db=f.db,first=(s,...a)=>db.prepare(s).bind(...a).first(),all=async(s,...a)=>(await db.prepare(s).bind(...a).all()).results;
 const baseline=async()=>({members:(await first('SELECT count(*) n FROM society_pop_members')).n,events:(await first('SELECT count(*) n FROM society_pop_events')).n,actors:(await first('SELECT count(*) n FROM world63_formal_entry_actor_decisions')).n,choices:(await first('SELECT count(*) n FROM world63_formal_job_choice_receipts')).n,bank:await all('SELECT user_id,deposit FROM bank_accounts ORDER BY user_id'),firmCash:(await first("SELECT json_extract(body,'$.cash') cash FROM society_entities WHERE kind='firms' AND entity_id=?",f.firmKey)).cash});
 const before=await baseline();assert.equal(before.members,0);assert.equal(before.events,0);
 const auth=async req=>req.headers.get('X-Fixture-Owner')==='yes'?f.manager.id:'fixture-other';
 const original=createProtectedFormalEntryEmployer({authorize:auth});let runCalls=0,inspectCalls=0,loseRun=false;let roleOwner=null;
 const fixtureQualificationKey=await crypto.subtle.generateKey('Ed25519',true,['sign','verify']),qEncode=q=>new TextEncoder().encode(JSON.stringify(q));
 let qualified=false,qualificationWrong=false,qualReads=0;const fixtureQualification={async read(q){qualReads++;if(!qualified||q.ordinal!==f.roleOrdinal||q.roleIndex!==1||q.requiredPass!==1)return null;const claim={...q,source:'formal-current-role-qualification-owner-v1',verified:true,result:'met',receiptId:'fixture-real-separate-current-qualification'};if(qualificationWrong)claim.roleKey='base:2';return {...claim,signature:hex(await crypto.subtle.sign('Ed25519',fixtureQualificationKey.privateKey,qEncode(claim))) }},async verify(r,q){const {signature,...claim}=r;return Object.keys(q).every(k=>claim[k]===q[k])&&await crypto.subtle.verify('Ed25519',fixtureQualificationKey.publicKey,Buffer.from(signature,'hex'),qEncode(claim))}};

 const owner=async(req,env)=>{const op=(await req.clone().json()).op;if(op==='inspect')inspectCalls++;if(op==='run')runCalls++;const res=await (roleOwner??original)(req,env);if(op==='run'&&loseRun)throw Error('fixture HTTP response lost after real owner returned');return res};
 const request=(op='run-once',auth='yes',path=formalEligibilityEntryIntakePath,origin=host)=>new Request(host+path,{method:'POST',headers:{'X-Fixture-Owner':auth,Origin:origin,'Content-Type':'application/json','X-Xile-Map-Mode':'national-63','Sec-Fetch-Site':'same-origin'},body:JSON.stringify({op})});
 const factory=(q,pin=q.pin)=>createFormalEligibilityEntryIntakeControl({authorize:auth,c38:f.C,entryHandler:owner,deploymentApproval:pin});
 const call=async(fn,e,r=request())=>{const res=await fn(r,e);return [res.status,await res.json()]};
 const q=await f.candidate(f.ordinal,'primary'),control=factory(q);
 assert.equal((await original(request('run','yes',formalEntryEmployerPath),q.env)).status,404);
 assert.equal((await call(factory(q,null),q.env))[0],404);
 assert.equal((await call(control,{...q.env,WORLD63_NPC_ENTRY_ACTIVE:'owner-approved-entry-v1'}))[0],404);
 assert.equal((await call(control,q.env,request('run-once','no')))[0],403);
 assert.equal((await call(control,q.env,request('run-once','yes',formalEligibilityEntryIntakePath,'https://other.invalid')))[0],400);
 const wrong={...q.env,WORLD63_NPC_ENTRY_SCOPE:q.env.WORLD63_NPC_ENTRY_SCOPE.replace('primary','invalid')};assert.equal((await call(control,wrong))[1].code,'exact-signed-entry-scope-required');
 console.log('original role0 preflight begin');const ready=await call(control,q.env,request('inspect'));assert.equal(ready[0],200,JSON.stringify(ready));assert.equal(ready[1].code,'legal-entry-intake-ready-read-only');assert.equal(ready[1].materialized,false);assert.equal(runCalls,0);
 // Minor with genuine scheduler eligibility is denied by original signed
 // adulthood/demand inspection, and cannot create a dispatch reservation.
 const minor=await f.candidate(f.minorOrdinal,'minor');assert.equal((await call(factory(minor),minor.env))[1].code,'canonical-entry-owner-inspection-unverified');assert.equal((await first('SELECT count(*) n FROM world63_pop_eligibility_entry_dispatch_v1')).n,0);
 const lost=await f.candidate(f.seedLostOrdinal,'reservation-loss');let intercepted=0;
 const wrap={batch:db.batch.bind(db),prepare(sql){const x=db.prepare(sql);if(!sql.startsWith('INSERT INTO world63_pop_eligibility_entry_dispatch_v1('))return x;return {bind(...a){const r=x.bind(...a);return {async run(){intercepted++;await r.run();throw Error('fixture lost reservation response')}}}}}};
 const lr=await call(factory(lost),{...lost.env,XILE_DB:wrap});assert.equal(lr[1].code,'dispatch-reservation-unconfirmed');assert.equal(intercepted,1);assert.equal(runCalls,0);
 assert.equal((await call(factory(lost),lost.env))[1].code,'previous-dispatch-reconcile-only');assert.equal(runCalls,0);
 assert.equal((await first('SELECT count(*) n FROM world63_pop_eligibility_entry_dispatch_v1')).n,1);
 // Concurrent handlers: actual owner run may complete but its response is
 // deliberately lost. Only one persisted dispatch; fresh canonical state
 // reconciles success without invoking owner a second time.
 loseRun=true;const results=await Promise.all([call(control,q.env),call(factory(q),q.env)]);const success=results.find(v=>v[1].actualAppointmentConfirmed===true);assert.ok(success,JSON.stringify(results));assert.equal(runCalls,1);assert.equal(success[1].newActualAppointment,null);assert.equal((await first('SELECT count(*) n FROM world63_pop_eligibility_entry_dispatch_v1')).n,2);
 assert.equal((await call(factory(q),q.env))[1].code,'canonical-existing-appointment-read-only');assert.equal(runCalls,1);
 const actual=await readFormalPopMember(db,{...scope,ordinal:f.ordinal},formalPopDurableAuthority);assert.equal(actual.current.lifeState,'active');assert.equal(actual.current.occupation.roleKey,'base:0');assert.equal(actual.current.attendance,null);assert.equal(actual.current.household,null);assert.equal(actual.current.district,null);
 const after=await baseline();assert.equal(after.members,1);assert.equal(after.events,2);assert.equal(after.actors,1);assert.equal(after.choices,1);assert.deepEqual(after.bank,before.bank);assert.equal(after.firmCash,before.firmCash);
 // Direct SQL FK/scope and duplicate guards: no alternate write grant.
 await assert.rejects(db.prepare("INSERT INTO world63_pop_eligibility_entry_dispatch_v1 SELECT ?,epoch_id,epoch_at,ordinal,cid,generation,origin_district,?,identity_scope_hash,?, ?,dispatch_approval_receipt,checked_world_version,issued_real_ms,reserved_real_ms,expires_real_ms FROM world63_pop_eligibility_entry_dispatch_v1 LIMIT 1").bind(H('invalid-fk'),H('unadmitted'),H('newbusiness'),H('newscope')).run());
 await assert.rejects(db.prepare("INSERT INTO world63_pop_eligibility_entry_dispatch_v1 SELECT ?,epoch_id,epoch_at,ordinal,cid,generation,origin_district,compact_receipt_id,identity_scope_hash,business_scope_hash,entry_scope_digest,dispatch_approval_receipt,checked_world_version,issued_real_ms,reserved_real_ms,expires_real_ms FROM world63_pop_eligibility_entry_dispatch_v1 LIMIT 1").bind(H('duplicate')).run());
 await assert.rejects(db.prepare("UPDATE world63_pop_eligibility_entry_dispatch_v1 SET ordinal=2").run());await assert.rejects(db.prepare("DELETE FROM world63_pop_eligibility_entry_dispatch_v1").run());
 // Separate role1 signed scope, true distinct player transaction, current
 // qualification owner mandatory. No reservation or actor before proof.
 console.log('original role0 completed; beginning cashier qualification');const roleJob={roleIndex:1,shiftStart:f.cashierStart,shiftEnd:f.cashierStart+shiftMs,demandReceiptId:f.cashierDemand,demandSource:'player-shop-ledger-v1',budgetMax:14};
 const role=await f.candidate(f.roleOrdinal,'cashier',roleJob);loseRun=false;
 assert.equal((await call(factory(role),role.env,request('inspect')))[1].code,'canonical-entry-owner-inspection-unverified');
 assert.deepEqual(await baseline(),after);assert.equal((await first('SELECT count(*) n FROM world63_pop_eligibility_entry_dispatch_v1')).n,2);
 roleOwner=createProtectedFormalEntryEmployer({authorize:auth,qualificationOwner:fixtureQualification});qualified=true;qualificationWrong=true;
 assert.equal((await call(factory(role),role.env,request('inspect')))[1].code,'canonical-entry-owner-inspection-unverified');qualificationWrong=false;
 const bogus=await f.candidate(f.roleOrdinal,'cashier-no-demand',{...roleJob,demandReceiptId:'fixture-no-real-sale'});assert.equal((await call(factory(bogus),bogus.env,request('inspect')))[1].code,'canonical-entry-owner-inspection-unverified');
 const unrelated=await f.candidate(f.roleOrdinal,'unsupported-role',{...roleJob,roleIndex:2});assert.equal((await call(factory(unrelated),unrelated.env,request('inspect')))[1].code,'exact-signed-entry-scope-required');
 console.log('cashier negative preflights complete');const roleReady=await call(factory(role),role.env,request('inspect'));assert.equal(roleReady[0],200,JSON.stringify(roleReady));assert.equal(roleReady[1].code,'legal-entry-intake-ready-read-only');
 const roleDone=await call(factory(role),role.env);assert.equal(roleDone[0],200,JSON.stringify(roleDone));assert.equal(roleDone[1].actualAppointmentConfirmed,true);assert.equal(runCalls,2);
 const cashier=await readFormalPopMember(db,{...scope,ordinal:f.roleOrdinal},formalPopDurableAuthority);assert.equal(cashier.current.occupation.roleKey,'base:1');assert.equal(cashier.current.attendance,null);assert.equal(cashier.current.household,null);assert.equal(cashier.current.district,null);const roleAfter=await baseline();assert.equal(roleAfter.members,2);assert.equal(roleAfter.events,4);assert.deepEqual(roleAfter.bank,before.bank);assert.equal(roleAfter.firmCash,before.firmCash);
 assert.equal((await call(factory(role),role.env))[1].code,'canonical-existing-appointment-read-only');assert.equal(runCalls,2);assert.ok(qualReads>0);
 await db.prepare('INSERT INTO world63_pop_simulation_admission_revocation_v1 VALUES(?,?,?)').bind(f.approvalId,'fixture-revocation',Date.now()).run();
 await assert.rejects(db.prepare("INSERT INTO world63_pop_eligibility_entry_dispatch_v1 SELECT ?,epoch_id,epoch_at,ordinal,cid,generation,origin_district,compact_receipt_id,identity_scope_hash,?, ?,dispatch_approval_receipt,checked_world_version,issued_real_ms,reserved_real_ms,expires_real_ms FROM world63_pop_eligibility_entry_dispatch_v1 LIMIT 1").bind(H('revoked-dispatch'),H('revoked-business'),H('revoked-entry')).run());
 assert.equal((await call(factory(q),q.env))[1].code,'fresh-eligible-first-range-proof-required');assert.deepEqual(await baseline(),roleAfter);assert.equal(runCalls,2);
 t.diagnostic(JSON.stringify({actualNativeWorkerd:process.env.FORMAL_ENTRY_SOURCE_SQLITE_ONLY!=='1',sourceSQLiteOnly:process.env.FORMAL_ENTRY_SOURCE_SQLITE_ONLY==='1',packedRuntime:!!process.env.ELIGIBILITY_ENTRY_PACKED_MODULE,actualOriginalCanonicalEntryOwner:true,syntheticSourceOnly:true,priorEligibility1536:1,sparseDispatches:3,realCanonicalMember:2,lifeEvents:2,appointments:2,role1RealSyntheticQualificationOwnerProof:true,originalRole0Unchanged:true,actualAttendance:null,actualPosition:null,actualHousing:null,walletAndFirmCashUnchanged:true,ownerRunCalls:runCalls,ownerInspections:inspectCalls,archiveBatchReads:f.sourceReads(),groupReads:f.groupReads(),productionWrites:0}));
});