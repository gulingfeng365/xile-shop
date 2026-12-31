import test from 'node:test';
import assert from 'node:assert/strict';
import {initializeAcademicService,academicOperator} from './world63-academic-service-bootstrap.mjs';
import {createAcademicService} from './world63-academic-service-owner.mjs';
import {academicFixture} from '../../tools/xl32-g08-academic-fixture.mjs';
import {planAcademicUnit,faculty,academicScope} from './world63-academic-service-plan.mjs';
import {protectedAcademicService,academicServicePath,academicPageEnabled} from './world63-academic-service-gateway.mjs';
const good=x=>{assert.equal(x?.ok,true,JSON.stringify(x));return x};
test('six education levels use bounded, budgeted positions without automatic admission or hiring',()=>{
 const base={population:50461,pupilDemand:8121,eligibleLearners:250,studentSeats:50,trainingSeats:4,
  staffStations:10,districtVacancies:4,shiftBudget:100,approvedRoles:[]};
 for(const kind of ['kindergarten','primary','secondary','university','vocational','research']){
  const draft=planAcademicUnit({...base,kind});
  assert.equal(draft.plannedSeats,0);assert.equal(draft.registered,0);assert.equal(draft.paid,0);
  const spec={...base,kind,approvedRoles:draft.posts.map(q=>q.key)},ready=planAcademicUnit(spec);
  assert.ok(ready.plannedSeats>0&&ready.plannedSeats<=50);
  assert.equal(planAcademicUnit({...spec,shiftBudget:1}).plannedSeats,0);
  assert.equal(planAcademicUnit({...spec,studentSeats:0}).plannedSeats,0);
  assert.equal(planAcademicUnit({...spec,districtVacancies:0}).plannedSeats,0);
  assert.equal(planAcademicUnit({...spec,trainingSeats:0}).internshipCapacity,0);
 }
});
test('faculty shifts, full lesson, homework, campus, training, defense and wage settlement',async t=>{
 const f=academicFixture(t),owner=()=>createAcademicService(f.db);
 f.sql.exec('CREATE TABLE _cf_KV(key TEXT PRIMARY KEY,value BLOB) WITHOUT ROWID');
 const init=good(await initializeAcademicService(f.db,academicOperator));
 const sql=q=>f.sql.prepare(q).get();
 assert.equal(init.hired,0);assert.equal(init.admitted,0);
 assert.equal((await initializeAcademicService(f.db,academicOperator)).ok,false);
 const snapshot=()=>sql(`SELECT h.world_version,c.revision,e.revision AS money,s.seq,
  (SELECT count(*) FROM pop_pilot_duty_receipt) AS receipts
  FROM pop_pilot_academic_course c,pop_pilot_academic_student s,pop_pilot_economy_head e,pop_pilot_duty_head h`);
 async function denied(q,change,reason){
  f.sql.exec('SAVEPOINT fault;'+change);
  try{
   const before=snapshot(),r=await owner().view();
   if(reason)assert.equal(r.blocked,reason,JSON.stringify({reason:r.reason,next:r.next}));
   assert.equal((await owner().act(q)).ok,false);assert.deepEqual(snapshot(),before);
  }finally{f.sql.exec('ROLLBACK TO fault; RELEASE fault')}
 }
 let r=good(await owner().view()),i=0;const counts={},tested=new Set(),route=[];
 assert.equal((await owner().act({...f.cmd(r.next),score:100})).ok,false);
 assert.equal((await owner().act(f.cmd({...r.next,selection:faculty[3].localId}))).ok,false);
 while(r.next&&i++<280){
  let next=r.next;
  if(next.question){
   // Fail each exercise once. Native school grading sets the retry delay.
   const mistake=!tested.has(next.question);tested.add(next.question);
   const choice=r.choices.find(x=>['逐渐分开','98%','保留并解释'].includes(x.label)!==mistake);
   assert.ok(choice,JSON.stringify(r.choices));next=choice;
  }
  const q=f.cmd(next),op=q.action;
  counts[op]=(counts[op]??0)+1;
  if(process.env.XL32_TEST_SQL)console.log(i,next.role,op,new Date(r.worldMs+28800000).toISOString().slice(11,19),r.phase);
  if(op==='enroll'){
   await denied(q,'UPDATE pop_pilot_academic_course SET seats=0','resource-unavailable');
   await denied(q,"DELETE FROM pop_pilot_duty_receipt WHERE kind='checkin' AND role_key='base:2'",'staff-unavailable');
   await denied({...q,selection:faculty[1].localId},'');
  }
  if(op==='advance-work'&&counts[op]===1)
   await denied(f.cmd({action:'attendance',selection:faculty[2].localId}),'');
  if(r.phase==='homework')await denied(q,'UPDATE pop_pilot_academic_course SET notebooks=0','resource-unavailable');
  if(op==='internship'){
   await denied(q,'UPDATE pop_pilot_academic_course SET placements=0','resource-unavailable');
   await denied(q,"UPDATE pop_pilot_academic_student SET state=json_set(state,'$.position[0]',99)");
  }
  if(op==='archive'){
   await denied(q,`CREATE TRIGGER fail_audit BEFORE INSERT ON pop_pilot_duty_receipt
    WHEN NEW.reference_key LIKE 'study:archive:%' BEGIN SELECT RAISE(ABORT,'test forced rollback'); END`);
   await denied(q,"UPDATE pop_pilot_academic_course SET body=json_set(body,'$.person.students.self.diplomas[0].score',100)");
  }
  if(op==='settle-wage'&&counts[op]===1){
   await denied(q,`DROP TRIGGER pop_pilot_academic_frame_retain;
    DELETE FROM pop_pilot_academic_frame WHERE rowid=(SELECT min(rowid) FROM pop_pilot_academic_frame WHERE role_key='base:3')`);
  }
  if(op==='archive'||op==='settle-wage'&&counts[op]===1){
   const other=f.cmd(next),results=await Promise.all([owner().act(q),owner().act(other)]);
   assert.equal(results.filter(x=>x.ok).length,1,JSON.stringify(results));
   if(results[1].ok)q.requestId=other.requestId;
  }else{
   const saved=good(await owner().act(q));assert.equal(saved.replayed,false);
  }
  if(i===1||i===42||op==='enroll'||op==='attendance'||op==='internship'||op==='archive'||op==='settle-wage'||
    op==='walk-campus'&&counts[op]===6||op==='hold-shift'&&counts[op]===1||op==='student-start'||op==='lesson-start'){
   f.open();assert.equal(good(await owner().act(q)).replayed,true);
   assert.equal((await owner().act({...q,action:'exam'})).ok,false);
  }
  r=good(await owner().view());
  if(['student-start','student-step','walk-campus','walk-workshop'].includes(op)){
   const {room,doors,walkedMetres}=r.student;
   if(route.length)assert.ok(walkedMetres>=route.at(-1).walkedMetres,'student distance must not decrease');
   if(room!==route.at(-1)?.room)route.push({room,doors,walkedMetres});
   else route.at(-1).walkedMetres=walkedMetres;
  }
  if(op==='mark'&&counts.mark===1)assert.equal(r.phase,'revise');
  if(op.startsWith('defense-')&&counts.exam===1){
   assert.equal(r.next?.action,'advance-work');
   assert.equal(r.student.graduated,false);
   assert.equal((await owner().act(f.cmd({action:'exam',selection:q.selection}))).ok,false);
  }
 }
 assert.equal(r.completed,true,JSON.stringify({stage:r.phase,blocked:r.blocked,next:r.next}));
 assert.equal(r.lesson.end-r.lesson.start,3600000);assert.equal(r.lesson.attended,true);
 assert.equal(r.student.doors,7);assert.equal(r.student.graduated,true);
 assert.equal(r.student.attempts,2);assert.equal(r.student.homework,100);assert.equal(r.student.score,84);
 // The R488 path is 795.74 m and the current street route is 785.74 m.
 // Require the same physical classrooms and all seven door transitions on either map.
 assert.deepEqual(route.map(p=>[p.room,p.doors]),[
  ['road-907218029:1',0],['street',1],['district-2-5:1',2],['district-2-5:2',3],
  ['street',5],['road-907301348:1',6],['road-907301348:2',7]
 ]);
 assert.ok([79574,78574].includes(Math.round(r.student.walkedMetres*100)),JSON.stringify(route));
 assert.equal(r.student.room,'road-907301348:2');assert.deepEqual(r.student.position,[420,250]);
 assert.equal(counts.exam,2);assert.equal(counts['repeat-practice'],1);
 assert.deepEqual(r.resources,{seats:0,notebooks:0,placements:0});
 assert.equal(sql("SELECT count(*) n FROM pop_pilot_academic_log WHERE op='archive'").n,1);
 assert.equal(sql("SELECT count(DISTINCT cid) n FROM pop_pilot_duty_receipt WHERE kind='service'").n,4);
 assert.equal(r.student.eligibility.grantsJob,false);assert.equal(r.student.eligibility.grantsLicense,false);
 assert.equal(r.student.eligibility.education,20);assert.equal(r.student.eligibility.requiredAfter,0);
 assert.equal(r.staffing.assigned,faculty.length);assert.equal(r.settled,4);
 assert.equal(r.paidWages,58);
 const e=JSON.parse(sql('SELECT body FROM pop_pilot_economy_head').body);
 assert.equal(e.employers[0].balance,42);assert.equal(e.wallets.reduce((s,w)=>s+w.balance,0),58);
 assert.equal(e.group.population,50461);
 assert.equal(e.group.counts.otherInactive,1);assert.equal(e.members.length,4);assert.equal(e.assignments.length,4);
 assert.deepEqual(e.shifts.map(s=>s.status),['paid','paid','paid','paid']);
 assert.equal((await owner().act(f.cmd({action:'settle-wage',selection:faculty[0].localId}))).ok,false);
 assert.equal((await owner().act(f.cmd({action:'enroll',selection:faculty[0].localId}))).ok,false);
 console.log(JSON.stringify({counts,student:r.student,lesson:r.lesson,paid:r.paidWages}));
});
test('legacy and mixed schemas, unauthorized operators, aliases and role flags fail closed',async t=>{
 const f=academicFixture(t),uid='synthetic-user',origin='https://local-test.invalid';
 const env={SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD_CLOCK:{fetch(){}},
  XILE_DB:{prepare(){throw Error('formal access')}},POP_ACADEMIC_TEAM_DB:f.db,
  WORLD63_POP_ACADEMIC_TEAM_ID:academicScope.pilotId,WORLD63_POP_ACADEMIC_TEAM_ACTIVE:academicScope.mode,
  WORLD63_POP_ACADEMIC_TEAM_EPOCH:academicScope.epoch,WORLD63_POP_ACADEMIC_TEAM_UID:uid};
 const request=()=>new Request(origin+academicServicePath,{headers:{'X-Xile-Map-Mode':'national-63'}});
 const allow=protectedAcademicService({enabled:true,authorize:()=>uid});
 const deny=protectedAcademicService({enabled:true,authorize:()=>'legacy'});
 assert.equal((await protectedAcademicService()(request(),env)).status,404);
 assert.equal((await deny(request(),env)).status,404);
 assert.equal((await allow(request(),{...env,POP_HEALTH_TEAM_DB:f.db})).status,404);
 assert.equal((await allow(request(),{...env,XILE_DB:f.db})).status,404);
 const page=suffix=>new URL(origin+'/open-world?pop-academic-team=1'+suffix);
 assert.ok(academicPageEnabled(page(''),env,uid));
 assert.ok(!academicPageEnabled(page('&pop-health-team=1'),env,uid));
 assert.ok(!academicPageEnabled(page('&pop-academic-team=1'),env,uid));
 assert.equal((await initializeAcademicService(f.db,null)).ok,false);
 f.sql.exec("CREATE TABLE users(id TEXT PRIMARY KEY,balance INTEGER);INSERT INTO users VALUES('legacy',917)");
 assert.equal((await allow(request(),env)).status,404);
 assert.equal((await initializeAcademicService(f.db,academicOperator)).ok,false);
 assert.equal(f.sql.prepare('SELECT balance FROM users').get().balance,917);
 assert.equal(f.sql.prepare('SELECT count(*) n FROM pop_pilot_identity_proofs').get().n,0);
});
test('remote D1 metadata whitelist does not allow a user table or a view with a similar name',async t=>{
 for(const ddl of ['CREATE TABLE _cf_KV(key TEXT,value BLOB)','CREATE TABLE _cf_other(k TEXT)',
  'CREATE VIEW _cf_KV AS SELECT 0 AS key, 1 AS value']){
  const f=academicFixture(t);f.sql.exec(ddl);
  assert.equal((await initializeAcademicService(f.db,academicOperator)).ok,false);
  assert.equal(f.sql.prepare('SELECT count(*) n FROM pop_pilot_identity_proofs').get().n,0);
 }
});
