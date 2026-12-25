// Runtime-neutral adapter for the separately enabled private classroom
// rehearsal. No browser authentication or HTTP implementation here. The
// caller is the already-protected gateway and passes ONLY configured scope.
import {academicBootstrap,registerApprovedPilotStudent,createPilotAcademicOwner} from './world63-occupation-pilot-academic.mjs';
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
export function createProtectedAcademicAdapter({enabled=false}={}){
 const readView=async(db,scope,selection)=>{
  if(enabled!==true||!validScope(scope)||!validSelector(selection))return no('academic-not-enabled');
  try{
   const h=await head(db,scope);if(!h)return no('academic-pilot-not-admitted');
   const owner=createPilotAcademicOwner(db,scope),raw=await owner.view(selection);
   if(!raw.ok)return no(raw.code??'academic-authority-unavailable');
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
