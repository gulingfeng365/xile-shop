import {test} from 'node:test';
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {performance} from 'node:perf_hooks';
import {populationIndexInfo} from './world63-pop-generated-index.mjs';
import {ACTIVITY_POLICY,ACTIVITY_STATE_POLICY,createFormalPopulationActivityScheduler,formalPopulationActivityAuthority,formalPopulationActivityApprovalHash} from './world63-pop-national-daily-activity.mjs';
import {formalIncrementalActivityQueueAuthority as Q,createIncrementalActivityQueue,incrementalActivityScopeDigest,parseIncrementalActivityScope,incrementalActivityDueSQL} from './world63-pop-activity-incremental-queue.mjs';
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex'),HOUR=3600000,STEP=2*HOUR;
test('native D1 or SQLite follows two natural committed clock increments; queue cursor and tick atomic, no source resubmit',{timeout:420000},async t=>{
 const nativeSQLite=process.env.QUEUE_NATIVE_SQLITE==='1',sqliteTotalChanges=process.env.QUEUE_SQLITE_TOTAL_CHANGES==='1';let db;const sqlMetrics={statements:0,batches:0};
 if(nativeSQLite){
  // The alternate engine is actual native SQLite, not a mock. Its D1-shaped
  // adapter executes real SQL and BEGIN/COMMIT/ROLLBACK for each batch.
  const {DatabaseSync}=await import('node:sqlite'),sql=new DatabaseSync(':memory:');sql.exec('PRAGMA foreign_keys=ON; PRAGMA recursive_triggers=ON;');t.after(()=>sql.close());
  const wrap=(source,args=[])=>{const stmt=()=>sql.prepare(source);const nativeRun=()=>{sqlMetrics.statements++;const before=sql.prepare('SELECT total_changes() n').get().n,direct=Number(stmt().run(...args).changes),after=sql.prepare('SELECT total_changes() n').get().n;return {success:true,meta:{changes:sqliteTotalChanges?after-before:direct}}};return {bind(...v){return wrap(source,v)},first:async()=>{sqlMetrics.statements++;return stmt().get(...args)??null},all:async()=>{sqlMetrics.statements++;return {success:true,results:stmt().all(...args)}},run:async()=>nativeRun(),_native(){if(/^\s*(SELECT|WITH|EXPLAIN|PRAGMA)\b/i.test(source)){sqlMetrics.statements++;return {success:true,results:stmt().all(...args)}}return nativeRun()}}};
  db={prepare:s=>wrap(s),async batch(stmts){sqlMetrics.batches++;sql.exec('BEGIN IMMEDIATE');try{const out=stmts.map(x=>x._native());sql.exec('COMMIT');return out}catch(e){sql.exec('ROLLBACK');throw e}}};
 }else{
  const {Miniflare}=process.env.MINIFLARE_MODULE?await import(pathToFileURL(process.env.MINIFLARE_MODULE).href):await import('miniflare');
  const mf=new Miniflare({host:'127.0.0.1',port:0,telemetry:{enabled:false},compatibilityDate:'2025-04-01',modules:true,script:"export default {fetch(){return new Response('isolated queue fixture only')}}",d1Databases:{DB:'synthetic-activity-queue-fixture'}});t.after(()=>mf.dispose());db=await mf.getD1Database('DB');
 }
 const run=(s,...v)=>db.prepare(s).bind(...v).run(),row=(s,...v)=>db.prepare(s).bind(...v).first(),all=async(s,...v)=>(await db.prepare(s).bind(...v).all()).results,insert=(name,...v)=>run('INSERT INTO '+name+' VALUES('+v.map(()=>'?').join(',')+')',...v);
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
 'CREATE TABLE society_pop_members(cid TEXT PRIMARY KEY,epoch_id TEXT,epoch_at INTEGER,ordinal INTEGER,generation INTEGER,revision INTEGER,state_hash TEXT,source_kind TEXT)',
 'CREATE TABLE users(id TEXT PRIMARY KEY)','CREATE TABLE society_npc_economic_principals(id TEXT PRIMARY KEY)','CREATE TABLE society_gameplay_housing(id TEXT PRIMARY KEY)','CREATE TABLE society_gameplay_assets(id TEXT PRIMARY KEY)'
 ];await db.batch(defs.map(s=>db.prepare(s)));
 for(const f of ['world63-pop-compact-identity-review-candidate.sql','world63-pop-compact-simulation-admission-candidate.sql','world63-pop-initial-simulation-state-candidate.sql','world63-pop-national-daily-activity-candidate.sql','world63-pop-activity-incremental-candidate.sql']){
  const ddl=readFileSync(new URL(f,import.meta.url),'utf8').replace(/^\s*--.*$/gm,''),starts=[...ddl.matchAll(/^CREATE (?:TABLE|INDEX|TRIGGER) /gm)].map(v=>v.index);await db.batch(starts.map((v,i)=>db.prepare(ddl.slice(v,starts[i+1]??ddl.length).trim())));
 }
 const p={epochId:'national-initial-world.formal.v2',epochAt:1111111110000,manifestId:'a'.repeat(64),sourceIdentityRoot:'b'.repeat(64),allocationHash:'c'.repeat(64),baseRangePlanHash:'d'.repeat(64),appendTrancheId:'e'.repeat(64)},vals=Object.values(p),d=populationIndexInfo().districts.find(x=>x.ordinalLast-x.ordinalFirst>4096),first=d.ordinalFirst,init=p.epochAt+100000,start=init+STEP,end=start+4*STEP,realStart=Date.now();let real=realStart,world=init,version=3,revision=1,paused=false,sourceReads=0,initCalls=0,clockHook=null,sourceHook=null;
 const setWorld=async(v,ms)=>{version=v;world=ms;await run('UPDATE society_world SET version=?,body=? WHERE singleton=1',v,JSON.stringify({format:2,now:ms}))};
 await insert('society_world',1,3,JSON.stringify({format:2,now:init}));await insert('society_receipts','',p.epochId,'initial-national-world',0,2,p.epochAt);
 await insert('society_pop_generated_policy',p.epochId,p.epochAt,p.baseRangePlanHash,600000,0,2);
 await insert('world63_c38_allocation_manifest',p.manifestId,p.epochId,p.epochAt,p.baseRangePlanHash,p.allocationHash,'f'.repeat(64),JSON.stringify({sourceIdentityRoot:p.sourceIdentityRoot}));
 await insert('society_pop_append_tranche_scope',p.appendTrancheId,p.epochId,p.epochAt,'f'.repeat(64),p.manifestId,p.allocationHash,p.baseRangePlanHash,'all-complement',24400000,25000000);
 await insert('society_pop_append_tranche_approvals','S',p.appendTrancheId,2);await insert('society_pop_append_tranche_activations',p.appendTrancheId,p.epochId,p.epochAt,'S',2);
 await insert('society_pop_append_tranche_shards',p.appendTrancheId,d.district,d.ordinalFirst,d.ordinalLast);
 for(const n of ['users','society_npc_economic_principals','society_gameplay_housing','society_gameplay_assets'])await insert(n,'fixture-sentinel');
 const protectedTables=['society_pop_members','users','society_npc_economic_principals','society_gameplay_housing','society_gameplay_assets','society_receipts'];
 const protectedBefore=await Promise.all(protectedTables.map(n=>all('SELECT * FROM '+n)));
 const full=new Uint8Array(64).fill(255),zero=new Uint8Array(64),parts=[],entries=[];
 for(let i=0;i<4;i++){
  const f=first+i*512,l=f+511,receiptId=hash(['receipt',i]),stateId=hash(['state',i]),stateHash=hash(['statehash',i]),sourceDigest=hash(['source',i]),approvalHash=hash(['initapproval',i]),campaignHash=hash(['campaign',i]),eligHash=hash(['elig',i]);
  await insert('world63_pop_compact_review_campaign_v1','campaign-'+i,...vals,d.district,f,l,'review',campaignHash);
  await insert('world63_pop_compact_identity_review_v1',receiptId,'campaign-'+i,campaignHash,hash(['scope',i]),...vals,d.district,f,l,512,full,3,init,hash(['batch',i]),hash(['merkle',i]));
  await insert('world63_pop_simulation_admission_approval_v1','elig-'+i,'campaign-'+i,campaignHash,d.district,f,l,'admission',...vals,eligHash);
  await insert('world63_pop_simulation_admission_v1',receiptId,'elig-'+i,eligHash,3,init);
  await insert('world63_pop_initial_simulation_approval_v1','init',receiptId,'initapproval',ACTIVITY_STATE_POLICY,'explicit-approved-national-range',full,512,approvalHash);
  await insert('world63_pop_initial_simulation_partition_v1',stateId,receiptId,'init',approvalHash,ACTIVITY_STATE_POLICY,sourceDigest,stateHash,3,init,3,init,full,full,zero,512,512,0);
  parts.push({receiptId,stateId,stateHash,sourceDigest,initializationApprovalHash:approvalHash,firstOrdinal:f,lastOrdinal:l});entries.push({receiptId,approvalHash,firstOrdinal:f,lastOrdinal:l});
 }
 const reader=async(_e,q)=>{sourceReads++;if(sourceHook)await sourceHook(q);const part=parts.find(x=>x.receiptId===q.receiptId);if(!part)return null;const w=await row('SELECT version,body FROM society_world WHERE singleton=1');return {ok:true,...p,...part,initializationApprovalId:'init',policyId:ACTIVITY_STATE_POLICY,originDistrict:d.district,baselineCity:d.city,count:512,initializedBitmap:full,adultBitmap:full,reservedOverlayBitmap:zero,currentOverlayBitmap:zero,currentOverlayDigest:hash(['no-overlay',part.receiptId]),currentOverlayOrdinals:[],initializationWorldMs:init,sourceObservedWorldMs:init,worldVersion:w.version,processedWorldMs:JSON.parse(w.body).now,rightsAuthority:false}};
 const clock=async()=>{if(clockHook)await clockHook();return {protocol:'world63-dual-phase-v1',worldMs:world,motionMs:world,paused,rate:paused?0:1.5,revision}};
 const processed=async()=>{const w=await row('SELECT version,body FROM society_world WHERE singleton=1'),processedWorldMs=JSON.parse(w.body).now,lagMs=world-processedWorldMs;return {source:'formal-committed-processed-clock-v1',ok:!paused,...p,worldVersion:w.version,processedWorldMs,authoritativeWorldMs:world,clockRevision:revision,paused,readyForActualActivities:!paused&&lagMs>=0&&lagMs<=300000,maxActualEventWorldMs:processedWorldMs,tick:Math.floor(processedWorldMs/14400000),lagMs}};
 const mkApproval=async(id,from,through,lo=first,hi=first+2047)=>{const a={activityApprovalId:id,initializationApprovalId:'init',approvalReceipt:'receipt-'+id,policyId:ACTIVITY_POLICY,...p,originDistrict:d.district,firstOrdinal:lo,lastOrdinal:hi,startWorldMs:from,endWorldMs:through,issuedRealMs:realStart-1000,expiresRealMs:realStart+5*HOUR};a.approvalHash=await formalPopulationActivityApprovalHash(a);a.verified=true;await insert('world63_pop_activity_approval_v1',a.activityApprovalId,a.initializationApprovalId,a.approvalReceipt,a.policyId,...vals,a.originDistrict,a.firstOrdinal,a.lastOrdinal,a.startWorldMs,a.endWorldMs,a.issuedRealMs,a.expiresRealMs,a.approvalHash);return a};
 const prior=await mkApproval('prior-frozen',init,start),continuous=await mkApproval('continuous-queue',start,end),AA=formalPopulationActivityAuthority;
 const priorSched=createFormalPopulationActivityScheduler({readInitializedPartition:reader,readPopulationState:async()=>null,readApprovedActivityScope:async()=>prior,readClock:clock,firstCycleMaxMs:STEP,now:()=>real});
 const req=(x,id,seq)=>({...p,receiptId:x.receiptId,activityApprovalId:id,expectedSequence:seq});
 await setWorld(4,start);
 const priorWave=await priorSched.advanceWave({XILE_DB:db},parts.map(x=>req(x,'prior-frozen',0)),AA);assert.equal(priorWave.ok,true,JSON.stringify(priorWave));assert.equal(priorWave.confirmedDurableTicks,4);assert.equal(priorWave.activePeopleAtCommittedTicks,2048);
 const s={mode:'formal-pop-activity-incremental-queue-v1',jobId:'continuous-queue',priorActivityApprovalId:'prior-frozen',initializationJobId:'init',initializationApprovalId:'init',formalDatabaseHash:hash('fixture-db'),sourcePlanDigest:hash('fixture-plan'),migrationApprovalReceipt:'fixture-queue-migration',activityApprovalReceipt:continuous.approvalReceipt,originDistrict:d.district,startWorldMs:start,endWorldMs:end,issuedRealMs:continuous.issuedRealMs,expiresRealMs:continuous.expiresRealMs,maxClaimsHour:17,approvedCount:2048,...p,entries};s.scopeDigest=await incrementalActivityScopeDigest(s);assert.ok(await parseIncrementalActivityScope(JSON.stringify(s),real));
 const pin=Object.freeze({verified:true,verifiedFormalDatabase:true,...Object.fromEntries(['scopeDigest','jobId','formalDatabaseHash','migrationApprovalReceipt','activityApprovalReceipt','issuedRealMs','expiresRealMs'].map(k=>[k,s[k]]))});
 const env={XILE_DB:db,WORLD63_OWNER_ROLLOUT:'owner-approved-v1',SOCIETY:'enabled',WORLD63_POP_ACTIVITY_INCREMENTAL_SCOPE:JSON.stringify(s)};
 const mk=(inputPin=pin)=>createIncrementalActivityQueue({deploymentApproval:inputPin,readApprovedInitializationJob:async()=>{initCalls++;return {verified:true,jobId:'init',initializationApprovalId:'init',sourcePlanDigest:s.sourcePlanDigest,slotProofs:entries.map(x=>({...x,originDistrict:d.district})),...p}},readInitializedPartition:reader,readPopulationState:async()=>null,readClock:clock,readProcessedClock:processed,now:()=>real});
 const q=mk();assert.equal((await q.register(env,Symbol())).ok,false);assert.equal((await q.register({...env,WORLD63_POP_FORMAL_ACTIVITY_CONTROL_SCOPE:'frozen-open'},Q)).ok,false);
 assert.ok((await q.register(env,Q)).ok);assert.equal(initCalls,1);assert.equal((await mk().register(env,Q)).code,'queue-registration-existing');assert.equal(initCalls,1);
 const explain=await all('EXPLAIN QUERY PLAN '+incrementalActivityDueSQL,s.jobId,start+STEP,3);assert.ok(explain.some(x=>x.detail.includes('world63_pop_activity_queue_due_v1')&&x.detail.includes('SEARCH')),JSON.stringify(explain));
 const before=await q.runDue(env,Q);assert.equal(before.code,'no-due-partitions');assert.equal(before.claimed,0);const slots=()=>all('SELECT * FROM world63_pop_activity_queue_slot_v1 WHERE job_id=? ORDER BY first_ordinal',s.jobId),count=table=>row('SELECT count(*) n FROM '+table);
 assert.equal((await count('world63_pop_activity_queue_claim_v1')).n,0);
 // First natural processed clock event. Direct old scheduler cannot bypass
 // the new queue job's reservation guard even with valid activity approval.
 await setWorld(5,start+STEP);
 const bypass=createFormalPopulationActivityScheduler({readInitializedPartition:reader,readPopulationState:async()=>null,readApprovedActivityScope:async()=>continuous,readClock:clock,now:()=>real});
 const direct=await bypass.advanceWave(env,[req(parts[0],s.jobId,1)],AA);assert.equal(direct.ok,false);assert.equal((await count('world63_pop_activity_tick_v1')).n,4);
 const outcomes=[],timings=[],eventMetrics=[];
 const timed=async(fn,e=env)=>{const t0=performance.now(),reads=sourceReads,stat=sqlMetrics.statements,bat=sqlMetrics.batches,v=await fn.runDue(e,Q);const wall=performance.now()-t0;timings.push(wall);if(nativeSQLite)eventMetrics.push({claimed:v.claimed,durable:v.confirmedDurableTicks,code:v.code,wallMs:wall,applicationSqlStatements:sqlMetrics.statements-stat,nativeBatchCalls:sqlMetrics.batches-bat,syntheticPartitionSourceReads:sourceReads-reads,includesConcurrentProbe:timings.length===1});return v};
 // Hold after claim, observe concurrent owner event denied before source.
 let release,reached;const hold=new Promise(r=>release=r),begun=new Promise(r=>reached=r);sourceHook=async()=>{reached();await hold};
 const pending=timed(q);await Promise.race([begun,pending.then(x=>{throw Error('source not reached '+JSON.stringify(x))})]);const busy=await mk().runDue(env,Q);assert.equal(busy.code,'queue-unresolved-claim-no-resubmit');release();sourceHook=null;
 const firstWave=await pending;assert.equal(firstWave.ok,true,JSON.stringify(firstWave));assert.equal(firstWave.confirmedDurableTicks,3);outcomes.push(firstWave);
 const lastFirst=await timed(mk());assert.equal(lastFirst.confirmedDurableTicks,1);outcomes.push(lastFirst);
 assert.ok((await slots()).every(x=>x.sequence===2&&x.through_world_ms===start+STEP));assert.equal((await q.runDue(env,Q)).code,'no-due-partitions');
 // Second natural event: native D1 tick batch commits, outer response lost.
 await setWorld(6,start+2*STEP);let lost=0;const tagged=new WeakSet(),wrapped={prepare(sql){const z=db.prepare(sql);return {bind(...v){const b=z.bind(...v);if(sql.startsWith('INSERT INTO world63_pop_activity_tick_v1('))tagged.add(b);return b}}},async batch(stmts){if(!lost&&stmts.some(x=>tagged.has(x))){lost++;await db.batch(stmts);throw Error('synthetic response lost after actual native tick commit')}return db.batch(stmts)}};
 const second=await timed(mk(),{...env,XILE_DB:wrapped});assert.equal(second.ok,true,JSON.stringify(second));assert.equal(second.code,'activity-wave-durable-recovered-no-resubmit');assert.equal(second.confirmedDurableTicks,3);assert.equal(lost,1);outcomes.push(second);
 const tail=await timed(mk());assert.equal(tail.confirmedDurableTicks,1);outcomes.push(tail);assert.ok((await slots()).every(x=>x.sequence===3&&x.through_world_ms===start+2*STEP));assert.equal((await count('world63_pop_activity_tick_v1')).n,12);
 const status=await mk().status(env,Q);assert.equal(status.unresolved,0);assert.equal(status.oldest,start+2*STEP);
 // Pause and rewind must not reserve work.
 paused=true;const claims=(await count('world63_pop_activity_queue_claim_v1')).n;assert.equal((await q.runDue(env,Q)).code,'live-committed-clock-not-ready');paused=false;
 await setWorld(5,start+STEP);assert.equal((await q.runDue(env,Q)).code,'clock-regressed-no-queue-write');await setWorld(6,start+2*STEP);assert.equal((await count('world63_pop_activity_queue_claim_v1')).n,claims);
 // Third natural event: trusted scheduler explicitly stops before any write;
 // exact head still unchanged, native abort outcome requeues only that wave.
 await setWorld(7,start+3*STEP);let clockReads=0;clockHook=async()=>{clockReads++;if(clockReads===2)paused=true};
 const aborted=await q.runDue(env,Q);assert.equal(aborted.code,'known-prewrite-aborted',JSON.stringify(aborted));assert.equal(aborted.requeued,true);assert.equal(aborted.reason,'authoritative-clock-frozen-or-unverified');paused=false;clockHook=null;
 assert.ok((await slots()).every(x=>x.status==='ready'&&x.sequence===3));assert.equal((await count('world63_pop_activity_tick_v1')).n,12);
 const third=await timed(mk());assert.equal(third.confirmedDurableTicks,3);const thirdTail=await timed(mk());assert.equal(thirdTail.confirmedDurableTicks,1);assert.ok((await slots()).every(x=>x.sequence===4&&x.through_world_ms===start+3*STEP));
 // Fourth event uses only remaining real-hour claim budget (17 including
 // three aborted slots), then stops. No unlimited catch-up loop.
 await setWorld(8,end);const budget=await timed(mk());assert.equal(budget.confirmedDurableTicks,2);assert.equal(budget.hourBudgetUsed,17);assert.equal((await q.runDue(env,Q)).code,'real-hour-budget-exhausted');
 assert.equal((await slots()).filter(x=>x.status==='complete').length,2);
 // An explicitly approved successor may adopt only an exactly completed
 // slot. Active old slots remain exclusively owned by the preceding job.
 const finished=(await slots()).find(x=>x.status==='complete'),unfinished=(await slots()).find(x=>x.status==='ready');
 async function successor(x,id){const nx=entries.find(z=>z.receiptId===x.receipt_id),app=await mkApproval(id,end,end+STEP,nx.firstOrdinal,nx.lastOrdinal),ns={...s,jobId:id,priorActivityApprovalId:s.jobId,activityApprovalReceipt:app.approvalReceipt,startWorldMs:end,endWorldMs:end+STEP,approvedCount:512,entries:[nx]};ns.scopeDigest=await incrementalActivityScopeDigest(ns);const np=Object.freeze({...pin,scopeDigest:ns.scopeDigest,jobId:id,activityApprovalReceipt:ns.activityApprovalReceipt});return [mk(np),{...env,WORLD63_POP_ACTIVITY_INCREMENTAL_SCOPE:JSON.stringify(ns)}]}
 const [badNext,badEnv]=await successor(unfinished,'successor-unfinished');assert.equal((await badNext.register(badEnv,Q)).ok,false);
 const [next,nextEnv]=await successor(finished,'successor-complete');const registered=await next.register(nextEnv,Q);assert.ok(registered.ok,JSON.stringify(registered));
 await setWorld(9,end+STEP);const continued=await next.runDue(nextEnv,Q);assert.equal(continued.confirmedDurableTicks,1,JSON.stringify(continued));assert.equal((await next.status(nextEnv,Q)).complete,1);
 // Next real hour in the isolated fixture only: unknown committed claim
 // response must not start source or auto-resubmit. Other jobs independent.
 real+=HOUR;const taggedClaim=new WeakSet();let lostClaim=0;const wc={prepare(sql){const z=db.prepare(sql);return {bind(...v){const b=z.bind(...v);if(sql.startsWith('INSERT INTO world63_pop_activity_queue_claim_v1'))taggedClaim.add(b);return b}}},async batch(stmts){if(!lostClaim&&stmts.some(x=>taggedClaim.has(x))){lostClaim++;await db.batch(stmts);throw Error('synthetic lost reservation response')}return db.batch(stmts)}};
 const beforeSource=sourceReads,unconfirmed=await q.runDue({...env,XILE_DB:wc},Q);assert.equal(unconfirmed.code,'queue-claim-unconfirmed-no-source');assert.equal(lostClaim,1);assert.equal(sourceReads,beforeSource);assert.equal((await mk().status(env,Q)).unresolved,2);assert.equal((await mk().runDue(env,Q)).code,'queue-unresolved-claim-no-resubmit');assert.equal(sourceReads,beforeSource);
 await insert('world63_pop_activity_revocation_v1',s.jobId,'fixture-revoked',real);assert.equal((await mk().runDue(env,Q)).code,'queue-job-or-live-approval-unavailable');assert.equal(sourceReads,beforeSource);
 assert.equal((await count('world63_pop_activity_tick_v1')).n,19);assert.equal((await count('world63_pop_activity_queue_claim_outcome_v1')).n,18);
 assert.deepEqual(await Promise.all(protectedTables.map(n=>all('SELECT * FROM '+n))),protectedBefore);assert.equal(initCalls,3);
 const continuousRows=await all('SELECT * FROM world63_pop_activity_tick_v1 WHERE activity_approval_id=? ORDER BY state_id,sequence',s.jobId);assert.equal(continuousRows.length,14);for(const r of continuousRows)assert.equal(JSON.parse(r.activity_ms_json).reduce((a,b)=>a+b,0),512*(r.through_world_ms-r.from_world_ms));
 const nativeMs=timings.slice(0,4).reduce((a,b)=>a+b,0);t.diagnostic(JSON.stringify({nativeD1:!nativeSQLite,nativeSQLite,sqliteTotalChanges:nativeSQLite&&sqliteTotalChanges,syntheticSourceOnly:true,actualPriorTicks:4,actualTwoNaturalIncrementTicks:8,peoplePerCompleteIncrement:2048,personMsTwoIncrements:2048*2*STEP,exactQueueTickAtomic:true,completedScopeSuccessor:true,unfinishedSuccessorDenied:true,sourceReadNoResubmit:true,pausedAndRewindNoClaims:true,knownPrewriteAbortRequeued:true,afterCommitResponseRecovered:true,unknownReservationNoSource:true,revokedStops:true,realHourBudget17:true,perEventMax3:true,dueIndex:explain,measuredTwoIncrementWallMs:nativeMs,measuredPartitionTicksPerWallHour:8*3600000/nativeMs,measuredActorIntervalReceiptsPerWallHour:4096*3600000/nativeMs,nativeSQLiteEventMetrics:nativeSQLite?eventMetrics:null,productionWrites:0}));
});
