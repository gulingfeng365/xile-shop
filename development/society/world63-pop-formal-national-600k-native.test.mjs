import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {nationalJobId,nationalNewTarget,nationalQualificationTarget,previousRequired,previousWindows,makeNationalQualificationRanges,nationalQualificationRangeDigest,nationalQualificationPlan} from './world63-pop-national-600k-ranges.mjs';
import {populationIndexInfo} from './world63-pop-generated-index.mjs';
const {createFormalBulkSchedulerPilotControl,formalBulkSchedulerPilotFeed,formalBulkSchedulerPilotScopeDigest,parseFormalBulkSchedulerPilotScope}=process.env.FORMAL_BULK_PILOT_RUNTIME?await import(pathToFileURL(process.env.FORMAL_BULK_PILOT_RUNTIME).href):await import('./world63-pop-formal-national-600k-control.mjs');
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

test('national 600k actual native D1, 296 seed scopes, representative waves, synthetic source only',{timeout:240000},async t=>{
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
 const ds=populationIndexInfo().districts;assert.equal(ds.length,296);
 for(let i=0;i<ds.length;i+=48)await db.batch(ds.slice(i,i+48).map(v=>db.prepare('INSERT INTO society_pop_append_tranche_shards VALUES(?,?,?,?)').bind(p.appendTrancheId,v.district,v.ordinalFirst,v.ordinalLast)));
 const reviewDDL=split('./world63-pop-compact-identity-review-candidate.sql'),admissionDDL=split('./world63-pop-compact-simulation-admission-candidate.sql');assert.equal(reviewDDL.length,12);assert.equal(admissionDDL.length,11);
 await db.batch([...reviewDDL,...admissionDDL].map(s=>db.prepare(s)));
 await run("INSERT INTO society_pop_members VALUES('fixture-existing')");await run("INSERT INTO world63_c38_alias_index VALUES('fixture-existing')");await run("INSERT INTO society_pop_events VALUES('fixture-event')");await run("INSERT INTO society_entities VALUES('npcs','fixture-entity')");await run("INSERT INTO users VALUES('fixture-user')");
 const domainTables=['society_world','society_receipts','society_pop_members','world63_c38_alias_index','society_pop_events','society_entities','users','society_npc_economic_principals','society_gameplay_housing','society_gameplay_assets'];
 const original=await Promise.all(domainTables.map(s=>all('SELECT * FROM '+s)));
 await db.batch(split('./world63-pop-bulk-scheduler-candidate.sql').map(s=>db.prepare(s)));

 let now=1000000,groupReads=0,bridgeReads=0,activeGroups=0,maxActive=0;const opaque=new WeakMap(),formalPopIdentityBatchAuthority=Symbol('synthetic-group-proof'),identityBridgeAuthority=Symbol('synthetic-archive-proof');
 const C={formalPopIdentityBatchAuthority,identityBridgeAuthority,
  async readFormalC38Bridge(){bridgeReads++;return {bridge:{async readVerifiedManifestSummary(a){assert.equal(a,identityBridgeAuthority);return {...p,rangePlanHash:p.baseRangePlanHash,aliasOnly:true,authorizesEmployment:false,authorizesAssets:false}}}}},
  async readFormalPopIdentityBatches(_env,qs,a){assert.equal(a,formalPopIdentityBatchAuthority);assert.ok(qs.length>=2&&qs.length<=3);groupReads++;activeGroups++;maxActive=Math.max(maxActive,activeGroups);try{await new Promise(r=>setTimeout(r,5));return qs.map(q=>{assert.ok(q.count>=1&&q.count<=512);const v={ok:true,scope:{...p,worldVersion:q.worldVersion,worldMs:q.worldMs},originDistrict:q.originDistrict,firstOrdinal:q.firstOrdinal,count:q.count,writes:0,actualEmploymentAdded:0,rows:Array.from({length:q.count},(_,i)=>({ordinal:q.firstOrdinal+i,registeredCid:'npc-cid-'+hash(['fictional-bulk-control',q.firstOrdinal+i]),generation:1}))};opaque.set(v,{q,receipt:hash(['fixture-bulk-source',q.originDistrict,q.firstOrdinal,q.count])});return v})}finally{activeGroups--}},
  async verifyFormalPopIdentityBatchReceipt(v,q,a){assert.equal(a,formalPopIdentityBatchAuthority);const x=opaque.get(v);assert.deepEqual(x?.q,q);return x?{ok:true,batchReceipt:x.receipt}:null}
 };

 const ranges=makeNationalQualificationRanges(),plan=nationalQualificationPlan();assert.equal(plan.total,567744);assert.equal(ranges.length,296);
 const m={mode:'formal-bulk-scheduler-eligibility-v1',jobId:nationalJobId,formalDatabaseHash:dbHash,migrationApprovalReceipt:'fixture-migration',bulkApprovalReceipt:'fixture-bulk',issuedRealMs:now-100,expiresRealMs:now+5*3600000,...p,worldVersion,worldMs,ranges};
 const s={mode:'formal-national-600k-control-v2',manifest:m,identityReviewApprovalReceipt:'fixture-review',simulationApprovalReceipt:'fixture-simulation'};s.scopeDigest=await formalBulkSchedulerPilotScopeDigest(s);
 const {ranges:unused,...wireManifest}=m,wire={...s,manifest:wireManifest,rangeDigest:await nationalQualificationRangeDigest(ranges)},raw=JSON.stringify(wire);
 const pin=Object.freeze({verified:true,verifiedFormalDatabase:true,scopeDigest:s.scopeDigest,manifestHash:await formalBulkManifestHash(m),...Object.fromEntries(['identityReviewApprovalReceipt','simulationApprovalReceipt'].map(k=>[k,s[k]])),...Object.fromEntries(['jobId','formalDatabaseHash','migrationApprovalReceipt','bulkApprovalReceipt','issuedRealMs','expiresRealMs'].map(k=>[k,m[k]]))});
 const env=(DB=db)=>({WORLD63_POP_FORMAL_NATIONAL_600K_SCOPE:raw,WORLD63_OWNER_ROLLOUT:'owner-approved-v1',SOCIETY:'enabled',XILE_OWNER_UID:owner,XILE_DB:DB});
 const handler=(a=pin)=>createFormalBulkSchedulerPilotControl({authorize:async r=>r.headers.get('X-Fixture-Owner'),c38:C,deploymentApproval:a,now:()=>now});
 const call=async(fn,e,op='status',extra={})=>{const r=await fn(request({body:{op},...extra}),e);return [r.status,await r.json()]};
 const h=handler();assert.ok(raw.length<5000);assert.ok(await parseFormalBulkSchedulerPilotScope(raw,now));assert.equal(await parseFormalBulkSchedulerPilotScope(JSON.stringify(s),now),null);
 assert.equal(await parseFormalBulkSchedulerPilotScope(JSON.stringify({...wire,rangeDigest:'0'.repeat(64)}),now),null);
 assert.equal((await call(handler(null),env()))[0],404);assert.equal((await call(h,env(),'status',{auth:'fixture-no-owner'}))[0],403);
 assert.equal((await call(h,env(),'start',{body:{op:'start',ranges:[1]}}))[0],400);
 assert.equal((await call(h,env(),'start'))[1].code,'national-prior-receipts-incomplete-or-revoked');assert.equal(groupReads,0);
 // Prior receipt fixture only: immutable D1 rows generated through actual guard
 // triggers. Real prior proof is an aggregate receipt check, not a source call.
 const seedPrior=[];const add=(sql,...a)=>seedPrior.push(db.prepare(sql).bind(...a));
 for(let i=0;i<previousWindows.length;i++){const [district,lo,hi]=previousWindows[i],campaign='fixture-prior-'+i,approval=campaign+'-admit',ch=hash(['fixture-campaign',i]),ah=hash(['fixture-approval',i]);
  add('INSERT INTO world63_pop_compact_review_campaign_v1 VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)',campaign,p.epochId,p.epochAt,p.manifestId,p.sourceIdentityRoot,p.allocationHash,p.baseRangePlanHash,p.appendTrancheId,district,lo,hi,'fixture-prior-review',ch);
  add('INSERT INTO world63_pop_simulation_admission_approval_v1 VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)',approval,campaign,ch,district,lo,hi,'fixture-prior-admission',p.epochId,p.epochAt,p.manifestId,p.sourceIdentityRoot,p.allocationHash,p.baseRangePlanHash,p.appendTrancheId,ah);
  for(let first=lo;first<=hi;first+=512){const count=Math.min(512,hi-first+1),id=hash(['fixture-receipt',i,first]),bits=new Uint8Array(Math.ceil(count/8)).fill(255);if(count%8)bits[bits.length-1]=(1<<(count%8))-1;
   add('INSERT INTO world63_pop_compact_identity_review_v1 VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)',id,campaign,ch,hash(['fixture-scope',i]),p.epochId,p.epochAt,p.manifestId,p.sourceIdentityRoot,p.allocationHash,p.baseRangePlanHash,p.appendTrancheId,district,first,first+count-1,count,bits.buffer,worldVersion,worldMs,hash(['fixture-source',i,first]),hash(['fixture-root',i,first]));
   add('INSERT INTO world63_pop_simulation_admission_v1 VALUES(?,?,?,?,?)',id,approval,ah,worldVersion,worldMs);
  }
 }
 for(let i=0;i<seedPrior.length;i+=48)await db.batch(seedPrior.slice(i,i+48));
 const p0=await call(h,env());assert.equal(p0[0],200,JSON.stringify(p0));assert.equal(p0[1].previousConfirmedEligibility,32256);assert.equal(p0[1].startAllowed,true);
 const t0=performance.now(),start=await call(h,env(),'start');assert.equal(start[0],200,JSON.stringify(start));assert.equal(start[1].seedReviewRows,296);assert.equal(start[1].seedApprovalRows,296);assert.equal(start[1].approvedCount,567744);assert.ok(start[1].confirmedNewLowerBound>0);
 let last=start[1];for(let i=0;i<2;i++){const a=await call(handler(),env(),'next-wave');assert.equal(a[0],200,JSON.stringify(a));assert.ok(a[1].nextIndex>last.nextIndex);last=a[1]}
 assert.equal(last.nationalConfirmedEligibilityLowerBound,32256+last.confirmedHistoricalDurable);assert.equal(last.complete,false);assert.ok(maxActive<=2);
 const elapsed=Math.round(performance.now()-t0),groupSaved=groupReads;assert.equal((await call(handler(),env(),'start'))[0],409);assert.equal(groupReads,groupSaved);
 // Actual native transaction response loss on reservation: no source retry.
 const tags=new WeakMap(),wrap={prepare(sql){const raw=db.prepare(sql);return {bind(...a){const x=raw.bind(...a);tags.set(x,sql);return {x,first:(...v)=>x.first(...v),all:(...v)=>x.all(...v),run:()=>x.run()}},raw,first:(...v)=>raw.first(...v),all:(...v)=>raw.all(...v),run:()=>raw.run()}},async batch(stmts){const x=stmts.map(v=>v.x??v.raw??v),match=x.some(v=>(tags.get(v)??'').startsWith('INSERT INTO world63_pop_bulk_scheduler_group_v1'));const out=await db.batch(x);if(match)throw Error('fixture lost reservation response');return out}};
 const lost=await call(handler(),env(wrap),'next-wave');assert.equal(lost[0],409,JSON.stringify(lost));assert.equal(groupReads,groupSaved);now+=121000;
 const stopped=await call(handler(),env());assert.ok(stopped[1].reservedCount>0);assert.equal(stopped[1].continueAllowed,false);
 const rec=await call(handler(),env(),'reconcile');assert.equal(rec[1].recoveredHistoricalCount,0);assert.equal(groupReads,groupSaved);
 await run('INSERT INTO world63_pop_simulation_admission_revocation_v1 VALUES(?,?,?)','fixture-prior-0-admit','fixture-revoke',now);assert.equal((await call(handler(),env(),'next-wave'))[1].code,'national-prior-receipts-incomplete-or-revoked');assert.equal(groupReads,groupSaved);
 now=m.expiresRealMs;assert.equal((await call(handler(),env()))[0],404);
 assert.deepEqual(await Promise.all(domainTables.map(s=>all('SELECT * FROM '+s))),original);
 t.diagnostic(JSON.stringify({nativeD1:true,syntheticSource:true,fullStructuralTarget:nationalQualificationTarget,fullNewPlan:plan.total,groups:plan.groups,lanes:plan.lanes,waves:plan.waves,duals:plan.dualWaves,priorSyntheticCoverage:previousRequired,seedRows:592,representativeNewDurable:last.confirmedHistoricalDurable,representativeWaves:3,elapsedMs:elapsed,maxActive,uncertainStopped:true,revokeStops:true,noRightsOrGameplayWrites:true,productionWrites:0}));
});
