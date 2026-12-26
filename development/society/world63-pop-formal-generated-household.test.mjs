import {test} from 'node:test';import assert from 'node:assert/strict';import {DatabaseSync} from 'node:sqlite';
import {mkdtempSync,readFileSync,rmSync} from 'node:fs';import {tmpdir} from 'node:os';import {join} from 'node:path';
import {resolveGeneratedPopulation} from './world63-pop-generated-index.mjs';
import {generatedAdmissionAuthority as A,describeGeneratedAdmissionApproval,activateGeneratedAdmission,readGeneratedAdmission,flattenGeneratedAdmissionRanges} from './world63-pop-formal-generated-admission.mjs';
import {sweepGeneratedAdmission} from './world63-pop-formal-generated-admission-sweep.mjs';
import {formalPopDurableAuthority as D,formalPopEventProofDescriptor} from './world63-pop-formal-durable.mjs';
import {generatedHouseholdAuthority as H,readGeneratedNpcHousehold as read,readGeneratedNpcActualHousehold as actual,readGeneratedNpcHouseholdCounts as count,consumeGeneratedNpcHouseholdEvent as event,attachGeneratedHouseholdDetail as attach} from './world63-pop-formal-generated-household.mjs';
const epochId='national-initial-world.formal.v2',epochAt=1700000000000,worldVersion=17,uid='household-fixture-owner',approvalId='household-fixture-approved-600k',scope={epochId,epochAt},now=epochAt+18000;
const fixtureSchema=`CREATE TABLE users(id TEXT PRIMARY KEY);CREATE TABLE society_world(singleton INTEGER PRIMARY KEY,version INTEGER,body TEXT);
 CREATE TABLE society_receipts(actor TEXT,request_id TEXT,command TEXT,delta INTEGER,version INTEGER,world_ms INTEGER);
 CREATE TABLE society_entities(kind TEXT,entity_id TEXT,revision INTEGER,body TEXT,PRIMARY KEY(kind,entity_id));
 CREATE TABLE bank_accounts(user_id TEXT PRIMARY KEY,deposit INTEGER,frozen INTEGER);`;
const schemas=['world63-pop-formal-durable-candidate.sql','world63-pop-formal-generated-admission-candidate.sql'].map(f=>readFileSync(new URL(f,import.meta.url),'utf8'));
function bridge(raw){return {prepare(sql){const stmt=raw.prepare(sql);const wrap=args=>({first:async()=>stmt.get(...args)??null,all:async()=>({results:stmt.all(...args)}),run:async()=>({success:true,meta:{changes:stmt.run(...args).changes}})});return {bind:(...a)=>wrap(a),...wrap([])}}}}
const run=(raw,sql,...args)=>raw.prepare(sql).run(...args),get=(raw,sql,...args)=>raw.prepare(sql).get(...args);
const totals=raw=>['society_pop_members','society_pop_authority_proofs','society_pop_events'].map(t=>get(raw,'SELECT count(*) n FROM '+t).n);
const identify=r=>({...scope,ordinal:r.ordinal,populationReference:r.populationReference,cid:r.registeredCid,generation:r.registeredGeneration});
async function fixtureProof(raw,e){const p=await formalPopEventProofDescriptor(e,D);assert.ok(p);
 run(raw,'INSERT INTO society_pop_authority_proofs(epoch_id,epoch_at,proof_id,kind,ordinal,cid,generation,expected_revision,world_version,payload_hash,authority_domain) VALUES(?,?,?,?,?,?,?,?,?,?,?)',p.epochId,p.epochAt,p.proofId,p.kind,p.ordinal,p.cid,p.generation,p.expectedRevision,p.worldVersion,p.payloadHash,p.authorityDomain);}
const make=(q,type,data,expectedRevision,id)=>({...q,worldVersion,worldMs:now,expectedRevision,requestId:'fixture-request-'+id,proofId:'fixture-proof-'+id,type,data});
test('actual 600k immutable ranges, bounded household model, real domain-proof bridge, cross-family isolation and file restart',async t=>{
 const folder=mkdtempSync(join(tmpdir(),'formal-generated-households-')),file=join(folder,'fixture.sqlite');let raw=new DatabaseSync(file);
 t.after(()=>{try{raw.close()}catch{}rmSync(folder,{recursive:true,force:true})});
 raw.exec('PRAGMA foreign_keys=ON;'+fixtureSchema+schemas.join('\n'));
 run(raw,'INSERT INTO users VALUES(?)',uid);
 run(raw,'INSERT INTO bank_accounts VALUES(?,527,0)',uid);
 run(raw,'INSERT INTO society_world VALUES(1,?,?)',worldVersion,JSON.stringify({format:2,now,labour:{},seeking:{}}));
 run(raw,'INSERT INTO society_receipts VALUES(?,?,?,?,?,?)','',epochId,'initial-national-world',0,2,epochAt);
 run(raw,'INSERT INTO society_entities VALUES(?,?,?,?)','people',uid,worldVersion,JSON.stringify({cid:'existing-player-fixture',generation:3,asset:527}));
 run(raw,'INSERT INTO society_entities VALUES(?,?,?,?)','npcs','11',worldVersion,JSON.stringify({cid:'old-npc-fixture',generation:2,funds:123}));
 run(raw,'INSERT INTO society_pop_registry_meta(epoch_id,epoch_at,baseline_sha,baseline_population) VALUES(?,?,?,25000000)',epochId,epochAt,'44b6091f5789693b23c6cb6358d59ac4b2ae6cf23f225d2e548706f71130e7f6');
 let db=bridge(raw),beforeSources=raw.prepare('SELECT * FROM society_entities ORDER BY kind,entity_id').all();
 const plan=await describeGeneratedAdmissionApproval(db,{...scope,worldVersion,operatorUid:uid,approvalId},A);assert.ok(plan);assert.equal(plan.generated,600000);
 const ranges=flattenGeneratedAdmissionRanges(JSON.parse(plan.planJson));
 // In this isolated fixture only, same complete collision sweep and approval
 // qualification as national owner, never a fabricated production receipt.
 const sweep=await sweepGeneratedAdmission(plan.planJson);assert.equal(sweep.checkedGenerated,600000);
 run(raw,'INSERT INTO society_pop_generated_approvals(epoch_id,epoch_at,approval_id,operator_uid,world_version,plan_json,plan_hash,collision_sweep_sha) VALUES(?,?,?,?,?,?,?,?)',epochId,epochAt,approvalId,uid,worldVersion,plan.planJson,plan.planHash,sweep.collisionSweepSha);
 assert.equal((await activateGeneratedAdmission(db,{...scope,worldVersion,operatorUid:uid,approvalId,planHash:plan.planHash},A)).ok,true);
 // Independent exhaustive model-family boundary count in test only. Runtime
 // method uses compact district ranges and partial edge arithmetic.
 let explicitHouseholds=0,explicitMembers=0;let candidates=[];
 for(const r of ranges){for(let n=r.first;n<=r.last;){const b=resolveGeneratedPopulation(n,scope);assert.equal(b.household.position,0);assert.ok(n+b.household.modelSize-1<=r.last);explicitHouseholds++;explicitMembers+=b.household.modelSize;
  if(candidates.length<2&&b.household.modelSize>=2)candidates.push(n);n+=b.household.modelSize}}
 assert.equal(explicitMembers,600000);
 const summary=await count(db,scope,H);assert.ok(summary);assert.equal(summary.initialModelHouseholds,explicitHouseholds);assert.equal(summary.admittedGeneratedMembers,600000);assert.equal(summary.baselinePopulation,25000000);assert.equal(summary.actualHouseholdCount,null);
 assert.ok(summary.initialModelHouseholds>195000&&summary.initialModelHouseholds<205000);assert.deepEqual(totals(raw),[0,0,0]);
 const [left,right]=await Promise.all(candidates.map(ordinal=>readGeneratedAdmission(db,{...scope,ordinal},A)));
 const qa=identify(left),qb=identify(right),a=await read(db,qa,H),b=await read(db,qb,H);assert.notEqual(a.initial.reference,b.initial.reference);
 assert.equal(a.initial.modelOnly,true);assert.equal(a.initial.members.length,a.initial.modelSize);assert.equal(a.current.household.householdId,null);assert.equal(a.current.residence.homeId,null);assert.equal(a.current.residence.hukouStatus,'awaiting-separate-civil-registration-proof');assert.ok(a.initial.members.every(x=>x.kinship===null));
 assert.equal(await read(db,qa,Symbol()),null);assert.equal(await read(db,{...qa,cid:qb.cid},H),null);assert.equal(await read(db,{...qa,householdId:b.initial.reference},H),null);
 assert.equal(await actual(db,{...qa,cid:qb.cid},H),null);assert.equal((await actual(db,qa,H)).members,null);
 assert.deepEqual(totals(raw),[0,0,0]);
 const household='fixture-formal-household-confirmed',home='fixture-residence-confirmed';
 const e1=make(qa,'household',{householdId:household},1,'a-join');
 assert.equal((await event(db,{rangeApprovalId:approvalId,event:e1},H)).ok,false);assert.deepEqual(totals(raw),[0,0,0]);
 const forgedModel=make(qa,'household',{householdId:a.initial.reference},1,'model-false');
 assert.equal((await event(db,{rangeApprovalId:approvalId,event:forgedModel},H)).ok,false);
 await fixtureProof(raw,e1);
 assert.equal((await event(db,{rangeApprovalId:approvalId,event:{...e1,ordinal:qb.ordinal}},H)).ok,false);assert.deepEqual(totals(raw),[0,1,0]);
 const first=await event(db,{rangeApprovalId:approvalId,event:e1},H);assert.equal(first.ok,true,JSON.stringify(first));assert.equal(first.revision,2);assert.equal(first.materialization.materialized,true);
 assert.deepEqual(totals(raw),[1,2,1]);
 const e2=make(qa,'residence',{district:left.baselineDistrict,homeId:home},2,'a-residence');await fixtureProof(raw,e2);
 const done=await event(db,{rangeApprovalId:approvalId,event:e2},H);assert.equal(done.ok,true,JSON.stringify(done));
 assert.equal(done.residence.homeId,home);assert.equal(done.residence.title,null);assert.equal(done.residence.hukouStatus,'awaiting-separate-civil-registration-proof');
 const e3=make(qb,'household',{householdId:household},1,'b-join');await fixtureProof(raw,e3);
 assert.equal((await event(db,{rangeApprovalId:approvalId,event:{...e3,data:{householdId:'forged-other-household'}}},H)).ok,false);
 assert.deepEqual(totals(raw),[1,4,2]); // proof exists but rejected altered payload doesn't materialize B
 const next=await event(db,{rangeApprovalId:approvalId,event:e3},H);assert.equal(next.ok,true,JSON.stringify(next));
 const nowA=await read(db,qa,H),nowB=await read(db,qb,H);assert.equal(nowA.initial.reference,a.initial.reference);assert.equal(nowB.initial.reference,b.initial.reference);
 assert.equal(nowA.current.household.householdId,household);assert.equal(nowB.current.household.householdId,household);
 assert.equal(nowA.current.residence.homeId,home);assert.equal(nowB.current.residence.homeId,null);
 const roster=await actual(db,qa,H);assert.equal(roster.members.length,2);assert.equal(roster.completeForAllHouseholdMembers,false);assert.ok(roster.members.every(x=>!Object.hasOwn(x,'homeId')&&x.kinship===null));
 assert.equal((await event(db,{rangeApprovalId:approvalId,event:e3},H)).replayed,true);assert.deepEqual(totals(raw),[2,5,3]);
 const stale=make(qa,'household',{householdId:'fixture-stale-move'},1,'stale');await fixtureProof(raw,stale);assert.equal((await event(db,{rangeApprovalId:approvalId,event:stale},H)).ok,false);
 assert.deepEqual(totals(raw),[2,6,3]);assert.equal(get(raw,'SELECT deposit FROM bank_accounts WHERE user_id=?',uid).deposit,527);
 const attached=await attach(db,{...scope,readOnly:true,resident:await readGeneratedAdmission(db,{...scope,ordinal:qa.ordinal},A)},H);assert.equal(attached.resident.householdDetail.initial.reference,a.initial.reference);
 assert.equal(await attach(db,{...scope,readOnly:true,resident:left},Symbol()),null);
 raw.close();raw=new DatabaseSync(file);raw.exec('PRAGMA foreign_keys=ON');db=bridge(raw);
 assert.deepEqual(await read(db,qa,H),nowA);assert.deepEqual(await actual(db,qa,H),roster);assert.deepEqual(await count(db,scope,H),summary);
 assert.deepEqual(raw.prepare('SELECT * FROM society_entities ORDER BY kind,entity_id').all(),beforeSources);
 assert.equal(get(raw,'SELECT deposit FROM bank_accounts WHERE user_id=?',uid).deposit,527);
 assert.equal((await event(db,{rangeApprovalId:approvalId,event:e2},H)).replayed,true);
 console.log(JSON.stringify({approvedGenerated:600000,initialModelHouseholds:summary.initialModelHouseholds,explicitModelHouseholds:explicitHouseholds,actualEvents:3,materialized:2,districts:296,initialStable:true,actualCrossInitialGroups:true,proofRejected:true,identityPrivacy:true,sqliteRestart:true,bankAndOldActorsUnchanged:true,addedPopulation:0}));
});
