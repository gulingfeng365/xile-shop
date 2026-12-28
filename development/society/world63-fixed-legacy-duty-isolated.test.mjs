import assert from 'node:assert/strict';
import test from 'node:test';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {region,simulate} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {identity,routinePhase} from '../../site/city2d-routine.js';
import {blocker} from '../../site/city2d-geometry.js';
import {pedestrianRoadPlace} from '../../site/city2d-streets.js';
import {workplaceSpace} from './world63-workplace-space.mjs';
import {registerLegacyNpcFromFormalSource,readLegacyNpcRegistryIdentity,legacyNpcRegistryAuthority} from './world63-pop-formal-legacy-registry.mjs';
import {formalPopDurableAuthority,formalPopAdmissionProofDescriptor,formalPopEventProofDescriptor,materializeFormalPopMember,readFormalPopMember,appendFormalPopEvent} from './world63-pop-formal-durable.mjs';
import {resolveGeneratedPopulation} from './world63-pop-generated-index.mjs';
import {readFormalPublicDutyPlan,issueFormalPublicAppointment,formalPublicDutyAuthority as D} from './world63-formal-public-duty.mjs';
import {buildFixedLegacyFixtureSources,fixedLegacyFixtureAuthority as A,fixedLegacyMark} from './world63-fixed-legacy-motion-fixture.mjs';
import {createIsolatedFixedPatrolTerminal} from './world63-fixed-legacy-patrol-terminal.mjs';
import {seedIsolatedFixedOrigin,createIsolatedFixedPatrol} from './world63-fixed-legacy-duty-isolated.mjs';

const epochId='national-initial-world.formal.v1',epochAt=1700000000000,index=5,ordinal=25000000,cid='fixture-existing-fixed-police-cid',generation=5,
 topologyHash='a'.repeat(64),staticMapRevision='b'.repeat(64),MARK='isolated-formal-interior-owner-v1';
const start=(()=>{for(let n=epochAt+120000;n<epochAt+86400000;n+=60000){const p=routinePhase(identity('civic-'+index),n);if(p.index===1&&p.remainingMs>300000)return n}throw Error('no real fixture shift')})();
const map=expand(region(simulate(0)),0,()=>{}),space=workplaceSpace(map,'district-0-1',1);
const src=p=>readFileSync(new URL(p,import.meta.url),'utf8');
const sha=async s=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s))),v=>v.toString(16).padStart(2,'0')).join('');
const sources=await buildFixedLegacyFixtureSources({motionSchema:src('./world63-formal-motion-encounter-candidate.sql'),interiorSource:src('./world63-formal-interior-owner-candidate.mjs')},A);
const composed=sources.interiorSource.replace(/(from\s+['"])(\.[^'"]+)(['"])/g,(_m,a,p,b)=>a+new URL(p,import.meta.url).href+b);
const I=await import('data:text/javascript;base64,'+Buffer.from(composed).toString('base64'));
const sleep=ms=>new Promise(r=>setTimeout(r,ms));

test('actual legacy fixed police original appointment + same original motion ledger/real station/attendance/exclusive patrol/return', {timeout:180000},async t=>{
 const sql=new DatabaseSync(':memory:');t.after(()=>sql.close());
 sql.exec(`PRAGMA foreign_keys=ON;
 CREATE TABLE users(id TEXT PRIMARY KEY);
 CREATE TABLE bank_accounts(user_id TEXT PRIMARY KEY,deposit INTEGER,frozen INTEGER);
 CREATE TABLE world63_c38_allocation_manifest(epoch_id TEXT,epoch_at INTEGER,manifest_id TEXT);
 CREATE TABLE world63_c38_allocation_revocations(manifest_id TEXT);
 CREATE TABLE society_pop_generated_ranges(epoch_id TEXT,epoch_at INTEGER,ranges_json TEXT);`);
 sql.exec(src('../../database/migrations/city2d-society.sql'));
 sql.exec(src('./world63-pop-formal-durable-candidate.sql'));
 sql.exec(sources.motionSchema);
 for(const ddl of sources.claimDDL)sql.exec(ddl);
 const guard=sql.prepare("SELECT sql FROM sqlite_schema WHERE type='trigger' AND name='world63_formal_motion_guard'").get().sql;
 const phase=await I.prepareIsolatedInteriorMigration(guard,await sha(guard),I.isolatedInteriorAuthority);
 sql.exec('BEGIN');for(const ddl of phase.ddl)sql.exec(ddl);sql.exec('COMMIT');
 const stmt=(s,params=[])=>{const t=sql.prepare(s);return{async first(){return t.get(...params)??null},async all(){return{results:t.all(...params)}},async run(){return {meta:{changes:t.run(...params).changes}}}}};
 const db={prepare(s){return {bind:(...a)=>stmt(s,a),...stmt(s)}},async batch(rows){sql.exec('BEGIN IMMEDIATE');try{const out=[];for(const x of rows)out.push(await x.run());sql.exec('COMMIT');return out}catch(e){sql.exec('ROLLBACK');throw e}}};
 const q=(version=sql.prepare('SELECT version FROM society_world').get().version,worldMs=JSON.parse(sql.prepare('SELECT body FROM society_world').get().body).now)=>({epochId,epochAt,index,expectedWorldVersion:version,worldMs});
 const run=(s,...args)=>db.prepare(s).bind(...args).run();
 const worldBody=now=>JSON.stringify({format:2,now,tick:Math.floor(now/14400000),works:{},development:{},routines:{}});
 await db.batch([db.prepare("INSERT INTO society_receipts VALUES('',?,'initial-national-world',0,1,?)").bind(epochId,epochAt),
  db.prepare('INSERT INTO society_world VALUES(1,1,?)').bind(worldBody(start))]);
 await run('INSERT INTO users VALUES(?)','fixture-operator');
 await run('INSERT INTO bank_accounts VALUES(?,999,0)','fixture-operator');
 await run("INSERT INTO society_entities VALUES('people',?,1,?)",'fixture-operator',JSON.stringify({cid:'operator-cid',generation:1}));
 await run("INSERT INTO society_entities VALUES('npcs',?,1,?)",String(index),JSON.stringify({cid,generation,funds:123,health:100,lifeStatus:'active',activity:'在岗'}));
 await run("INSERT INTO society_entities VALUES('firms','1',1,?)",JSON.stringify({city:0,sector:1,open:true,sealed:false,staff:[],owner:null,cash:500}));
 await run('INSERT INTO society_pop_registry_meta(epoch_id,epoch_at,baseline_sha,baseline_population) VALUES(?,?,?,25000000)',epochId,epochAt,'44b6091f5789693b23c6cb6358d59ac4b2ae6cf23f225d2e548706f71130e7f6');
 const registered=await registerLegacyNpcFromFormalSource(db,{index,expectedWorldVersion:1,requestId:'fixture-existing-legacy-registration'}, {epochId,epochAt,firstIndex:index,lastIndex:index,approvalId:'fixture-registered-existing-only',allowInitialGeneration:false},'fixture-operator',legacyNpcRegistryAuthority);
 assert.ok(registered.ok,JSON.stringify(registered));assert.equal(registered.identity.registeredCid,cid);assert.equal(registered.identity.registeredGeneration,generation);
 const ref=resolveGeneratedPopulation(ordinal,{epochId,epochAt}),admit={epochId,epochAt,ordinal,populationReference:ref.populationReference,sourceKind:'legacy-npc',sourceKey:String(index),sourceRevision:1,cid,generation,worldVersion:1,requestId:'fixture-fixed-existing-member',proofId:'fixture-independent-member-proof'};
 const descriptor=await formalPopAdmissionProofDescriptor(admit,formalPopDurableAuthority);
 await run('INSERT INTO society_pop_authority_proofs(epoch_id,epoch_at,proof_id,kind,ordinal,cid,generation,expected_revision,world_version,payload_hash,authority_domain) VALUES(?,?,?,?,?,?,?,?,?,?,?)',descriptor.epochId,descriptor.epochAt,descriptor.proofId,descriptor.kind,descriptor.ordinal,descriptor.cid,descriptor.generation,descriptor.expectedRevision,descriptor.worldVersion,descriptor.payloadHash,descriptor.authorityDomain);
 const member=await materializeFormalPopMember(db,admit,formalPopDurableAuthority);assert.ok(member.ok,JSON.stringify(member));
 // Explicit isolated ORIGINAL life-state owner receipt from the existing
 // synthetic source's active life, not a default living status or new grant.
 const registeredMember=await readFormalPopMember(db,{epochId,epochAt,ordinal},formalPopDurableAuthority);
 const lifeEvent={epochId,epochAt,ordinal,populationReference:registeredMember.populationReference,cid,generation,
  expectedRevision:registeredMember.overlayRevision,worldVersion:1,worldMs:start,type:'life-state',data:{lifeState:'active'},requestId:'fixture-fixed-existing-life',proofId:'fixture-existing-life-proof'};
 const lifeProof=await formalPopEventProofDescriptor(lifeEvent,formalPopDurableAuthority);assert.ok(lifeProof);
 await run('INSERT INTO society_pop_authority_proofs(epoch_id,epoch_at,proof_id,kind,ordinal,cid,generation,expected_revision,world_version,payload_hash,authority_domain) VALUES(?,?,?,?,?,?,?,?,?,?,?)',lifeProof.epochId,lifeProof.epochAt,lifeProof.proofId,lifeProof.kind,lifeProof.ordinal,lifeProof.cid,lifeProof.generation,lifeProof.expectedRevision,lifeProof.worldVersion,lifeProof.payloadHash,lifeProof.authorityDomain);
 const life=await appendFormalPopEvent(db,lifeEvent,formalPopDurableAuthority);assert.ok(life.ok,JSON.stringify(life));
 const appointment=await issueFormalPublicAppointment(db,q(),D);assert.ok(appointment.ok,JSON.stringify(appointment));
 const plan=await readFormalPublicDutyPlan(db,q(),D);assert.ok(plan.ok,JSON.stringify(plan));assert.equal(plan.appointmentVerified,true);assert.equal(plan.roleKey,'base:0');assert.equal(plan.sector,1);
 const env={XILE_DB:db,WORLD63_FORMAL_INTERIOR_FIXTURE:MARK,WORLD63_FIXED_LEGACY_FIXTURE:fixedLegacyMark};
 assert.equal((await seedIsolatedFixedOrigin({env,db,query:q(),map,topologyHash,staticMapRevision,requestId:'wrong-fixed',approveIndex:index+1},A)).ok,false);
 const origin=await seedIsolatedFixedOrigin({env,db,query:q(),map,topologyHash,staticMapRevision,requestId:'fixed-fixture-origin',approveIndex:index},A);assert.ok(origin.ok,JSON.stringify(origin));assert.equal(origin.formalArrival,false);
 const scheduler=Symbol('fixture fixed scheduler');let clockBase=start,clockReal=Date.now(),worldMs=start,seq=0;
 const advanceClock=()=>{worldMs=clockBase+Math.floor((Date.now()-clockReal)*1.5)};
 const jumpFixtureClock=async now=>{
  clockBase=worldMs=now;clockReal=Date.now();const next=q().expectedWorldVersion+1;
  await db.batch([db.prepare("INSERT INTO society_receipts VALUES('',?,'tick',0,?,?)").bind('fixture-world-clock-'+next,next,worldMs),db.prepare('INSERT OR REPLACE INTO society_world VALUES(1,?,?)').bind(next,worldBody(worldMs))]);
 };
 const persistTime=async()=>{advanceClock();const next=q().expectedWorldVersion+1;
  await db.batch([db.prepare("INSERT INTO society_receipts VALUES('',?,'tick',0,?,?)").bind('fixture-world-tick-'+next,next,worldMs),db.prepare('INSERT OR REPLACE INTO society_world VALUES(1,?,?)').bind(next,worldBody(worldMs))]);
 };
 const readCurrentContext=async(_env,sub)=>({source:'formal-motion-context-v2',epochId,epochAt,worldVersion:q().expectedWorldVersion,processedMs:q().worldMs,worldMs,nowMs:Date.now(),topologyHash,staticMapRevision,map,clockRunning:true,
  actorCid:sub.cid,actorGeneration:sub.generation,subjectKind:sub.kind,subjectKey:sub.key});
 // Read the original canonical role/assignment for each changed durable
 // frame, not rebuild the identical national map every movement request.
 // In this fixture all three authority rows are immutable between ticks.
 let planKey=null,cachedPlan=null;
 const planAt=async context=>{
  const key=JSON.stringify([context.worldVersion,context.processedMs,
    sql.prepare("SELECT revision,body FROM society_entities WHERE kind='npcs' AND entity_id='5'").get(),
    sql.prepare("SELECT revision,body FROM society_entities WHERE kind='firms' AND entity_id='1'").get(),
    sql.prepare("SELECT revision,current_json FROM society_pop_members WHERE source_kind='legacy-npc' AND source_key='5'").get()]);
  if(planKey!==key){cachedPlan=await readFormalPublicDutyPlan(db,q(context.worldVersion,context.processedMs),D);planKey=key;}
  return cachedPlan;
 };
 const owner=I.createIsolatedFormalInteriorOwner({env,db,authority:I.isolatedInteriorAuthority,approveSubjects:[origin.subject],authorize:async()=>null,schedulerCapability:scheduler,readCurrentContext,
  readPhysicalScene:async({context})=>({scope:MARK,complete:true,receipt:'fixture-complete-real-map-scene',epochId,epochAt,worldVersion:context.worldVersion,topologyHash,staticMapRevision,realMs:Date.now(),others:[]}),
  readVenueAssignment:async({context,roleRevision,plotId,stationId,purpose})=>{
   const actual=await planAt(context),m=await readFormalPopMember(db,{epochId,epochAt,ordinal},formalPopDurableAuthority);
   return {scope:MARK,active:actual.ok===true&&actual.appointmentVerified&&(purpose==='departure'||actual.scheduled&&context.worldMs>=actual.shiftStart&&context.worldMs<actual.shiftEnd)&&actual.siteId===stationId&&actual.room===plotId+':1'&&m.overlayRevision===roleRevision,
    assignmentReceipt:actual.assignmentId,roleKey:actual.roleKey,cid:actual.registeredCid,generation:actual.registeredGeneration,worldVersion:context.worldVersion,roleRevision,plotId,assignmentId:actual.assignmentId,employerId:actual.employerId};
  }});
 assert.ok(owner);
 const duty=createIsolatedFixedPatrol({env,db,authority:A,schedulerCapability:scheduler,approvedIndex:index,interiorOwner:owner});assert.ok(duty);
 const head=()=>sql.prepare("SELECT * FROM world63_formal_motion_heads WHERE subject_kind='legacy-npc' AND subject_key=?").get(String(index));
 const act=async(op,target,advance=true)=>{if(advance)advanceClock();return owner.actLegacyNpc(scheduler,env,index,{op,requestId:'fixed-motion-'+(++seq),expectedSeq:head().seq,plotId:space.plotId,...(target===undefined?{}:{target})})};
 const ok=async(op,target,advance=true)=>{const v=await act(op,target,advance);assert.ok(v.ok,JSON.stringify({op,target,v}));return v};
 async function move(op,target){
  await sleep(850);
  for(let i=0;i<4;i++){
   const v=await act(op,target);
   if(v.ok)return v;
   assert.ok(['fresh-hold-required','owner-frame-changed'].includes(v.code),JSON.stringify({op,target,v}));
   // A rejected receipt never changes the position; only explicit current
   // hold may refresh elapsed time. Preserve the original timing limits.
   await sleep(150);
   const refresh=await act('hold');assert.ok(refresh.ok||['fresh-hold-required','owner-frame-changed'].includes(refresh.code),JSON.stringify(refresh));
   await sleep(500);
  }
  throw Error('real motion freshness exhausted: '+op);
 }
 const siteId=plan.siteId;
 async function indoorWalk(target){
  const dest=target==='exit'?space.landing:space.stations.find(s=>s.id===target).position;
  for(let i=0;i<40;i++){const v=await move('walk',target);if(v.position.every((n,j)=>n===dest[j]))return v}
  throw Error('real fixed path not converged');
 }
 async function enterAndWalk(){
  for(let i=0;i<10;i++){const h=head();if(h.x===space.entrance.position[0]&&h.y===space.entrance.position[1])break;await move('street-walk')}
  await sleep(150);await ok('enter');await indoorWalk(siteId);
  // Original world receipt advances the isolated durable head before
  // obtaining a fresh station lease. No new business/financial receipt.
  await persistTime();await sleep(150);await ok('lease',siteId,false);
 }
 assert.equal((await duty.attendance(scheduler,env,q())).ok,false,'origin is not actual attendance');
 assert.equal((await duty.claim(scheduler,env,q(),'premature')).ok,false);
 assert.equal((await owner.actLegacyNpc(Symbol('wrong'),env,index,{op:'enter'})).ok,false);
 assert.equal((await owner.actLegacyNpc(scheduler,env,index+1,{op:'enter'})).ok,false);
 await enterAndWalk();
 const arrived=await owner.readLegacyNpcEvidence(scheduler,env,index);assert.ok(arrived);assert.equal(arrived.formalMutationEligible,false);
 const attended=await duty.attendance(scheduler,env,q());assert.ok(attended.ok,JSON.stringify(attended));assert.equal(attended.attendanceConfirmed,true);
 assert.equal(await owner.verifyIsolatedEvidence(arrived,env),false,'attendance changed actual member revision');
 await sleep(150);await ok('release',undefined,false);await sleep(150);await ok('lease',siteId,false);
 const claimed=await duty.claim(scheduler,env,q(),'actual-fixed-patrol-1');assert.ok(claimed.ok,JSON.stringify(claimed));assert.equal(claimed.formalDispatch,false);
 assert.equal((await duty.claim(scheduler,env,q(),'duplicate-fixed-patrol')).ok,false);
 assert.equal((await duty.release(scheduler,env,q(),'actual-fixed-patrol-1')).ok,false,'old station lease not actual patrol return');
 await sleep(150);await ok('release');await indoorWalk('exit');await sleep(150);await ok('exit');
 const door=space.entrance.position,legal=p=>{const t=map.at(...p);return t&&!t.water&&!t.lake&&!blocker('street',...p,map,true)&&pedestrianRoadPlace(t,...p)!=='road'};
 const direction=Object.entries({east:[1,0],west:[-1,0],north:[0,-1],south:[0,1]}).find(([,d])=>Array.from({length:110},(_,i)=>i+1).every(i=>legal([door[0]+d[0]*i,door[1]+d[1]*i])))?.[0];
 assert.ok(direction,'actual legal continuous precinct sidewalk');
 await move('patrol-step',direction);await move('patrol-step',direction);
 assert.ok(head().x!==door[0]||head().y!==door[1]);
 assert.equal((await duty.release(scheduler,env,q(),'actual-fixed-patrol-1')).ok,false,'street is not return station proof');
 await enterAndWalk();
 const done=await duty.release(scheduler,env,q(),'actual-fixed-patrol-1');assert.ok(done.ok,JSON.stringify(done));assert.equal(done.formalDispatch,false);
 const final=await readFormalPopMember(db,{epochId,epochAt,ordinal},formalPopDurableAuthority);
 assert.equal(final.sourceKind,'legacy-npc');assert.equal(final.registeredCid,cid);assert.equal(final.registeredGeneration,generation);assert.equal(final.current.attendance.duty,'on-duty');
 assert.equal(sql.prepare("SELECT count(*) n FROM isolated_fixed_legacy_patrol_v1 WHERE active=1").get().n,0);
 const again=await duty.claim(scheduler,env,q(),'actual-fixed-patrol-2');assert.ok(again.ok,JSON.stringify(again));
 assert.equal(sql.prepare("SELECT count(*) n FROM world63_formal_motion_heads").get().n,1);
 assert.equal(sql.prepare("SELECT count(*) n FROM world63_formal_motion_receipts WHERE subject_kind<>'legacy-npc'").get().n,0);
 assert.equal(sql.prepare("SELECT json_extract(body,'$.funds') n FROM society_entities WHERE kind='npcs' AND entity_id='5'").get().n,123);
 assert.equal(sql.prepare("SELECT deposit n FROM bank_accounts WHERE user_id='fixture-operator'").get().n,999);
 assert.equal((await duty.claim(scheduler,{...env},q(),'bad-env')).ok,false);
 const terminal=createIsolatedFixedPatrolTerminal({env,db,authority:A,schedulerCapability:scheduler,approvedIndex:index});
 assert.ok(terminal);
 let activeId='actual-fixed-patrol-2';const readClaim=()=>sql.prepare("SELECT * FROM isolated_fixed_legacy_patrol_v1 WHERE claim_id=?").get(activeId);
 let original=readClaim(),sameHead=head();const before=q();
 assert.equal((await terminal.terminateIfInvalid(Symbol('wrong'),env,q(),activeId)).ok,false);
 assert.equal((await terminal.terminateIfInvalid(scheduler,env,{...q(),index:index+1},activeId)).ok,false);
 assert.equal((await terminal.terminateIfInvalid(scheduler,env,{...q(),expectedWorldVersion:q().expectedWorldVersion-1},activeId)).ok,false);
 assert.equal((await terminal.terminateIfInvalid(scheduler,env,q(),activeId)).ok,false);
 assert.equal(readClaim().active,1);
 const check=kind=>{
  const c=readClaim();assert.equal(c.active,0);assert.equal(c.terminal_kind,kind);assert.equal(c.end_receipt,null);
  assert.equal(c.start_receipt,original.start_receipt);assert.equal(c.start_scene_revision,original.start_scene_revision);assert.equal(c.cid,original.cid);assert.equal(c.generation,original.generation);assert.deepEqual(head(),sameHead);
 };
 // Branch actual synthetic fixture state only, to independently test each
 // counterexample against the same real previously acquired claim.
 sql.exec('SAVEPOINT generation_branch');
 const row=sql.prepare("SELECT revision,body FROM society_entities WHERE kind='npcs' AND entity_id='5'").get();
 await run("UPDATE society_entities SET revision=?,body=? WHERE kind='npcs' AND entity_id='5'",q().expectedWorldVersion,JSON.stringify({...JSON.parse(row.body),generation:generation+1}));
 assert.equal(await readLegacyNpcRegistryIdentity(db,{epochId,epochAt,index},legacyNpcRegistryAuthority),null);
 const concurrent=await Promise.all([terminal.terminateIfInvalid(scheduler,env,q(),activeId),terminal.terminateIfInvalid(scheduler,env,q(),activeId)]);
 assert.equal(concurrent.every(v=>v.ok&&v.kind==='source-continuity-lost'&&v.returned===false),true);assert.equal(concurrent.reduce((n,v)=>n+v.writes,0),1);check('source-continuity-lost');
 assert.equal((await duty.claim(scheduler,env,q(),'invalid-successor')).ok,false);sql.exec('ROLLBACK TO generation_branch; RELEASE generation_branch');
 assert.deepEqual(readClaim(),original);
 sql.exec('SAVEPOINT shift_branch');
 const nextVersion=q().expectedWorldVersion+1,after=original.shift_end;
 await run("INSERT INTO society_receipts VALUES('',?,'tick',0,?,?)",'fixture-expired-world-tick',nextVersion,after);
 await run('INSERT OR REPLACE INTO society_world VALUES(1,?,?)',nextVersion,worldBody(after));
 assert.equal((await terminal.terminateIfInvalid(scheduler,env,before,activeId)).ok,false);
 const expired=await terminal.terminateIfInvalid(scheduler,env,q(),activeId);
 assert.ok(expired.ok,JSON.stringify(expired));assert.equal(expired.kind,'shift-ended');check('shift-ended');
 assert.equal((await terminal.terminateIfInvalid(scheduler,env,q(),activeId)).writes,0);
 assert.equal((await duty.claim(scheduler,env,q(),'not-actually-new-shift')).ok,false);
 sql.exec('ROLLBACK TO shift_branch; RELEASE shift_branch');
 assert.deepEqual(readClaim(),original);
 // Now actually advance the isolated world, terminate the old claim, then
 // use the original role's lawful indoor egress and original off-duty owner.
 // No claim timeout is treated as a return or as a new attendance.
 await jumpFixtureClock(original.shift_end+1000);
 const realExpired=await terminal.terminateIfInvalid(scheduler,env,q(),activeId);assert.ok(realExpired.ok&&realExpired.kind==='shift-ended',JSON.stringify(realExpired));check('shift-ended');
 assert.equal((await duty.offDuty(scheduler,env,q())).ok,false,'at old station not actual departure');
 await sleep(150);await ok('release',undefined,false);
 for(let i=0;i<5;i++){
  const dep=await move('walk','exit');
  if(Math.hypot(dep.position[0]-plan.station[0],dep.position[1]-plan.station[1])>=16)break;
 }
 await persistTime();await sleep(150);await ok('hold',undefined,false);
 const offDuty=await duty.offDuty(scheduler,env,q());assert.ok(offDuty.ok&&offDuty.offDutyConfirmed,JSON.stringify(offDuty));
 assert.equal((await readFormalPopMember(db,{epochId,epochAt,ordinal},formalPopDurableAuthority)).current.attendance.duty,'off-duty');
 await indoorWalk('exit');
 // Locate the next genuine scheduled window in original roster. The fixture
 // clock jumps ahead as explicit native synthetic tick (not real runtime).
 let nextShift=null;
 for(let n=q().worldMs+60000;n<q().worldMs+86400000;n+=60000){const p=routinePhase(identity('civic-'+index),n);if(p.index===1&&p.remainingMs>300000){nextShift=n;break}}
 assert.ok(nextShift);await jumpFixtureClock(nextShift);
 assert.equal((await duty.claim(scheduler,env,q(),'no-new-actual-attendance')).ok,false);
 await indoorWalk(siteId);await persistTime();await sleep(150);await ok('lease',siteId,false);
 const nextAttendance=await duty.attendance(scheduler,env,q());assert.ok(nextAttendance.ok&&nextAttendance.attendanceConfirmed,JSON.stringify(nextAttendance));
 await sleep(150);await ok('release',undefined,false);await sleep(150);await ok('lease',siteId,false);
 const nextClaim=await duty.claim(scheduler,env,q(),'actual-fixed-patrol-next-shift');assert.ok(nextClaim.ok,JSON.stringify(nextClaim));
 assert.equal(readClaim().terminal_kind,'shift-ended');assert.equal(readClaim().end_receipt,null);
 activeId='actual-fixed-patrol-next-shift';original=readClaim();sameHead=head();assert.ok(original.shift_start>plan.shiftStart);
 // Real durable employment owner leaves actual synthetic assignment. No
 // locally invented authority field or receipt, and no formal DB.
 const prior=await readFormalPopMember(db,{epochId,epochAt,ordinal},formalPopDurableAuthority);
 const leaveEvent={epochId,epochAt,ordinal,populationReference:prior.populationReference,cid,generation,expectedRevision:prior.overlayRevision,worldVersion:q().expectedWorldVersion,worldMs:q().worldMs,type:'leave',data:{assignmentId:plan.assignmentId},requestId:'fixture-fixed-authority-leave',proofId:'fixture-fixed-real-leave-proof'};
 const leaveProof=await formalPopEventProofDescriptor(leaveEvent,formalPopDurableAuthority);assert.ok(leaveProof);
 await run('INSERT INTO society_pop_authority_proofs(epoch_id,epoch_at,proof_id,kind,ordinal,cid,generation,expected_revision,world_version,payload_hash,authority_domain) VALUES(?,?,?,?,?,?,?,?,?,?,?)',leaveProof.epochId,leaveProof.epochAt,leaveProof.proofId,leaveProof.kind,leaveProof.ordinal,leaveProof.cid,leaveProof.generation,leaveProof.expectedRevision,leaveProof.worldVersion,leaveProof.payloadHash,leaveProof.authorityDomain);
 const left=await appendFormalPopEvent(db,leaveEvent,formalPopDurableAuthority);assert.ok(left.ok,JSON.stringify(left));
 const withdrawn=await terminal.terminateIfInvalid(scheduler,env,q(),activeId);assert.ok(withdrawn.ok,JSON.stringify(withdrawn));assert.equal(withdrawn.kind,'appointment-revoked');check('appointment-revoked');
 assert.equal((await duty.claim(scheduler,env,q(),'revoked-must-not-reclaim')).ok,false);
 assert.equal(sql.prepare("SELECT count(*) n FROM isolated_fixed_legacy_patrol_v1 WHERE active=1").get().n,0);
 assert.equal(sql.prepare("SELECT count(*) n FROM isolated_fixed_legacy_patrol_v1 WHERE active=0 AND end_receipt IS NOT NULL").get().n,1);
 assert.equal(sql.prepare("SELECT count(*) n FROM world63_formal_motion_heads").get().n,1);
 assert.equal(sql.prepare("SELECT json_extract(body,'$.funds') n FROM society_entities WHERE kind='npcs' AND entity_id='5'").get().n,123);
 assert.equal(sql.prepare("SELECT deposit n FROM bank_accounts WHERE user_id='fixture-operator'").get().n,999);
});
