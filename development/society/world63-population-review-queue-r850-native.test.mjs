import {DatabaseSync} from 'node:sqlite';import {SourceTextModule} from 'node:vm';import {createHash} from 'node:crypto';import {readFileSync} from 'node:fs';import assert from 'node:assert/strict';
// Native candidate queue only. Run using Node24 and a checkout of #1440:
// node --experimental-vm-modules development/society/world63-population-review-queue-r850-native.test.mjs /path/to/PR1440
// Real #840 original planning, #849 immutable checkpoint and #1440 owner
// boundary. Identity/offer owners here are deliberately isolated synthetic
// fixtures. No official private catalog, HTTP, or production changes.
import {resolve} from 'node:path';
const root=process.argv[2];assert.ok(root,'Supply checkout of exact PR #1440 2777202b1a8350894b23d10e0edaf4476921c14a');
const fingerprint=s=>createHash('sha1').update('blob '+Buffer.byteLength(s)+String.fromCharCode(0)).update(s).digest('hex');
const pinned=(path,pin)=>{const x=readFileSync(path,'utf8');assert.equal(fingerprint(x),pin,String(path));return x};
const own=(name,pin)=>pinned(new URL('./'+name,import.meta.url),pin);
const other=(name,pin)=>pinned(resolve(root,'development/society',name),pin);
const modules={
 'queue.mjs':readFileSync(new URL('./world63-population-review-queue-candidate.mjs',import.meta.url),'utf8'),
 'world63-population-review-partitions.mjs':own('world63-population-review-partitions.mjs','f8814bfb234f3e57ff6b9ee4f3ac56fe867fca5f'),
 'world63-pop-generated-baseline-v1.mjs':own('world63-pop-generated-baseline-v1.mjs','cd7c0e0a3e5578f67ef7cf7b751b953001f2137d'),
 'world63-formal-job-assessment-batch.mjs':other('world63-formal-job-assessment-batch.mjs','404cddd8a82ed725f8ea887347e0170c2543e46b'),
 'world63-formal-job-assessment-owner-readiness.mjs':other('world63-formal-job-assessment-owner-readiness.mjs','b8a7c7ae1b442a94afc3f834dd5591d8fa5273ab'),
 'world63-pop-generated-index.mjs':other('world63-pop-generated-index.mjs','81fdb07f4300e40b34d92f268e40cb0b1389af31'),
 'city2d-employment.js':"export const markets=[];export const scaleOf=()=>null",
 'city2d-jobs.js':"export const industries=Array.from({length:12},()=>({name:'fixture',jobs:Array.from({length:5},()=>({title:'fixture'}))}))",
 'world63-visual-return.mjs':"export const readWorld63Epoch=async()=>null"
};
const P={modules,checkpointSql:other('world63-formal-job-assessment-batch-candidate.sql','568315cda61283cb36964eaa95b9070ec871c8f4'),
queueSql:readFileSync(new URL('./world63-population-review-queue-candidate.sql',import.meta.url),'utf8'),oldScope:JSON.parse(own('world63-population-review-partitions-proof.json','1eccf280a0bb9478a3a2e3bc1f9f56270b1789c3')).districtScope,current:{"world_version":6567,"world_ms":1804925430794,"epoch_id":"national-initial-world.formal.v2","epoch_at":1802479753842,"tranche_id":"e135e65668fae5e1834bf1f34ef31cd12dc18b66d5170c33c3b37549fbf18a62","selected_count":24400000,"total_admitted":25000000,"old_range_plan_hash":"12f1c79176423a8874467a3c2aa4b134a796c443cf9e6902801dc36e01dbb116","old_allocation_hash":"59e4ab46617ca965d1d56f30dd4df72fe3180b12827255346f39e5ff3bca7280","c38_manifest_id":"abca3870754dc31f738a139ab1b95d921c3752bde5f2ddcd2156fb578ee28cde","source_identity_root":"4b2543b9ca21a0f1e83b4f0858cf6262a846521655faf325cd5a91aa592a0274","activation_version":3595,"shard_count":296,"tranche_revocations":0,"manifest_revocations":0}};const cache=new Map();
const load=async(name)=>{if(cache.has(name))return cache.get(name);const m=new SourceTextModule(P.modules[name],{identifier:name});cache.set(name,m);await m.link(async spec=>load(spec.split('/').pop()));return m};
const entry=await load('queue.mjs');await entry.evaluate();const M=entry.namespace,A=M.populationReviewQueueCandidateAuthority;
const old=await load('world63-population-review-partitions.mjs');await old.evaluate();const Q=old.namespace;
const assessor=await load('world63-formal-job-assessment-batch.mjs');await assessor.evaluate();const B=assessor.namespace;
const bridge=await load('world63-formal-job-assessment-owner-readiness.mjs');await bridge.evaluate();const C=bridge.namespace;
const baseline=await load('world63-pop-generated-baseline-v1.mjs');await baseline.evaluate();
const source=P.current,scope={...P.oldScope,version:source.world_version,worldMs:source.world_ms},identityScope={epochId:source.epoch_id,epochAt:source.epoch_at,worldVersion:source.world_version,worldMs:source.world_ms,manifestId:source.c38_manifest_id,sourceIdentityRoot:source.source_identity_root,allocationHash:source.old_allocation_hash,baseRangePlanHash:source.old_range_plan_hash,appendTrancheId:source.tranche_id};
assert.equal(scope.scopeHash,identityScope.appendTrancheId);assert.equal(scope.totalAdmitted,25000000);assert.equal(source.shard_count,296);assert.equal(source.tranche_revocations+source.manifest_revocations,0);
const prepare=(campaignId,target=12)=>({campaignId,scope,identityScope,target,batchSize:2}),plan=c=>Q.planPopulationReviewPartitions({scope:c.scope,baseline:baseline.namespace.populationBaselineV1.map(x=>x.slice(0,3)),target:c.target,batchSize:c.batchSize},Q.populationReviewPartitionAuthority);
const native=()=>{const raw=new DatabaseSync(':memory:');raw.exec(P.checkpointSql+'\n'+P.queueSql);let lostMode='normal',calls=0;return {raw,get calls(){return calls},set lostMode(x){lostMode=x},db:{prepare(sql){const t=raw.prepare(sql);return {bind(...a){return {first:async()=>{calls++;if(sql.startsWith('UPDATE formal_review_queue_candidate')&&lostMode==='before')throw Error('fixture disconnect before commit');const v=t.get(...a);if(sql.startsWith('UPDATE formal_review_queue_candidate')&&lostMode==='after')throw Error('fixture response lost after commit');return v},all:async()=>{calls++;return {results:t.all(...a)}}}}}},batch:async()=>{throw Error('not used by original single checkpoint statement')}}}};
const sha=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex'),auth=Symbol('fixture private identity owner'),issued=new WeakMap(),scopes=q=>Object.fromEntries(Object.keys(identityScope).map(k=>[k,q[k]]));
let duplicate=false,offersEnabled=true,requests=[];
const identity=async(_env,q,a)=>{assert.equal(a,auth);requests.push(q.partitionId);const rows=Array.from({length:q.count},(_,i)=>({ordinal:q.firstOrdinal+i,registeredCid:'npc-cid-'+sha(q.firstOrdinal+i),generation:1,admissionSource:'append-only-tranche-v1',materialized:true,lifeState:'active',adultQualification:{adult:true,source:'verified-c38-current-birth',worldMs:q.worldMs},currentOccupation:null,currentQualification:null}));const v={ok:true,contract:'formal-pop-identity-batch-v1',scope:scopes(q),originDistrict:q.originDistrict,firstOrdinal:q.firstOrdinal,count:q.count,rows,writes:0,actualEmploymentAdded:0,batchReceipt:duplicate?'a'.repeat(64):sha([q.originDistrict,q.firstOrdinal,q.count,q.worldVersion])};issued.set(v,v.batchReceipt);return v};
identity.verify=async(v,q,a)=>a===auth&&issued.get(v)===v.batchReceipt&&q.firstOrdinal===v.firstOrdinal?{ok:true,batchReceipt:v.batchReceipt}:null;
const fowner=()=>C.createFormalAssessmentOwnerRead({identityReader:identity,identityAuthority:auth,readVerifiedOffers:async(_env,q)=>offersEnabled?{ok:true,contract:'verified-formal-role-offers-v1',scope:scopes(q),originDistrict:q.originDistrict,city:q.city,snapshotReceipt:('isolated-synthetic-offer-owner-'+q.city).padEnd(180,'x'),offers:[{actualVacancy:true,authorizedRecruitment:true,currentBudgetVerified:true,worksiteVerified:true,employerId:'fixture-employer',siteId:'fixture-site',roleKey:'base:0',offerReceipt:'fixture-offer',budgetReceipt:'fixture-budget',worksiteReceipt:'fixture-worksite',firmRevision:q.worldVersion,shiftStart:q.worldMs+100,shiftEnd:q.worldMs+1000,wageQuote:12,budgetAvailable:12,slots:1,qualificationKind:'verified-zero-exam'}]}:null,verifyOfferSnapshot:async(_env,v)=>v.snapshotReceipt.startsWith('isolated-synthetic-offer-owner-')});
const assessments=()=>{const f=fowner();return q=>f({},q,C.formalAssessmentOwnerReadAuthority)},checkpoint=(db,v)=>B.storeFormalAssessmentBatch(db,v,B.formalJobAssessmentCheckpointAuthority);
const init=(n,c)=>M.initializePopulationReviewQueueCandidate(n.db,c,A),run=(n,c,requestId,extra={})=>M.runPopulationReviewQueueCandidate({db:n.db,campaignId:c.campaignId,expectedRevision:0,requestId,maxSlices:32,readAssessment:assessments(),storeAssessment:checkpoint,...extra},A);
const nrows=(n,table)=>n.raw.prepare('SELECT COUNT(*) n FROM '+table).get().n,reviewed=n=>JSON.parse(n.raw.prepare('SELECT cursor_json FROM formal_review_queue_candidate').get().cursor_json).reviewed;
const tests=[];let totalQueries=0,reviewedFixture=0;
const check=async(name,fn)=>{await fn();tests.push(name)};
await check('frozen scope binding, idempotent bootstrap and cursor trigger',async()=>{const n=native(),c=prepare('fixture-init');assert.equal((await init(n,c)).ok,true);assert.equal((await init(n,c)).replayed,true);assert.equal((await init(n,{...c,target:13})).ok,false);assert.equal((await init(n,{...c,campaignId:'bad',identityScope:{...identityScope,appendTrancheId:'a'.repeat(64)}})).ok,false);assert.throws(()=>n.raw.prepare("UPDATE formal_review_queue_candidate SET cursor_json=json_set(cursor_json,'$.reviewed',1),revision=1,last_request='forged',last_reviewed=1").run());assert.equal(reviewed(n),0);totalQueries+=n.calls});
await check('unknown budget and missing owner do not create checkpoint or advance',async()=>{const n=native(),c=prepare('fixture-held');await init(n,c);offersEnabled=false;requests=[];const r=await run(n,c,'held',{maxSlices:3});assert.equal(r.ok,true,JSON.stringify(r));assert.equal(r.cursorAdvanced,false);assert.equal(r.actualReviewed,0);assert.equal(r.verifiedInPendingRound,0);assert.equal(r.held,3);assert.equal(nrows(n,'formal_assessment_partition'),0);assert.equal(nrows(n,'formal_assessment_batch'),0);assert.equal(reviewed(n),0);assert.equal(r.remainingSlices,plan(c).slices.length);const call1=requests.slice();requests=[];const r2=await run(n,c,'held-rotate',{maxSlices:2,attemptOffset:r.nextAttemptOffset});assert.equal(r2.held,2);assert(requests.every(x=>!call1.includes(x)));offersEnabled=true;totalQueries+=n.calls});
await check('bounded partial slice commit, lost response and fresh-owner resume only missing',async()=>{const n=native(),c=prepare('fixture-resume'),p=plan(c);await init(n,c);requests=[];let first=true;const lost=async(db,v)=>{const r=await checkpoint(db,v);if(first){first=false;throw Error('checkpoint response lost')}return r};const a=await run(n,c,'partial',{maxSlices:2,storeAssessment:lost});assert.equal(a.ok,true,JSON.stringify(a));assert.equal(a.cursorAdvanced,false);assert.equal(a.newVerifiedInPendingRound,p.slices[0].count+p.slices[1].count);assert.equal(nrows(n,'formal_assessment_batch'),2);assert.equal(reviewed(n),0);const used=requests.slice();requests=[];const b=await run(n,c,'complete');assert.equal(b.ok,true,JSON.stringify(b));assert.equal(b.actualReviewed,c.target);assert.equal(b.cursorAdvanced,true);assert.equal(reviewed(n),c.target);assert.equal(nrows(n,'formal_assessment_batch'),p.slices.length);assert(requests.every(x=>!used.includes(x)));const sourceBefore=requests.length;const replay=await run(n,c,'complete');assert.equal(replay.replayed,true);assert.equal(replay.actualReviewed,0);assert.equal(replay.previousRoundReviewed,c.target);assert.equal((await run(n,c,'different-stale')).ok,false);assert.equal(requests.length,sourceBefore);reviewedFixture+=c.target;totalQueries+=n.calls});
await check('counterfeit checkpoint success without durable row cannot advance',async()=>{const n=native(),c=prepare('fixture-counterfeit',2);await init(n,c);const a=await run(n,c,'fake',{maxSlices:1,storeAssessment:async()=>({ok:true,writes:2})});assert.equal(a.ok,true);assert.equal(a.verifiedInPendingRound,0);assert.equal(nrows(n,'formal_assessment_batch'),0);assert.equal(reviewed(n),0);const b=await run(n,c,'real');assert.equal(b.actualReviewed,c.target);reviewedFixture+=c.target;totalQueries+=n.calls});
await check('duplicate identity proof cannot acknowledge two slices',async()=>{const n=native(),c=prepare('fixture-duplicate',3);await init(n,c);duplicate=true;const a=await run(n,c,'dup');duplicate=false;assert.equal(a.ok,true);assert.equal(a.cursorAdvanced,false);assert.equal(nrows(n,'formal_assessment_batch'),1);assert.equal(reviewed(n),0);totalQueries+=n.calls});
await check('inconsistent owner envelope cannot register a partition',async()=>{
 const n=native(),c=prepare('fixture-envelope',2),f=assessments();await init(n,c);
 for(const patch of [{authorizesAttendance:true},{writes:1},{actualAvailableVacancies:0},{qualifiedToApply:-1}]){
  const r=await run(n,c,'held-envelope',{readAssessment:async q=>({...await f(q),...patch})});
  assert.equal(r.held,plan(c).slices.length);
  assert.equal(r.cursorAdvanced,false);
  assert.equal(nrows(n,'formal_assessment_partition'),0);
 }
 totalQueries+=n.calls;
});
await check('removing committed slices preserves the next unattempted position',async()=>{
 const n=native(),c=prepare('fixture-offset',9);await init(n,c);requests=[];
 const a=await run(n,c,'first',{maxSlices:1});
 assert.equal(a.nextAttemptOffset,0);
 await run(n,c,'second',{maxSlices:1,attemptOffset:a.nextAttemptOffset});
 assert.deepEqual(requests,plan(c).slices.slice(0,2).map(s=>s.sliceId));
 totalQueries+=n.calls;
});
await check('campaign cannot reuse an earlier identity receipt in a later round',async()=>{
 const n=native(),c=prepare('fixture-reuse',1);await init(n,c);
 duplicate=true;
 try{
  const a=await run(n,c,'one');
  assert.equal(a.actualReviewed,1);
  const b=await run(n,c,'replayed-proof',{expectedRevision:1});
  assert.equal(b.cursorAdvanced,false);
  assert.equal(nrows(n,'formal_assessment_batch'),1);
  assert.equal(reviewed(n),1);
 }finally{duplicate=false}
 const fresh=await run(n,c,'fresh-proof',{expectedRevision:1});
 assert.equal(fresh.actualReviewed,1);assert.equal(reviewed(n),2);
 totalQueries+=n.calls;
});
await check('wrong city and tampered digest rejected before checkpoint',async()=>{const n=native(),c=prepare('fixture-tamper',3);await init(n,c);const f=assessments();const a=await run(n,c,'tamper',{readAssessment:async q=>{const v=await f(q);return {...v,assessment:{...v.assessment,city:(q.city+1)%63,digest:'f'.repeat(64)}}}});assert.equal(a.held,plan(c).slices.length);assert.equal(nrows(n,'formal_assessment_partition'),0);assert.equal(reviewed(n),0);totalQueries+=n.calls});
await check('interrupted round cursor commit resumes from exact durable checkpoints even owner unavailable',async()=>{const n=native(),c=prepare('fixture-cursor-crash',6);await init(n,c);n.lostMode='before';const a=await run(n,c,'before');assert.equal(a.ok,false);assert.equal(nrows(n,'formal_assessment_batch'),plan(c).slices.length);assert.equal(reviewed(n),0);n.lostMode='normal';requests=[];offersEnabled=false;const b=await run(n,c,'after');offersEnabled=true;assert.equal(b.actualReviewed,c.target);assert.equal(requests.length,0);assert.equal(reviewed(n),c.target);reviewedFixture+=c.target;totalQueries+=n.calls});
await check('lost round commit response recovers without claiming new completion twice',async()=>{const n=native(),c=prepare('fixture-round-lost',4);await init(n,c);n.lostMode='after';const a=await run(n,c,'lost');assert.equal(a.ok,true,JSON.stringify(a));assert.equal(a.recoveredRoundCommit,true);assert.equal(a.actualReviewed,0);assert.equal(a.previousRoundReviewed,c.target);assert.equal(reviewed(n),c.target);n.lostMode='normal';const b=await run(n,c,'lost');assert.equal(b.replayed,true);assert.equal(b.actualReviewed,0);reviewedFixture+=c.target;totalQueries+=n.calls});
await check('next round does not repeat any prior slice',async()=>{const n=native(),c=prepare('fixture-next',5);await init(n,c);requests=[];const a=await run(n,c,'round-1');assert.equal(a.actualReviewed,c.target);const previous=requests.slice();requests=[];const b=await run(n,c,'round-2',{expectedRevision:1});assert.equal(b.actualReviewed,c.target,JSON.stringify(b));assert.equal(b.revision,2);assert.equal(reviewed(n),c.target*2);assert(requests.every(x=>!previous.includes(x)));assert.equal(n.raw.prepare('SELECT SUM(count) n FROM formal_assessment_batch').get().n,c.target*2);reviewedFixture+=c.target*2;totalQueries+=n.calls});
await check('competing dispatchers cannot count the same durable round twice',async()=>{const n=native(),c=prepare('fixture-race',3);await init(n,c);const result=await Promise.all([run(n,c,'race-a'),run(n,c,'race-b')]);assert.equal(result.reduce((a,x)=>a+(x.actualReviewed||0),0),c.target,JSON.stringify(result));assert.equal(reviewed(n),c.target);assert.equal(n.raw.prepare('SELECT SUM(count) n FROM formal_assessment_batch').get().n,c.target);reviewedFixture+=c.target;totalQueries+=n.calls});
console.log(JSON.stringify({passed:tests.length,tests,isolatedSqlCalls:totalQueries,completedFixturePositions:reviewedFixture,actualOfficialIdentityReads:0,actualEmploymentAdded:0,productionWrites:0,fixtureOwnerOnly:true,oldFull25MPlanReused:true}));
