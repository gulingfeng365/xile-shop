// Only local synthetic staff and learners in fresh independent stores.
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {campusFixture,students} from './xl32-g08-academic-campus-fixture.mjs';
import {reviewCampusOwner} from './xl32-g08-campus-shadow.mjs';
import {verifyCampusEvidence} from './xl32-g08-campus-evidence.qa.mjs';
import {schoolPayCase,schoolPayTemplate} from './xl32-g08-campus-payroll.qa.mjs';
import {createCampusStation} from '../development/society/world63-academic-service-campus-station.mjs';
import {attachCampusDuty} from '../development/society/world63-academic-service-campus-duty.mjs';
import {academicCatalog} from '../development/society/world63-academic-service-plan.mjs';
import {readPilotLocalIdentity} from '../development/society/world63-occupation-pilot-identity-d1.mjs';
import {createPilotSceneOwner} from '../development/society/world63-occupation-pilot-scene.mjs';

assert.equal(process.env.CITY_NATIONAL,'1');
const workplaces=await import(process.env.XILE_WORKPLACE_MODULE??'../development/society/world63-workplace-space.mjs');
const owner=await reviewCampusOwner(),native=process.env.XILE_POP_NATIVE_D1_MODULE;
const ok=x=>{assert.equal(x?.ok,true,JSON.stringify(x));return x};
async function nativeStore(t){
 const {Miniflare}=await import(native),binding='SYNTHETIC_CAMPUS_DUTY';
 const mf=new Miniflare({host:'127.0.0.1',port:0,telemetry:{enabled:false},workers:[{config:{
  name:'qa-private-campus-duty',compatibilityDate:'2025-04-01',
  manifest:{mainModule:'entry.mjs',modules:{'entry.mjs':{type:'esm',contents:'export default {fetch(){return new Response(null,{status:404})}}'}}},
  env:{[binding]:{type:'d1',id:crypto.randomUUID(),dev:{remote:false}}}
 }}]});
 t.after(()=>mf.dispose());assert.equal(new URL(await mf.ready).hostname,'127.0.0.1');
 return async(template,scope)=>{
  const db=await mf.getD1Database(binding);
  const ddl=template.sql.prepare("SELECT sql FROM sqlite_master WHERE sql IS NOT NULL AND name NOT GLOB 'sqlite_*' ORDER BY rowid").all();
  assert.equal(template.sql.prepare('SELECT count(*) n FROM pop_pilot_identity_records').get().n,0);
  const statements=ddl.map(x=>db.prepare(x.sql));
  statements.push(db.prepare('INSERT INTO pop_pilot_meta VALUES(?,?,?)').bind(scope.pilotId,scope.epoch,scope.mode));
  const result=await db.batch(statements);assert.ok(result.every(r=>r.success));return {db};
 };
}

async function commute({f,scope,map,workplaces,site,course,teacherId,morning,slotId,appointment:a}){
 const {db}=f,localId=teacherId,actor=ok(await readPilotLocalIdentity(db,{...scope,localId}));
 const {actorIndex:index}=actor;
 const shiftStart=morning+3600000;
 const start=morning+2100000;
 await db.prepare('UPDATE pop_pilot_duty_head SET world_ms=?,motion_ms=?,scene_rev=scene_rev+1,world_version=world_version+1')
  .bind(start,start-morning).run();
 const grant={source:'authorized-campus-owner',approved:true,formal:false,slotId,shiftStart,
  employerId:a.employerId,employerRevision:a.employerContractRevision,assignmentId:a.assignmentId,
  assignmentRevision:a.assignmentRevision,actorIndex:index,roleKey:a.roleKey,cid:a.cid,generation:a.generation,
  stationId:site.staff.id,seatId:site.student.id,occupancyChecked:true,availableForAssignedTeacher:true};
 let change={};
 const get=()=>createCampusStation({db,scope,map,workplaces,course,slotId,
  readPermit:async(h,requested)=>requested.slotId===slotId&&requested.actorIndex===index&&
   ({...grant,...h,sampleWorldMs:h.worldMs,...change})});
 const economyOptions={additionalRoles:academicCatalog};
 const build=()=>owner(db,scope,{economyOptions,campus:get()});
 const motion=()=>db.prepare('SELECT body FROM pop_pilot_scene_state').first();
 const head=()=>db.prepare('SELECT * FROM pop_pilot_duty_head').first();
 const current=async()=>({scene:await motion(),head:await head()});
 const q=id=>({selection:teacherId,requestId:'campus-'+id});
 // Unmodified owner and candidate without opt-in must still refuse this campus.
 const plain=owner(db,scope,{economyOptions});
 const old=createPilotSceneOwner(db,scope,{economyOptions});
 assert.equal((await old.startCommute(q('district-only'))).ok,false);
 assert.equal((await plain.startCommute(q('default-off'))).ok,false);
 assert.equal(plain.campusDuty,undefined);
 assert.throws(()=>owner(db,{...scope,pilotId:'trial-academic-city2'},{economyOptions,campus:get()}));
 let scene=build();
 const initial=await current();
 for(const fault of [{stationId:site.student.id},{availableForAssignedTeacher:false},{approved:false},{formal:true},
   {worldVersion:0},{generation:99},{assignmentRevision:0},{cid:'other'}, {roleKey:'unknown'}]){
  change=fault;
  assert.equal((await scene.startCommute(q('bad-grant'))).ok,false);
 }
 change={};assert.deepEqual(await current(),initial);
 assert.equal((await scene.startCommute({...q('client-pose'),position:site.staff.position})).ok,false);
 let v=ok(await scene.startCommute(q('start'))).scene;
 assert.equal((await scene.checkIn(q('too-soon'))).ok,false);
 for(let i=0;i<180&&v.phase!=='arrived';i++){
  if(i===3){
   const last=await current();
   f.open?.();scene=build();
   assert.equal(ok(await scene.view(teacherId)).scene.seq,v.seq);
   change={availableForAssignedTeacher:false};
   assert.equal((await scene.advanceCommute(q('occupied'))).ok,false);
   assert.deepEqual(await current(),last);change={};
  }
  v=ok(await scene.advanceCommute(q('walk-'+i))).scene;
 }
 assert.equal(v.phase,'arrived');assert.equal(v.room,site.room);assert.equal(v.crossedDoors,site.floor+1);
 assert.deepEqual([v.x,v.y],site.staff.position);
 const arrivedAt=v.worldMs;
 assert.ok(arrivedAt<shiftStart);
 assert.equal((await scene.checkIn(q('early'))).ok,false);
 for(let i=0;i<5&&v.worldMs<shiftStart;i++)v=ok(await scene.waitForShift(q('wait-'+i))).scene;
 assert.equal(v.worldMs,shiftStart);
 const shift=q('checkin');
 assert.equal(ok(await scene.checkIn(shift)).scene.confirmedOnDuty,true);
 assert.equal(ok(await scene.checkIn(shift)).replayed,true);
 assert.equal((await scene.checkIn(q('twice'))).ok,false);
 const duty=scene.campusDuty(teacherId),proof=await duty.observations(index,48);
 assert.equal(proof.length,1);assert.equal(proof[0].kind,'checkin');assert.equal(proof[0].checkedInAt,shiftStart);
 assert.equal((await duty.lesson(index,'unearned')).ok,false);
 const stored=JSON.parse((await motion()).body);
 assert.equal(stored.cid,actor.cid);assert.equal(stored.actorIndex,index);
 return {v:stored,arrivedAt,duty,assignment:a,proof:proof[0],set:value=>{change=value}};
}

const answers=['红','12','6 公里','核实原单据','注明数据来源','分类并保留分歧','98%','180','5','25%','保留并解释'];
const selected=native?[students.at(-1)]:students;
const funded=process.env.XILE_G08_SCHOOL_PAYROLL==='1';
for(const row of selected)test('original shared owner checks in and records a lesson at '+row[0]+'-'+row[1],t=>exercise(t,row));
if(funded&&!native)test('teacher paid after confirmed dismissal without assigning a passing grade',
 t=>exercise(t,students[2],true));
async function exercise(t,row,dismiss=false){
 const f=await campusFixture(t,workplaces,row,native?await nativeStore(t):null,commute,funded?schoolPayTemplate:null);
 const pay=await schoolPayCase(f,workplaces,funded);
 let alterAttendance=false;
 const {site,instructor,scope,slot,one}=f;
 const {duty,proof,assignment:a,v:{actorIndex:index}}=instructor;
 const attachment=()=>attachCampusDuty({db:f.f.db,scope,slotId:slot.id,map:f.map,workplaces,dutyOwner:duty,
  readSession:async(h,target)=>{
   assert.equal(target.slotId,slot.id);
   const {authority,learner,attendance}=await f.scene();
   if(alterAttendance&&attendance.length)attendance[0].receiptId='other-work-interval';
   return {authority:{...authority,assignmentId:a.assignmentId,stationId:site.staff.id,seat:site.student.id,
    shiftId:'campus:'+proof.shiftStart,checkInProofKey:proof.proofKey,worldVersion:h.worldVersion,
    sceneRevision:h.sceneRevision,sampleWorldMs:h.worldMs},learner,attendance};
  }});
 instructor.set({approved:false});assert.equal((await attachment().view()).ok,false);instructor.set({});
 const api=attachment(),initial=ok(await api.view());assert.equal(initial.next,'begin');
 const begin={requestId:'begin-campus-class',revision:0,action:'begin'};
 assert.equal(ok(await api.act(begin)).replayed,false);
 if(pay)await pay.deniedStep();
 const lesson='campus-first-lesson';
 assert.equal(ok(await duty.lesson(index,lesson)).replayed,false);
 assert.equal(ok(await duty.lesson(index,lesson)).replayed,true);
 assert.equal((await duty.lesson(index,'second-lesson')).ok,false);
 f.f.open?.();
 assert.equal(ok(await attachment().act(begin)).replayed,true);
 const seen=await duty.observations(index,48);
 assert.equal(seen.length,2);assert.equal(seen.filter(r=>r.kind==='service').length,1);
 assert.ok(seen.every(r=>!r.payable&&!r.completedShift&&!r.formal));
 const record=seen.find(r=>r.kind==='service');
 assert.equal(record.proofKey,'teach:'+begin.requestId);assert.equal(record.performedAt,slot.startMs);
 await f.attend(pay);assert.equal((await duty.lesson(index,'delayed')).ok,false);
 if(pay){
  await pay.deniedStep();
  const before=await f.head();alterAttendance=true;
  assert.equal((await api.act({requestId:'changed-interval',revision:1,action:'attend'})).ok,false);
  alterAttendance=false;assert.deepEqual(await f.head(),before);
 }
 let view=ok(await api.view()),retrySteps=0,failedExam=false;
 for(let i=0;i<25&&(view.next||pay&&view.retryAt);i++){
  if(pay&&view.retryAt){
   assert.equal(view.next,null);
   await pay.step();retrySteps++;
   view=ok(await api.view());continue;
  }
  const command={action:view.next,requestId:'school-op-'+i,revision:view.revision};
  if(view.question){command.answer=view.question.choices.findIndex(x=>answers.includes(x));assert.ok(command.answer>=0)}
  if(dismiss&&view.phase==='homework')command.answer=(command.answer+1)%3;
  if(pay&&site.kind==='primary'&&view.phase==='exam'&&!failedExam){
   command.answer=(command.answer+1)%3;failedExam=true;
  }
  ok(await api.act(command));view=ok(await api.view());
  if(dismiss&&command.action==='mark'){
   assert.equal(view.studentWork,0);assert.equal(view.graduated,false);
   const {learner}=await f.scene(),review=async()=>({...learner,...await f.head(),approved:true,formal:false});
   assert.equal(await api.transcript(review),null);
   await pay.dismiss(command.requestId);
   const wages=await pay.finish(retrySteps);
   assert.equal(await api.transcript(review),null);
   const b=JSON.parse((await one('SELECT slot FROM pop_pilot_campus_slot')).slot).book;
   assert.equal(b.score,0);assert.equal(b.phase,'homework');assert.equal(b.eligibility,undefined);
   console.log(JSON.stringify({grade:b.score,graduated:false,dismissed:true,...wages}));
   return;
  }
 }
 assert.equal(view.phase,'complete');assert.equal(view.grantsJob,false);assert.equal(view.grantsLicense,false);
 assert.equal(view.paid,0);assert.equal(view.studentWork,100);
 const evidence=await verifyCampusEvidence(f,workplaces,view);
 assert.equal(retrySteps,pay&&site.kind==='primary'?6:0);
 const wages=pay?await pay.finish(retrySteps):{};
 const stats=await one(`SELECT (SELECT count(*) FROM pop_pilot_scene_receipts WHERE op='advance-commute') walked,
  (SELECT count(*) FROM pop_pilot_duty_receipt WHERE kind='checkin') checkins,
  (SELECT count(*) FROM pop_pilot_duty_receipt WHERE kind='service') services,
  (SELECT count(*) FROM pop_pilot_campus_seat) seats`);
 assert.ok(stats.walked>0);assert.equal(stats.checkins,1);assert.equal(stats.services,1);assert.equal(stats.seats,1);
 console.log(JSON.stringify({native:!!native,stage:site.kind,...evidence,...wages,room:site.room,teacherMetres:instructor.v.walked/24,
  doors:instructor.v.crossedDoors,pupilMetres:f.pupil.v.walked/24,minutes:site.minutes,...stats,
  graduated:view.graduated,score:view.eligibility?.score??null}));
}
