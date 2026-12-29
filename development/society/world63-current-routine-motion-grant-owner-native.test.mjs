import {createCurrentMotionGrantOwner,currentMotionGrantAuthority,currentMotionCommittedReadAuthority,grantSigningBytes,currentMotionGrantDigest,CURRENT_MOTION_GRANT_MODE} from './world63-current-routine-motion-grant-owner.mjs';
import {generatedFormalCidProposal} from './world63-pop-formal-durable.mjs';
import {resolveGeneratedPopulation} from './world63-pop-generated-index.mjs';
import {DatabaseSync} from 'node:sqlite';
import {prepareCurrentRoutineMotionMigration,createCurrentRoutineGrantReader} from './world63-formal-routine-motion-current-candidate.mjs';
import {test} from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import {pathToFileURL} from 'node:url';import {createHash} from 'node:crypto';
import {prepareFormalRoutineMotionMigration,createFormalRoutineMotionOwner,formalRoutineMotionAuthority} from './world63-formal-routine-motion-candidate.mjs';
import {createFormalRoutineBehavior,formalRoutineBehaviorAuthority} from './world63-formal-routine-behavior.mjs';
const H=c=>c.repeat(64),epoch='national-initial-world.formal.v2',epochAt=1000000000000,worldMs=epochAt+100000,now=Date.now(),top=H('d'),state=H('a'),receipt=H('b'),tick=H('c'),manifest=H('e'),tranche=H('f'),cid=await generatedFormalCidProposal({epochId:epoch,epochAt,ordinal:1}),owner='fixture-player',playerCid='fixture-player-cid';
const defs=[
'CREATE TABLE society_world(singleton INTEGER PRIMARY KEY,version INTEGER,body TEXT)',
'CREATE TABLE society_receipts(actor TEXT,request_id TEXT,command TEXT,delta INTEGER,version INTEGER,world_ms INTEGER)',
'CREATE TABLE users(id TEXT PRIMARY KEY)','CREATE TABLE society_entities(kind TEXT,entity_id TEXT,body TEXT)',
'CREATE TABLE society_pop_members(epoch_id TEXT,epoch_at INTEGER,ordinal INTEGER,cid TEXT)',
'CREATE TABLE world63_c38_allocation_manifest(manifest_id TEXT,epoch_id TEXT,epoch_at INTEGER)',
'CREATE TABLE world63_c38_allocation_revocations(manifest_id TEXT)',
'CREATE TABLE society_pop_generated_ranges(epoch_id TEXT,epoch_at INTEGER,ranges_json TEXT)',
'CREATE TABLE world63_pop_initial_simulation_partition_v1(state_id TEXT,receipt_id TEXT,state_hash TEXT,initialized_bitmap BLOB,initialization_approval_id TEXT)',
'CREATE TABLE world63_pop_compact_identity_review_v1(receipt_id TEXT,epoch_id TEXT,epoch_at INTEGER,first_ordinal INTEGER,last_ordinal INTEGER,manifest_id TEXT,append_tranche_id TEXT,campaign_id TEXT)',
'CREATE TABLE world63_pop_simulation_admission_v1(receipt_id TEXT,approval_id TEXT)',
'CREATE TABLE world63_pop_activity_tick_v1(state_id TEXT,tick_hash TEXT,receipt_id TEXT,state_hash TEXT,activity_approval_id TEXT,approval_hash TEXT,sequence INTEGER,from_world_ms INTEGER,through_world_ms INTEGER,current_overlay_ordinals TEXT)',
'CREATE TABLE world63_pop_activity_approval_v1(activity_approval_id TEXT,approval_hash TEXT)',
'CREATE TABLE society_pop_append_tranche_activations(tranche_id TEXT,epoch_id TEXT,epoch_at INTEGER,approval_id TEXT)',
'CREATE TABLE world63_pop_initial_simulation_revocation_v1(initialization_approval_id TEXT)',
'CREATE TABLE world63_pop_compact_review_revocation_v1(campaign_id TEXT)',
'CREATE TABLE world63_pop_simulation_admission_revocation_v1(approval_id TEXT)',
'CREATE TABLE world63_pop_activity_revocation_v1(activity_approval_id TEXT)',
'CREATE TABLE society_pop_append_tranche_revocations(approval_id TEXT,tranche_id TEXT)'
];
const src=readFileSync(new URL('./world63-formal-motion-encounter-candidate.sql',import.meta.url),'utf8').replace(/^\s*--.*$/gm,''),indices=[...src.matchAll(/^CREATE (?:TABLE|TRIGGER|INDEX) /gm)].map(x=>x.index),motion=indices.map((x,i)=>src.slice(x,indices[i+1]??src.length).trim());
test('native SQLite existing generated anchor, authorized routine commit, revocation/overlay/old player unchanged',{timeout:120000},async t=>{
 const native=new DatabaseSync(':memory:');t.after(()=>native.close());
 const db={prepare(s){let args=[];return {bind(...a){args=a;return this},run:async()=>({success:true,meta:{changes:native.prepare(s).run(...args).changes}}),first:async()=>native.prepare(s).get(...args)}} ,async batch(stmts){native.exec('BEGIN');try{const r=[];for(const s of stmts)r.push(await s.run());native.exec('COMMIT');return r}catch(e){native.exec('ROLLBACK');throw e}}};
 const run=(sql,...v)=>db.prepare(sql).bind(...v).run(),get=(sql,...v)=>db.prepare(sql).bind(...v).first();
 await db.batch([...defs,...motion].map(s=>db.prepare(s)));
 const ins=(table,values)=>run('INSERT INTO '+table+' VALUES('+values.map(()=>'?').join(',')+')',...values);
 await ins('society_world',[1,3,JSON.stringify({format:2,now:worldMs})]);await ins('society_receipts',['',epoch,'initial-national-world',0,2,epochAt]);await ins('users',[owner]);await ins('society_entities',['people',owner,JSON.stringify({cid:playerCid,generation:1})]);await ins('world63_c38_allocation_manifest',[manifest,epoch,epochAt]);await ins('society_pop_generated_ranges',[epoch,epochAt,'[[1,8]]']);
 await ins('world63_pop_initial_simulation_partition_v1',[state,receipt,H('1'),new Uint8Array([255]),'fixture-init']);await ins('world63_pop_compact_identity_review_v1',[receipt,epoch,epochAt,1,8,manifest,tranche,'fixture-review']);await ins('world63_pop_simulation_admission_v1',[receipt,'fixture-admission']);await ins('world63_pop_activity_tick_v1',[state,tick,receipt,H('1'),'fixture-activity',H('2'),1,worldMs-1000,worldMs+1000,'[]']);await ins('world63_pop_activity_approval_v1',['fixture-activity',H('2')]);await ins('society_pop_append_tranche_activations',[tranche,epoch,epochAt,'fixture-tranche']);
 const raw=(kind,key,cid,req,seq,op,time,x0,y0,x,y,source='direction:east',payload=H('3'))=>ins('world63_formal_motion_receipts',[epoch,epochAt,kind,key,cid,1,req,seq,op,3,worldMs,time,top,x0,y0,x,y,source,payload]);
 await raw('generated-npc','1',cid,'npc-anchor',-1,'generated-scene-anchor',now-500,100,100,100,100,'candidate:fixture');
 await raw('player',owner,playerCid,'player-anchor',-1,'approved-test-anchor',now-500,25,25,25,25,'fixture');
 await assert.rejects(raw('generated-npc','1',cid,'old-npc-walk',0,'walk',now-100,100,100,102,100));
await db.batch([
"ALTER TABLE world63_pop_initial_simulation_partition_v1 ADD COLUMN reserved_overlay_bitmap BLOB",
"ALTER TABLE world63_pop_compact_identity_review_v1 ADD COLUMN origin_district TEXT",
"CREATE TABLE world63_pop_current_activity_epoch_v1(scope_id TEXT PRIMARY KEY,scope_digest TEXT,scope_json TEXT,epoch_id TEXT,epoch_at INTEGER,manifest_id TEXT,append_tranche_id TEXT,issued_real_ms INTEGER,expires_real_ms INTEGER,opened_real_ms INTEGER,baseline_world_ms INTEGER,end_world_ms INTEGER)",
"CREATE TABLE world63_pop_current_activity_tick_v1(state_id TEXT,receipt_id TEXT,state_hash TEXT,tick_hash TEXT,activity_approval_id TEXT,approval_hash TEXT,sequence INTEGER,approved_real_ms INTEGER,world_version INTEGER,processed_world_ms INTEGER,through_world_ms INTEGER,current_overlay_ordinals TEXT)",
"CREATE TABLE world63_pop_current_activity_revocation_v1(scope_id TEXT)",
"CREATE TABLE society_pop_legacy_identity(cid TEXT)",
"CREATE TABLE world63_c38_alias_index(formal_cid TEXT,formal_ordinal INTEGER,generation INTEGER,manifest_id TEXT)"
].map(s=>db.prepare(s)));
 const guard=(await get("SELECT sql FROM sqlite_schema WHERE type='trigger' AND name='world63_formal_motion_guard'")).sql;
 const migrate=text=>prepareCurrentRoutineMotionMigration(text,{verifiedExistingGuardSHA256:createHash('sha256').update(text).digest('hex')});
 await assert.rejects(prepareFormalRoutineMotionMigration(guard,{verifiedExistingGuardSHA256:H('0')}));
 const direction="NEW.source_receipt NOT IN ('direction:north','direction:south','direction:east','direction:west')";
 await assert.rejects(migrate(guard.replace(direction,direction+' OR '+direction)),/exact generated direction gate/);
 const m=await migrate(guard);
 assert.equal(m.candidateOnly,true);
 assert.equal(m.requiresSeparateProductionMigration,true);
 await db.batch(m.statements.map(s=>db.prepare(s)));
 await raw('player',owner,playerCid,'player-walk',0,'walk',now-100,25,25,28,25);
 assert.equal((await get("SELECT x FROM world63_formal_motion_heads WHERE subject_kind='player'")).x,28);
 await assert.rejects(raw('generated-npc','1',cid,'forged-npc-walk',0,'walk',now-100,100,100,102,100));await assert.rejects(raw('generated-npc','1',cid,'forged-routine',0,'walk',now-100,100,100,102,100,'routine:forged-routine'));
 const q={epochId:epoch,epochAt,manifestId:manifest,sourceIdentityRoot:H('4'),allocationHash:H('5'),baseRangePlanHash:H('6'),appendTrancheId:tranche,ordinal:1,receiptId:receipt,worldVersion:3,worldMs,topologyHash:top,map:{top:0,w:840,h:600,at(){return {key:'fixture-tile',lots:[],boxes:[],stops:{},x:0,y:0}}}};
 const a={ok:true,contract:'formal-population-committed-daily-activity-v1',rightsAuthority:false,formalPresence:false,...Object.fromEntries(Object.entries(q).filter(([k])=>!['map','worldVersion','topologyHash'].includes(k))),stateId:state,tickHash:tick,cid,generation:1,originDistrict:'fixture',baselineCity:0,activity:'provisioning_planning',adultSchedule:true,sinceWorldMs:worldMs-1000,untilWorldMs:worldMs+1000,committedThroughWorldMs:worldMs+1000};
 const target={verified:true,epochId:epoch,epochAt,worldVersion:3,worldMs,topologyHash:top,city:0,venueId:'fixture-store',kind:'retail-visit',position:[150,100],mapReceipt:'fixture-map',publicEntrance:true};
 let clockNow=now,liveLag=0,dynamicClear=true;const behavior=createFormalRoutineBehavior({activityScheduler:{readIndividualActivity:async()=>a},readMapTargets:async()=>[target],verifyMapTarget:async()=>true,readCanonicalMember:async()=>null,readCurrentClock:async()=>({source:'formal-committed-processed-clock-v1',ok:true,paused:false,readyForActualActivities:true,epochId:epoch,epochAt,worldVersion:3,processedWorldMs:worldMs,authoritativeWorldMs:worldMs+liveLag}),readDynamicClearance:async(_e,input)=>({verified:true,clear:dynamicClear,complete:true,receiptId:'fixture-swept-clearance',input}),now:()=>clockNow});
 const env={XILE_DB:db},grant={verified:true,grantId:'fixture-grant',epochId:epoch,epochAt,ordinal:1,cid,generation:1,topologyHash:top,receiptId:receipt,stateId:state,startWorldMs:worldMs-1000,endWorldMs:worldMs+1000,issuedRealMs:now-10000,expiresRealMs:now+60000};
 await ins('world63_formal_routine_motion_grant_v1',[grant.grantId,'fixture-approved',epoch,epochAt,1,cid,1,top,receipt,state,grant.startWorldMs,grant.endWorldMs,grant.issuedRealMs,grant.expiresRealMs]);
 const p=await behavior.read(env,q,formalRoutineBehaviorAuthority);assert.equal(p.ok,true,JSON.stringify(p));assert.deepEqual(p.actualPosition,[100,100]);assert.equal(p.actualPurchase,null);assert.equal(p.actualTravel,null);
 const mover=createFormalRoutineMotionOwner({behavior,readApprovedGrant:async()=>grant,now:()=>clockNow});
 // A committed anchor and a valid routine grant do not replace the
 // admission range. The simulated range change must cancel both inserts.
 await run("UPDATE society_pop_generated_ranges SET ranges_json='[[2,8]]'");
 const outside=await mover.advance(env,{plan:p,grantId:grant.grantId},formalRoutineMotionAuthority);
 assert.equal(outside.ok,false);
 assert.equal((await get("SELECT count(*) n FROM world63_formal_routine_step_intent_v1")).n,0);
 assert.equal((await get("SELECT seq FROM world63_formal_motion_heads WHERE subject_kind='generated-npc'")).seq,0);
 await run("UPDATE society_pop_generated_ranges SET ranges_json='[[1,8]]'");
 const refreshed=await behavior.read(env,q,formalRoutineBehaviorAuthority);
 const move=await mover.advance(env,{plan:refreshed,grantId:grant.grantId},formalRoutineMotionAuthority);assert.equal(move.ok,true,JSON.stringify(move));assert.ok(move.position[0]>100&&move.position[0]<150);assert.equal(move.actualMovementCommitted,true);
 const replay=await mover.advance(env,{plan:refreshed,grantId:grant.grantId},formalRoutineMotionAuthority);assert.equal(replay.ok,false);
 assert.equal((await get("SELECT count(*) n FROM world63_formal_routine_step_intent_v1")).n,1);
 const saved=await get("SELECT x,y,seq FROM world63_formal_motion_heads WHERE subject_kind='generated-npc'");assert.equal(saved.seq,1);
 const reloaded=await behavior.read(env,q,formalRoutineBehaviorAuthority);assert.deepEqual(reloaded.actualPosition,[saved.x,saved.y]);assert.equal(reloaded.actualTravel.lastMotionReceipt,move.receiptId);
 clockNow+=500;liveLag=600000;assert.equal((await mover.advance(env,{plan:reloaded,grantId:grant.grantId},formalRoutineMotionAuthority)).ok,false);liveLag=0;
 await ins('society_pop_members',[epoch,epochAt,1,cid]);
 assert.equal((await mover.advance(env,{plan:reloaded,grantId:grant.grantId},formalRoutineMotionAuthority)).ok,false);
 assert.equal((await get("SELECT count(*) n FROM world63_formal_routine_step_intent_v1")).n,1);
 await run('DELETE FROM society_pop_members WHERE ordinal=1'); // isolated test only
 await ins('world63_formal_routine_motion_revocation_v1',[grant.grantId,'fixture-revoked']);
 assert.equal((await mover.advance(env,{plan:reloaded,grantId:grant.grantId},formalRoutineMotionAuthority)).ok,false);
 assert.equal((await get("SELECT count(*) n FROM world63_formal_routine_step_intent_v1")).n,1);
 assert.deepEqual(await get("SELECT x,y,seq FROM world63_formal_motion_heads WHERE subject_kind='generated-npc'"),saved);

 await run("UPDATE world63_pop_initial_simulation_partition_v1 SET reserved_overlay_bitmap=X'00'");
 await run("UPDATE world63_pop_compact_identity_review_v1 SET origin_district='fixture'");
 const scopeId='fixture-current-scope',scopeDigest=H('7'),currentTick=H('8'),entry={stateId:state,receiptId:receipt,stateHash:H('1'),initializationApprovalId:'fixture-init',originDistrict:'fixture',firstOrdinal:1,lastOrdinal:8};
 await ins('world63_pop_current_activity_epoch_v1',[scopeId,scopeDigest,JSON.stringify({entries:[entry]}),epoch,epochAt,manifest,tranche,now-10000,now+60000,now-9000,worldMs-1000,worldMs+1000]);
 await ins('world63_pop_current_activity_tick_v1',[state,receipt,H('1'),currentTick,scopeId,scopeDigest,1,now-500,3,worldMs,worldMs,'[]']);
 
 await db.batch([
 "ALTER TABLE society_pop_generated_ranges ADD COLUMN origin_district TEXT",
 "CREATE TABLE society_pop_generated_policy(epoch_id TEXT,epoch_at INTEGER,approval_id TEXT,plan_hash TEXT,world_version INTEGER)",
 "ALTER TABLE society_pop_members ADD COLUMN source_kind TEXT",
 "ALTER TABLE society_pop_members ADD COLUMN generation INTEGER",
 "ALTER TABLE society_pop_members ADD COLUMN source_key TEXT",
 "ALTER TABLE society_pop_legacy_identity ADD COLUMN epoch_id TEXT",
 "ALTER TABLE society_pop_legacy_identity ADD COLUMN epoch_at INTEGER"
 ].map(s=>db.prepare(s)));
 const origin=resolveGeneratedPopulation(1,{epochId:epoch,epochAt}).baselineDistrict;
 await run('UPDATE society_pop_generated_ranges SET origin_district=?',origin);
 await ins('society_pop_generated_policy',[epoch,epochAt,'fixture-range-owner',q.baseRangePlanHash,3]);
 a.tickHash=currentTick;a.committedThroughWorldMs=worldMs;
 const grantScope={mode:'formal-population-current-segment-v1',scopeId,scopeDigest,epochId:epoch,epochAt,manifestId:manifest,sourceIdentityRoot:q.sourceIdentityRoot,allocationHash:q.allocationHash,baseRangePlanHash:q.baseRangePlanHash,appendTrancheId:tranche,baselineWorldMs:worldMs-1000,endWorldMs:worldMs+1000,issuedRealMs:now-10000,expiresRealMs:now+60000};
 const signer=await crypto.subtle.generateKey('Ed25519',true,['sign','verify']),hex=b=>Buffer.from(b).toString('hex'),publicKeyHex=hex(await crypto.subtle.exportKey('raw',signer.publicKey)),databaseHash=H('9');
 const newGrant={mode:CURRENT_MOTION_GRANT_MODE,grantId:'current-motion-fixture',databaseHash,approvalReceipt:'fixture-owner-approval',operatorUid:owner,operatorCid:playerCid,operatorGeneration:1,epochId:epoch,epochAt,ordinal:1,cid,generation:1,topologyHash:top,receiptId:receipt,stateId:state,scopeId,scopeDigest,initialMotionReceipt:move.receiptId,initialMotionSeq:1,initialX:saved.x,initialY:saved.y,targetVenue:target.venueId,mapReceipt:target.mapReceipt,startWorldMs:worldMs-1000,endWorldMs:worldMs+1000,issuedRealMs:now-10000,expiresRealMs:now+60000};
 async function signPackage(pkg){pkg.packageDigest=await currentMotionGrantDigest(pkg);pkg.signatureHex=hex(await crypto.subtle.sign('Ed25519',signer.privateKey,grantSigningBytes(pkg)));return pkg}
 await signPackage(newGrant);
 let operatorApproved=true,scopeActive=true;
 const ownerFactory=pkg=>createCurrentMotionGrantOwner({deploymentApproval:{mode:CURRENT_MOTION_GRANT_MODE,verifiedFormalDatabase:true,packageDigest:pkg.packageDigest,databaseHash,publicKeyHex},readVerifiedDatabaseIdentity:async()=>({verified:true,databaseHash}),readFormalOperatorApproval:async()=>({verified:operatorApproved,scope:'current-motion-grant-issuer',approvalReceipt:pkg.approvalReceipt,uid:owner,cid:playerCid,generation:1}),readMotionContext:async()=>({source:'formal-motion-context-v2',uid:owner,actorCid:playerCid,actorGeneration:1,epochId:epoch,epochAt,worldVersion:3,processedMs:worldMs,worldMs,nowMs:clockNow,clockRunning:true,topologyHash:top,map:q.map}),readTrustedScope:async()=>grantScope,inspectActiveScope:async()=>({ok:scopeActive,code:'verified-current-scope',simulationOnly:true,formalPresence:false,rightsAuthority:false}),getApprovedPackage:async()=>pkg,behavior,now:()=>clockNow});
 const issuer=ownerFactory(newGrant),beforeIssue=await get("SELECT x,y,seq FROM world63_formal_motion_heads WHERE subject_kind='generated-npc'");
 const readScope={epochId:epoch,epochAt,worldVersion:3,worldMs,topologyHash:top};
 assert.equal(await issuer.readCommittedMotion(env,newGrant.grantId,readScope,currentMotionCommittedReadAuthority),null,'no committed current grant receipt');
 assert.equal((await issuer.issue(env,newGrant.grantId,Symbol())).ok,false);
 operatorApproved=false;assert.equal((await issuer.issue(env,newGrant.grantId,currentMotionGrantAuthority)).ok,false);operatorApproved=true;
 scopeActive=false;assert.equal((await issuer.issue(env,newGrant.grantId,currentMotionGrantAuthority)).ok,false);scopeActive=true;
 const wrongTarget=await signPackage({...newGrant,grantId:'current-motion-wrong-target',targetVenue:'not-owned-target'});
 assert.equal((await ownerFactory(wrongTarget).issue(env,wrongTarget.grantId,currentMotionGrantAuthority)).ok,false);
 const wrongAnchor=await signPackage({...newGrant,grantId:'current-motion-wrong-anchor',initialX:saved.x+1});
 assert.equal((await ownerFactory(wrongAnchor).issue(env,wrongAnchor.grantId,currentMotionGrantAuthority)).ok,false);
 const wrongCid=await signPackage({...newGrant,grantId:'current-motion-wrong-cid',cid:'npc-cid-'+H('1')});
 assert.equal((await ownerFactory(wrongCid).issue(env,wrongCid.grantId,currentMotionGrantAuthority)).ok,false);
 dynamicClear=false;assert.equal((await issuer.issue(env,newGrant.grantId,currentMotionGrantAuthority)).ok,false);dynamicClear=true;
 const forged={...newGrant,signatureHex:'f'.repeat(128)};assert.equal((await ownerFactory(forged).issue(env,forged.grantId,currentMotionGrantAuthority)).ok,false);
 const staleClock=await signPackage({...newGrant,grantId:'current-motion-stale-clock'});const priorBatch=db.batch;db.batch=async function(stmts){await run("UPDATE society_world SET version=4");try{return await priorBatch(stmts)}finally{await run("UPDATE society_world SET version=3")}};
 assert.equal((await ownerFactory(staleClock).issue(env,staleClock.grantId,currentMotionGrantAuthority)).ok,false);db.batch=priorBatch;assert.equal((await get("SELECT count(*) n FROM world63_formal_routine_motion_current_scope_v1")).n,0);
 const currentPlan=await behavior.read(env,q,formalRoutineBehaviorAuthority);assert.equal(currentPlan.ok,true,JSON.stringify(currentPlan));
 const currentMover=createFormalRoutineMotionOwner({behavior,readApprovedGrant:issuer.readApprovedGrant,now:()=>clockNow});
 assert.equal((await currentMover.advance(env,{plan:currentPlan,grantId:newGrant.grantId},formalRoutineMotionAuthority)).ok,false,'no movement until signed grant durably bound');
 const issued=await issuer.issue(env,newGrant.grantId,currentMotionGrantAuthority);assert.equal(issued.ok,true,JSON.stringify(issued));assert.equal(issued.writes,2);
 assert.deepEqual(await get("SELECT x,y,seq FROM world63_formal_motion_heads WHERE subject_kind='generated-npc'"),beforeIssue);
 assert.equal(await issuer.readCommittedMotion(env,newGrant.grantId,readScope,currentMotionCommittedReadAuthority),null,'approved grant plus legacy head is not a current receipt');
 const duplicate=await issuer.issue(env,newGrant.grantId,currentMotionGrantAuthority);assert.equal(duplicate.ok,true);assert.equal(duplicate.replayed,true);assert.equal(duplicate.writes,0);
 const overlapping=await signPackage({...newGrant,grantId:'current-motion-overlap'});assert.equal((await ownerFactory(overlapping).issue(env,overlapping.grantId,currentMotionGrantAuthority)).ok,false);
 assert.equal((await get("SELECT count(*) n FROM world63_formal_routine_motion_current_scope_v1")).n,1);
 console.log('ACTUAL SIGNED CURRENT GRANT BRIDGE / FORMAL ADMISSION+POSITION / WRONG OWNER+TARGET+ANCHOR+CID / IDEMPOTENT PASS');
 const currentMove=await currentMover.advance(env,{plan:currentPlan,grantId:newGrant.grantId},formalRoutineMotionAuthority);assert.equal(currentMove.ok,true,JSON.stringify(currentMove));assert.equal(currentMove.actualMovementCommitted,true);assert.equal(currentMove.seq,2);
 const proofWrites=(await get('SELECT total_changes() n')).n;
 const committed=await issuer.readCommittedMotion(env,newGrant.grantId,readScope,currentMotionCommittedReadAuthority);assert.ok(committed);
 assert.equal(committed.actualMotionReceiptVerified,true);assert.equal(committed.publicPresenceAuthority,false);assert.equal(committed.roomAuthority,false);assert.equal(committed.writes,0);
 assert.equal(committed.head.seq,2);assert.deepEqual([committed.head.x,committed.head.y],currentMove.position);assert.equal(committed.receipt.request_id,currentMove.receiptId);
 assert.equal(committed.identity.actualMotionGrant,true);assert.equal(committed.identity.cid,cid);assert.equal(committed.identity.source,'approved-compact-actual-motion');
 assert.ok(!('operatorUid'in committed)&&!('targetVenue'in committed));
 assert.equal(await issuer.readCommittedMotion(env,newGrant.grantId,readScope,Symbol()),null);
 assert.equal(await issuer.readCommittedMotion(env,newGrant.grantId,{...readScope,worldMs:worldMs+1},currentMotionCommittedReadAuthority),null);
 assert.equal(await issuer.readCommittedMotion(env,newGrant.grantId,{...readScope,topologyHash:H('5')},currentMotionCommittedReadAuthority),null);
 assert.equal((await get('SELECT total_changes() n')).n,proofWrites);
 operatorApproved=false;assert.equal(await issuer.readCommittedMotion(env,newGrant.grantId,readScope,currentMotionCommittedReadAuthority),null);operatorApproved=true;
 scopeActive=false;assert.equal(await issuer.readCommittedMotion(env,newGrant.grantId,readScope,currentMotionCommittedReadAuthority),null);scopeActive=true;
 const oldNow=clockNow;clockNow=committed.receipt.real_ms+2001;
 assert.equal(await issuer.readCommittedMotion(env,newGrant.grantId,readScope,currentMotionCommittedReadAuthority),null,'expired actual receipt is not current presence');clockNow=oldNow;
 assert.equal((await get('SELECT total_changes() n')).n,proofWrites);
 console.log('ACTUAL COMMITTED CURRENT STEP READ / PRIVATE OWNER MOTION ONLY / GRANT-ONLY DENIAL / OLD CLOCK / WRONG CALLER / REVOKE / ZERO READ WRITES PASS');
 const afterCurrent=await behavior.read(env,q,formalRoutineBehaviorAuthority);assert.deepEqual(afterCurrent.actualPosition,currentMove.position);clockNow+=500;
 await ins('world63_pop_current_activity_revocation_v1',[scopeId]);await ins('world63_formal_routine_motion_revocation_v1',[newGrant.grantId,'fixture-current-revoked']);
 assert.equal(await issuer.readCommittedMotion(env,newGrant.grantId,readScope,currentMotionCommittedReadAuthority),null,'revoked exact receipt never grants current proof');assert.equal((await issuer.issue(env,newGrant.grantId,currentMotionGrantAuthority)).ok,false);assert.equal((await currentMover.advance(env,{plan:afterCurrent,grantId:newGrant.grantId},formalRoutineMotionAuthority)).ok,false);
 assert.equal((await get("SELECT count(*) n FROM world63_formal_routine_step_intent_v1")).n,2);console.log('ACTUAL SQLITE LEGACY/CURRENT GRANT LINK/CAS/RELOAD/REVOKE PASS');
 await db.batch(m.rollbackStatements.map(s=>db.prepare(s)));assert.equal((await get("SELECT sql FROM sqlite_schema WHERE type='trigger' AND name='world63_formal_motion_guard'")).sql,guard);assert.equal((await get("SELECT count(*) n FROM world63_formal_routine_step_intent_v1")).n,2);
 t.diagnostic(JSON.stringify({nativeSQLite:true,nativeD1:false,rollbackPreservedHistory:true,actualGeneratedWalkReceipt:move.receiptId,generatedPosition:move.position,reloadSamePosition:true,priorGuardDeniedGeneratedWalk:true,oldPlayerWalkPreserved:true,forgedRejected:true,revocationStops:true,overlayStops:true,historicalClockStops:true,actualPurchase:null,productionWrites:0}));
});
