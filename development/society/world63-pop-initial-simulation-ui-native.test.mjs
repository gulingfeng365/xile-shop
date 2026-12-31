import {test} from 'node:test';
import {createServer} from 'node:http';
import {once} from 'node:events';
import {Script} from 'node:vm';
import assert from 'node:assert/strict';
import {readFileSync,mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
const {createFormalPopulationInitializationControl,formalPopulationInitializationFeed,initializationScopeDigest,makeInitializationPlan,parseInitializationScope,makeNationalInitializationRanges,encodeNationalInitializationScope}=process.env.INITIAL_SIMULATION_CONTROL_RUNTIME?await import(pathToFileURL(process.env.INITIAL_SIMULATION_CONTROL_RUNTIME).href):await import('./world63-pop-initial-simulation-control.mjs');
import {createFormalPopulationStateInitializer,formalPopulationStateAuthority,formalInitializationApprovalHash,initialSimulationPolicyId} from './world63-pop-initial-simulation-state.mjs';
import {buildCompactIdentityReviewCommitment,formalCompactIdentityReviewAuthority,compactIdentityReviewCampaignHash} from './world63-pop-compact-identity-review.mjs';
import {compactSimulationAdmissionApprovalHash} from './world63-pop-compact-simulation-admission.mjs';
import {previousWindows,makeNationalQualificationRanges} from './world63-pop-national-600k-ranges.mjs';
import {generatedFormalCidProposal} from './world63-pop-formal-durable.mjs';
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
 'CREATE TABLE society_pop_members(cid TEXT PRIMARY KEY,epoch_id TEXT,epoch_at INTEGER,ordinal INTEGER,generation INTEGER,revision INTEGER,state_hash TEXT,source_kind TEXT)','CREATE TABLE world63_c38_alias_index(cid TEXT PRIMARY KEY)','CREATE TABLE society_pop_events(event_id TEXT PRIMARY KEY)','CREATE TABLE society_entities(kind TEXT,body TEXT)','CREATE TABLE users(id TEXT PRIMARY KEY)','CREATE TABLE society_npc_economic_principals(id TEXT PRIMARY KEY)','CREATE TABLE society_gameplay_housing(id TEXT PRIMARY KEY)','CREATE TABLE society_gameplay_assets(id TEXT PRIMARY KEY)'
];
const split=(filename)=>{const s=readFileSync(new URL(filename,import.meta.url),'utf8').replace(/^\s*--.*$/gm,''),starts=[...s.matchAll(/^CREATE (?:TABLE|INDEX|TRIGGER) /gm)].map(x=>x.index);return starts.map((x,i)=>s.slice(x,starts[i+1]??s.length).trim())};
function request({method='POST',auth=owner,body={op:'status'},origin=host,href,site='same-origin',mode='national-63'}={}){
 return new Request(href??url+(method==='GET'?'&view=control':''),{method,headers:{'X-Fixture-Owner':auth,'Sec-Fetch-Site':site,...(method==='POST'?{'Origin':origin,'Content-Type':'application/json','X-Xile-Map-Mode':mode}:{})},...(method==='POST'?{body:JSON.stringify(body)}:{})})
}

test('real Chromium protected initializer page auto status, manual status/start and durable native compact wave',{timeout:420000,skip:!process.env.PLAYWRIGHT_MODULE},async t=>{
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
 await db.batch(ds.map(v=>db.prepare('INSERT INTO society_pop_append_tranche_shards VALUES(?,?,?,?)').bind(p.appendTrancheId,v.district,v.ordinalFirst,v.ordinalLast)));
 const reviewDDL=split('./world63-pop-compact-identity-review-candidate.sql'),admissionDDL=split('./world63-pop-compact-simulation-admission-candidate.sql');assert.equal(reviewDDL.length,12);assert.equal(admissionDDL.length,11);
 await db.batch([...reviewDDL,...admissionDDL].map(s=>db.prepare(s)));
 await run("INSERT INTO society_pop_members(cid) VALUES('fixture-existing')");await run("INSERT INTO world63_c38_alias_index VALUES('fixture-existing')");await run("INSERT INTO society_pop_events VALUES('fixture-event')");await run("INSERT INTO society_entities VALUES('npcs','fixture-entity')");await run("INSERT INTO users VALUES('fixture-user')");
 const domainTables=['society_world','society_receipts','society_pop_members','world63_c38_alias_index','society_pop_events','society_entities','users','society_npc_economic_principals','society_gameplay_housing','society_gameplay_assets'];
 const originalBeforeFixture=await Promise.all(domainTables.map(s=>all('SELECT * FROM '+s)));
 await db.batch(split('./world63-pop-bulk-scheduler-candidate.sql').map(s=>db.prepare(s)));

 let now=1000000,groupReads=0,bridgeReads=0,activeGroups=0,maxActive=0;const opaque=new WeakMap(),formalPopIdentityBatchAuthority=Symbol('synthetic-group-proof'),identityBridgeAuthority=Symbol('synthetic-archive-proof');
 const C={formalPopIdentityBatchAuthority,identityBridgeAuthority,
  async readFormalC38Bridge(){bridgeReads++;return {bridge:{async readVerifiedManifestSummary(a){assert.equal(a,identityBridgeAuthority);return {...p,rangePlanHash:p.baseRangePlanHash,aliasOnly:true,authorizesEmployment:false,authorizesAssets:false}}}}},
  async readFormalPopIdentityBatch(_env,q,a){assert.equal(a,formalPopIdentityBatchAuthority);return makeSource(q)},
  async readFormalPopIdentityBatches(_env,qs,a){assert.equal(a,formalPopIdentityBatchAuthority);groupReads++;activeGroups++;maxActive=Math.max(maxActive,activeGroups);try{return await Promise.all(qs.map(makeSource))}finally{activeGroups--}},
  async verifyFormalPopIdentityBatchReceipt(v,q,a){assert.equal(a,formalPopIdentityBatchAuthority);const x=opaque.get(v);assert.deepEqual(x?.q,q);return x?{ok:true,batchReceipt:x.receipt}:null}
 };
 let alreadyMaterialized=null,singleReads=0;
 async function makeSource(q){
  const rows=await Promise.all(Array.from({length:q.count},async(_,i)=>{const ordinal=q.firstOrdinal+i;return {ordinal,registeredCid:await generatedFormalCidProposal({...q,ordinal}),generation:1,materialized:ordinal===alreadyMaterialized,lifeState:ordinal===alreadyMaterialized?'active':'unknown',adultQualification:{adult:ordinal%4!==0,source:'verified-c38-current-birth',worldMs:q.worldMs},admissionSource:'append-only-tranche-v1'}}));
  const v={ok:true,scope:{...p,worldVersion:q.worldVersion,worldMs:q.worldMs},originDistrict:q.originDistrict,firstOrdinal:q.firstOrdinal,count:q.count,writes:0,actualEmploymentAdded:0,rows};opaque.set(v,{q,receipt:hash(['fixture-bulk-source',q.originDistrict,q.firstOrdinal,q.count])});singleReads++;return v;
 }
 const e={XILE_DB:db,WORLD63_OWNER_ROLLOUT:'owner-approved-v1',SOCIETY:'enabled',XILE_OWNER_UID:owner};
 const ranges=makeNationalInitializationRanges(previousWindows,makeNationalQualificationRanges());
 const m={mode:'formal-pop-initialization-control-v1',jobId:'fixture-protected-init-national',formalDatabaseHash:dbHash,migrationApprovalReceipt:'fixture-state-schema',initializationApprovalReceipt:'fixture-owner-init',issuedRealMs:now-100,expiresRealMs:now+1200000,...p,approvedCount:600000,ranges};m.scopeDigest=await initializationScopeDigest(m);
 const pin=Object.freeze({verified:true,verifiedFormalDatabase:true,...Object.fromEntries(['scopeDigest','jobId','formalDatabaseHash','migrationApprovalReceipt','initializationApprovalReceipt','issuedRealMs','expiresRealMs'].map(k=>[k,m[k]]))});
 const wire=await encodeNationalInitializationScope(m);e.WORLD63_POP_INITIAL_SIMULATION_SCOPE=wire.scopeText;assert.ok(wire.scopeTextBytes<5000);assert.equal(Object.hasOwn(JSON.parse(wire.scopeText),'ranges'),false);
 const fullPlan=await makeInitializationPlan(m);assert.equal(fullPlan.length,1322);assert.equal(new Set(fullPlan.map(x=>x.receiptId)).size,1322);assert.equal(JSON.stringify(await parseInitializationScope(wire.scopeText,now)),JSON.stringify(m));
 const plan=[];for(const r of fullPlan){if(r.campaignId===null&&!plan.some(x=>x.originDistrict===r.originDistrict))plan.push(r);if(plan.length===3)break}assert.equal(plan.length,3);
 await db.batch(split('./world63-pop-initial-simulation-state-candidate.sql').map(s=>db.prepare(s)));await db.batch(split('./world63-pop-initial-simulation-control-candidate.sql').map(s=>db.prepare(s)));
 async function admit(r,i){
 const q={...p,worldVersion,worldMs,originDistrict:r.originDistrict,firstOrdinal:r.firstOrdinal,count:512},campaignId=r.campaignId??'fixture-prior-review',approvalId=r.approvalId??'fixture-prior-admit',approvalReceipt='fixture-review-'+i,lastOrdinal=q.firstOrdinal+511;
 const v=await makeSource(q),proof=await buildCompactIdentityReviewCommitment(C,v,q,formalCompactIdentityReviewAuthority);assert.ok(proof);assert.equal(proof.receiptId,r.receiptId);
 const c={...q,campaignId,firstOrdinal:q.firstOrdinal,lastOrdinal,approvalReceipt},campaignHash=await compactIdentityReviewCampaignHash(c);
 const a={...c,campaignHash,approvalId,approvalReceipt:'fixture-admission-'+i},approvalHash=await compactSimulationAdmissionApprovalHash(a);
 await run('INSERT INTO world63_pop_compact_review_campaign_v1 VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)',campaignId,p.epochId,p.epochAt,p.manifestId,p.sourceIdentityRoot,p.allocationHash,p.baseRangePlanHash,p.appendTrancheId,q.originDistrict,q.firstOrdinal,lastOrdinal,approvalReceipt,campaignHash);
 await run('INSERT INTO world63_pop_simulation_admission_approval_v1 VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)',approvalId,campaignId,campaignHash,q.originDistrict,q.firstOrdinal,lastOrdinal,a.approvalReceipt,p.epochId,p.epochAt,p.manifestId,p.sourceIdentityRoot,p.allocationHash,p.baseRangePlanHash,p.appendTrancheId,approvalHash);
 await run('INSERT INTO world63_pop_compact_identity_review_v1 VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)',proof.receiptId,campaignId,campaignHash,proof.scopeHash,p.epochId,p.epochAt,p.manifestId,p.sourceIdentityRoot,p.allocationHash,p.baseRangePlanHash,p.appendTrancheId,q.originDistrict,q.firstOrdinal,lastOrdinal,q.count,proof.reviewedBitmap,worldVersion,worldMs,proof.sourceBatchReceipt,proof.merkleRoot);
 await run('INSERT INTO world63_pop_simulation_admission_v1 VALUES(?,?,?,?,?)',proof.receiptId,approvalId,approvalHash,worldVersion,worldMs);
 }
 await admit(plan[0],0);await admit(plan[1],1);alreadyMaterialized=plan[0].firstOrdinal;const oldCid=await generatedFormalCidProposal({...p,ordinal:alreadyMaterialized});
 await run('INSERT INTO society_pop_members VALUES(?,?,?,?,?,?,?,?)',oldCid,p.epochId,p.epochAt,alreadyMaterialized,1,2,'9'.repeat(64),'generated-npc');
 const original=await Promise.all(domainTables.map(s=>all('SELECT * FROM '+s)));
 const make=(approval=pin)=>createFormalPopulationInitializationControl({authorize:async r=>r.headers.get('X-Fixture-Owner'),c38:C,deploymentApproval:approval,now:()=>now}),h=make();
 const req=(op='status',who=owner,extra={})=>new Request(host+path+'?feed='+formalPopulationInitializationFeed,{method:'POST',headers:{'X-Fixture-Owner':who,'Sec-Fetch-Site':'same-origin','Origin':host,'Content-Type':'application/json','X-Xile-Map-Mode':'national-63'},body:JSON.stringify({op,...extra})});
 const call=async(fn=h,op='status',ee=e,who=owner,extra={})=>{const r=await fn(req(op,who,extra),ee);return [r.status,await r.json()]};
 assert.equal((await call(make(null)))[0],404);assert.equal((await call(h,'status',e,'unprivileged'))[0],403);assert.equal((await call(h,'start',e,owner,{receiptId:'forged'}))[0],400);
 const before=await call();assert.equal(before[0],200,JSON.stringify(before));assert.equal(before[1].eligible,1024);assert.equal(before[1].covered,0);assert.equal(before[1].approvedCount,600000);assert.equal(before[1].pendingEligibility,598976);
 const groupBefore=groupReads,sourceBefore=singleReads;
 // Real browser executes the exact packed or source owner HTML and CSP,
 // routed to native isolated D1 via a local fixture adapter. Only transport
 // origin/fixture owner header are adapted; HTML/JS and business logic exact.
 const {chromium}=await import(pathToFileURL(process.env.PLAYWRIGHT_MODULE).href);
 let executablePath=process.env.CHROMIUM_EXECUTABLE_PATH,args=['--no-sandbox','--disable-dev-shm-usage'];
 if(!executablePath&&process.env.CHROMIUM_MODULE){const mod=await import(pathToFileURL(process.env.CHROMIUM_MODULE).href),c=mod.default??mod;executablePath=await c.executablePath();args=[...c.args,'--no-sandbox','--disable-dev-shm-usage']}
 assert.ok(executablePath,'actual local Chromium required');
 const seen=[],errors=[];let failNextStatus=false;
 const server=createServer(async(req,res)=>{try{
  const u=new URL(req.url,'http://localhost');if(u.pathname!==path){res.writeHead(404);res.end();return}
  const chunks=[];for await(const x of req)chunks.push(x);const body=Buffer.concat(chunks),headers=new Headers(req.headers);headers.set('X-Fixture-Owner',owner);
  if(req.method==='POST')headers.set('Origin',host);const input=new Request(host+u.pathname+u.search,{method:req.method,headers,...(req.method==='POST'?{body}:{})});
  const op=req.method==='POST'?JSON.parse(body.toString()).op:null;
  if(op==='status'&&failNextStatus){failNextStatus=false;seen.push({op,status:503,fixtureFailure:true});res.writeHead(503,{'Content-Type':'text/plain'});res.end('synthetic transport failure');return}
  const result=await h(input,e),bytes=Buffer.from(await result.arrayBuffer());if(op)seen.push({op,status:result.status,body:JSON.parse(bytes.toString())});
  res.writeHead(result.status,Object.fromEntries(result.headers.entries()));res.end(bytes);
 }catch(err){errors.push(String(err));res.writeHead(500);res.end('fixture error')}});
 server.listen(0,'127.0.0.1');await once(server,'listening');t.after(()=>{server.closeAllConnections?.();server.close()});
 const browser=await chromium.launch({headless:true,executablePath,args});t.after(()=>browser.close());const page=await browser.newPage();const pageErrors=[];page.on('pageerror',x=>pageErrors.push(String(x)));
 const local='http://127.0.0.1:'+server.address().port+path+'?feed='+formalPopulationInitializationFeed+'&view=control';
 const get=await h(new Request(host+path+'?feed='+formalPopulationInitializationFeed+'&view=control',{headers:{'X-Fixture-Owner':owner,'Sec-Fetch-Site':'same-origin'}}),e);assert.equal(get.status,200);const html=await get.text(),script=html.match(/<script[^>]*>([\s\S]*?)<\/script>/)?.[1];assert.ok(script);new Script(script);
 const loaded=await page.goto(local,{waitUntil:'domcontentloaded'});assert.equal(loaded.status(),200);
 await page.waitForFunction(()=>{try{return JSON.parse(document.getElementById('out').textContent).approvedCount===600000&&typeof running==='boolean'&&!running}catch{return false}},null,{timeout:120000});
 assert.equal(seen.filter(x=>x.op==='status').length,1,'DOMContentLoaded auto status');
 assert.equal(await page.locator('#start').isEnabled(),true);
 await page.locator('#status').click();await page.waitForFunction(()=>typeof running==='boolean'&&!running,null,{timeout:120000});
 assert.equal(seen.filter(x=>x.op==='status').length,2,'manual status request');
 await page.locator('#start').click();await page.waitForFunction(()=>{try{return JSON.parse(document.getElementById('out').textContent).covered===1024&&typeof running==='boolean'&&!running}catch{return false}},null,{timeout:120000});
 assert.equal(seen.filter(x=>x.op==='start').length,1);assert.equal(seen.filter(x=>x.op==='next-wave').length,0);
 const browserStart=seen.find(x=>x.op==='start');const start=[browserStart.status,browserStart.body];
 failNextStatus=true;await page.locator('#status').click();await page.waitForFunction(()=>document.getElementById('out').textContent.includes('结果不明：停止，不重试。')&&typeof running==='boolean'&&!running,null,{timeout:120000});
 assert.equal(seen.filter(x=>x.fixtureFailure).length,1);assert.equal(seen.filter(x=>x.op==='start').length,1);assert.deepEqual(pageErrors,[]);assert.deepEqual(errors,[]);await browser.close();
assert.equal(start[0],200,JSON.stringify(start));assert.equal(start[1].covered,1024);assert.equal(start[1].initializedSimulationActors,1023);assert.equal(start[1].canonicalOverlayReserved,1);assert.equal(start[1].continueAllowed,false);assert.deepEqual(await all('SELECT manifest_json,scope_digest,approved_count FROM world63_pop_initial_simulation_job_v1'),[{manifest_json:JSON.stringify(m),scope_digest:m.scopeDigest,approved_count:600000}]);assert.equal(groupReads,groupBefore+1);assert.equal(singleReads,sourceBefore+2);
 assert.deepEqual(await Promise.all(domainTables.map(s=>all('SELECT * FROM '+s))),original);
 assert.equal((await call(make(),'next-wave'))[0],409);
 await admit(plan[2],2);await run('UPDATE society_world SET version=version+1 WHERE singleton=1');
 const late=await call(make(),'status');assert.equal(late[1].eligible,1536);assert.equal(late[1].continueAllowed,true);
 const next=await call(make(),'next-wave');assert.equal(next[0],200,JSON.stringify(next));assert.equal(next[1].covered,1536);assert.equal(next[1].initializedSimulationActors,1535);assert.equal(next[1].complete,false);assert.equal(next[1].pendingEligibility,598464);assert.equal(next[1].continueAllowed,false);
 const state=createFormalPopulationStateInitializer({c38:C});
 let minor=plan[2].firstOrdinal;while(minor%4!==0)minor++;
 const person=await state.readState(e,{...p,ordinal:minor},formalPopulationStateAuthority);assert.ok(person);assert.equal(person.cid,await generatedFormalCidProposal({...p,ordinal:minor}));assert.equal(person.simulationState.adultAtInitialization,false);assert.equal(person.simulationState.age,null);assert.equal(person.simulationState.actualEmployment,null);assert.equal(person.simulationState.household.actualHome,null);
 const moveOrdinal=plan[1].firstOrdinal+1,cid=await generatedFormalCidProposal({...p,ordinal:moveOrdinal});await run('INSERT INTO society_pop_members VALUES(?,?,?,?,?,?,?,?)',cid,p.epochId,p.epochAt,moveOrdinal,1,1,'8'.repeat(64),'generated-npc');
 const dynamic=await state.readState(e,{...p,ordinal:moveOrdinal},formalPopulationStateAuthority);assert.equal(dynamic.allowActivityPlanning,false);assert.equal(dynamic.simulationState.status,'canonical-overlay-reserved');
 await run('INSERT INTO world63_pop_initial_simulation_revocation_v1 VALUES(?,?,?)',m.jobId,'fixture-revoke',now);
 const revoked=await call(make());assert.equal(revoked[1].revoked,true);assert.equal(revoked[1].continueAllowed,false);assert.equal(await state.readState(e,{...p,ordinal:minor},formalPopulationStateAuthority),null);
 assert.deepEqual(await all('SELECT count(*) n,sum(initialized_count) actors,sum(reserved_count) reserved FROM world63_pop_initial_simulation_partition_v1'),[{n:3,actors:1535,reserved:1}]);
 t.diagnostic(JSON.stringify({actualNativeD1:true,syntheticSourceOnly:true,exactNationalScope:600000,exactPartitions:1322,compactBindingBytes:wire.scopeTextBytes,fullHistoricalManifestPersisted:true,actualNativeChromium:true,DOMContentLoadedAutoStatus:true,manualStatusAndStart:true,renderedScriptParses:true,transportCatchVisibleNoReplay:true,firstWave1024:true,lateEligibility512:true,initialized:1535,preservedCanonical:1,remainingEligibility:598464,minorVerified:true,dynamicOverlay:true,revoked:true,productionWrites:0}));
});
