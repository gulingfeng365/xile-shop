// Dedicated approved synthetic classroom rehearsal; the only student is a
// real packaged-map student, admitted by a separate internal enrollment proof.
// No player, fake classmate, teacher impersonation, formal account or payroll.
import {pilotSceneMap,pilotScenePath,pilotSceneAdvance,stepMs} from './world63-occupation-pilot-scene.mjs';
import {readPilotLocalIdentity} from './world63-occupation-pilot-identity-d1.mjs';
import {readLocalResidentEvidence} from './world63-occupation-local-identity.mjs';
import {createD1OccupationEconomy} from './world63-occupation-economy-d1.mjs';
import {occupationEconomyScope} from './world63-occupation-economy-contract.mjs';
import {scheduleIntent} from './world63-occupation-duty-scene.mjs';
import {readOccupationServiceEvent,lessonEvent} from './world63-occupation-service-event.mjs';
import {lessonAction} from './lessons.mjs';
import {seat} from '../../site/city2d-lesson.js';
import {identity,locate} from '../../site/city2d-routine.js';
import {address} from '../../site/city2d-jobs.js';
import {width,originY} from '../../site/city2d-region.js';
export const academicBootstrap=Symbol('private-approved-academic-student-enrollment');
const tag='private-pop-academic-v1',key=x=>typeof x==='string'&&/^[A-Za-z0-9_.:-]{1,100}$/.test(x),local=x=>typeof x==='string'&&/^local-\d{1,5}--?\d{1,5}-\d{1,3}$/.test(x),N=(x,min=0)=>Number.isSafeInteger(x)&&x>=min;
const valid=c=>c?.mode==='isolated-nonplayer-v1'&&key(c.pilotId)&&key(c.epoch)&&c.epoch.startsWith('synthetic.');
const meta="(SELECT count(*) FROM pop_pilot_meta)=1 AND EXISTS(SELECT 1 FROM pop_pilot_meta WHERE pilot_id=? AND epoch=? AND mode='isolated-nonplayer-v1') AND NOT EXISTS(SELECT 1 FROM sqlite_master WHERE type='table' AND lower(name) IN ('society_world','society_entities','society_receipts','users','bank_accounts','sessions'))";
const no=code=>({ok:false,code,formal:false,clock:'private-discrete-test-clock'}),yes=x=>({ok:true,formal:false,clock:'private-discrete-test-clock',...x});
const same=(a,b,keys)=>a&&b&&keys.every(k=>a[k]===b[k]),headKeys=['epochId','worldVersion','sceneRevision','worldMs','motionMs'];
const at=(x,p)=>Array.isArray(x)&&x[0]===p[0]&&x[1]===p[1];
const podium=[420,250],stairs=[630,450],classEntrance=[161,490],exit=[420,490];
const checkedRoom=(city,floor)=>'district-'+city+'-5:'+floor;

export async function registerApprovedPilotStudent(db,scope,proof,authority){
 if(authority!==academicBootstrap||!valid(scope)||proof?.source!=='approved-synthetic-course-enrollment'||!local(proof.localId)||!key(proof.proofId)||!N(proof.proofRevision,1)||!N(proof.generation,1)||!N(proof.city)||proof.city>=63||proof.formal!==false)return no('student-enrollment-unapproved');
 try{
  const {pilotId,epoch}=scope,info=readLocalResidentEvidence({city:proof.city,localId:proof.localId});
  if(!info.ok||info.mapIdentity.student!==true||info.home.plotId!==proof.homePlotId)return no('not-existing-map-student');
  const cid='npc-pilot-student:'+pilotId+':'+epoch+':'+proof.localId+':g'+proof.generation;
  const prior=await db.prepare('SELECT local_id,cid,generation,city,home_plot,proof_id,proof_revision FROM pop_pilot_academic_student WHERE pilot_id=? AND epoch=? AND '+meta).bind(pilotId,epoch,pilotId,epoch).first();
  if(prior)return prior.local_id===proof.localId&&prior.cid===cid&&prior.generation===proof.generation&&prior.city===proof.city&&prior.home_plot===proof.homePlotId&&prior.proof_id===proof.proofId&&prior.proof_revision===proof.proofRevision?yes({replayed:true}):no('enrollment-conflict');
  const r=await db.prepare('INSERT INTO pop_pilot_academic_student(pilot_id,epoch,local_id,cid,generation,city,home_plot,proof_id,proof_revision) SELECT ?,?,?,?,?,?,?,?,? WHERE '+meta+" AND EXISTS(SELECT 1 FROM pop_pilot_duty_head WHERE epoch_id=? AND scope='private-pop-duty-d1-v1') AND NOT EXISTS(SELECT 1 FROM pop_pilot_identity_attested WHERE pilot_id=? AND epoch=? AND local_id=?) RETURNING local_id").bind(pilotId,epoch,proof.localId,cid,proof.generation,proof.city,proof.homePlotId,proof.proofId,proof.proofRevision,pilotId,epoch,epoch,pilotId,epoch,proof.localId).first();
  return r?yes({replayed:false,studentLocalId:r.local_id}):no('student-enrollment-unavailable');
 }catch{return no('pilot-unavailable')}
}
export function createPilotAcademicOwner(db,scope){
 if(!valid(scope)||!db?.prepare)throw Error('private academic scope required');
 const {pilotId,epoch}=scope,base=[pilotId,epoch],map=pilotSceneMap(),economy=createD1OccupationEconomy(db,{requestedScope:occupationEconomyScope,pilotId,epoch,serverPrincipal:'protected-classroom-owner'});
 const one=(sql,...values)=>db.prepare(sql).bind(...values).first();
 const getHead=()=>one("SELECT epoch_id AS epochId,world_version AS worldVersion,scene_rev AS sceneRevision,world_ms AS worldMs,motion_ms AS motionMs FROM pop_pilot_duty_head WHERE epoch_id=? AND scope='private-pop-duty-d1-v1' AND "+meta,epoch,...base);
 const receipt=id=>one('SELECT * FROM pop_pilot_academic_actions WHERE pilot_id=? AND epoch=? AND request_id=? AND '+meta,...base,id,...base);
 const course=()=>one('SELECT teacher_id,student_id,started_at,course FROM pop_pilot_academic_lessons WHERE pilot_id=? AND epoch=? AND '+meta,...base,...base);
 async function resolveTeacher(selection){
  if(!local(selection))return null;
  const h=await getHead();if(!h||!N(h.worldVersion,1)||!N(h.sceneRevision,1)||!N(h.worldMs)||!N(h.motionMs))return null;
  const id=await readPilotLocalIdentity(db,{pilotId,epoch,localId:selection});
  if(!id?.ok||!id.synthetic||id.formal!==false)return null;
  const a=await economy.readAssignmentForSubject({localId:selection,cid:id.cid,generation:id.generation,identityRevision:id.revision});
  if(!a||a.sector!==5||!['base:0','base:1'].includes(a.roleKey)||a.active!==true||a.formal!==false||a.site?.floor!==1||a.site.plotId!=='district-'+id.city+'-5'||a.desk?.room!==checkedRoom(id.city,1)||!at(a.desk.position,podium)||!N(a.employerContractRevision,1))return null;
  const r=await one('SELECT * FROM pop_pilot_scene_state WHERE pilot_id=? AND epoch=? AND local_id=? AND '+meta,...base,selection,...base);
  if(!r||!N(r.seq)||r.cid!==id.cid||r.generation!==id.generation)return null;
  const v=JSON.parse(r.body);
  if(v.seq!==r.seq||v.city!==id.city||v.assignmentId!==a.assignmentId||v.assignmentRevision!==a.assignmentRevision||v.employerId!==a.employerId||v.employerRevision!==a.employerContractRevision||v.identityRevision!==id.revision||v.roleKey!==a.roleKey)return null;
  const sh=scheduleIntent(a.shifts,a.shiftGroup,h.worldMs,a.calendar);
  if(!sh?.scheduled||!N(sh.shiftStart))return null;
  const c=await one("SELECT * FROM pop_pilot_duty_receipt WHERE epoch_id=? AND actor_index=? AND cid=? AND generation=? AND assignment_id=? AND assignment_rev=? AND employer_id=? AND employer_rev=? AND role_key=? AND shift_start=? AND kind='checkin' AND "+meta,epoch,id.actorIndex,id.cid,id.generation,a.assignmentId,a.assignmentRevision,a.employerId,a.employerContractRevision,a.roleKey,sh.shiftStart,...base);
  if(!c||c.performed_at>h.worldMs)return null;
  const student=await one('SELECT * FROM pop_pilot_academic_student WHERE pilot_id=? AND epoch=? AND '+meta,...base,...base);
  if(!student||student.city!==id.city||student.local_id===selection)return null;
  const home=readLocalResidentEvidence({city:student.city,localId:student.local_id});
  if(!home.ok||!home.mapIdentity.student||home.home.plotId!==student.home_plot)return null;
  const p=student.state?JSON.parse(student.state):null;
  if(p&&(p.seq!==student.seq||p.city!==id.city||p.localId!==student.local_id||p.cid!==student.cid||p.generation!==student.generation))return null;
  if(!same(h,await getHead(),headKeys))return null;
  return {h,id,a,r,v,student,home,p,sh,checkin:c};
 }
 function teacherPreparation(k){
  const {v,id}=k;if(v.phase!=='arrived'||v.room!==checkedRoom(id.city,1)||!at(v.position,podium)||v.crossedDoors!==2)return null;
  const path=[pilotScenePath(map,v.room,id.city,podium,stairs),pilotScenePath(map,checkedRoom(id.city,2),id.city,classEntrance,podium)];
  if(path.some(x=>!x))return null;
  return {...v,seq:v.seq+1,phase:'desk-prep',academic:{topic:'银杏叶脉',phase:'home-interior',city:v.city,room:v.room,position:[...v.position],segments:path,seq:0,segment:0,cursor:0,walked:0,waitMs:0,visitedRooms:[v.room],crossedDoors:0}};
 }
 function teacherStep(k){
  if(!['desk-prep','teaching-transit'].includes(k.v.phase))return null;
  const a=pilotSceneAdvance(map,k.v.academic,k.p?[k.p]:[],k.h);
  return {...k.v,seq:k.v.seq+1,phase:a.phase==='arrived'?'classroom-ready':'teaching-transit',room:a.room,position:a.position,academic:a};
 }
 function initialStudent(k){
  if(k.p)return null;
  const {student,home}=k,who=identity(student.local_id),rest=locate(map,who,home.routineProof.sampleWorldMs,[],{},false);
  if(!rest||rest.room!==home.home.room||!Number.isFinite(rest.x)||!Number.isFinite(rest.y))return null;
  const adr=address(student.city,5),door=map.at(adr.i*width,originY(adr.j)).stops[adr.id]?.slice(0,2);
  if(!door)return null;
  const start=[rest.x,rest.y],room1=checkedRoom(student.city,1),room2=checkedRoom(student.city,2);
  const segments=[pilotScenePath(map,home.home.room,student.city,start,exit),pilotScenePath(map,'street',student.city,home.home.door,door),pilotScenePath(map,room1,student.city,exit,stairs),pilotScenePath(map,room2,student.city,classEntrance,seat)];
  if(segments.some(x=>!x))return null;
  return {localId:student.local_id,cid:student.cid,generation:student.generation,city:student.city,room:home.home.room,position:start,segments,phase:'home-interior',seq:0,segment:0,cursor:0,walked:0,waitMs:0,visitedRooms:[home.home.room],crossedDoors:0};
 }
 async function lesson(k,requestId){
  if(k.v.phase!=='classroom-ready'||k.v.room!==checkedRoom(k.id.city,2)||!at(k.v.position,podium)||k.v.academic?.crossedDoors!==1||
   k.p?.phase!=='arrived'||k.p.room!==k.v.room||!at(k.p.position,seat)||k.p.crossedDoors!==3||await course())return null;
  const state={now:k.h.worldMs,lessons:{}},student={};
  // This exact existing lesson mechanism owns student attendance only. The
  // teacher remains an independently appointed, physically present instructor.
  lessonAction(state,student,{city:k.id.city,choice:'join'},{room:k.p.room,x:k.p.position[0],y:k.p.position[1]},(ok,msg)=>{if(!ok)throw Error(msg)});
  const e=lessonEvent(state.lessons[k.id.city],{id:k.a.employerId,sector:5,city:k.id.city},k.h.worldMs);
  if(!e||student.lesson?.city!==k.id.city||student.lesson.start!==e.at)return null;
  const v={...k.h,ok:true,id:k.id.id,cid:k.id.cid,generation:k.id.generation,sector:5,roleKey:k.a.roleKey,room:k.v.room,city:k.id.city,x:k.v.position[0],y:k.v.position[1],employerId:k.a.employerId,assignmentRevision:k.a.assignmentRevision,employerRevision:k.a.employerContractRevision,shiftStart:k.sh.shiftStart,sampleWorldMs:k.h.worldMs,intent:'work',state:'working',confirmedOnDuty:true};
  const proof={...k.h,id:k.id.id,cid:k.id.cid,generation:k.id.generation,source:'service-owner',principalKind:'npc',kind:'lesson',participation:'instructor',receiptId:'teacher:'+requestId,employerId:k.a.employerId,roleKey:k.a.roleKey,assignmentRevision:k.a.assignmentRevision,employerRevision:k.a.employerContractRevision,shiftStart:k.sh.shiftStart,reference:e.reference,performedAt:k.h.worldMs};
  const verified=await readOccupationServiceEvent(v,'lesson',{readHead:getHead,readPerformer:()=>proof,readEvent:()=>({...k.h,source:'service-owner',event:e})});
  return verified.ok?{reference:e.reference,shiftStart:k.sh.shiftStart,course:state.lessons[k.id.city],studentLesson:student.lesson,verified,teacherRole:'instructor',studentRole:'attendee'}:null;
 }
 function report(v,p,l=null){
  const rec=q=>q?{localId:q.localId,phase:q.phase,room:q.room,x:q.position[0],y:q.position[1],walkedMetres:(q.academic?.walked??q.walked)/24,visitedRooms:q.academic?.visitedRooms??q.visitedRooms}:null;
  return {teacher:rec(v),student:rec(p),lesson:l?{phase:l.verified.phase,service:l.verified.label,startedAt:l.course.start,teacherRole:l.teacherRole,studentRole:l.studentRole}:null,payable:false,completedShift:false,formal:false};
 }
 async function act(op,request={}){
  const {requestId,selection}=request;
  if(!key(requestId)||!local(selection)||Object.keys(request).some(x=>x!=='requestId'&&x!=='selection'))return no('invalid-request');
  try{
   const k=await resolveTeacher(selection);if(!k)return no('teacher-or-student-authority-unavailable');
   const old=await receipt(requestId);if(old)return old.teacher_id===selection&&old.op===op?yes({replayed:true,...report(JSON.parse(old.teacher_body),old.student_body&&JSON.parse(old.student_body),old.lesson&&JSON.parse(old.lesson))}):no('request-conflict');
   let v=k.v,p=k.p,l=null,step=0;
   if(op==='teacher-prepare')v=teacherPreparation(k);
   if(op==='teacher-step'){v=teacherStep(k);step=stepMs}
   if(op==='student-start')p=initialStudent(k);
   if(op==='student-step'){p=k.p&&k.p.phase!=='arrived'?pilotSceneAdvance(map,k.p,[k.v],k.h):null;step=stepMs}
   if(op==='lesson-start'){l=await lesson(k,requestId);if(!l)return no('actual-classroom-or-student-not-ready');v={...k.v,phase:'teaching',seq:k.v.seq+1};}
   if(!v||(['student-start','student-step'].includes(op)&&!p))return no('actual-route-or-phase-unavailable');
   const values=[...base,requestId,selection,op,k.r.seq,k.student.seq,k.h.worldVersion,k.h.sceneRevision,k.h.worldMs,k.h.motionMs,k.a.economyRevision,k.id.cid,k.id.generation,k.id.revision,k.student.proof_revision,k.h.worldMs+step,k.h.motionMs+step,JSON.stringify(v),p?JSON.stringify(p):null,l?JSON.stringify(l):null];
   try{await one('INSERT INTO pop_pilot_academic_actions VALUES('+values.map(()=>'?').join(',')+') RETURNING request_id',...values)}
   catch{const r=await receipt(requestId);if(r&&r.teacher_id===selection&&r.op===op)return yes({replayed:true,...report(JSON.parse(r.teacher_body),r.student_body&&JSON.parse(r.student_body),r.lesson&&JSON.parse(r.lesson))});return no('academic-snapshot-or-receipt-conflict')}
   return yes({replayed:false,...report(v,p,l)});
  }catch{return no('academic-owner-unavailable')}
 }
 async function view(selection){
  try{const k=await resolveTeacher(selection);if(!k)return no('teacher-or-student-authority-unavailable');const r=await course();return same(k.h,await getHead(),headKeys)?yes(report(k.v,k.p,r?JSON.parse(r.course):null)):no('snapshot-changed')}
  catch{return no('academic-owner-unavailable')}
 }
 return Object.freeze({prepare:q=>act('teacher-prepare',q),advanceTeacher:q=>act('teacher-step',q),startStudent:q=>act('student-start',q),advanceStudent:q=>act('student-step',q),performService:q=>act('lesson-start',q),view});
}
