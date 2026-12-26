// A complete existing university course. No alternative payroll, lessons,
// exam rules, appointments, duty registrations or identity imports.
import assert from 'node:assert/strict';
import test from 'node:test';
import {academicFixture} from './xl32-g08-academic-fixture.mjs';
import {initializeAcademicService,academicOperator} from '../development/society/world63-academic-service-bootstrap.mjs';
import {createAcademicService} from '../development/society/world63-academic-service-owner.mjs';
import {academicScope} from '../development/society/world63-academic-service-plan.mjs';
import {readUniversityEvidence,universitySlot} from '../development/society/world63-academic-service-university-evidence.mjs';

const good=v=>{assert.equal(v?.ok,true,JSON.stringify(v));return v};
const scope=academicScope;
const review='qualification-review';
test('university internship and graduation must trace the original physical lesson after settlement',async t=>{
 const f=academicFixture(t),owner=()=>createAcademicService(f.db);
 const one=q=>f.sql.prepare(q).get();
 good(await initializeAcademicService(f.db,academicOperator));
 const student=one('SELECT local_id id,cid,generation,proof_id enrollmentProof FROM pop_pilot_academic_student');
 const permit=(h,target)=>({...h,...target,...student,approved:true,synthetic:true,formal:false,
  expiresAt:h.worldMs+60000,receipt:'registrar-review',revision:1});
 const read=(extra={})=>readUniversityEvidence({db:f.db,scope,readPermit:permit,purpose:review,...extra});
 assert.equal(await read(),null);
 let r=good(await owner().view()),steps=0;
 while(r.next&&steps++<280){
  let next=r.next;
  if(next.question){
   next=r.choices.find(x=>['逐渐分开','98%','保留并解释'].includes(x.label));
   assert.ok(next,JSON.stringify(r.choices));
  }
  const q=f.cmd(next);
  if(q.action==='archive')assert.equal(await read(),null);
  good(await owner().act(q));
  if(q.action==='verify-practice'||q.action==='archive')f.open();
  r=good(await owner().view());
 }
 assert.equal(r.completed,true);assert.equal(r.student.graduated,true);
 const snapshot=()=>one(`SELECT h.world_version,h.scene_rev,h.world_ms,h.motion_ms,c.revision,e.revision AS money,s.seq,
  (SELECT count(*) FROM pop_pilot_duty_receipt) AS receipts,(SELECT count(*) FROM pop_pilot_academic_log) actions
  FROM pop_pilot_academic_course c,pop_pilot_academic_student s,pop_pilot_economy_head e,pop_pilot_duty_head h`);
 const before=snapshot(),z=await read();
 assert.ok(z);assert.equal(z.slot,universitySlot);assert.equal(z.purpose,review);
 assert.equal(z.qualification.education,20);assert.equal(z.qualification.score,84);
 assert.equal(z.qualification.requiredAfter,r.student.eligibility.requiredAfter);
 assert.equal(z.qualification.specialtyCredit,r.student.eligibility.specialtyCredit);
 assert.equal(z.scene.intervals.length,6);assert.equal(z.scene.learner.doors,3);
 assert.equal(z.scene.campus.doors,6);assert.equal(z.scene.workshop.doors,7);
 assert.equal(z.scene.admission.roleKey,'base:3');assert.equal(z.scene.registry.roleKey,'base:3');
 assert.equal(z.scene.rollCall.roleKey,'extra:assistant-teacher');assert.equal(z.scene.supervisor.roleKey,'base:2');
 assert.equal(z.practice.supervisorDuty,z.scene.supervisor.duty);assert.equal(z.practice.passed,true);
 assert.equal(z.grantsJob||z.grantsExperience||z.grantsLicense||z.formal||z.payable,false);
 assert.equal(z.paid,0);assert.equal(Object.isFrozen(z.qualification),true);
 assert.equal(/"answer"|"question"|homePlotId|certificates|enrollmentProof|salary/.test(JSON.stringify(z)),false);
 f.open();assert.deepEqual(await read(),z);
 assert.deepEqual((await read({purpose:'internship-review'})).practice,z.practice);
 assert.deepEqual((await read({purpose:'school-record'})).course,z.course);
 for(const change of [{id:'other'},{cid:'other'},{generation:9},{approved:false},{synthetic:false},{formal:true},
  {worldVersion:0},{economyRevision:0},{enrollmentProof:'other'},{purpose:'issue-certificate'},{expiresAt:0}]){
  assert.equal(await read({readPermit:(h,g)=>({...permit(h,g),...change})}),null);
 }
 for(const pilotId of ['trial-research-city1','trial-library-city1','trial-campus-duty-research-51','synthetic-national-learning-v2'])
  assert.equal(await read({scope:{...scope,pilotId}}),null);
 let calls=0;
 assert.equal(await read({readPermit:(h,g)=>({...permit(h,g),approved:++calls===1})}),null);
 assert.equal(calls,2);
 // Simulate partial reads without relaxing the D1 no-rewrite triggers.
 for(const fragment of ['i.request_id span','d.request_id duty,k.request_id checked,p.request_id post','l.actor_id actor']){
  let interrupted=0;
  const db={prepare:q=>({bind:(...args)=>{
   const wrapped=f.db.prepare(q).bind(...args);
   return q.includes(fragment)?{all:async()=>{
    const result=await wrapped.all();result.results.pop();interrupted++;return result;
   }}:wrapped;
  }})};
  assert.equal(await read({db}),null);assert.equal(interrupted,1);
 }
 assert.deepEqual(snapshot(),before);
 f.sql.exec('SAVEPOINT extra;CREATE TABLE unrelated_private_data(id INTEGER)');
 try{assert.equal(await read(),null)}finally{f.sql.exec('ROLLBACK TO extra;RELEASE extra')}
 assert.deepEqual(snapshot(),before);
 const library=process.env.XILE_G08_LIBRARY_MODULE;
 if(library){
  const {libraryQualified}=await import(library);
  const profile={age:25,experience:2,education:z.qualification.education,synthetic:true,formal:false,certificates:[]};
  for(const role of ['teacher','staff']){
   assert.equal(libraryQualified(profile,role),false);
   assert.equal(libraryQualified(z,role),false);
  }
  assert.equal(libraryQualified({...profile,certificates:['pilot-teacher']},'teacher'),true);
 }
 console.log(JSON.stringify({steps,doors:z.scene.workshop.doors,intervals:z.scene.intervals.length,
  grade:z.qualification.score,education:z.qualification.education,practice:z.practice.passed,
  grantsJob:z.grantsJob,grantsLicense:z.grantsLicense,libraryChecked:!!library,reviewChanges:0}));
});
