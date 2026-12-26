// Runtime-neutral adapter for the separately enabled private classroom
// rehearsal. No browser authentication or HTTP implementation here. The
// caller is the already-protected gateway and passes ONLY configured scope.
import {academicBootstrap,registerApprovedPilotStudent,createPilotAcademicOwner} from './world63-occupation-pilot-academic.mjs';
import {readPilotLocalIdentity} from './world63-occupation-pilot-identity-d1.mjs';
import {readLocalResidentEvidence} from './world63-occupation-local-identity.mjs';
import {createD1OccupationEconomy} from './world63-occupation-economy-d1.mjs';
import {occupationEconomyScope} from './world63-occupation-economy-contract.mjs';
export const protectedAcademicEnrollmentBootstrap=Symbol('protected-academic-full-proof-bootstrap');
const expected=Object.freeze({pilotId:'trial-city2',epoch:'synthetic.pop.city2.v1',mode:'isolated-nonplayer-v1'});
const teacherId='local-8350-10885-0';
export const academicStudentCandidate=Object.freeze({
 source:'approved-synthetic-course-enrollment',formal:false,localId:'local-8355-10888-21',
 city:2,homePlotId:'road-907218029',generation:1,proofRevision:1,
 teacherLocalId:teacherId
});
const actionMap=Object.freeze({'prepare-class':'prepare','advance-teacher':'advanceTeacher','start-student':'startStudent','advance-student':'advanceStudent','perform-lesson':'performService'});
const actions=Object.keys(actionMap);
const noCaps=()=>Object.fromEntries(actions.map(x=>[x,false]));
const no=code=>({ok:false,code,formal:false,clock:'private-discrete-test-clock',capabilities:noCaps()});
const key=(s,max=100)=>typeof s==='string'&&s.length>0&&s.length<=max&&/^[A-Za-z0-9_.:-]+$/.test(s);
const validScope=s=>s?.pilotId===expected.pilotId&&s.epoch===expected.epoch&&s.mode===expected.mode;
const validSelector=x=>x===teacherId;
const validRequest=q=>q&&typeof q==='object'&&Object.keys(q).every(k=>k==='selection'||k==='requestId')&&validSelector(q.selection)&&typeof q.requestId==='string'&&/^[A-Za-z0-9_-]{16,96}$/.test(q.requestId);
const guard="(SELECT count(*) FROM pop_pilot_meta)=1 AND EXISTS(SELECT 1 FROM pop_pilot_meta WHERE pilot_id=? AND epoch=? AND mode='isolated-nonplayer-v1') AND NOT EXISTS(SELECT 1 FROM sqlite_master WHERE type='table' AND lower(name) IN ('society_world','society_entities','society_receipts','users','bank_accounts','sessions'))";
const headKeys=['worldVersion','sceneRevision','worldMs','motionMs'];
const exact=(a,b,keys)=>a&&b&&keys.every(k=>a[k]===b[k]);
async function head(db,scope){
 return db.prepare("SELECT world_version AS worldVersion,scene_rev AS sceneRevision,world_ms AS worldMs,motion_ms AS motionMs FROM pop_pilot_duty_head WHERE epoch_id=? AND scope='private-pop-duty-d1-v1' AND "+guard).bind(scope.epoch,scope.pilotId,scope.epoch).first();
}
const at=(o,room,x,y)=>o?.room===room&&o.x===x&&o.y===y;
const scene=(value,id)=>{
 if(!value)return null;
 if(value.localId!==id||typeof value.room!=='string'||typeof value.phase!=='string'||![value.x,value.y,value.walkedMetres].every(Number.isFinite)||value.walkedMetres<0||
   !Array.isArray(value.visitedRooms)||value.visitedRooms.length>4||value.visitedRooms.some(x=>typeof x!=='string'))return null;
 return {localId:id,phase:value.phase,room:value.room,x:value.x,y:value.y,walkedMetres:value.walkedMetres,visitedRooms:value.visitedRooms.slice()};
};
// Does not grant permission. Explicitly enabled only after root has separately
// approved the isolated academic trial. Manifest identity is a verified map
// candidate, not yet an admitted student or an inferred enrollment.
export async function bootstrapApprovedAcademicStudent(db,scope,approval,authority){
 if(authority!==protectedAcademicEnrollmentBootstrap||!validScope(scope)||approval?.approved!==true||approval.mode!=='isolated-nonplayer-v1'||approval.pilotId!==scope.pilotId||approval.epoch!==scope.epoch||
  approval.teacherLocalId!==teacherId||approval.studentLocalId!==academicStudentCandidate.localId||!key(approval.proofId))return no('academic-bootstrap-not-authorized');
 try{
  if(!await head(db,scope))return no('academic-pilot-not-admitted');
  const {teacherLocalId:_,...proof}=academicStudentCandidate;
  // The immutable pilot proof identifier is selected by protected internal
  // bootstrap after approval, not supplied by any player or HTTP action.
  return await registerApprovedPilotStudent(db,scope,{...proof,proofId:approval.proofId},academicBootstrap);
 }catch{return no('academic-bootstrap-unavailable')}
}
async function readClass(db,scope,teacherLocalId,h){
 const q=await db.prepare('SELECT l.started_at,l.course FROM pop_pilot_academic_lessons l WHERE l.pilot_id=? AND l.epoch=? AND l.teacher_id=? AND l.student_id=? AND '+guard).bind(scope.pilotId,scope.epoch,teacherLocalId,academicStudentCandidate.localId,scope.pilotId,scope.epoch).first();
 if(!q)return null;
 try{
  const course=JSON.parse(q.course);
  if(course?.teacherRole!=='instructor'||course.studentRole!=='attendee'||course.verified?.ok!==true||course.verified.service!=='lesson'||
   !Number.isSafeInteger(course.course?.start)||q.started_at!==course.course.start||course.course.end!==q.started_at+3600000||q.started_at>h.worldMs)return false;
  return {service:'授课',teacherRole:'instructor',studentRole:'attendee',startedAt:q.started_at,endsAt:course.course.end,
   phase:h.worldMs<course.course.end?'active':'elapsed-unclosed',completed:false,payable:false};
 }catch{return false}
}
// Historical DTO only. At the end of a shift the live owner quite correctly
// closes the current attendance/teaching command path. The durable class may
// still have time remaining. Never revive current duty, commands or payroll.
async function readClosedShiftClass(db,scope,selection,h){
 const first=(sql,...args)=>db.prepare(sql).bind(...args).first(),base=[scope.pilotId,scope.epoch];
 // Join exact course/lesson-start/scene/student state in one D1 read. A stale
 // pose, different generation, missing enrollment or unrelated receipt leaves
 // no row. The guard also rejects mixed formal databases.
 const row=await first(`SELECT l.request_id,l.started_at,l.course,l.teacher_cid,l.student_cid,
 a.teacher_gen,a.teacher_identity_rev,a.student_proof_rev,a.expected_ms,a.expected_motion,
 a.expected_teacher_seq,a.expected_student_seq,a.teacher_body,a.student_body,
 t.actor_index,t.seq AS teacher_seq,s.seq AS student_seq,s.generation AS student_gen,s.home_plot,s.city AS student_city,s.proof_revision,s.proof_id
 FROM pop_pilot_academic_lessons l
 JOIN pop_pilot_academic_actions a ON a.pilot_id=l.pilot_id AND a.epoch=l.epoch AND a.request_id=l.request_id
  AND a.op='lesson-start' AND a.teacher_id=l.teacher_id AND a.teacher_cid=l.teacher_cid AND a.lesson=l.course AND a.expected_ms=l.started_at
 JOIN pop_pilot_scene_state t ON t.pilot_id=l.pilot_id AND t.epoch=l.epoch AND t.local_id=l.teacher_id
  AND t.cid=l.teacher_cid AND t.generation=a.teacher_gen AND t.seq=a.expected_teacher_seq+1 AND t.body=a.teacher_body
 JOIN pop_pilot_academic_student s ON s.pilot_id=l.pilot_id AND s.epoch=l.epoch AND s.local_id=l.student_id
  AND s.cid=l.student_cid AND s.proof_revision=a.student_proof_rev AND s.seq=a.expected_student_seq AND s.state=a.student_body
 WHERE l.pilot_id=? AND l.epoch=? AND l.teacher_id=? AND l.student_id=? AND `+guard,...base,selection,academicStudentCandidate.localId,...base);
 if(!row||!key(row.request_id)||!key(row.proof_id)||row.student_city!==2||row.home_plot!==academicStudentCandidate.homePlotId||
   row.student_gen!==academicStudentCandidate.generation||row.proof_revision!==academicStudentCandidate.proofRevision||
   !Number.isSafeInteger(row.expected_ms)||!Number.isSafeInteger(row.expected_motion)||row.expected_ms>h.worldMs||row.expected_motion>h.motionMs)return null;
 const teacher=JSON.parse(row.teacher_body),student=JSON.parse(row.student_body),classRecord=JSON.parse(row.course);
 const id=await readPilotLocalIdentity(db,{...scope,localId:selection});
 if(!id?.ok||id.synthetic!==true||id.formal!==false||id.cid!==row.teacher_cid||id.generation!==row.teacher_gen||id.revision!==row.teacher_identity_rev||id.actorIndex!==row.actor_index||
   !Array.isArray(id.blocked)||id.blocked.length||teacher.localId!==selection||teacher.cid!==id.cid||teacher.generation!==id.generation||teacher.identityRevision!==id.revision||
   teacher.actorIndex!==id.actorIndex||teacher.seq!==row.teacher_seq||teacher.phase!=='teaching'||teacher.room!=='district-2-5:2'||teacher.position?.[0]!==420||teacher.position?.[1]!==250||
   teacher.academic?.phase!=='arrived'||teacher.academic.crossedDoors!==1||teacher.academic.room!==teacher.room||teacher.academic.position?.[0]!==420||teacher.academic.position?.[1]!==250||
   student.localId!==academicStudentCandidate.localId||student.cid!==row.student_cid||student.generation!==row.student_gen||student.seq!==row.student_seq||
   student.phase!=='arrived'||student.room!==teacher.room||student.position?.[0]!==193||student.position?.[1]!==248||student.crossedDoors!==3)return null;
 const home=readLocalResidentEvidence({city:2,localId:academicStudentCandidate.localId});
 if(!home.ok||home.mapIdentity.student!==true||home.home.plotId!==row.home_plot||row.student_cid!=='npc-pilot-student:'+scope.pilotId+':'+scope.epoch+':'+student.localId+':g'+student.generation)return null;
 const economy=createD1OccupationEconomy(db,{requestedScope:occupationEconomyScope,pilotId:scope.pilotId,epoch:scope.epoch,serverPrincipal:'protected-classroom-history'});
 const a=await economy.readAssignmentForSubject({localId:selection,cid:id.cid,generation:id.generation,identityRevision:id.revision});
 if(!a||a.active!==true||a.formal!==false||a.sector!==5||!['base:0','base:1'].includes(a.roleKey)||a.site?.plotId!=='district-2-5'||a.site.floor!==1||
   a.assignmentId!==teacher.assignmentId||a.assignmentRevision!==teacher.assignmentRevision||a.employerId!==teacher.employerId||a.employerContractRevision!==teacher.employerRevision||a.roleKey!==teacher.roleKey)return null;
 // This is specifically the CLOSE of the original duly checked-in shift, not
 // an arbitrary failure of the live view or leave flag within that shift.
 const shiftStart=classRecord.shiftStart,shift=a.shifts?.[a.shiftGroup],shiftEnd=shiftStart+(shift?.durationMinutes??0)*60000;
 if(!Number.isSafeInteger(shiftStart)||!Number.isSafeInteger(shift?.durationMinutes)||shift.durationMinutes<1||!Number.isSafeInteger(shiftEnd)||
   h.worldMs<shiftEnd||row.started_at<shiftStart||row.started_at>=shiftEnd||
   classRecord.teacherRole!=='instructor'||classRecord.studentRole!=='attendee'||classRecord.reference!=='lesson:2:'+row.started_at||
   classRecord.course?.start!==row.started_at||classRecord.course.end!==row.started_at+3600000||classRecord.studentLesson?.city!==2||classRecord.studentLesson.start!==row.started_at||
   classRecord.verified?.ok!==true||classRecord.verified.service!=='lesson'||classRecord.verified.performedAt!==row.started_at||
   classRecord.verified.completedShift!==false||classRecord.verified.payable!==false)return null;
 const receipts=await db.prepare(`SELECT kind,request_id,reference_key,proof_key,performed_at FROM pop_pilot_duty_receipt
  WHERE epoch_id=? AND actor_index=? AND cid=? AND generation=? AND assignment_id=? AND assignment_rev=? AND employer_id=? AND employer_rev=? AND role_key=? AND shift_start=?
   AND (kind='checkin' OR (kind='service' AND request_id=?)) AND `+guard)
  .bind(scope.epoch,id.actorIndex,id.cid,id.generation,a.assignmentId,a.assignmentRevision,a.employerId,a.employerContractRevision,a.roleKey,shiftStart,'academic:'+row.request_id,...base).all();
 const check=receipts.results?.filter(x=>x.kind==='checkin'),service=receipts.results?.filter(x=>x.kind==='service');
 if(check?.length!==1||service?.length!==1||!Number.isSafeInteger(check[0].performed_at)||check[0].reference_key!=='desk'||check[0].performed_at<shiftStart||check[0].performed_at>row.started_at||
   service[0].reference_key!=='lesson:'+classRecord.reference||service[0].proof_key!=='teacher:'+row.request_id||service[0].performed_at!==row.started_at)return null;
 const t=scene({localId:teacher.localId,phase:teacher.phase,room:teacher.room,x:teacher.position[0],y:teacher.position[1],walkedMetres:teacher.academic.walked/24,visitedRooms:teacher.academic.visitedRooms},selection);
 const s=scene({localId:student.localId,phase:student.phase,room:student.room,x:student.position[0],y:student.position[1],walkedMetres:student.walked/24,visitedRooms:student.visitedRooms},student.localId);
 const l=await readClass(db,scope,selection,h);
 if(!t||!s||!l||!exact(h,await head(db,scope),headKeys))return null;
 return {ok:true,formal:false,clock:'private-discrete-test-clock',worldMs:h.worldMs,motionMs:h.motionMs,sceneRevision:h.sceneRevision,
  historicalOnly:true,currentDuty:false,teacher:t,student:s,lesson:l,payable:false,completedShift:false,capabilities:noCaps()};
}
export function createProtectedAcademicAdapter({enabled=false}={}){
 const readView=async(db,scope,selection)=>{
  if(enabled!==true||!validScope(scope)||!validSelector(selection))return no('academic-not-enabled');
  try{
   const h=await head(db,scope);if(!h)return no('academic-pilot-not-admitted');
   const owner=createPilotAcademicOwner(db,scope),raw=await owner.view(selection);
   if(!raw.ok){const historical=await readClosedShiftClass(db,scope,selection,h);return historical??no(raw.code??'academic-authority-unavailable');}
   const t=scene(raw.teacher,teacherId),s=scene(raw.student,academicStudentCandidate.localId),l=await readClass(db,scope,selection,h);
   if(!t||raw.student&&!s||l===false||!exact(h,await head(db,scope),headKeys))return no('academic-snapshot-changed');
   // Hints only. Actual actions always revalidate private identity, assignment,
   // class state, location, authority, head CAS and replay inside the owner.
   const inClass=at(t,'district-2-5:2',420,250),inStudentSeat=at(s,'district-2-5:2',193,248);
   const capabilities=l?noCaps():{
    'prepare-class':t.phase==='arrived'&&at(t,'district-2-5:1',420,250),
    'advance-teacher':['desk-prep','teaching-transit'].includes(t.phase),
    'start-student':s===null,
    'advance-student':!!s&&['home-interior','street','work-interior'].includes(s.phase),
    'perform-lesson':t.phase==='classroom-ready'&&inClass&&s?.phase==='arrived'&&inStudentSeat
   };
   return {ok:true,formal:false,clock:'private-discrete-test-clock',worldMs:h.worldMs,motionMs:h.motionMs,sceneRevision:h.sceneRevision,
    teacher:t,student:s,lesson:l,payable:false,completedShift:false,capabilities};
  }catch{return no('academic-owner-unavailable')}
 };
 const run=async(action,db,scope,q)=>{
  if(enabled!==true||!validScope(scope)||!Object.hasOwn(actionMap,action)||!validRequest(q))return no('academic-action-not-authorized');
  try{
   if(!await head(db,scope))return no('academic-pilot-not-admitted');
   const owner=createPilotAcademicOwner(db,scope);
   // Do not gate idempotent retries on current capability booleans; after a
   // successful phase change an earlier legitimate request is still replayable.
   const result=await owner[actionMap[action]]({requestId:q.requestId,selection:q.selection});
   const view=await readView(db,scope,q.selection);
   return {ok:result.ok===true,code:result.ok?null:result.code??'academic-action-unavailable',
    replayed:result.replayed===true,formal:false,clock:'private-discrete-test-clock',
    // Prefer the CURRENT read view rather than the historical replay snapshot.
    academic:view,capabilities:view.capabilities,payable:false,completedShift:false};
  }catch{return no('academic-owner-unavailable')}
 };
 return Object.freeze({readView,actions:Object.freeze(Object.fromEntries(actions.map(action=>[action,(db,scope,q)=>run(action,db,scope,q)])))});
}
