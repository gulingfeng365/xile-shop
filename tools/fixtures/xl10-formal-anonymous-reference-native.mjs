import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {createFormalPopulationStateInitializer,formalPopulationStateAuthority,formalInitializationApprovalHash,initialSimulationPolicyId} from '../../development/society/world63-pop-initial-simulation-state.mjs';
import {buildCompactIdentityReviewCommitment,formalCompactIdentityReviewAuthority,compactIdentityReviewCampaignHash} from '../../development/society/world63-pop-compact-identity-review.mjs';
import {compactSimulationAdmissionApprovalHash} from '../../development/society/world63-pop-compact-simulation-admission.mjs';
import {generatedFormalCidProposal} from '../../development/society/world63-pop-formal-durable.mjs';
import {populationIndexInfo} from '../../development/society/world63-pop-generated-index.mjs';
const {createFormalBulkSchedulerPilotControl,formalBulkSchedulerPilotFeed,formalBulkSchedulerPilotScopeDigest,parseFormalBulkSchedulerPilotScope}=process.env.FORMAL_BULK_PILOT_RUNTIME?await import(pathToFileURL(process.env.FORMAL_BULK_PILOT_RUNTIME).href):await import('../../development/society/world63-pop-formal-bulk-scheduler-pilot-control.mjs');
import {formalBulkManifestHash} from '../../development/society/world63-pop-bulk-scheduler.mjs';
import {performance} from 'node:perf_hooks';
const p={epochId:'national-initial-world.formal.v2',epochAt:1802479753842,manifestId:'a'.repeat(64),sourceIdentityRoot:'b'.repeat(64),allocationHash:'c'.repeat(64),baseRangePlanHash:'d'.repeat(64),appendTrancheId:'e'.repeat(64)};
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
const split=(filename)=>{const s=readFileSync(new URL(filename,new URL('../../development/society/',import.meta.url)),'utf8').replace(/^\s*--.*$/gm,''),starts=[...s.matchAll(/^CREATE (?:TABLE|INDEX|TRIGGER) /gm)].map(x=>x.index);return starts.map((x,i)=>s.slice(x,starts[i+1]??s.length).trim())};
function request({method='POST',auth=owner,body={op:'status'},origin=host,href,site='same-origin',mode='national-63'}={}){
 return new Request(href??url+(method==='GET'?'&view=control':''),{method,headers:{'X-Fixture-Owner':auth,'Sec-Fetch-Site':site,...(method==='POST'?{'Origin':origin,'Content-Type':'application/json','X-Xile-Map-Mode':mode}:{})},...(method==='POST'?{body:JSON.stringify(body)}:{})})
}

test('Native SQLite original initialized partition + signed anonymous reference; synthetic C38/seal boundary',{timeout:420000},async t=>{
 const {DatabaseSync}=await import('node:sqlite'),native=new DatabaseSync(':memory:');t.after(()=>native.close());const args=a=>a.map(v=>v instanceof ArrayBuffer?new Uint8Array(v):v),stmt=(sql,bound=[])=>{const params=args(bound),normalized=/\?\d/.test(sql)?[Object.fromEntries(params.map((v,i)=>['?'+(i+1),v]))]:params;return {sql,bind(...b){return stmt(sql,b)},async first(){return native.prepare(sql).get(...normalized)??null},async all(){return {success:true,results:native.prepare(sql).all(...normalized).map(r=>({...r}))}},async run(){const r=native.prepare(sql).run(...normalized);return {success:true,meta:{changes:r.changes}}}}};const db={prepare:stmt,async batch(a){native.exec('BEGIN');try{const out=[];for(const s of a)out.push(/^\s*(SELECT|WITH)\b/i.test(s.sql)?await s.all():await s.run());native.exec('COMMIT');return out}catch(e){native.exec('ROLLBACK');throw e}}},run=(s,...a)=>db.prepare(s).bind(...a).run(),all=async(s,...a)=>(await db.prepare(s).bind(...a).all()).results;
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
 await run("INSERT INTO society_pop_members(cid) VALUES('fixture-existing')");await run("INSERT INTO world63_c38_alias_index VALUES('fixture-existing')");await run("INSERT INTO society_pop_events VALUES('fixture-event')");await run("INSERT INTO society_entities VALUES('npcs','fixture-entity')");await run("INSERT INTO users VALUES('fixture-user')");
 const domainTables=['society_world','society_receipts','society_pop_members','world63_c38_alias_index','society_pop_events','society_entities','users','society_npc_economic_principals','society_gameplay_housing','society_gameplay_assets'];
 const original=await Promise.all(domainTables.map(s=>all('SELECT * FROM '+s)));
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
 const e={XILE_DB:db};
 const d=ds[0],q={...p,worldVersion,worldMs,originDistrict:d.district,firstOrdinal:d.ordinalFirst+1024,count:512},campaignId='fixture-direct-review',approvalId='fixture-direct-admit',approvalReceipt='fixture-direct-approved',lastOrdinal=q.firstOrdinal+q.count-1;
 const v=await makeSource(q),proof=await buildCompactIdentityReviewCommitment(C,v,q,formalCompactIdentityReviewAuthority);assert.ok(proof);
 const c={...q,campaignId,firstOrdinal:q.firstOrdinal,lastOrdinal,approvalReceipt},campaignHash=await compactIdentityReviewCampaignHash(c);
 const a={...c,campaignHash,approvalId,approvalReceipt:'fixture-direct-admission'},approvalHash=await compactSimulationAdmissionApprovalHash(a);
 assert.ok(campaignHash&&approvalHash);
 await run('INSERT INTO world63_pop_compact_review_campaign_v1 VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)',campaignId,p.epochId,p.epochAt,p.manifestId,p.sourceIdentityRoot,p.allocationHash,p.baseRangePlanHash,p.appendTrancheId,q.originDistrict,q.firstOrdinal,lastOrdinal,approvalReceipt,campaignHash);
 await run('INSERT INTO world63_pop_simulation_admission_approval_v1 VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)',approvalId,campaignId,campaignHash,q.originDistrict,q.firstOrdinal,lastOrdinal,a.approvalReceipt,p.epochId,p.epochAt,p.manifestId,p.sourceIdentityRoot,p.allocationHash,p.baseRangePlanHash,p.appendTrancheId,approvalHash);
 await run('INSERT INTO world63_pop_compact_identity_review_v1 VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)',proof.receiptId,campaignId,campaignHash,proof.scopeHash,p.epochId,p.epochAt,p.manifestId,p.sourceIdentityRoot,p.allocationHash,p.baseRangePlanHash,p.appendTrancheId,q.originDistrict,q.firstOrdinal,lastOrdinal,q.count,proof.reviewedBitmap,worldVersion,worldMs,proof.sourceBatchReceipt,proof.merkleRoot);
 await run('INSERT INTO world63_pop_simulation_admission_v1 VALUES(?,?,?,?,?)',proof.receiptId,approvalId,approvalHash,worldVersion,worldMs);
 const receipts=await all('SELECT * FROM world63_pop_compact_identity_review_v1 ORDER BY first_ordinal');
 alreadyMaterialized=receipts[0].first_ordinal;const existingCid=await generatedFormalCidProposal({...p,ordinal:alreadyMaterialized});
 await run('INSERT INTO society_pop_members VALUES(?,?,?,?,?,?,?,?)',existingCid,p.epochId,p.epochAt,alreadyMaterialized,1,2,'9'.repeat(64),'generated-npc');
 const before=await Promise.all(domainTables.map(s=>all('SELECT * FROM '+s)));
 await db.batch(split('./world63-pop-initial-simulation-state-candidate.sql').map(s=>db.prepare(s)));
 const approvals=new Map();for(const r of receipts){const a={initializationApprovalId:'fixture-init',receiptId:r.receipt_id,approvalReceipt:'fixture-only-exact-init',policyId:initialSimulationPolicyId,targetKind:'explicit-approved-national-range',selectionBitmapHex:'ff'.repeat(64),selectedCount:512};a.approvalHash=await formalInitializationApprovalHash(a);approvals.set(r.receipt_id,{verified:true,...a})}
 await db.batch(receipts.map(r=>{const a=approvals.get(r.receipt_id);return db.prepare('INSERT INTO world63_pop_initial_simulation_approval_v1 VALUES(?,?,?,?,?,?,?,?)').bind(a.initializationApprovalId,a.receiptId,a.approvalReceipt,a.policyId,a.targetKind,new Uint8Array(64).fill(255),a.selectedCount,a.approvalHash)}));
 const state=createFormalPopulationStateInitializer({c38:C,readApprovedInitializationScope:async(_e,q)=>approvals.get(q.receiptId)}),que=r=>({...p,receiptId:r.receipt_id,initializationApprovalId:'fixture-init'});
 assert.equal((await state.initialize(e,que(receipts[0]),Symbol())).ok,false);
 assert.equal((await state.initialize(e,{...que(receipts[0]),initializationApprovalId:'forged'},formalPopulationStateAuthority)).ok,false);
 const starting=performance.now();let initialized=0,reserved=0;
 for(let i=0;i<receipts.length;i+=4){const v=await Promise.all(receipts.slice(i,i+4).map(r=>state.initialize(e,que(r),formalPopulationStateAuthority)));for(const a of v){assert.equal(a.ok,true,JSON.stringify(a));initialized+=a.newInitializedSimulationActors;reserved+=a.canonicalOverlayReserved}}
 assert.equal(initialized,511);assert.equal(reserved,1);
 const replay=await state.initialize(e,que(receipts[0]),formalPopulationStateAuthority);assert.equal(replay.ok,true,JSON.stringify(replay));assert.equal(replay.newInitializedSimulationActors,0);
 assert.deepEqual(await all('SELECT count(*) n,sum(initialized_count) nActors,sum(reserved_count) nReserved FROM world63_pop_initial_simulation_partition_v1'),[{n:1,nActors:511,nReserved:1}]);
 const part=await state.readInitializedPartition(e,que(receipts[0]),formalPopulationStateAuthority);assert.ok(part, 'trusted state partition read');assert.deepEqual(part.currentOverlayOrdinals,[alreadyMaterialized]);assert.equal(part.activeSimulatedActors,511);

 const B=await import('../../development/society/world63-national-life-reference-directory.mjs'),R=await import('../../development/society/world63-national-life-reference-read.mjs'),G=await import('../../development/society/world63-national-life-reference-grant.mjs'),F=await import('../../development/society/world63-formal-model-reference-partition-owner.mjs');
 const {spawnSync}=await import('node:child_process'),{gunzipSync}=await import('node:zlib'),pack=process.env.NATIONAL_LIFE_ORIGINAL_INPUT_PACKAGE,py="import zipfile,json,sys;z=zipfile.ZipFile(sys.argv[1]);out={};[(out.update(json.loads(z.read(n).decode().strip().removeprefix('export default ').rstrip(';')))) for n in z.namelist() if n.startswith('import-package/life-inputs-')]; print(json.dumps(out,separators=(',',':')))";
 assert.ok(pack,'authorized original input package required');const raw=spawnSync('python',['-c',py,pack],{maxBuffer:32*1024*1024});assert.equal(raw.status,0);const data=JSON.parse(raw.stdout),decode=k=>gunzipSync(Buffer.from(data[k],'base64')),cat=decode('catalogue.json'),root=createHash('sha256').update(cat).digest('hex');let sample;
 const P=await B.buildAnonymousOpeningReferenceDirectory({root,epochId:p.epochId,epochAt:p.epochAt,catalogueBytes:cat,loadDistrict:async d=>decode('districts/'+d+'.json'),emitDistrict:async()=>{},emitFullDistrict:async(r,b,i)=>{if(r.district===q.originDistrict)sample={r,b,i}}});assert.equal(P.fullDirectory.directoryRoot,'1e7314e2640b030d66273add824b19541a5b29eb2ebb3566058824a954d2df96');
 const ownerKey=await crypto.subtle.generateKey({name:'Ed25519'},true,['sign','verify']),pub=Buffer.from(await crypto.subtle.exportKey('raw',ownerKey.publicKey)).toString('hex'),real=Date.now(),grant={mode:'owner-approved-anonymous-600k-reference-v1',modelSource:'79767f5394c1d64939ad17af81202a39cef624ec',root,directoryRoot:P.fullDirectory.directoryRoot,planHash:P.fullDirectory.manifest.planHash,...p,approvalReceipt:'synthetic-native-formal-model-reference',issuedRealMs:real-1000,expiresRealMs:real+600000,modelOnly:true,authorizesIdentityAssignment:false,authorizesActualActivity:false},signature=Buffer.from(await crypto.subtle.sign('Ed25519',ownerKey.privateKey,G.modelReferenceGrantBytes(grant))).toString('hex');
 const config={SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD63_FORMAL_MODEL_REFERENCE:grant.mode,WORLD63_FORMAL_MODEL_REFERENCE_SCOPE:JSON.stringify({grant,signature}),WORLD63_FORMAL_MODEL_REFERENCE_PUBLIC_KEY:pub};
 const signed=await G.readModelReferenceGrant(config);assert.ok(signed);const A=G.modelReferencePartitionAuthority,formal=F.createFormalAnonymousReferencePartitionOwner({populationState:state,formalPopulationStateAuthority}),query={receiptId:receipts[0].receipt_id};
 // The sealed receipt boundary is synthetic for this fixture only; actual
 // model-range decoding is the real original directory using the real algorithm.
 let race=false,tamper=false,serviceReads=0;const env={...e,...config,WORLD63_NATIONAL_LIFE_REFERENCE_SERVICE:{readReferencePartition:async x=>{serviceReads++;assert.ok(!JSON.stringify(x).includes('npc-cid-'));const refs=await R.readDenseAnonymousReferenceChunks(sample.i,sample.r,x.coordinates,async(o,n)=>{const b=sample.b.slice(o,o+n);if(tamper)b[0]^=1;return b});if(!refs)return {ok:false};const result={ok:true,source:'sealed-anonymous-reference-partition-v1',sealedDay:2,sealDigest:'a'.repeat(64),shardDigest:sample.r.digest,references:refs,...G.flags};result.mappingDigest=await G.mappingDigest(x,signed,result);if(race){const cid=await generatedFormalCidProposal({...p,ordinal:alreadyMaterialized+2});await run('INSERT INTO society_pop_members VALUES(?,?,?,?,?,?,?,?)',cid,p.epochId,p.epochAt,alreadyMaterialized+2,1,1,'8'.repeat(64),'generated-npc');}return result}}};
 const firstProof=await formal(env,query,A);assert.equal(firstProof.ok,true,JSON.stringify(firstProof));assert.equal(firstProof.eligible,511);assert.equal(firstProof.withheld,1);assert.ok(!JSON.stringify(firstProof).includes('anonymousModelSlot')&&!JSON.stringify(firstProof).includes('npc-cid-'));const ref=await formal.select(env,firstProof,alreadyMaterialized+1,A);assert.ok(ref);assert.notEqual(ref.modelSlot,ref.referenceCoordinate);assert.equal(ref.authorizesActualActivity,false);assert.equal(await formal.select(env,firstProof,alreadyMaterialized+1,A),null);
 assert.equal((await formal({...env,WORLD63_FORMAL_MODEL_REFERENCE_SCOPE:JSON.stringify({grant,signature:'0'.repeat(128)})},query,A)).ok,false);tamper=true;assert.equal((await formal(env,query,A)).ok,false);tamper=false;
 assert.deepEqual(await Promise.all(domainTables.map(s=>all('SELECT * FROM '+s))),before);
 race=true;assert.equal((await formal(env,query,A)).code,'formal-approval-or-overlay-changed');race=false;assert.equal((await formal(env,query,A)).eligible,510);
 // Remove fixture-only extra overlay so original baseline regression follows.
 await run('DELETE FROM society_pop_members WHERE ordinal=?',alreadyMaterialized+2);
 console.log(JSON.stringify({actualNativeSQLiteOriginalPartitionOwner:true,actualRecoveredOriginalDenseRange:true,syntheticC38Scope:true,syntheticSealedReceiptBoundary:true,signedModelScope:true,eligible:511,canonicalOverlayExcluded:true,overlayRaceDenied:true,tamperDenied:true,privateSelectionSingleUse:true,serviceReads,formalWritesByBridge:0}));
  const ordinal=alreadyMaterialized+1,person=await state.readState(e,{...p,ordinal},formalPopulationStateAuthority);assert.ok(person);assert.equal(person.cid,await generatedFormalCidProposal({...p,ordinal}));assert.equal(person.allowActivityPlanning,true);assert.equal(person.simulationState.age,null);assert.equal(person.simulationState.actualEmployment,null);assert.equal(person.simulationState.household.actualHome,null);
 assert.deepEqual(await Promise.all(domainTables.map(s=>all('SELECT * FROM '+s))),before);
 const newCid=await generatedFormalCidProposal({...p,ordinal});await run('INSERT INTO society_pop_members VALUES(?,?,?,?,?,?,?,?)',newCid,p.epochId,p.epochAt,ordinal,1,1,'8'.repeat(64),'generated-npc');
 const updated=await state.readInitializedPartition(e,que(receipts[0]),formalPopulationStateAuthority);assert.equal(updated.activeSimulatedActors,510);assert.notEqual(updated.currentOverlayDigest,part.currentOverlayDigest);
 const newer=await state.readState(e,{...p,ordinal},formalPopulationStateAuthority);assert.equal(newer.allowActivityPlanning,false);assert.equal(newer.simulationState.status,'canonical-overlay-reserved');
 await run('INSERT INTO world63_pop_initial_simulation_revocation_v1 VALUES(?,?,?)','fixture-init','fixture-revoked',999);
 assert.equal(await state.readInitializedPartition(e,que(receipts[0]),formalPopulationStateAuthority),null);assert.equal((await formal(env,query,A)).ok,false);
 assert.equal((await state.initialize(e,que(receipts[0]),formalPopulationStateAuthority)).ok,false);
 t.diagnostic(JSON.stringify({nativeD1:false,nativeSQLite:true,syntheticSource:true,distinctEligibility:512,initializedSimulationActors:initialized,canonicalReserved:reserved,priorReceipts:1,stateReceipts:1,otherDomainWritesDuringInitialization:0,actualProductionWrites:0,elapsedMs:Math.round(performance.now()-starting),dynamicOverlayDetected:true,revocationEnforced:true}));
});
