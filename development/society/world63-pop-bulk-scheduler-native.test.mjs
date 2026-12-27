import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {populationIndexInfo} from './world63-pop-generated-index.mjs';
import {createFormalBulkScheduler,formalBulkManifestHash,makeBulkGroupPlan,compactBulkSchedulerAuthority} from './world63-pop-bulk-scheduler.mjs';
import {compactIdentityReviewCampaignHash} from './world63-pop-compact-identity-review.mjs';
import {compactSimulationAdmissionApprovalHash} from './world63-pop-compact-simulation-admission.mjs';
import {createCompactSimulationAdmissionGroup,compactSimulationGroupAuthority} from './world63-pop-compact-simulation-admission-group.mjs';
import {performance} from 'node:perf_hooks';
const p={epochId:'national-initial-world.formal.v2',epochAt:1111111110000,manifestId:'a'.repeat(64),sourceIdentityRoot:'b'.repeat(64),allocationHash:'c'.repeat(64),baseRangePlanHash:'d'.repeat(64),appendTrancheId:'e'.repeat(64)};
const rangeHash='f'.repeat(64),worldVersion=3,worldMs=p.epochAt+99999,dbHash='1'.repeat(64);
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const defs=[
 'CREATE TABLE society_world(singleton INTEGER PRIMARY KEY,version INTEGER,body TEXT)',
 'CREATE TABLE society_receipts(actor TEXT,request_id TEXT,command TEXT,delta INTEGER,version INTEGER,world_ms INTEGER)',
 'CREATE TABLE society_pop_generated_policy(epoch_id TEXT,epoch_at INTEGER,plan_hash TEXT,generated_count INTEGER,linked_old_count INTEGER,world_version INTEGER)',
 'CREATE TABLE world63_c38_allocation_manifest(manifest_id TEXT PRIMARY KEY,epoch_id TEXT,epoch_at INTEGER,range_plan_hash TEXT,allocation_hash TEXT,district_ranges_hash TEXT,manifest_json TEXT)',
 'CREATE TABLE world63_c38_allocation_revocations(manifest_id TEXT PRIMARY KEY)',
 'CREATE TABLE society_pop_append_tranche_scope(tranche_id TEXT PRIMARY KEY,epoch_id TEXT,epoch_at INTEGER,old_range_hash TEXT,c38_manifest_id TEXT,old_allocation_hash TEXT,old_range_plan_hash TEXT,scope_kind TEXT,selected_count INTEGER,total_admitted INTEGER)',
 'CREATE TABLE society_pop_append_tranche_approvals(approval_id TEXT PRIMARY KEY,tranche_id TEXT,expected_world_version INTEGER)',
 'CREATE TABLE society_pop_append_tranche_activations(tranche_id TEXT,epoch_id TEXT,epoch_at INTEGER,approval_id TEXT,world_version INTEGER)',
 'CREATE TABLE society_pop_append_tranche_revocations(approval_id TEXT PRIMARY KEY,tranche_id TEXT)',
 'CREATE TABLE society_pop_append_tranche_shards(tranche_id TEXT,origin_district TEXT,ordinal_first INTEGER,ordinal_last INTEGER,PRIMARY KEY(tranche_id,origin_district))',
 'CREATE TABLE society_pop_members(cid TEXT PRIMARY KEY)','CREATE TABLE world63_c38_alias_index(cid TEXT PRIMARY KEY)','CREATE TABLE society_pop_events(event_id TEXT PRIMARY KEY)','CREATE TABLE society_entities(kind TEXT,body TEXT)','CREATE TABLE users(id TEXT PRIMARY KEY)','CREATE TABLE society_npc_economic_principals(id TEXT PRIMARY KEY)','CREATE TABLE society_gameplay_housing(id TEXT PRIMARY KEY)','CREATE TABLE society_gameplay_assets(id TEXT PRIMARY KEY)'
];
const split=(filename)=>{const s=readFileSync(new URL(filename,import.meta.url),'utf8').replace(/^\s*--.*$/gm,''),starts=[...s.matchAll(/^CREATE (?:TABLE|INDEX|TRIGGER) /gm)].map(x=>x.index);return starts.map((x,i)=>s.slice(x,starts[i+1]??s.length).trim())};

test('native D1 formal bulk coordinator, exact group sink, synthetic source only',{timeout:180000},async t=>{
 const {Miniflare}=process.env.MINIFLARE_MODULE?await import(pathToFileURL(process.env.MINIFLARE_MODULE).href):await import('miniflare');
 const persistent=mkdtempSync(join(tmpdir(),'formal-bulk-scheduler-fixture-')),options={host:'127.0.0.1',port:0,telemetry:{enabled:false},compatibilityDate:'2025-04-01',modules:true,script:"export default {fetch(){return new Response('local test only')}}",d1Databases:{DB:'synthetic-formal-bulk-scheduler'},d1Persist:persistent};
 const mf=new Miniflare(options);t.after(async()=>{await mf.dispose().catch(()=>{});rmSync(persistent,{recursive:true,force:true})});
 const db=await mf.getD1Database('DB'),run=(s,...a)=>db.prepare(s).bind(...a).run(),all=async(s,...a)=>(await db.prepare(s).bind(...a).all()).results;
 await db.batch(defs.map(s=>db.prepare(s)));
 await run('INSERT INTO society_world VALUES(1,?,?)',worldVersion,JSON.stringify({format:2,now:worldMs}));
 await run("INSERT INTO society_receipts VALUES('',?,'initial-national-world',0,2,?)",p.epochId,p.epochAt);
 await run('INSERT INTO society_pop_generated_policy VALUES(?,?,?,?,?,?)',p.epochId,p.epochAt,p.baseRangePlanHash,600000,0,2);
 await run('INSERT INTO world63_c38_allocation_manifest VALUES(?,?,?,?,?,?,?)',p.manifestId,p.epochId,p.epochAt,p.baseRangePlanHash,p.allocationHash,rangeHash,JSON.stringify({sourceIdentityRoot:p.sourceIdentityRoot}));
 await run('INSERT INTO society_pop_append_tranche_scope VALUES(?,?,?,?,?,?,?,?,?,?)',p.appendTrancheId,p.epochId,p.epochAt,rangeHash,p.manifestId,p.allocationHash,p.baseRangePlanHash,'all-complement',24400000,25000000);
 await run('INSERT INTO society_pop_append_tranche_approvals VALUES(?,?,2)','synthetic-authority',p.appendTrancheId);
 await run('INSERT INTO society_pop_append_tranche_activations VALUES(?,?,?,?,2)',p.appendTrancheId,p.epochId,p.epochAt,'synthetic-authority');
 const ds=populationIndexInfo().districts.filter(v=>v.ordinalLast-v.ordinalFirst>8000).slice(0,24);assert.equal(ds.length,24);
 await db.batch(ds.map(v=>db.prepare('INSERT INTO society_pop_append_tranche_shards VALUES(?,?,?,?)').bind(p.appendTrancheId,v.district,v.ordinalFirst,v.ordinalLast)));
 const reviewDDL=split('./world63-pop-compact-identity-review-candidate.sql'),admissionDDL=split('./world63-pop-compact-simulation-admission-candidate.sql');assert.equal(reviewDDL.length,12);assert.equal(admissionDDL.length,11);
 await db.batch([...reviewDDL,...admissionDDL].map(s=>db.prepare(s)));
 await run("INSERT INTO society_pop_members VALUES('fixture-existing')");await run("INSERT INTO world63_c38_alias_index VALUES('fixture-existing')");await run("INSERT INTO society_pop_events VALUES('fixture-event')");await run("INSERT INTO society_entities VALUES('npcs','fixture-entity')");await run("INSERT INTO users VALUES('fixture-user')");
 const domainTables=['society_world','society_receipts','society_pop_members','world63_c38_alias_index','society_pop_events','society_entities','users','society_npc_economic_principals','society_gameplay_housing','society_gameplay_assets'];
 const original=await Promise.all(domainTables.map(s=>all('SELECT * FROM '+s)));
 await db.batch(split('./world63-pop-bulk-scheduler-candidate.sql').map(s=>db.prepare(s)));

 const nativeCounts=async()=>await all('SELECT count(*) n,coalesce(sum(reviewed_count),0) total FROM world63_pop_compact_identity_review_v1');
 const R=new Map(),A=new Map();let now=1000000,reads=0,bridgeReads=0,concurrent=0,maxConcurrent=0,failDistrict=null,revocationDistrict=null;
 const opaque=new WeakMap(),formalPopIdentityBatchAuthority=Symbol('synthetic-group-proof'),identityBridgeAuthority=Symbol('synthetic-archive-proof');
 const C={formalPopIdentityBatchAuthority,identityBridgeAuthority,
  async readFormalC38Bridge(){bridgeReads++;return {bridge:{async readVerifiedManifestSummary(a){assert.equal(a,identityBridgeAuthority);return {...p,rangePlanHash:p.baseRangePlanHash,aliasOnly:true,authorizesEmployment:false,authorizesAssets:false}}}}},
  async readFormalPopIdentityBatches(_env,qs,a){assert.equal(a,formalPopIdentityBatchAuthority);assert.ok(qs.length>=2&&qs.length<=3);reads++;concurrent++;maxConcurrent=Math.max(maxConcurrent,concurrent);
   try{await new Promise(r=>setTimeout(r,6));if(qs.some(q=>q.originDistrict===failDistrict))return null;
    if(qs.some(q=>q.originDistrict===revocationDistrict)){const q=qs.find(q=>q.originDistrict===revocationDistrict);await run('INSERT INTO world63_pop_simulation_admission_revocation_v1 VALUES(?,?,?)',q.approvalId,'fixture-revocation',now)}
    return qs.map(q=>{const v={ok:true,scope:{...p,worldVersion:q.worldVersion,worldMs:q.worldMs},originDistrict:q.originDistrict,firstOrdinal:q.firstOrdinal,count:q.count,writes:0,actualEmploymentAdded:0,rows:Array.from({length:q.count},(_,i)=>({ordinal:q.firstOrdinal+i,registeredCid:'npc-cid-'+hash(['fictional-bulk-fixture',q.firstOrdinal+i]),generation:1}))};opaque.set(v,{q,receipt:hash(['fixture-group-receipt',q.originDistrict,q.firstOrdinal,q.count])});return v})
   }finally{concurrent--}
  },
  async verifyFormalPopIdentityBatchReceipt(v,q,a){assert.equal(a,formalPopIdentityBatchAuthority);const x=opaque.get(v);assert.deepEqual(x?.q,q);return x?{ok:true,batchReceipt:x.receipt}:null}
 };
 const review=async(_env,q)=>R.get(q.campaignId+'#'+q.originDistrict),sim=async(_env,q)=>A.get(q.approvalId+'#'+q.originDistrict);
 const seed=async(name,districts,offset,n)=>{
  const scopes=[];
  for(const d of districts){const q={originDistrict:d.district,firstOrdinal:d.ordinalFirst+offset,lastOrdinal:d.ordinalFirst+offset+n-1,campaignId:name+'-review',approvalId:name+'-sim'};
   const c={...p,campaignId:q.campaignId,originDistrict:q.originDistrict,firstOrdinal:q.firstOrdinal,lastOrdinal:q.lastOrdinal,approvalReceipt:name+'-authorized-review'};
   c.campaignHash=await compactIdentityReviewCampaignHash(c);R.set(q.campaignId+'#'+q.originDistrict,{...c,verified:true});
   await run('INSERT INTO world63_pop_compact_review_campaign_v1 VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)',c.campaignId,c.epochId,c.epochAt,c.manifestId,c.sourceIdentityRoot,c.allocationHash,c.baseRangePlanHash,c.appendTrancheId,c.originDistrict,c.firstOrdinal,c.lastOrdinal,c.approvalReceipt,c.campaignHash);
   const a={...p,campaignId:q.campaignId,campaignHash:c.campaignHash,originDistrict:q.originDistrict,firstOrdinal:q.firstOrdinal,lastOrdinal:q.lastOrdinal,approvalId:q.approvalId,approvalReceipt:name+'-authorized-simulation'};
   a.approvalHash=await compactSimulationAdmissionApprovalHash(a);A.set(q.approvalId+'#'+q.originDistrict,{...a,verified:true});
   await run('INSERT INTO world63_pop_simulation_admission_approval_v1 VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)',a.approvalId,a.campaignId,a.campaignHash,a.originDistrict,a.firstOrdinal,a.lastOrdinal,a.approvalReceipt,a.epochId,a.epochAt,a.manifestId,a.sourceIdentityRoot,a.allocationHash,a.baseRangePlanHash,a.appendTrancheId,a.approvalHash);scopes.push(q)
  }
  return scopes.sort((x,y)=>x.originDistrict.localeCompare(y.originDistrict)||x.firstOrdinal-y.firstOrdinal)
 };
 const manifest=(name,ranges)=>({mode:'formal-bulk-scheduler-eligibility-v1',jobId:name,formalDatabaseHash:dbHash,migrationApprovalReceipt:'fixture-migration',bulkApprovalReceipt:'fixture-bulk-'+name,issuedRealMs:now-10,expiresRealMs:now+3600000,...p,worldVersion,worldMs,ranges});
 const pin=async s=>Object.freeze({verified:true,verifiedFormalDatabase:true,manifestHash:await formalBulkManifestHash(s),jobId:s.jobId,formalDatabaseHash:s.formalDatabaseHash,migrationApprovalReceipt:s.migrationApprovalReceipt,bulkApprovalReceipt:s.bulkApprovalReceipt,issuedRealMs:s.issuedRealMs,expiresRealMs:s.expiresRealMs});
 const make=async(s,override)=>createFormalBulkScheduler({manifest:s,deploymentApproval:override===null?null:override??await pin(s),c38:C,readApprovedReviewScope:review,readApprovedSimulationScope:sim,now:()=>now}),env={XILE_DB:db},authority=compactBulkSchedulerAuthority;
 const originalGroup=createCompactSimulationAdmissionGroup({c38:C,readApprovedReviewScope:review,readApprovedSimulationScope:sim}),GA=compactSimulationGroupAuthority;
 const q=(s,l)=>({...p,...Object.fromEntries(['originDistrict','campaignId','approvalId'].map(k=>[k,s.ranges[l.rangeIndex][k]])),worldVersion,worldMs,firstOrdinal:l.firstOrdinal,count:l.count});
 const ranges=await seed('fixture-bulk-happy',ds.slice(0,12),1024,1536),s=manifest('fixture-bulk-happy',ranges),plan=makeBulkGroupPlan(s);
 assert.equal(plan.total,18432);assert.equal(plan.groups.length,12);
 assert.equal((await (await make(s,null)).register(env,authority)).ok,false);
 assert.equal((await (await make(s)).register(env,Symbol())).ok,false);
 const prior=await originalGroup.admitGroup(env,plan.groups[0].map(l=>q(s,l)),GA);assert.equal(prior.ok,true,JSON.stringify(prior));assert.equal(prior.simulationAdmitted,1536);
 const b0=reads,first=await make(s),other=await make(s);assert.ok((await first.register(env,authority)).ok);
 const concurrentWave=await Promise.all([first.runWave(env,authority),other.runWave(env,authority)]);assert.ok(concurrentWave.some(x=>x.ok===true),JSON.stringify(concurrentWave));
 const overlap=manifest('fixture-overlapping-job',ranges);assert.equal((await (await make(overlap)).register(env,authority)).ok,false);
 let result=await first.progress(env,authority),t0=performance.now(),rounds=0;
 const benchmarkStart=result.confirmedHistoricalDurable;while(!result.complete&&rounds++<20){result=await (await make(s)).runWave(env,authority);assert.equal(result.ok,true,JSON.stringify(result));assert.equal(result.blockedCount,0)}
 assert.equal(result.complete,true,JSON.stringify(result));assert.equal(result.confirmedHistoricalDurable,18432);assert.equal(result.confirmedNewLowerBound,16896);assert.equal(result.durableWithUnknownNovelty,0);assert.equal(reads-b0,11);assert.ok(maxConcurrent<=2);const elapsed=performance.now()-t0;
 assert.equal((await first.runWave(env,authority)).complete,true);assert.equal(reads-b0,11);
 // Real native sink response lost AFTER commit: #941 recovers same durable receipt,
 // coordinator reports unknown novelty and never resubmits.
 const lostS=manifest('fixture-lost-sink',await seed('fixture-lost-sink',ds.slice(12,15),1024,512)),lost=await make(lostS);assert.ok((await lost.register(env,authority)).ok);
 const wrap=(kind)=>{const tags=new WeakMap();let hit=0;return {get hit(){return hit},prepare(sql){const raw=db.prepare(sql);const bind=(...a)=>{const x=raw.bind(...a);tags.set(x,sql);return {x,run:async()=>{if(kind==='progress-loss'&&!hit&&sql.startsWith('UPDATE world63_pop_bulk_scheduler_group_v1 SET status=')){hit++;throw Error('fixture progress write not sent')}return x.run()},first:(...a)=>x.first(...a),all:(...a)=>x.all(...a)}};return {bind,run:()=>raw.run(),first:(...a)=>raw.first(...a),all:(...a)=>raw.all(...a),raw}},
  async batch(stmts){const native=stmts.map(x=>x.x??x.raw??x),sql=native.map(x=>tags.get(x)??'');if(!hit&&((kind==='sink-loss'&&sql.some(x=>x.startsWith('INSERT INTO world63_pop_simulation_admission_v1(')))||(kind==='reservation-loss'&&sql.some(x=>x.startsWith('INSERT INTO world63_pop_bulk_scheduler_group_v1'))))){hit++;await db.batch(native);throw Error('fixture native commit response lost')}return db.batch(native)}}};
 const loss=wrap('sink-loss'),lr=await lost.runWave({...env,XILE_DB:loss},authority);assert.equal(lr.complete,true,JSON.stringify(lr));assert.equal(lr.durableWithUnknownNovelty,1536);assert.equal(lr.confirmedNewLowerBound,0);assert.equal(loss.hit,1);
 const crashS=manifest('fixture-progress-loss',await seed('fixture-progress-loss',ds.slice(15,21),1024,1024)),crash=await make(crashS);assert.ok((await crash.register(env,authority)).ok);
 const cw=wrap('progress-loss'),cr=await crash.runWave({...env,XILE_DB:cw},authority);assert.ok(cr.reservedCount>=1024,JSON.stringify(cr));assert.equal(cw.hit,1);
 const oldReads=reads;assert.equal((await (await make(crashS)).runWave(env,authority)).ok,false);assert.equal(reads,oldReads);now+=121000;
 const recovered=await (await make(crashS)).reconcile(env,authority);assert.ok(recovered.recoveredHistoricalCount>0,JSON.stringify(recovered));assert.equal(recovered.reservedCount,0);assert.equal(reads,oldReads);
 let resumed=recovered;for(let i=0;!resumed.complete&&i<10;i++){resumed=await (await make(crashS)).runWave(env,authority);assert.equal(resumed.ok,true,JSON.stringify(resumed))}assert.equal(resumed.confirmedHistoricalDurable,6144);
 const badS=manifest('fixture-source-fail',await seed('fixture-source-fail',ds.slice(21,24),1024,512)),bad=await make(badS);assert.ok((await bad.register(env,authority)).ok);failDistrict=badS.ranges[0].originDistrict;const f=await bad.runWave(env,authority);assert.equal(f.blockedCount,1536);assert.equal(f.confirmedHistoricalDurable,0);const fReads=reads;assert.equal((await bad.runWave(env,authority)).blockedCount,1536);await bad.reconcile(env,authority);assert.equal(reads,fReads);failDistrict=null;
 const revS=manifest('fixture-source-revoke',await seed('fixture-source-revoke',ds.slice(21,24),2048,512)),rev=await make(revS);assert.ok((await rev.register(env,authority)).ok);revocationDistrict=revS.ranges[0].originDistrict;const rr=await rev.runWave(env,authority);assert.equal(rr.blockedCount,1536);assert.equal(rr.confirmedHistoricalDurable,0);const revReads=reads;await rev.reconcile(env,authority);assert.equal(reads,revReads);
 // Mixed prior coverage from a different exact group assembly must not create any new source calls.
 const mixedS=manifest('fixture-mixed',await seed('fixture-mixed',ds.slice(0,3),4096,512)),mixedPlan=makeBulkGroupPlan(mixedS),preExisting=await originalGroup.admitGroup(env,mixedPlan.groups[0].slice(0,2).map(l=>q(mixedS,l)),GA);assert.ok(preExisting.ok);const mix=await make(mixedS);assert.ok((await mix.register(env,authority)).ok);const mixReads=reads,mp=await mix.runWave(env,authority);assert.equal(mp.blockedCount,1536);assert.equal(mp.confirmedHistoricalDurable,0);assert.equal(reads,mixReads);
 // Real reservation batch commits but its response is lost: never dispatch a source read.
 // Even expired lease and read-only reconciliation cannot retry or clear the unresolved group.
 const reservationS=manifest('fixture-reservation-loss',await seed('fixture-reservation-loss',ds.slice(3,6),4096,512)),reservation=await make(reservationS);assert.ok((await reservation.register(env,authority)).ok);const reservationReads=reads,reservationWrapper=wrap('reservation-loss'),unknown=await reservation.runWave({...env,XILE_DB:reservationWrapper},authority);assert.equal(unknown.code,'bulk-reservation-unknown');assert.equal(reservationWrapper.hit,1);assert.equal(reads,reservationReads);
 assert.equal((await reservation.progress(env,authority)).reservedCount,1536);now+=121000;const unclear=await reservation.reconcile(env,authority);assert.equal(unclear.reservedCount,1536);assert.equal(unclear.recoveredHistoricalCount,0);assert.equal((await reservation.runWave(env,authority)).ok,false);assert.equal(reads,reservationReads);
 assert.deepEqual(await Promise.all(domainTables.map(s=>all('SELECT * FROM '+s))),original);
 assert.equal((await nativeCounts())[0].total,18432+1536+6144+1024);
 t.diagnostic(JSON.stringify({actualNativeD1:true,syntheticSourceOnly:true,successfulCoordinatedDurableEligibility:18432+1536+6144,priorMixedAdditionalNativeReceipts:1024,newBulkMain:16896,mainGroups:12,remainingMainWaves:rounds,remainingMainMs:Math.round(elapsed),remainingMainPeople:18432-benchmarkStart,remainingLocalSyntheticPerHour:Math.round((18432-benchmarkStart)*3600000/elapsed),maxConcurrent,priorNoNewSource:true,recoveredNoResubmit:true,scopeOverlapDenied:true,mixedPriorNotRedispatched:true,reservationResponseLossNoSource:true,unresolvedReservationStaysQuarantined:true,revokedAndSourceFailureBlocked:true,zeroGameplayMutations:true,productionWrites:0,groupReads:reads}));
});
