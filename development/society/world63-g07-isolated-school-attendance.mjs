// Private, isolated named-school attendance verifier. No route, timer, write or
// formal proof promotion; only the original clock/room-motion receipts are read.
import {readWorldClock,realMsAtWorldBoundary} from '../v40/kernel/g35/_world-clock.js';
export const isolatedSchoolAttendanceInstallation=Symbol('isolated-school-attendance-installation');
const MARK='isolated-formal-interior-owner-v1',SCHOOL='road-964043736',ROOM=SCHOOL+':1',T='world63_formal_interior_frame_v1';
const int=n=>Number.isSafeInteger(n)&&n>=0,positive=n=>int(n)&&n>0,point=(a,b)=>a[0]===b[0]&&a[1]===b[1];
const id=(a,b)=>a?.cid===b?.cid&&a?.generation===b?.generation;
const rawHash=async x=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(x))),b=>b.toString(16).padStart(2,'0')).join('');
const digest=async x=>rawHash(JSON.stringify(x));
const get=(db,sql,...args)=>db.prepare(sql).bind(...args).first();
const mid=p=>p?.scope===MARK&&p.kind==='isolated-authoritative-interior-lease-v1'&&p.formalMutationEligible===false&&p.arrivalVerified===true&&p.ownerLeaseHeld===true&&p.room===ROOM&&p.plotId===SCHOOL;
const stationary=f=>['hold','lease','release'].includes(f.operation)&&f.room_before===ROOM&&f.room_after===ROOM&&f.from_x===f.to_x&&f.from_y===f.to_y;
export function createIsolatedNamedSchoolAttendance({db,env,interiorOwner,authority}={}){
 if(authority!==isolatedSchoolAttendanceInstallation||env?.WORLD63_FORMAL_INTERIOR_FIXTURE!==MARK||env.XILE_DB!==db||!db?.prepare||!interiorOwner?.verifyIsolatedEvidence||!interiorOwner?.makeIsolatedFence)return null;
 const brand=new WeakMap();
 async function frames(p,target,start,end,clock){
  const {results:rows}=await db.prepare(`SELECT f.* FROM ${T} f
   JOIN world63_formal_motion_receipts r ON (r.epoch_id,r.epoch_at,r.subject_kind,r.subject_key,r.request_id,r.expected_seq,r.payload_hash)=(f.epoch_id,f.epoch_at,f.subject_kind,f.subject_key,f.request_id,f.expected_seq,f.payload_hash)
   WHERE f.epoch_id=? AND f.epoch_at=? AND f.subject_kind=? AND f.subject_key=? AND f.real_ms>=? AND f.real_ms<=?
   ORDER BY f.expected_seq LIMIT 2002`).bind(p.epochId,p.epochAt,p.subjectKind,p.subjectKey,start-2000,end+2000).all();
  if(!Array.isArray(rows)||rows.length<2||rows.length>2000)return null;
  let a=-1,b=-1;for(let i=0;i<rows.length;i++){if(rows[i].real_ms<=start)a=i;if(b<0&&rows[i].real_ms>=end)b=i}
  if(a<0||b<=a)return null;
  const interval=rows.slice(a,b+1);let prev=null;
  for(const f of interval){
   if(!stationary(f)||f.plot_id!==SCHOOL||f.cid!==p.cid||f.generation!==p.generation||f.topology_hash!==p.topologyHash||f.static_map_revision!==p.staticMapRevision||!point([f.from_x,f.from_y],target)||
    f.real_ms<clock.anchorServerMs||f.world_ms!==clock.anchorWorldMs+(f.real_ms-clock.anchorServerMs)*clock.rate||!int(f.role_revision)||!int(f.real_ms)||!int(f.accepted_real_ms)||f.accepted_real_ms>f.real_ms||f.real_ms-f.accepted_real_ms>2000||
    (prev&&(f.expected_seq!==prev.expected_seq+1||f.prior_receipt!==prev.request_id||f.real_ms<=prev.real_ms||f.real_ms-prev.real_ms>2000||f.world_ms<prev.world_ms||f.role_revision<prev.role_revision)))return null;
   prev=f;
  }
  // Teacher's persisted current role is the same over the interval. Student
  // may gain a revision on the actual start-lesson CAS; this is checked below.
  return interval;
 }
 async function read({actorUid,student,teacher,studentPresence,teacherPresence}={}){
  try{
   if(!mid(studentPresence)||!mid(teacherPresence)||studentPresence.subjectKind!=='player'||teacherPresence.subjectKind!=='player'||studentPresence.subjectKey!==actorUid||!id(studentPresence,student)||!id(teacherPresence,teacher)||
    studentPresence.stationId!==ROOM+'/student'||teacherPresence.stationId!==ROOM+'/teacher'||!point(studentPresence.position,[193,248])||!point(teacherPresence.position,[359,153])||studentPresence.epochId!==teacherPresence.epochId||studentPresence.epochAt!==teacherPresence.epochAt||
    studentPresence.worldVersion!==teacherPresence.worldVersion||studentPresence.processedMs!==teacherPresence.processedMs||studentPresence.topologyHash!==teacherPresence.topologyHash||studentPresence.staticMapRevision!==teacherPresence.staticMapRevision)return null;
   if(!await interiorOwner.verifyIsolatedEvidence(studentPresence,env)||!await interiorOwner.verifyIsolatedEvidence(teacherPresence,env))return null;
   const world=await get(db,'SELECT version,body FROM society_world WHERE singleton=1');
   const state=JSON.parse(world.body),entry=state.namedPrimarySchoolCapacity?.entries?.find(r=>r.status==='enrolled'&&r.ownerUid===actorUid&&id(r.student,student)),lesson=entry?.lesson;
   if(world.version!==studentPresence.worldVersion||state.now!==studentPresence.processedMs||!lesson||lesson.studentCid!==student.cid||lesson.studentGeneration!==student.generation||lesson.teacherCid!==teacher.cid||lesson.teacherGeneration!==teacher.generation||lesson.teacherAssignment!==teacher.assignmentId||lesson.assignmentRevision!==teacher.assignmentRevision||lesson.shiftId!==teacher.shiftId||lesson.seatId!==ROOM+'/student'||!int(lesson.startsAt)||lesson.endsAt!==lesson.startsAt+1200000||state.now<lesson.endsAt)return null;
   const clock=await readWorldClock(db);if(clock.worldMs<state.now||clock.worldMs<lesson.endsAt||clock.rate!==50||clock.revision!==1||lesson.startsAt<clock.anchorWorldMs)return null;
   const start=await realMsAtWorldBoundary(db,clock,lesson.startsAt),end=await realMsAtWorldBoundary(db,clock,lesson.endsAt);if(end-start!==24000)return null;
   const s=await frames(studentPresence,[193,248],start,end,clock),t=await frames(teacherPresence,[359,153],start,end,clock);
   if(!s||!t)return null;
   const [currentStudent,currentTeacher]=await Promise.all([get(db,"SELECT revision,body FROM society_entities WHERE kind='people' AND entity_id=?",studentPresence.subjectKey),get(db,"SELECT revision,body FROM society_entities WHERE kind='people' AND entity_id=?",teacherPresence.subjectKey)]);
   if(!currentStudent||!currentTeacher||!id(JSON.parse(currentStudent.body),student)||!id(JSON.parse(currentTeacher.body),teacher))return null;
   const studentHash=await rawHash(currentStudent.body),teacherHash=await rawHash(currentTeacher.body);
   if(t.some(f=>f.role_revision!==currentTeacher.revision||f.role_hash!==teacherHash)||s.some(f=>f.role_revision===currentStudent.revision?f.role_hash!==studentHash:f.role_hash!==s[0].role_hash))return null;
   const startRow=await get(db,`SELECT version FROM society_receipts WHERE actor=? AND json_extract(command,'$.op')='start-lesson' AND json_extract(command,'$.schoolCapacity.studentCid')=? AND json_extract(command,'$.schoolCapacity.studentGeneration')=? AND world_ms=? ORDER BY version DESC LIMIT 1`,actorUid,student.cid,student.generation,lesson.startsAt);
   if(!startRow||currentStudent.revision>startRow.version||s.at(-1).role_revision!==currentStudent.revision||s.some(f=>f.role_revision!==currentStudent.revision&&!(currentStudent.revision===startRow.version&&f.world_version<startRow.version&&f.role_revision===s[0].role_revision&&f.role_revision<currentStudent.revision)))return null;
   // Recheck both branded head leases immediately before exporting the read.
   if(!await interiorOwner.verifyIsolatedEvidence(studentPresence,env)||!await interiorOwner.verifyIsolatedEvidence(teacherPresence,env))return null;
   const receiptId='isolated-lesson:'+await digest([actorUid,lesson,s.map(f=>f.payload_hash),t.map(f=>f.payload_hash),clock.revision]);
   const result=Object.freeze({scope:MARK,source:'isolated-school-attendance-evidence-v1',formalMutationEligible:false,confirmed:true,school:SCHOOL,seatId:lesson.seatId,student:Object.freeze({cid:student.cid,generation:student.generation}),teacher:Object.freeze({cid:teacher.cid,generation:teacher.generation}),shiftId:lesson.shiftId,assignmentId:lesson.teacherAssignment,assignmentRevision:lesson.assignmentRevision,startsAt:lesson.startsAt,endsAt:lesson.endsAt,worldVersion:world.version,receiptId,studentFrames:s.length,teacherFrames:t.length,realCoverageMs:end-start});
   brand.set(result,{world,clock,studentPresence,teacherPresence});return result;
  }catch{return null}
 }
 function makeIsolatedFence(p){
  const b=brand.get(p);if(!b)return null;
  const fs=[interiorOwner.makeIsolatedFence(b.studentPresence,env),interiorOwner.makeIsolatedFence(b.teacherPresence,env)];
  if(fs.some(f=>!f))return null;
  return {scope:MARK,formalMutationEligible:false,sql:`(${fs.map(f=>f.sql).join(' AND ')}) AND EXISTS(SELECT 1 FROM society_world WHERE singleton=1 AND version=? AND body=?) AND (SELECT MAX(revision) FROM xile_world_segments)=?`,bind:[...fs.flatMap(f=>f.bind),b.world.version,b.world.body,b.clock.revision]};
 }
 return Object.freeze({read,makeIsolatedFence});
}
