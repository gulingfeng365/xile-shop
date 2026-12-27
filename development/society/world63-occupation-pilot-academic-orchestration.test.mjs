import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {academicStudentCandidate,bootstrapApprovedAcademicStudent,protectedAcademicEnrollmentBootstrap,createProtectedAcademicAdapter} from './world63-occupation-pilot-academic-orchestration.mjs';
import {createPilotSceneOwner} from './world63-occupation-pilot-scene.mjs';
import {approvedPilotIdentityBootstrap,registerApprovedPilotLocalProof,activatePilotLocalIdentity,readPilotLocalIdentity} from './world63-occupation-pilot-identity-d1.mjs';
import {readLocalResidentEvidence} from './world63-occupation-local-identity.mjs';
import {initializeD1OccupationPilot,createD1OccupationEconomy} from './world63-occupation-economy-d1.mjs';
import {occupationEconomyScope as ecoScope,occupationCurrency as currency} from './world63-occupation-economy-contract.mjs';
import {occupationCapacityPlan,populationGroup} from './world63-occupation-roster.mjs';
const city=2,districtId='YD-XL-03-D04',localId='local-8350-10885-0',pilotId='trial-city2',epoch='synthetic.pop.city2.v1',scope={pilotId,epoch,mode:'isolated-nonplayer-v1'},employerId='pilot:city2:university',roleKey='base:0',worldMs=Date.UTC(2026,11,25,1),plan=occupationCapacityPlan();
function D1(sqlite,hooks){
 const stmt=(sql,args=[])=>{
  const params=/\?\d+/.test(sql)?[Object.fromEntries(args.map((v,i)=>[String(i+1),v]))]:args;
  const run=()=>({success:true,meta:{changes:sqlite.prepare(sql).run(...params).changes}});
  const all=()=>({success:true,results:sqlite.prepare(sql).all(...params)});
  const apply=()=>/^\s*(SELECT|WITH)\b/i.test(sql)||/\bRETURNING\b/i.test(sql)?all():run();
  return {bind:(...v)=>stmt(sql,v),first:async()=>{hooks.beforeFirst?.(sql);return sqlite.prepare(sql).get(...params)??null},all:async()=>all(),run:async()=>run(),apply};
 };
 return {prepare:sql=>stmt(sql),batch:async statements=>{sqlite.exec('BEGIN IMMEDIATE');try{const out=statements.map(s=>s.apply());sqlite.exec('COMMIT');return out}catch(e){sqlite.exec('ROLLBACK');throw e}}};
}
async function fixture(t,{early=false,shiftHours=8}={}){
 const sqlite=new DatabaseSync(':memory:'),hooks={},db=D1(sqlite,hooks);t.after(()=>sqlite.close());sqlite.exec('PRAGMA foreign_keys=ON; CREATE TABLE pop_pilot_meta(pilot_id TEXT PRIMARY KEY,epoch TEXT NOT NULL,mode TEXT NOT NULL);');
 sqlite.prepare('INSERT INTO pop_pilot_meta VALUES(?,?,?)').run(pilotId,epoch,scope.mode);
 for(const file of ['world63-occupation-pilot-identity-d1.sql','world63-occupation-economy-pilot.sql','world63-occupation-duty-d1.sql','world63-occupation-pilot-scene.sql','world63-occupation-pilot-academic.sql'])sqlite.exec(readFileSync(new URL('./'+file,import.meta.url),'utf8'));
 sqlite.prepare('INSERT INTO pop_pilot_duty_head VALUES(?,?,?,?,?,?)').run(epoch,'private-pop-duty-d1-v1',1,1,early?Date.UTC(2026,11,24,23,30):worldMs,0);
 const home=readLocalResidentEvidence({city,localId});assert.ok(home.ok,home.code);
 const p={source:'synthetic-independent-civil-register',localId,proofId:'pilot.proof.1',proofRevision:1,actorIndex:4000,generation:2,city,districtId,homePlotId:home.home.plotId,originDistrictId:null,age:31,education:16,experience:5,minWage:12,certificates:['教师资格'],preferences:['education'],employmentStatus:'unemployed'};
 p.preferences=[0,0,0,0,0,10,0,0,0,0,0,0];const proof=await registerApprovedPilotLocalProof(db,scope,p,approvedPilotIdentityBootstrap);assert.ok(proof.ok,JSON.stringify(proof));
 const enrolled=await activatePilotLocalIdentity(db,{...scope,localId,proofId:p.proofId,proofRevision:1,expectedRevision:0,requestId:'activate-scene-person'});assert.ok(enrolled.ok,JSON.stringify(enrolled));
 const who=await readPilotLocalIdentity(db,{...scope,localId});assert.ok(who.ok);
 const base=populationGroup(plan,city,districtId);assert.ok(base);
 const g=populationGroup(plan,city,districtId,{minor:0,retired:0,unemployed:2,otherInactive:0,unclassified:base.counts.unclassified-2});
 g.pinned={...g.counts,unemployed:0};
 const opts={requestedScope:ecoScope,pilotId,epoch,plan,serverPrincipal:'test-pilot-authority'},proofs=new Map(),tag={scope:ecoScope,formal:false};
 const wallet='pilot-wallet:'+localId,worksite={city,sector:5,plotId:'district-2-5',floor:1};
 const seed={...tag,epoch,groups:[g],employers:[{...tag,id:employerId,city,districtId,sector:5,revision:1,capacity:1,open:true,hiring:true,institution:'public',existing:true,worksite,desk:{source:'mapped-default-service-point',room:worksite.plotId+':1',position:[420,250]},shifts:[{startMinute:480,durationMinutes:shiftHours*60}],shiftMs:shiftHours*3600000,funding:{kind:'appropriation',sourceRef:'test-university-appropriation',amount:150,isolated:true,approved:true},roles:[{key:roleKey,capacity:1,verifiedIncumbents:0,wagePerShift:12,currency}]}],wallets:[{...tag,id:wallet,balance:0}],members:[{...tag,localId,cid:who.cid,generation:who.generation,identityRevision:who.revision,wallet}]};
 const initialized=await initializeD1OccupationPilot(db,{...opts,seed});assert.ok(initialized.ok,initialized.reason);
 const economy=createD1OccupationEconomy(db,{...opts,readAuthority:async k=>proofs.get(k)});
 const intent={principal:opts.serverPrincipal,city,districtId,expectedGroupRevision:0,from:'unemployed',to:'employed:5',count:1,source:null,target:{employerId,roleKey,expectedRevision:1},
 named:{localId,cid:who.cid,generation:who.generation,expectedIdentityRevision:who.revision,assignmentId:'assign:1'}};
 proofs.set('permit:hire',{id:'permit:hire',scope:ecoScope,epoch,kind:'transition',approved:true,intent,eligibilityVerified:true,qualificationVerified:true,assignmentAuthorized:true,materializedInSource:0});
 const hired=await economy.applyTransition({...intent,authorityId:'permit:hire',requestId:'action:hire'});assert.ok(hired.ok,hired.reason);
 const assignment=await economy.readAssignmentForSubject({localId,cid:who.cid,generation:who.generation,identityRevision:who.revision});
 assert.ok(assignment,JSON.stringify(assignment));assert.equal(assignment.site.plotId,'district-2-5');
 const a=createPilotSceneOwner(db,scope);return {a,db,sqlite,hooks,who,economy,home};
}
const n=(f,table)=>f.sqlite.prepare('SELECT count(*) n FROM '+table).get().n;

const capNames=['prepare-class','advance-teacher','start-student','advance-student','perform-lesson'];
const request=(name,selection=localId)=>({selection,requestId:'academic_protected_'+name.replace(/:/g,'_')});
const enabledNames=view=>capNames.filter(n=>view.capabilities[n]);
const allOff=view=>assert.deepEqual(enabledNames(view),[]);
const approval={approved:true,mode:scope.mode,pilotId,epoch,teacherLocalId:localId,studentLocalId:academicStudentCandidate.localId,proofId:'approved-student:trial'};

test('academic disabled by default: proof bootstrap is separate, protected scope and genuine selector required',async t=>{
 const f=await fixture(t),off=createProtectedAcademicAdapter(),on=createProtectedAcademicAdapter({enabled:true});
 assert.equal((await off.readView(f.db,scope,localId)).code,'academic-not-enabled');
 allOff(await off.readView(f.db,scope,localId));
 assert.equal((await off.actions['start-student'](f.db,scope,request('disabled'))).code,'academic-action-not-authorized');
 assert.equal((await bootstrapApprovedAcademicStudent(f.db,scope,approval,null)).ok,false);
 assert.equal((await bootstrapApprovedAcademicStudent(f.db,scope,{...approval,studentLocalId:localId},protectedAcademicEnrollmentBootstrap)).ok,false);
 assert.equal((await bootstrapApprovedAcademicStudent(f.db,scope,{...approval,approved:false},protectedAcademicEnrollmentBootstrap)).ok,false);
 assert.equal(n(f,'pop_pilot_academic_student'),0);
 allOff(await on.readView(f.db,{...scope,epoch:'synthetic.other'},localId));
 allOff(await on.readView(f.db,scope,academicStudentCandidate.localId));
 assert.equal((await on.actions['start-student'](f.db,scope,{...request('inject'),x:420,y:250})).ok,false);
 assert.equal(n(f,'pop_pilot_academic_actions'),0);
 f.sqlite.exec('CREATE TABLE Users(id TEXT)');
 assert.equal((await bootstrapApprovedAcademicStudent(f.db,scope,approval,protectedAcademicEnrollmentBootstrap)).ok,false);
 allOff(await on.readView(f.db,scope,localId));
});
test('protected actions and capabilities follow actual durable teacher and student movements; class elapsed is not completed',async t=>{
 const f=await fixture(t,{early:true,shiftHours:4}),on=createProtectedAcademicAdapter({enabled:true});
 let v=(await f.a.startCommute(request('teacher_home'))).scene;
 for(let i=0;i<100&&v.phase!=='arrived';i++){const r=await f.a.advanceCommute(request('teacher_walk_'+i));assert.ok(r.ok,r.code);v=r.scene;}
 assert.equal(v.phase,'arrived');
 for(let i=0;i<10&&v.worldMs<Date.UTC(2026,11,25,0);i++){const r=await f.a.waitForShift(request('teacher_wait_'+i));assert.ok(r.ok,r.code);v=r.scene;}
 assert.equal(v.worldMs,Date.UTC(2026,11,25,0));assert.ok((await f.a.checkIn(request('teacher_check'))).ok);
 // Test setup only: advance private isolated observation clock to 11:00,
 // no attendance/pay/work evidence synthesized for elapsed time.
 f.sqlite.prepare('UPDATE pop_pilot_duty_head SET world_ms=?,motion_ms=motion_ms+10800000,world_version=world_version+1,scene_rev=scene_rev+1').run(Date.UTC(2026,11,25,3));
 allOff(await on.readView(f.db,scope,localId));
 assert.equal((await bootstrapApprovedAcademicStudent(f.db,scope,approval,protectedAcademicEnrollmentBootstrap)).ok,true);
 assert.equal((await bootstrapApprovedAcademicStudent(f.db,scope,approval,protectedAcademicEnrollmentBootstrap)).replayed,true);
 const initial=await on.readView(f.db,scope,localId);assert.ok(initial.ok,initial.code);assert.deepEqual(enabledNames(initial),['prepare-class','start-student']);
 assert.equal((await on.actions['perform-lesson'](f.db,scope,request('too_early'))).ok,false);
 // Student-first preserves teacher desk presence while the independently
 // enrolled student travels. No teacher service receipt exists yet.
 let q=await on.actions['start-student'](f.db,scope,request('student_start'));assert.ok(q.ok,q.code);assert.deepEqual(enabledNames(q.academic),['prepare-class','advance-student']);
 for(let i=0;i<100&&q.academic.student.phase!=='arrived';i++){q=await on.actions['advance-student'](f.db,scope,request('student_walk_'+i));assert.ok(q.ok,q.code);}
 assert.equal(q.academic.student.phase,'arrived');assert.deepEqual(enabledNames(q.academic),['prepare-class']);assert.equal(n(f,'pop_pilot_duty_receipt'),1);
 const prepReq=request('prepare');q=await on.actions['prepare-class'](f.db,scope,prepReq);assert.ok(q.ok,q.code);assert.deepEqual(enabledNames(q.academic),['advance-teacher']);
 const replay=await on.actions['prepare-class'](f.db,scope,prepReq);assert.ok(replay.ok);assert.equal(replay.replayed,true);
 for(let i=0;i<40&&q.academic.teacher.phase!=='classroom-ready';i++){q=await on.actions['advance-teacher'](f.db,scope,request('teacher_stairs_'+i));assert.ok(q.ok,q.code);}
 assert.equal(q.academic.teacher.phase,'classroom-ready');assert.deepEqual(enabledNames(q.academic),['perform-lesson']);
 const lessonReq=request('lesson');q=await on.actions['perform-lesson'](f.db,scope,lessonReq);assert.ok(q.ok,q.code);allOff(q.academic);assert.equal(q.academic.lesson.phase,'active');
 assert.equal(q.academic.lesson.completed,false);assert.equal(q.academic.lesson.endsAt-q.academic.lesson.startedAt,3600000);assert.equal(q.payable,false);
 const retry=await on.actions['perform-lesson'](f.db,scope,lessonReq);assert.equal(retry.replayed,true);assert.equal(retry.academic.lesson.phase,'active');
 assert.equal((await on.actions['perform-lesson'](f.db,scope,request('duplicate'))).ok,false);
 assert.equal(n(f,'pop_pilot_academic_lessons'),1);assert.equal((await f.economy.readTrial()).wagesPaid,0);
 // Direct isolated fixture clock moves are read tests, no work or pay.
 const shiftEnd=Date.UTC(2026,11,25,4);assert.ok(q.academic.lesson.startedAt<shiftEnd&&q.academic.lesson.endsAt>shiftEnd);
 f.sqlite.prepare('UPDATE pop_pilot_duty_head SET world_ms=?,motion_ms=motion_ms+3600000,world_version=world_version+1,scene_rev=scene_rev+1').run(shiftEnd);
 const before=f.sqlite.prepare('SELECT total_changes() n').get().n;
 const closed=await on.readView(f.db,scope,localId);assert.ok(closed.ok,closed.code);
 assert.equal(closed.historicalOnly,true);assert.equal(closed.currentDuty,false);assert.equal(closed.lesson.phase,'active');
 assert.equal(closed.lesson.completed,false);assert.equal(closed.payable,false);allOff(closed);
 assert.equal(f.sqlite.prepare('SELECT total_changes() n').get().n,before);
 assert.equal((await on.actions['perform-lesson'](f.db,scope,request('after_close'))).ok,false);
 assert.equal(f.sqlite.prepare('SELECT total_changes() n').get().n,before);
 f.sqlite.prepare('UPDATE pop_pilot_duty_head SET world_ms=?,motion_ms=motion_ms+3600000,world_version=world_version+1,scene_rev=scene_rev+1').run(q.academic.lesson.endsAt);
 const elapsed=await on.readView(f.db,scope,localId);assert.ok(elapsed.ok,elapsed.code);assert.equal(elapsed.lesson.phase,'elapsed-unclosed');assert.equal(elapsed.lesson.completed,false);assert.equal(elapsed.historicalOnly,true);assert.equal(elapsed.currentDuty,false);allOff(elapsed);
 // Missing/mismatched service evidence must remove the read-only DTO.
 f.sqlite.exec("UPDATE pop_pilot_duty_receipt SET proof_key='attendee-not-teacher' WHERE kind='service'");
 assert.equal((await on.readView(f.db,scope,localId)).ok,false);
 f.sqlite.exec("UPDATE pop_pilot_duty_receipt SET proof_key='teacher:academic_protected_lesson' WHERE kind='service'");
 assert.equal((await on.readView(f.db,scope,localId)).ok,true);
 f.sqlite.exec("UPDATE pop_pilot_scene_state SET body=json_set(body,'$.position[0]',421)");assert.equal((await on.readView(f.db,scope,localId)).ok,false);
 assert.equal((await f.economy.readTrial()).wagesPaid,0);
});
