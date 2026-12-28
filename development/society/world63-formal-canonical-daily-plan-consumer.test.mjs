import {createFormalCanonicalDailyPlanConsumer,canonicalDailyPlanConsumerAuthority} from './world63-formal-canonical-daily-plan-consumer.mjs';
import {formalPopulationStateAuthority} from './world63-pop-initial-simulation-state.mjs';
import {formalPopulationActivityAuthority} from './world63-pop-national-daily-activity.mjs';
import * as R from './world63-residential-unit-registration.mjs';
import * as U from './world63-residential-urban-quota.mjs';
import {gunzipSync} from 'node:zlib';
import {copyFixture} from './world63-statistics-d1-fixture.mjs';
import {createServer} from 'node:http';import {spawn} from 'node:child_process';
import test from 'node:test';import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';import {createHash} from 'node:crypto';
import {buildC38Allocation,allocationResolver} from './world63-c38-compact-allocation.mjs';
import {bridgeHash,bridgeManifestBytes,identityBridgeAuthority} from './world63-c38-identity-bridge.mjs';
import {createC38OriginIdentityRead,ageFromC38Birth,C38_CATALOG_MANIFEST} from './world63-c38-origin-identity-read.mjs';
import {c38AllocationApprovalAuthority,commitFormalC38AllocationApproval,readFormalC38Bridge} from './world63-c38-formal-allocation-owner.mjs';
import {ensureC38GeneratedMember,c38IdentityLifecycleAuthority} from './world63-c38-formal-allocation-owner.mjs';
import {formalPopEventProofDescriptor,appendFormalPopEvent} from './world63-pop-formal-durable.mjs';

import {sandbox,guest} from './preview.mjs';
import {create} from './model.mjs';import {newBlankPlayer} from './player-shape.mjs';
import {writeState} from './storage.mjs';import {world63OwnerEntry} from './world63-owner-entry.mjs';
import {identity,routinePhase} from '../../site/city2d-routine.js';
import {region,simulate} from '../../site/city2d-region.js';import {expand} from '../../site/city2d-roam.js';
import {workplaceSpace,workplaceRoute} from './world63-workplace-space.mjs';
import {generatedAdmissionAuthority as A,describeGeneratedAdmissionApproval,activateGeneratedAdmission,readGeneratedAdmission,flattenGeneratedAdmissionRanges} from './world63-pop-formal-generated-admission.mjs';
import {sweepGeneratedAdmission} from './world63-pop-formal-generated-admission-sweep.mjs';
import {formalPopDurableAuthority as D,readFormalPopMember,readFormalPopDurableCounts} from './world63-pop-formal-durable.mjs';
const epochId='national-initial-world.formal.v2',epochAt=1800000000000,now=epochAt+1000,approvalId='fixture-only-600k',scope={epochId,epochAt};
const api='/api/world/world63/society',base='https://fixture-generated-municipal.invalid';
async function setup(){
 const env=sandbox(),raw=env.db,db=env.XILE_DB,manager=await guest(raw),other=await guest(raw);
 raw.exec(readFileSync(new URL('./world63-pop-formal-durable-candidate.sql',import.meta.url),'utf8')+readFileSync(new URL('./world63-pop-formal-generated-admission-candidate.sql',import.meta.url),'utf8')+readFileSync(new URL('./world63-c38-formal-allocation-candidate.sql',import.meta.url),'utf8'));
 const s=create(now);Object.assign(s.people[manager.id]={...newBlankPlayer()}, {cid:'fixture-manager-cid',generation:1,firm:0,role:4,work:{done:false,offSite:false,last:now,elapsed:100}});
 s.people[other.id]={...newBlankPlayer(),cid:'fixture-other-cid',generation:1};s.firms[0].staff=[manager.id];s.labour={};s.seeking={};
 raw.prepare('INSERT INTO society_world VALUES(1,1,?)').run(JSON.stringify({now,format:2}));raw.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)').run('',epochId,'initial-national-world',0,2,epochAt);db.batch(writeState(db,s,7));
 raw.prepare('INSERT INTO society_pop_registry_meta(epoch_id,epoch_at,baseline_sha,baseline_population) VALUES(?,?,?,25000000)').run(epochId,epochAt,'44b6091f5789693b23c6cb6358d59ac4b2ae6cf23f225d2e548706f71130e7f6');
 const plan=await describeGeneratedAdmissionApproval(db,{...scope,worldVersion:7,operatorUid:manager.id,approvalId},A);assert.ok(plan);
 const sweep=await sweepGeneratedAdmission(plan.planJson);assert.equal(sweep.checkedGenerated,600000);
 raw.prepare('INSERT INTO society_pop_generated_approvals(epoch_id,epoch_at,approval_id,operator_uid,world_version,plan_json,plan_hash,collision_sweep_sha) VALUES(?,?,?,?,?,?,?,?)').run(epochId,epochAt,approvalId,manager.id,7,plan.planJson,plan.planHash,sweep.collisionSweepSha);
 assert.equal((await activateGeneratedAdmission(db,{...scope,worldVersion:7,operatorUid:manager.id,approvalId,planHash:plan.planHash},A)).ok,true);
 const ranges=flattenGeneratedAdmissionRanges(JSON.parse(plan.planJson)),ordinal=ranges[0].first,minorOrdinal=ordinal+1,old=await readGeneratedAdmission(db,{...scope,ordinal},A);assert.equal(old.materialized,false);assert.ok(minorOrdinal<=ranges[0].last);
 const districts=JSON.parse(plan.planJson).districts,allocation=buildC38Allocation({districts,readHousehold:o=>o-1}),mapping=allocationResolver(allocation,districts);
 const minorSource=mapping.fromFormal(minorOrdinal).sourceOrdinal,adultSource=mapping.fromFormal(ordinal).sourceOrdinal;
 const sourceCutoff=1799643629042,adultBirth=Date.UTC(2009,0,13)-8*3600000,minorBirth=Date.UTC(2017,0,1)-8*3600000;
 const archive={verified:true,active:true,permanent:true,scope:'nationwide-referendum-only',namespace:'political-cid',population:25000000,registered:19176433,manifest:'1'.repeat(64),identityRoot:'2'.repeat(64),catalogManifest:C38_CATALOG_MANIFEST,cutoffWorldMs:sourceCutoff,fence:{rule:'c38-adult-resident/2',eventHighWater:0,birthHighWater:0,districts:[0,1,2,3,4,5,6,7]}};
 const keyPair=await crypto.subtle.generateKey({name:'Ed25519'},true,['sign','verify']),hex=x=>Buffer.from(x).toString('hex'),publicKeyRawHex=hex(await crypto.subtle.exportKey('raw',keyPair.publicKey)),keyHash=createHash('sha256').update(Buffer.from(publicKeyRawHex,'hex')).digest('hex');
 const manifest={domain:'formal-c38-population-allocation-v1',scope:'identity-alias-only',sourceArchiveManifest:archive.manifest,sourceIdentityRoot:archive.identityRoot,sourceCatalogManifest:archive.catalogManifest,sourceCutoffWorldMs:sourceCutoff,epochId,epochAt,rangePlanHash:plan.planHash,allocationHash:await bridgeHash(allocation),population:25000000,admitted:600000,geography:'new-authorized-world63-assignment-not-historical-voting-geography',ownerKeyId:'formal-c38-allocation-v1-'+keyHash.slice(0,32),approvalId:'fixture-c38-new-identity-owner',issuedAt:Date.now()-1000};
 const signature=hex(await crypto.subtle.sign('Ed25519',keyPair.privateKey,bridgeManifestBytes(manifest))),committed=await commitFormalC38AllocationApproval(db,{manifest,signature,publicKeyRawHex,allocation,operatorUid:manager.id,approvedWorldVersion:7,nowMs:Date.now(),readVerifiedArchive:async()=>archive},c38AllocationApprovalAuthority);assert.equal(committed.ok,true,JSON.stringify(committed));
 const sourceScope={domain:manifest.domain,scope:manifest.scope,manifestId:committed.manifestId,sourceArchiveManifest:archive.manifest,sourceIdentityRoot:archive.identityRoot,sourceCatalogManifest:archive.catalogManifest,sourceCutoffWorldMs:sourceCutoff};
 // An explicit isolated C38 source fixture, no historical political record or
 // production personal data. The exact pinned private RPC reader validates it.
 const source={pins:{schema:'c38-census-1',total:25000000,sourceCount:37881356,manifestDigest:C38_CATALOG_MANIFEST,adapterSha256:'91b5dc6fdd390411ae9cd2ca7f3185714b103830d67f719a5c0b41ee2030367e',purpose:'signed-fictional-census-baseline-only',officialVoting:false,liveState:false},read(o,w){const uid='PN'+String(o).padStart(9,'0'),birthMs=o===minorSource?minorBirth:adultBirth,age=ageFromC38Birth(birthMs,w);return {ordinal:o,uid,worldMs:w,total:25000000,schema:'c38-census-1',profile:{cid:uid,sourceIndex:o-1,householdIndex:o-1,birthMs,age,adult:age>=18,aliveInBaseline:true,district:(o-1)%8,occupation:'historical-fixture-not-job-proof',education:'historical-fixture-not-qualification'}}}};
 const origin=createC38OriginIdentityRead({source,approvedScope:sourceScope});env.C38_FORMAL_ORIGIN={readIdentity:origin.readIdentity,readArchiveReceipt:async()=>archive};env.WORLD63_C38_ALIAS_SCOPE=JSON.stringify({manifestId:committed.manifestId,ownerKeyId:manifest.ownerKeyId,publicKeyRawHex});

 const bound=await readFormalC38Bridge(env);assert.ok(bound);
 let clock=now;Object.assign(env,{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',XILE_OWNER_UID:manager.id,WORLD_CLOCK:{fetch:()=>Response.json({worldMs:clock,paused:false,rate:50,revision:2})}});
 raw.exec(readFileSync(new URL('./world63-formal-npc-day-plan-candidate.sql',import.meta.url),'utf8'));
 const materialize=async ord=>{
  const x=await ensureC38GeneratedMember(env,{...scope,ordinal:ord,worldVersion:7,rangeApprovalId:approvalId},c38IdentityLifecycleAuthority);assert.ok(x.ok,JSON.stringify(x));
  const m=x.member,ev={...scope,ordinal:ord,populationReference:m.populationReference,cid:m.registeredCid,generation:1,expectedRevision:m.overlayRevision,worldVersion:7,worldMs:now,type:'life-state',data:{lifeState:'active',age:ord===minorOrdinal?10:18},requestId:'fixture-life-'+ord,proofId:'fixture-life-proof-'+ord};
  const proof=await formalPopEventProofDescriptor(ev,D);assert.ok(proof);
  raw.prepare('INSERT INTO society_pop_authority_proofs(epoch_id,epoch_at,proof_id,kind,ordinal,cid,generation,expected_revision,world_version,payload_hash,authority_domain) VALUES(?,?,?,?,?,?,?,?,?,?,?)').run(proof.epochId,proof.epochAt,proof.proofId,proof.kind,proof.ordinal,proof.cid,proof.generation,proof.expectedRevision,proof.worldVersion,proof.payloadHash,proof.authorityDomain);
  const result=await appendFormalPopEvent(db,ev,D);assert.ok(result.ok,JSON.stringify(result));return result.member;
 };
 // Explicit synthetic street anchor fixture recorded through the actual
 // motion schema trigger before materialization; no indoor or real commute.
 raw.exec(readFileSync(new URL('./world63-formal-motion-encounter-candidate.sql',import.meta.url),'utf8'));
 raw.prepare('INSERT INTO world63_formal_motion_receipts VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)').run(epochId,epochAt,'generated-npc',String(ordinal),old.registeredCid,1,'fixture-street-anchor',-1,'generated-scene-anchor',7,now,Date.now(),'f'.repeat(64),100,100,100,100,'fixture-explicit-model-anchor','f'.repeat(64));
 const m=await materialize(ordinal),minor=await materialize(minorOrdinal);
 raw.exec(readFileSync(new URL('./world63-pop-append-tranche-candidate.sql',import.meta.url),'utf8'));
 const q=(x,id)=>({...scope,ordinal:x.ordinal,cid:x.registeredCid,generation:1,populationReference:x.populationReference,worldVersion:7,worldMs:now,requestId:id});

 const unpack=n=>gunzipSync(Buffer.from(readFileSync(new URL(n,import.meta.url),'utf8').trim(),'base64')).toString();
 const geometryRaw=unpack('./residential-registration/evidence/geometry-candidates.json.gz.b64'),cat=await R.openVerifiedResidentialGeometryCatalogue(geometryRaw,R.residentialRegistrationAuthority),quota=await U.openVerifiedUrbanQuotaCatalogue(unpack('./residential-registration/evidence/urban-quota-plan.json.gz.b64'),U.urbanQuotaAuthority);
 const sample=JSON.parse(geometryRaw).rows.find(x=>quota.classify(x[0]+'#'+x[4]+'01')?.kind==='main'),home=await cat.get(sample[0]+'#'+sample[4]+'01');
 raw.exec(readFileSync(new URL('./world63-residential-unit-registration-candidate.sql',import.meta.url),'utf8').match(/^CREATE TABLE [\s\S]*?^\);/gm).join('\n'));
 const digest=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex'),insert=(name,args)=>raw.prepare('INSERT INTO '+name+' VALUES('+args.map(()=>'?').join(',')+')').run(...args);
 async function addEvent(member,type,data){
 const ev={...q(member,'fixture-'+type+'-'+member.ordinal),expectedRevision:member.overlayRevision,proofId:'fixture-proof-'+type+'-'+member.ordinal,type,data};
 const proof=await formalPopEventProofDescriptor(ev,D);assert.ok(proof);
 raw.prepare('INSERT INTO society_pop_authority_proofs(epoch_id,epoch_at,proof_id,kind,ordinal,cid,generation,expected_revision,world_version,payload_hash,authority_domain) VALUES(?,?,?,?,?,?,?,?,?,?,?)').run(proof.epochId,proof.epochAt,proof.proofId,proof.kind,proof.ordinal,proof.cid,proof.generation,proof.expectedRevision,proof.worldVersion,proof.payloadHash,proof.authorityDomain);
 const r=await appendFormalPopEvent(db,ev,D);assert.ok(r.ok,JSON.stringify(r));return r.member;
 }
 const family='fixture-family',a=await addEvent(m,'household',{householdId:family}),before=raw.prepare('SELECT * FROM society_pop_members WHERE ordinal=?').get(ordinal),members=[{ordinal,cid:before.cid,generation:1,revision:before.revision,stateHash:before.state_hash}],hx='1'.repeat(64);
 insert('world63_residential_unit_registration_v1',[epochId,epochAt,home.homeId,home.door,home.floor,home.room,home.floorKey,home.legacyMarketUnit,home.legacyMarketFloor,1,home.city,home.district,'fixture-approval',7,R.residentialGeometryProofSha,home.geometrySha,'fixture-issuer','fixture-reg-decision','fixture-reg-grant',1,99,2,hx+hx,digest(['unit',ordinal])]);
 insert('world63_residential_family_assignment_v1',[epochId,epochAt,'fixture-assignment',home.homeId,family,1,JSON.stringify(members),digest(members),'fixture-available','fixture-approval','fixture-issuer','fixture-assignment-decision','fixture-assignment-grant',1,99,2,7,now,hx+hx,digest(['assignment',ordinal])]);
 const resident=await addEvent(a,'residence',{homeId:home.homeId,district:home.district});
 raw.exec(readFileSync(new URL('./world63-formal-job-choice-candidate.sql',import.meta.url),'utf8').match(/^CREATE TABLE [\s\S]*?^\);/gm).join('\n'));
 // Queue/state read providers are synthetic snapshots (the actual current
 // initializer/tick readers and original queue guards were tested in #1438/
 // #1021). This test instead exercises real original signed C38 planner/store.
 const queueDDL=["CREATE TABLE world63_pop_activity_queue_job_v1(\n job_id TEXT PRIMARY KEY,scope_digest TEXT NOT NULL UNIQUE CHECK(length(scope_digest)=64),\n manifest_json TEXT NOT NULL CHECK(json_valid(manifest_json)),\n origin_district TEXT NOT NULL,initialization_approval_id TEXT NOT NULL,\n approval_hash TEXT NOT NULL,\n approved_slots INTEGER NOT NULL CHECK(approved_slots BETWEEN 1 AND 24),\n approved_people INTEGER NOT NULL CHECK(approved_people BETWEEN 1 AND 12288),\n start_world_ms INTEGER NOT NULL,end_world_ms INTEGER NOT NULL CHECK(end_world_ms>start_world_ms),\n issued_real_ms INTEGER NOT NULL,expires_real_ms INTEGER NOT NULL CHECK(expires_real_ms>issued_real_ms),\n max_claims_hour INTEGER NOT NULL CHECK(max_claims_hour BETWEEN 3 AND 240)\n);","CREATE TABLE world63_pop_activity_queue_slot_v1(\n job_id TEXT NOT NULL,\n state_id TEXT NOT NULL,\n receipt_id TEXT NOT NULL,state_hash TEXT NOT NULL,first_ordinal INTEGER NOT NULL,last_ordinal INTEGER NOT NULL,\n sequence INTEGER NOT NULL CHECK(sequence>=1),cursor_hash TEXT NOT NULL,through_world_ms INTEGER NOT NULL,\n world_version INTEGER NOT NULL,processed_world_ms INTEGER NOT NULL,clock_revision INTEGER NOT NULL,clock_world_ms INTEGER NOT NULL,\n due_world_ms INTEGER,status TEXT NOT NULL CHECK(status IN('ready','claimed','complete')),claim_id TEXT,\n PRIMARY KEY(job_id,state_id),UNIQUE(job_id,receipt_id),\n CHECK((status='claimed')=(claim_id IS NOT NULL)),CHECK((status='complete')=(due_world_ms IS NULL))\n);","CREATE TABLE world63_pop_activity_queue_claim_v1(\n claim_id TEXT PRIMARY KEY CHECK(length(claim_id)=64),wave_id TEXT NOT NULL CHECK(length(wave_id)=64),job_id TEXT NOT NULL,state_id TEXT NOT NULL,\n receipt_id TEXT NOT NULL,expected_sequence INTEGER NOT NULL,expected_hash TEXT NOT NULL,expected_from INTEGER NOT NULL,target_through INTEGER NOT NULL,\n world_version INTEGER NOT NULL,processed_world_ms INTEGER NOT NULL,clock_revision INTEGER NOT NULL,clock_world_ms INTEGER NOT NULL,\n real_ms INTEGER NOT NULL,real_hour INTEGER NOT NULL CHECK(real_hour=CAST(real_ms/3600000 AS INTEGER))\n);","CREATE TABLE world63_pop_activity_queue_claim_outcome_v1(\n claim_id TEXT PRIMARY KEY,\n disposition TEXT NOT NULL CHECK(disposition IN('durable','prewrite-aborted')),\n resulting_sequence INTEGER NOT NULL,resulting_hash TEXT NOT NULL,observed_real_ms INTEGER NOT NULL\n);"];
 raw.exec(queueDDL.join('\n'));
 raw.exec('CREATE TABLE world63_pop_activity_revocation_v1(activity_approval_id TEXT PRIMARY KEY); CREATE TABLE world63_pop_activity_tick_v1(state_id TEXT,receipt_id TEXT,activity_approval_id TEXT,approval_hash TEXT,sequence INTEGER,previous_hash TEXT,tick_hash TEXT,from_world_ms INTEGER,through_world_ms INTEGER,world_version INTEGER,processed_world_ms INTEGER,clock_revision INTEGER,clock_world_ms INTEGER,PRIMARY KEY(state_id,sequence));');
 const receiptId='f'.repeat(64),stateId='a'.repeat(64),stateHash='b'.repeat(64),ov='c'.repeat(64),jobId='fixture-job',approvalHash='d'.repeat(64),realMs=Date.now();
 insert('world63_pop_activity_queue_job_v1',[jobId,'e'.repeat(64),'{}',home.district,'fixture-init',approvalHash,1,2,now-1000,now+86400000,realMs-1000,realMs+3600000,3]);
 insert('world63_pop_activity_queue_slot_v1',[jobId,stateId,receiptId,stateHash,ordinal,minorOrdinal,2,'1'.repeat(64),now,7,now,2,now,now+1000,'ready',null]);
 const eventBase={...scope,manifestId:committed.manifestId,sourceIdentityRoot:archive.identityRoot,allocationHash:manifest.allocationHash,baseRangePlanHash:plan.planHash,appendTrancheId:'2'.repeat(64),receiptId,mode:'continuous-queue-commit',jobId};
 let current=null;
 function snapshotEvent(version,ms,seq){
 const tickHash=digest(['tick',version,ms,seq]),claimId=digest(['claim',version,ms,seq]);
 return {...eventBase,worldVersion:version,processedWorldMs:ms,tickHash,sequence:seq,claimId};
 }
 const stateOwner={async readInitializedPartition(_env,q,authority){assert.equal(authority,formalPopulationStateAuthority);if(!current)return null;return {...q,ok:true,contract:'formal-population-simulation-partition-v1',rightsAuthority:false,stateId,stateHash,currentOverlayDigest:ov,firstOrdinal:ordinal,lastOrdinal:minorOrdinal,count:2,currentOverlayOrdinals:[ordinal],worldVersion:current.worldVersion,processedWorldMs:current.processedWorldMs}}};
 const activityReader={async readPartitionHead(_env,q,authority){assert.equal(authority,formalPopulationActivityAuthority);if(!current)return null;return {receiptId,stateId,tickHash:current.tickHash,sequence:current.sequence,worldVersion:current.worldVersion,currentWorldVersion:current.worldVersion,currentProcessedWorldMs:current.processedWorldMs,currentOverlayDigest:ov,throughWorldMs:current.processedWorldMs,projectionCurrent:false,simulationOnly:true,rightsAuthority:false,formalPresence:false}}};
 const options={stateOwner,activityReader,geometryCatalogueRaw:geometryRaw};
 async function updateEvent(target,event){const run=(sql,...args)=>target.prepare(sql).bind(...args).run(),old=current;
 const previous=old?.tickHash??'1'.repeat(64),from=old?.processedWorldMs??(event.processedWorldMs-1000);
 const s=event.sequence,version=event.worldVersion,ms=event.processedWorldMs;
 await run('UPDATE society_world SET version=?,body=json_set(body,\'$.now\',?) WHERE singleton=1',version,ms);
 await run('UPDATE world63_pop_activity_queue_slot_v1 SET sequence=?,cursor_hash=?,through_world_ms=?,world_version=?,processed_world_ms=?,clock_world_ms=?,due_world_ms=? WHERE job_id=?',s,event.tickHash,ms,version,ms,ms,ms+1000,jobId);
 await run('INSERT INTO world63_pop_activity_tick_v1 VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)',stateId,receiptId,jobId,approvalHash,s,previous,event.tickHash,from,ms,version,ms,2,ms);
 await run('INSERT INTO world63_pop_activity_queue_claim_v1 VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)',event.claimId,'3'.repeat(64),jobId,stateId,receiptId,s-1,previous,from,ms,version,ms,2,ms,realMs,Math.floor(realMs/3600000));
 await run('INSERT INTO world63_pop_activity_queue_claim_outcome_v1 VALUES(?,?,?,?,?)',event.claimId,'durable',s,event.tickHash,realMs);
 current=event;clock=ms;
 }
 return {env,raw,options,resident,ordinal,snapshotEvent,updateEvent,setCurrent:v=>{current=v;clock=v.processedWorldMs}};
}
const readFile=n=>readFileSync(new URL(n,import.meta.url),'utf8');
const count=async db=>(await db.prepare('SELECT count(*) n FROM world63_formal_npc_day_plans').first()).n;
async function exercise(f,env,event){
 const db=env.XILE_DB,consumer=createFormalCanonicalDailyPlanConsumer(f.options),auth=canonicalDailyPlanConsumerAuthority;
 assert.equal((await consumer.consumePending(env,event,null,auth)).code,'daily-store-guard-unavailable');
 await db.prepare(readFile('./world63-formal-npc-day-plan-daily-guard-candidate.sql').replace(/^--.*$/gm,'').trim()).run();
 assert.equal((await consumer.consumePending(env,{...event,mode:'compact-head-preview'},null,auth)).code,'continuous-event-authority-required');
 assert.equal((await consumer.consumePending(env,event,null,Symbol())).code,'continuous-event-authority-required');
 assert.equal((await consumer.consumePending(env,{...event,claimId:'f'.repeat(64)},null,auth)).code,'continuous-queue-outcome-unavailable');
 const first=await consumer.consumePending(env,event,null,auth);
 assert.equal(first.ok,true,JSON.stringify(first));assert.equal(first.results.length,1,JSON.stringify(first));assert.equal(await count(db),1);
 const plan=await db.prepare('SELECT * FROM world63_formal_npc_day_plans').first();
 assert.equal(plan.ordinal,f.ordinal);const p=JSON.parse(plan.plan_json);assert.equal(p.actualMovement,null);assert.equal(p.actualSchoolAttendance,null);assert.equal(p.actualPayments,null);
 const repeated=await consumer.consumePending(env,event,null,auth);assert.equal(repeated.ok,true);assert.equal(repeated.results[0].kind,'existing-day-no-rewrite');assert.equal(await count(db),1);
 const event2=f.snapshotEvent(event.worldVersion+1,event.processedWorldMs+1000,event.sequence+1);await f.updateEvent(db,event2);
 const again=await consumer.consumePending(env,event2,null,auth);assert.equal(again.ok,true,JSON.stringify(again));assert.equal(again.results[0].kind,'existing-day-no-rewrite');assert.equal(again.results[0].exactCurrentHead,false);assert.equal(await count(db),1);
 assert.equal((await consumer.consumePending(env,event,null,auth)).code,'committed-head-unverified-or-historical');
 assert.equal((await db.prepare('SELECT request_id FROM world63_formal_npc_day_plans').first()).request_id,plan.request_id);
}
test('original signed C38 planner, native immutable same-day store consumer',async t=>{
 const f=await setup();t.after(()=>f.raw.close());const evt=f.snapshotEvent(7,now,2);await f.updateEvent(f.env.XILE_DB,evt);await exercise(f,f.env,evt);
});

test('actual Workerd D1 copy of isolated signed-C38 fixture uses original planner and unique daily index',async t=>{
 const f=await setup();t.after(()=>f.raw.close());
 const event=f.snapshotEvent(7,now,2);await f.updateEvent(f.env.XILE_DB,event);
 const {Miniflare,convertV4MiniflareOptions}=await import('miniflare');
 const opts={modules:true,script:'export default {fetch(){return new Response("local only")}}',d1Databases:{DB:crypto.randomUUID()},compatibilityDate:'2026-12-17'};
 const mf=new Miniflare(typeof convertV4MiniflareOptions==='function'?convertV4MiniflareOptions(opts):opts);t.after(()=>mf.dispose());
 const db=await mf.getD1Database('DB');await copyFixture(f.raw,db);
 await exercise(f,{...f.env,XILE_DB:db},event);
});
