import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {populationIndexInfo} from './world63-pop-generated-index.mjs';
const {createFormalSimulationAdmissionPilotControl,formalSimulationAdmissionPilotFeed,formalSimulationAdmissionPilotScopeDigest}=process.env.FORMAL_SCHEDULER_PILOT_RUNTIME?await import(pathToFileURL(process.env.FORMAL_SCHEDULER_PILOT_RUNTIME).href):await import('./world63-pop-formal-simulation-admission-pilot-control.mjs');

const p={epochId:'national-initial-world.formal.v2',epochAt:1111111110000,manifestId:'a'.repeat(64),sourceIdentityRoot:'b'.repeat(64),allocationHash:'c'.repeat(64),baseRangePlanHash:'d'.repeat(64),appendTrancheId:'e'.repeat(64)};
const rangeHash='f'.repeat(64),worldVersion=3,worldMs=p.epochAt+99999,host='https://xn--fjqs1p.shop',path='/api/world/world63/society',url=host+path+'?feed='+formalSimulationAdmissionPilotFeed,owner='fixture-owner-not-production',dbHash='1'.repeat(64);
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
function request({method='POST',auth=owner,body={op:'run-once'},origin=host,href,site='same-origin',mode='national-63'}={}){
 return new Request(href??url+(method==='GET'?'&view=control':''),{method,headers:{'X-Fixture-Owner':auth,'Sec-Fetch-Site':site,...(method==='POST'?{'Origin':origin,'Content-Type':'application/json','X-Xile-Map-Mode':mode}:{})},...(method==='POST'?{body:JSON.stringify(body)}:{})})
}
test('actual native Workerd D1, exact formal #941 group, one-shot owner route; synthetic scopes and source only',{timeout:180000},async t=>{
 const {Miniflare}=process.env.MINIFLARE_MODULE?await import(pathToFileURL(process.env.MINIFLARE_MODULE).href):await import('miniflare');
 const persistent=mkdtempSync(join(tmpdir(),'formal-scheduler-pilot-fixture-')),options={host:'127.0.0.1',port:0,telemetry:{enabled:false},compatibilityDate:'2025-04-01',modules:true,script:"export default {fetch(){return new Response('local test only')}}",d1Databases:{DB:'synthetic-formal-scheduler-control'},d1Persist:persistent};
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
 const counts=async(s)=>{const res=await db.batch([
  db.prepare('SELECT count(*) n FROM world63_pop_compact_review_campaign_v1 WHERE campaign_id=?').bind(s.campaignId),
  db.prepare('SELECT count(*) n FROM world63_pop_simulation_admission_approval_v1 WHERE approval_id=?').bind(s.approvalId),
  db.prepare('SELECT count(*) n,coalesce(sum(reviewed_count),0) total,coalesce(sum(length(reviewed_bitmap)),0) bytes FROM world63_pop_compact_identity_review_v1 WHERE campaign_id=?').bind(s.campaignId),
  db.prepare('SELECT count(*) n FROM world63_pop_simulation_admission_v1 WHERE approval_id=?').bind(s.approvalId)]);return res.map(v=>v.results[0])};
 let now=1000000,groupReads=0,bridgeReads=0,sourceMode='ok';const opaque=new WeakMap(),formalPopIdentityBatchAuthority=Symbol('synthetic-group-proof'),identityBridgeAuthority=Symbol('synthetic-archive-proof');
 // No real or private source accessed: an explicit synthetic proof adapter for
 // testing the new route and real #941 native D1 group sink. The original #941
 // test separately covers real packed C38 verification against local fixtures.
 const C={formalPopIdentityBatchAuthority,identityBridgeAuthority,
  async readFormalC38Bridge(){bridgeReads++;return {bridge:{async readVerifiedManifestSummary(a){assert.equal(a,identityBridgeAuthority);return {...p,rangePlanHash:p.baseRangePlanHash,aliasOnly:true,authorizesEmployment:false,authorizesAssets:false}}}}},
  async readFormalPopIdentityBatches(_env,qs,a){assert.equal(a,formalPopIdentityBatchAuthority);assert.equal(qs.length,3);groupReads++;
   if(sourceMode==='expiry')now+=20000;
   if(sourceMode==='fail')return null;
   return qs.map(q=>{assert.equal(q.count,512);const v={ok:true,scope:{...p,worldVersion:q.worldVersion,worldMs:q.worldMs},originDistrict:q.originDistrict,firstOrdinal:q.firstOrdinal,count:q.count,writes:0,actualEmploymentAdded:0,rows:Array.from({length:512},(_,i)=>({ordinal:q.firstOrdinal+i,registeredCid:'npc-cid-'+hash(['fictional-control-fixture',q.firstOrdinal+i]),generation:1}))};opaque.set(v,{q,receipt:hash(['fixture-group-receipt',q.originDistrict,q.firstOrdinal,q.count])});return v})},
  async verifyFormalPopIdentityBatchReceipt(v,q,a){assert.equal(a,formalPopIdentityBatchAuthority);const x=opaque.get(v);assert.deepEqual(x?.q,q);return x?{ok:true,batchReceipt:x.receipt}:null}
 };
 const makeScope=async(name,start)=>{const s={mode:'formal-simulation-admission-one-shot-v1',pilotId:name,campaignId:name+'-review',approvalId:name+'-admit',issuedRealMs:now-100,expiresRealMs:now+10000,formalDatabaseHash:dbHash,migrationApprovalReceipt:'fixture-migration-'+name,reviewApprovalReceipt:'fixture-review-'+name,simulationApprovalReceipt:'fixture-sim-'+name,...p,slices:ds.slice(start,start+3).map(d=>({originDistrict:d.district,firstOrdinal:d.ordinalFirst+4096,count:512}))};s.scopeDigest=await formalSimulationAdmissionPilotScopeDigest(s);return s};
 const makePin=s=>Object.freeze({verified:true,verifiedFormalDatabase:true,...Object.fromEntries(['pilotId','campaignId','approvalId','scopeDigest','formalDatabaseHash','issuedRealMs','expiresRealMs','migrationApprovalReceipt','reviewApprovalReceipt','simulationApprovalReceipt'].map(k=>[k,s[k]]))});
 const env=(s,DB=db)=>({WORLD63_POP_FORMAL_SIMULATION_ADMISSION_PILOT_SCOPE:JSON.stringify(s),WORLD63_OWNER_ROLLOUT:'owner-approved-v1',SOCIETY:'enabled',XILE_OWNER_UID:owner,XILE_DB:DB});
 const handler=(s,pin=makePin(s),auth=async r=>r.headers.get('X-Fixture-Owner'))=>createFormalSimulationAdmissionPilotControl({authorize:auth,c38:C,deploymentApproval:pin,now:()=>now});
 const call=async(fn,e,req=request())=>{const r=await fn(req,e);return [r.status,await r.json()]};
 const zero=s=>assert.equal(s.confirmedNewEligibility,0);
 const initial=await makeScope('fixture-happy',0),e=env(initial),h=handler(initial);
 assert.equal((await call(handler(initial,null),e))[0],404);assert.equal((await call(h,{...e,WORLD63_POP_FORMAL_SIMULATION_ADMISSION_PILOT_SCOPE:undefined}))[0],404);
 const tampered={...initial,slices:initial.slices.map((x,i)=>i?x:{...x,firstOrdinal:x.firstOrdinal+1})};tampered.scopeDigest=await formalSimulationAdmissionPilotScopeDigest(tampered);assert.equal((await call(h,env(tampered)))[0],404);
 assert.equal((await call(h,{...e,WORLD63_POP_COMPACT_ISOLATED_PILOT_SCOPE:'fixture-active'}))[0],404);assert.equal((await call(h,{...e,WORLD63_NPC_ECONOMY_ZERO_OPEN:'fixture-active'}))[0],404);
 assert.equal((await call(h,e,request({auth:'fixture-unprivileged'})))[0],403);assert.equal((await call(h,e,request({origin:'https://other.invalid'})))[0],400);assert.equal((await call(h,e,request({site:'cross-site'})))[0],400);
 assert.equal((await call(h,e,request({body:{op:'run-once',firstOrdinal:2}})))[0],400);assert.equal((await call(h,e,request({href:url+'&extra=x'})))[0],400);assert.equal((await call(h,e,request({href:url+'&feed='+formalSimulationAdmissionPilotFeed})))[0],404);
 const page=await h(request({method:'GET'}),e);assert.equal(page.status,200);assert.match(await page.text(),/调度资格试点/);assert.match(page.headers.get('Content-Security-Policy'),/frame-ancestors 'none'/);assert.equal(groupReads,0);assert.equal(bridgeReads,0);
 const [one,two]=await Promise.all([call(h,e),call(handler(initial),e)]);assert.deepEqual([one[0],two[0]].sort(),[200,409]);const good=one[0]===200?one[1]:two[1];assert.equal(good.confirmedDurableEligibility,1536);assert.equal(good.confirmedNewEligibility,1536);assert.equal(good.formalSchedulerEligibilityOnly,true);assert.equal(good.actualActiveResidentsAdded,0);assert.equal(good.identityMembersAdded,0);assert.equal(groupReads,1);
 assert.deepEqual(await counts(initial),[{n:3},{n:3},{n:3,total:1536,bytes:192},{n:3}]);
 const replay=await call(handler(initial),e);assert.equal(replay[0],409);assert.equal(replay[1].code,'one-shot-already-reserved');assert.equal(groupReads,1);
 const overlap=await makeScope('fixture-overlap',0);assert.equal((await call(handler(overlap),env(overlap)))[1].code,'prior-scope-overlap-or-unverified');assert.deepEqual(await counts(overlap),[{n:0},{n:0},{n:0,total:0,bytes:0},{n:0}]);

 // Real native batch faults: distinguish immutable reservation and final sink
 // statements via the exact SQL tags, never by count or mocked storage.
 const wrap=(fault,s)=>{const tags=new WeakMap();let hit=0;return {get hit(){return hit},prepare(sql){const raw=db.prepare(sql);return {bind(...a){const x=raw.bind(...a);tags.set(x,sql);return x}}},async batch(stmts){const sql=stmts.map(x=>tags.get(x)??'');const seed=sql.some(x=>x.startsWith('INSERT INTO world63_pop_compact_review_campaign_v1(')),sink=sql.some(x=>x.startsWith('INSERT INTO world63_pop_simulation_admission_v1('));if(!hit&&((fault==='seed-loss'&&seed)||(['sink-loss','sink-fail','sink-revoke'].includes(fault)&&sink))){
   hit++;
   if(fault==='sink-fail')return db.batch([...stmts,db.prepare("INSERT INTO world63_pop_simulation_admission_v1 VALUES('invalid','invalid','invalid',0,0)")]);
   if(fault==='sink-revoke'){await run('INSERT INTO world63_pop_simulation_admission_revocation_v1 VALUES(?,?,?)',s.approvalId,'fixture-revocation',now);return db.batch(stmts)}
   await db.batch(stmts);throw Error('synthetic lost response after native commit');
  }return db.batch(stmts)}}};
 const seedLost=await makeScope('fixture-seed-lost',3),seedWrap=wrap('seed-loss',seedLost);const sresp=await call(handler(seedLost),env(seedLost,seedWrap));assert.equal(sresp[0],409);assert.equal(sresp[1].reservationState,'unknown');assert.equal(seedWrap.hit,1);assert.equal(groupReads,1);assert.deepEqual(await counts(seedLost),[{n:3},{n:3},{n:0,total:0,bytes:0},{n:0}]);assert.equal((await call(handler(seedLost),env(seedLost)))[1].code,'one-shot-already-reserved');
 const sinkLost=await makeScope('fixture-sink-lost',6),sinkWrap=wrap('sink-loss',sinkLost);const lresp=await call(handler(sinkLost),env(sinkLost,sinkWrap));assert.equal(lresp[0],200);assert.equal(lresp[1].commitDisposition,'durable-recovered-no-resubmit');assert.equal(lresp[1].confirmedNewEligibility,null);assert.equal(sinkWrap.hit,1);assert.deepEqual(await counts(sinkLost),[{n:3},{n:3},{n:3,total:1536,bytes:192},{n:3}]);assert.equal((await call(handler(sinkLost),env(sinkLost)))[1].code,'one-shot-already-reserved');assert.equal(groupReads,2);
 const atomicFail=await makeScope('fixture-atomic-fail',9),badWrap=wrap('sink-fail',atomicFail);const fresp=await call(handler(atomicFail),env(atomicFail,badWrap));assert.equal(fresp[0],409);assert.equal(badWrap.hit,1);assert.deepEqual(await counts(atomicFail),[{n:3},{n:3},{n:0,total:0,bytes:0},{n:0}]);assert.equal((await call(handler(atomicFail),env(atomicFail)))[1].code,'one-shot-already-reserved');assert.equal(groupReads,3);
 const revoked=await makeScope('fixture-revoked',12),revWrap=wrap('sink-revoke',revoked);assert.equal((await call(handler(revoked),env(revoked,revWrap)))[0],409);assert.equal(revWrap.hit,1);assert.deepEqual(await counts(revoked),[{n:3},{n:3},{n:0,total:0,bytes:0},{n:0}]);assert.equal((await call(handler(revoked),env(revoked)))[1].code,'one-shot-already-reserved');assert.equal(groupReads,4);
 const expiry=await makeScope('fixture-expiry',15);sourceMode='expiry';assert.equal((await call(handler(expiry),env(expiry)))[0],409);assert.deepEqual(await counts(expiry),[{n:3},{n:3},{n:0,total:0,bytes:0},{n:0}]);assert.equal((await call(handler(expiry),env(expiry)))[0],404);assert.equal(groupReads,5);
 const failed=await makeScope('fixture-source-failed',18);sourceMode='fail';assert.equal((await call(handler(failed),env(failed)))[0],409);assert.deepEqual(await counts(failed),[{n:3},{n:3},{n:0,total:0,bytes:0},{n:0}]);assert.equal((await call(handler(failed),env(failed)))[1].code,'one-shot-already-reserved');assert.equal(groupReads,6);
 assert.deepEqual(await Promise.all(domainTables.map(s=>all('SELECT * FROM '+s))),original);
 t.diagnostic(JSON.stringify({actualNativeD1:true,syntheticSourceOnly:true,successfulDurableEligibility:3072,reviewReceipts:6,bitmapBytes:384,groupReads,zeroGameplayMutations:true,duplicateRejected:true,seedLossNoGroup:true,sinkLossRecoveryNoResubmit:true,atomicFailureZero:true,revokedZero:true,expiredZero:true}));
});