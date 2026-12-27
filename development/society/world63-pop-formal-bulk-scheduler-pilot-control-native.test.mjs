import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {populationIndexInfo} from './world63-pop-generated-index.mjs';
const {createFormalBulkSchedulerPilotControl,formalBulkSchedulerPilotFeed,formalBulkSchedulerPilotScopeDigest,parseFormalBulkSchedulerPilotScope}=process.env.FORMAL_BULK_PILOT_RUNTIME?await import(pathToFileURL(process.env.FORMAL_BULK_PILOT_RUNTIME).href):await import('./world63-pop-formal-bulk-scheduler-pilot-control.mjs');
import {formalBulkManifestHash} from './world63-pop-bulk-scheduler.mjs';
import {performance} from 'node:perf_hooks';
const p={epochId:'national-initial-world.formal.v2',epochAt:1111111110000,manifestId:'a'.repeat(64),sourceIdentityRoot:'b'.repeat(64),allocationHash:'c'.repeat(64),baseRangePlanHash:'d'.repeat(64),appendTrancheId:'e'.repeat(64)};
const rangeHash='f'.repeat(64),worldVersion=3,worldMs=p.epochAt+99999,host='https://xn--fjqs1p.shop',path='/api/world/world63/society',url=host+path+'?feed='+formalBulkSchedulerPilotFeed,owner='fixture-owner-not-production',dbHash='1'.repeat(64);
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
function request({method='POST',auth=owner,body={op:'status'},origin=host,href,site='same-origin',mode='national-63'}={}){
 return new Request(href??url+(method==='GET'?'&view=control':''),{method,headers:{'X-Fixture-Owner':auth,'Sec-Fetch-Site':site,...(method==='POST'?{'Origin':origin,'Content-Type':'application/json','X-Xile-Map-Mode':mode}:{})},...(method==='POST'?{body:JSON.stringify(body)}:{})})
}

test('native D1 protected bounded formal bulk control, exact #953 and #941, synthetic source only',{timeout:240000},async t=>{
 const {Miniflare}=process.env.MINIFLARE_MODULE?await import(pathToFileURL(process.env.MINIFLARE_MODULE).href):await import('miniflare');
 const persistent=mkdtempSync(join(tmpdir(),'formal-bulk-owner-pilot-fixture-')),options={host:'127.0.0.1',port:0,telemetry:{enabled:false},compatibilityDate:'2025-04-01',modules:true,script:"export default {fetch(){return new Response('local test only')}}",d1Databases:{DB:'synthetic-formal-bulk-owner-pilot'},d1Persist:persistent};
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
 const ds=populationIndexInfo().districts.filter(v=>v.ordinalLast-v.ordinalFirst>9000).slice(0,24);assert.equal(ds.length,24);
 await db.batch(ds.map(v=>db.prepare('INSERT INTO society_pop_append_tranche_shards VALUES(?,?,?,?)').bind(p.appendTrancheId,v.district,v.ordinalFirst,v.ordinalLast)));
 const reviewDDL=split('./world63-pop-compact-identity-review-candidate.sql'),admissionDDL=split('./world63-pop-compact-simulation-admission-candidate.sql');assert.equal(reviewDDL.length,12);assert.equal(admissionDDL.length,11);
 await db.batch([...reviewDDL,...admissionDDL].map(s=>db.prepare(s)));
 await run("INSERT INTO society_pop_members VALUES('fixture-existing')");await run("INSERT INTO world63_c38_alias_index VALUES('fixture-existing')");await run("INSERT INTO society_pop_events VALUES('fixture-event')");await run("INSERT INTO society_entities VALUES('npcs','fixture-entity')");await run("INSERT INTO users VALUES('fixture-user')");
 const domainTables=['society_world','society_receipts','society_pop_members','world63_c38_alias_index','society_pop_events','society_entities','users','society_npc_economic_principals','society_gameplay_housing','society_gameplay_assets'];
 const original=await Promise.all(domainTables.map(s=>all('SELECT * FROM '+s)));
 await db.batch(split('./world63-pop-bulk-scheduler-candidate.sql').map(s=>db.prepare(s)));

 let now=1000000,groupReads=0,bridgeReads=0,activeGroups=0,maxActive=0;const opaque=new WeakMap(),formalPopIdentityBatchAuthority=Symbol('synthetic-group-proof'),identityBridgeAuthority=Symbol('synthetic-archive-proof');
 const C={formalPopIdentityBatchAuthority,identityBridgeAuthority,
  async readFormalC38Bridge(){bridgeReads++;return {bridge:{async readVerifiedManifestSummary(a){assert.equal(a,identityBridgeAuthority);return {...p,rangePlanHash:p.baseRangePlanHash,aliasOnly:true,authorizesEmployment:false,authorizesAssets:false}}}}},
  async readFormalPopIdentityBatches(_env,qs,a){assert.equal(a,formalPopIdentityBatchAuthority);assert.ok(qs.length>=2&&qs.length<=3);groupReads++;activeGroups++;maxActive=Math.max(maxActive,activeGroups);try{await new Promise(r=>setTimeout(r,5));return qs.map(q=>{assert.equal(q.count,512);const v={ok:true,scope:{...p,worldVersion:q.worldVersion,worldMs:q.worldMs},originDistrict:q.originDistrict,firstOrdinal:q.firstOrdinal,count:q.count,writes:0,actualEmploymentAdded:0,rows:Array.from({length:512},(_,i)=>({ordinal:q.firstOrdinal+i,registeredCid:'npc-cid-'+hash(['fictional-bulk-control',q.firstOrdinal+i]),generation:1}))};opaque.set(v,{q,receipt:hash(['fixture-bulk-source',q.originDistrict,q.firstOrdinal,q.count])});return v})}finally{activeGroups--}},
  async verifyFormalPopIdentityBatchReceipt(v,q,a){assert.equal(a,formalPopIdentityBatchAuthority);const x=opaque.get(v);assert.deepEqual(x?.q,q);return x?{ok:true,batchReceipt:x.receipt}:null}
 };
 const makeScope=async(name,offset)=>{const m={mode:'formal-bulk-scheduler-eligibility-v1',jobId:name,formalDatabaseHash:dbHash,migrationApprovalReceipt:'fixture-schema-'+name,bulkApprovalReceipt:'fixture-bulk-'+name,issuedRealMs:now-100,expiresRealMs:now+1200000,...p,worldVersion,worldMs,ranges:ds.slice(0,20).map(d=>({originDistrict:d.district,firstOrdinal:d.ordinalFirst+offset,lastOrdinal:d.ordinalFirst+offset+1535,campaignId:name+'-review',approvalId:name+'-admit'})).sort((a,b)=>a.originDistrict<b.originDistrict?-1:1)};const s={mode:'formal-bulk-scheduler-pilot-control-v1',manifest:m,identityReviewApprovalReceipt:'fixture-review-'+name,simulationApprovalReceipt:'fixture-simulation-'+name};s.scopeDigest=await formalBulkSchedulerPilotScopeDigest(s);return s};
 const makePin=async s=>Object.freeze({verified:true,verifiedFormalDatabase:true,scopeDigest:s.scopeDigest,manifestHash:await formalBulkManifestHash(s.manifest),...Object.fromEntries(['identityReviewApprovalReceipt','simulationApprovalReceipt'].map(k=>[k,s[k]])),...Object.fromEntries(['jobId','formalDatabaseHash','migrationApprovalReceipt','bulkApprovalReceipt','issuedRealMs','expiresRealMs'].map(k=>[k,s.manifest[k]]))});
 const env=(s,DB=db)=>({WORLD63_POP_FORMAL_BULK_SCHEDULER_PILOT_SCOPE:JSON.stringify(s),WORLD63_OWNER_ROLLOUT:'owner-approved-v1',SOCIETY:'enabled',XILE_OWNER_UID:owner,XILE_DB:DB});
 const handler=async(s,pin)=>createFormalBulkSchedulerPilotControl({authorize:async r=>r.headers.get('X-Fixture-Owner'),c38:C,deploymentApproval:pin===null?null:pin??await makePin(s),now:()=>now});
 const call=async(fn,e,op='status',extra={})=>{const r=await fn(request({body:{op},...extra}),e);return [r.status,await r.json()]};
 const counts=async(name)=>{const r=await db.batch([db.prepare('SELECT count(*) n FROM world63_pop_compact_review_campaign_v1 WHERE campaign_id=?').bind(name+'-review'),db.prepare('SELECT count(*) n FROM world63_pop_simulation_admission_approval_v1 WHERE approval_id=?').bind(name+'-admit'),db.prepare('SELECT count(*) n,coalesce(sum(reviewed_count),0) total FROM world63_pop_compact_identity_review_v1 WHERE campaign_id=?').bind(name+'-review'),db.prepare('SELECT count(*) n FROM world63_pop_simulation_admission_v1 WHERE approval_id=?').bind(name+'-admit'),db.prepare('SELECT count(*) n FROM world63_pop_bulk_scheduler_job_v1 WHERE job_id=?').bind(name)]);return r.map(x=>x.results[0])};
 const s=await makeScope('fixture-bulk-owner',1024),e=env(s),h=await handler(s),other=await handler(s);assert.ok(await parseFormalBulkSchedulerPilotScope(JSON.stringify(s),now));
 assert.equal((await call(await handler(s,null),e))[0],404);assert.equal((await call(h,{...e,WORLD63_POP_FORMAL_BULK_SCHEDULER_PILOT_SCOPE:undefined}))[0],404);assert.equal((await call(h,{...e,WORLD63_POP_FORMAL_SIMULATION_ADMISSION_PILOT_SCOPE:'fixture-conflict'}))[0],404);
 const tampered=structuredClone(s);tampered.manifest.ranges[0].firstOrdinal++;tampered.manifest.ranges[0].lastOrdinal++;tampered.scopeDigest=await formalBulkSchedulerPilotScopeDigest(tampered);assert.equal((await call(h,env(tampered)))[0],404);
 assert.equal((await call(h,e,'status',{auth:'fixture-unprivileged'}))[0],403);assert.equal((await call(h,e,'start',{origin:'https://other.invalid'}))[0],400);assert.equal((await call(h,e,'start',{site:'cross-site'}))[0],400);assert.equal((await call(h,e,'start',{body:{op:'start',ranges:[1]}}))[0],400);assert.equal((await call(h,e,'start',{href:url+'&job=wrong'}))[0],400);
 const page=await h(request({method:'GET'}),e);assert.equal(page.status,200);assert.match(await page.text(),/停止后续组/);assert.match(page.headers.get('Content-Security-Policy'),/frame-ancestors 'none'/);
 const status=await call(h,e);assert.equal(status[1].startAllowed,true);assert.equal(status[1].confirmedHistoricalDurable,0);assert.equal(groupReads,0);assert.equal(bridgeReads,0);
 assert.equal((await call(h,e,'next-wave'))[0],409);assert.equal(groupReads,0);
 const t0=performance.now(),starts=await Promise.all([call(h,e,'start'),call(other,e,'start')]);assert.equal(starts.filter(v=>v[0]===200).length,1,JSON.stringify(starts));let last=starts.find(v=>v[0]===200)[1],waves=1;
 assert.ok(last.nextIndex>0&&last.continueAllowed,JSON.stringify(last));assert.equal(last.approvedCount,30720);
 while(!last.complete&&waves<30){const prev=last.nextIndex,r=await call(await handler(s),e,'next-wave');assert.equal(r[0],200,JSON.stringify(r));last=r[1];waves++;assert.ok(last.nextIndex>prev||last.complete)}
 assert.equal(last.complete,true,JSON.stringify(last));assert.equal(last.confirmedHistoricalDurable,30720);assert.equal(last.confirmedNewLowerBound,30720);assert.equal(last.confirmedNewLowerBound+last.durableWithUnknownNovelty,30720);assert.equal(last.actualActiveResidentsAdded,0);assert.equal(last.continueAllowed,false);assert.equal(groupReads,20);assert.ok(maxActive<=2);const elapsed=Math.round(performance.now()-t0);
 assert.deepEqual(await counts('fixture-bulk-owner'),[{n:20},{n:20},{n:60,total:30720},{n:60},{n:1}]);
 const settledReads=groupReads;assert.equal((await call(await handler(s),e,'start'))[0],409);assert.equal((await call(h,e,'next-wave'))[0],409);
 const overlap=await makeScope('fixture-bulk-overlap',1024),ov=await call(await handler(overlap),env(overlap),'start');assert.equal(ov[0],409);assert.deepEqual(await counts('fixture-bulk-overlap'),[{n:0},{n:0},{n:0,total:0},{n:0},{n:0}]);assert.equal(groupReads,settledReads);
 // Explicit record revocation on already complete synthetic scope: historical
 // receipts remain, owner status revoked and no continuation/replay calls.
 await run('INSERT INTO world63_pop_simulation_admission_revocation_v1 VALUES(?,?,?)','fixture-bulk-owner-admit','fixture-revocation',now);
 const revoked=await call(h,e);assert.equal(revoked[1].revoked,true);assert.equal(revoked[1].confirmedHistoricalDurable,30720);assert.equal((await call(h,e,'next-wave'))[0],409);assert.equal(groupReads,settledReads);
 // Fault: native D1 commit is real, injected lost response. Distinguish seed
 // and #953 reservation by exact statement tags. Never request source/replay.
 const wrap=kind=>{const tags=new WeakMap();let hit=0;return {get hit(){return hit},prepare(sql){const raw=db.prepare(sql);const bind=(...a)=>{const x=raw.bind(...a);tags.set(x,sql);return {x,first:(...v)=>x.first(...v),all:(...v)=>x.all(...v),run:()=>x.run()}};return {bind,raw,first:(...v)=>raw.first(...v),all:(...v)=>raw.all(...v),run:()=>raw.run()}},async batch(stmts){const raw=stmts.map(x=>x.x??x.raw??x),sql=raw.map(x=>tags.get(x)??''),match=kind==='seed-loss'?sql.some(x=>x.startsWith('INSERT INTO world63_pop_compact_review_campaign_v1(')):sql.some(x=>x.startsWith('INSERT INTO world63_pop_bulk_scheduler_group_v1'));if(!hit&&match){hit++;await db.batch(raw);throw Error('fixture native commit response lost')}return db.batch(raw)}}};
 const seedLost=await makeScope('fixture-bulk-seed-lost',3072),sl=wrap('seed-loss'),slh=await handler(seedLost),slres=await call(slh,env(seedLost,sl),'start');assert.equal(slres[0],409);assert.equal(sl.hit,1);assert.equal(slres[1].code,'bulk-seed-response-unconfirmed');assert.deepEqual(await counts('fixture-bulk-seed-lost'),[{n:20},{n:20},{n:0,total:0},{n:0},{n:0}]);assert.equal(groupReads,settledReads);
 const slstatus=await call(slh,env(seedLost));assert.equal(slstatus[1].quarantined,true);assert.equal(slstatus[1].startAllowed,false);assert.equal((await call(slh,env(seedLost),'start'))[0],409);assert.equal((await call(slh,env(seedLost),'next-wave'))[0],409);
 // Final intentionally unresolved scope cannot seed another job and cannot
 // issue source calls after expiration. Reconciliation only reads exact receipts.
 const reservationLost=await makeScope('fixture-bulk-reservation-lost',5120),rl=wrap('reservation-loss'),rlh=await handler(reservationLost),rlres=await call(rlh,env(reservationLost,rl),'start');assert.equal(rlres[0],409,JSON.stringify(rlres));assert.equal(rl.hit,1);assert.equal(groupReads,settledReads);assert.deepEqual(await counts('fixture-bulk-reservation-lost'),[{n:20},{n:20},{n:0,total:0},{n:0},{n:1}]);
 now+=121000;const uncertain=await call(rlh,env(reservationLost),'status');assert.ok(uncertain[1].reservedCount>0,JSON.stringify(uncertain));assert.equal(uncertain[1].quarantined,true);assert.equal(uncertain[1].continueAllowed,false);const recovered=await call(rlh,env(reservationLost),'reconcile');assert.equal(recovered[1].recoveredHistoricalCount,0);assert.equal(recovered[1].reservedCount,uncertain[1].reservedCount);assert.equal(groupReads,settledReads);assert.equal((await call(rlh,env(reservationLost),'next-wave'))[0],409);
 const otherJob=await makeScope('fixture-bulk-other-job',6656),oj=await call(await handler(otherJob),env(otherJob),'start');assert.equal(oj[0],409);assert.deepEqual(await counts('fixture-bulk-other-job'),[{n:0},{n:0},{n:0,total:0},{n:0},{n:0}]);
 assert.deepEqual(await Promise.all(domainTables.map(s=>all('SELECT * FROM '+s))),original);
 t.diagnostic(JSON.stringify({actualNativeD1:true,syntheticSourceOnly:true,formalBulkPilotEligibility:30720,reviewReceipts:60,admissionReceipts:60,groups:groupReads,waves,elapsedMs:elapsed,localSyntheticPerHour:Math.round(30720*3600000/elapsed),maxActive,ownerAndScopeDenied:true,concurrentSeedOnce:true,seedResponseLossNoJobOrSource:true,reservationResponseLossNoSource:true,revokeStopsContinuation:true,existingScopeOverlapDenied:true,otherUnresolvedScopeDenied:true,zeroGameplayMutations:true,productionWrites:0}));
});
