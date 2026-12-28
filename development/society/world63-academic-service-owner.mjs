// One protected synthetic rehearsal. Retain the deployed teacher scene,
// learner, lesson, applications, work intervals, exam and wage owners.
import {academicCatalog as catalog,academicScope as scope,academicEmployer as employerId,academicDistrict as districtId,
 academicMarker,faculty,teacher,planAcademicUnit,researchCampus} from './world63-academic-service-plan.mjs';
import {advanceCourse,courseActions,courseOptions,travelToPost,classroomOccupants} from './world63-academic-service-course.mjs';
import {createPilotOccupationCoordinator} from './world63-occupation-coordinator.mjs';
import {readPilotLocalIdentity} from './world63-occupation-pilot-identity-d1.mjs';
import {occupationEconomyScope} from './world63-occupation-economy-contract.mjs';
import {createD1OccupationEconomy} from './world63-occupation-economy-d1.mjs';
import {createPilotSceneOwner,pilotSceneMap,pilotSceneAdvance} from './world63-occupation-pilot-scene.mjs';
import {academicStudentCandidate} from './world63-occupation-pilot-academic-orchestration.mjs';
import {createPilotAcademicOwner} from './world63-occupation-pilot-academic.mjs';
import {createPilotPayrollCoordinator} from './world63-occupation-pilot-payroll.mjs';
import {createD1OccupationWorkOwner,workD1Scope} from './world63-occupation-work-d1.mjs';
import {blocker} from '../../site/city2d-geometry.js';

const {pilotId,epoch}=scope,principal='server:'+pilotId;
const learner=Object.freeze({localId:academicStudentCandidate.localId,key:'student',title:'研究生'});
const find=key=>faculty.find(p=>p.key===key)??(key==='student'?learner:null);
const plan=planAcademicUnit({kind:'university',population:50461,pupilDemand:8121,eligibleLearners:1,
 studentSeats:1,trainingSeats:1,staffStations:4,shiftBudget:100,districtVacancies:162,approvedRoles:faculty.map(p=>p.key)});
const policy={approvalId:pilotId,principal,workingAge:18,retirementAge:65,syntheticOnly:true,
 employers:[{id:employerId,city:2,districtId,sector:5,capacity:4,open:true,syntheticOnly:true,roleCatalog:catalog,
  roles:plan.posts.map(p=>({roleKey:p.key,policy:p.policy}))}]};
const payrollOps=['hold-shift','advance-work','settle-wage'];
const sceneOps={'start-commute':'startCommute','advance-commute':'advanceCommute','wait-for-shift':'waitForShift','check-in':'checkIn'};
const lectureOps={'student-start':'startStudent','student-step':'advanceStudent','teacher-prepare':'prepare',
 'teacher-step':'advanceTeacher','lesson-start':'performService'};
const labels={
 'seek-work':'申请岗位','start-commute':'从住处出发','advance-commute':'步行到校','wait-for-shift':'等候本班开始',
 'check-in':'到岗签到','take-post':'前往实际工位','hold-shift':'预留本班工资','advance-work':'记录本段工时',
 'settle-wage':'结算本班工资','student-start':'学生从住所出发','student-step':'步行前往大学教室',
 'teacher-prepare':'备课','teacher-step':'上楼前往讲台','lesson-start':'开始银杏观察课'
};
const studyLabel=op=>({
 enroll:'联合课程入学',attendance:'确认课堂出勤',mark:'批阅作业','campus-class':'研究院上课',
 internship:'领取实习任务','repeat-practice':'补做实习','verify-practice':'核验实习成绩',exam:'领取答辩试卷',
 archive:'复核毕业与报名资格','walk-campus':'校际步行','walk-workshop':'前往实训台'
})[op]??(op.startsWith('homework-')?'提交作业':op.startsWith('practice-')?'提交实习答案':'提交答辩答案');
export const academicOperations=Object.freeze([...Object.keys(labels),...courseActions]);
const no=reason=>({ok:false,formal:false,capabilities:[],reason});
const yes=details=>({ok:true,formal:false,synthetic:true,clock:'private-discrete-test-clock',...details});
const validId=id=>typeof id==='string'&&/^[A-Za-z0-9_-]{16,56}$/.test(id);

function owners(db){
 const permits=new Map();
 const economy=createD1OccupationEconomy(db,{requestedScope:occupationEconomyScope,pilotId,epoch,
  serverPrincipal:principal,additionalRoles:catalog,readAuthority:id=>permits.get(id)});
 const career=createPilotOccupationCoordinator({openEconomy:()=>economy,readApprovedConfig:()=>structuredClone(policy),
  readPilotIdentity:readPilotLocalIdentity,authorizeTransition:async(_db,_scope,{person,config,decision,command})=>{
   const member=faculty.find(p=>p.localId===person.localId);
   if(!member||!decision.ok||person.homePlotId!==member.homePlotId||member.key!==command.target.roleKey||
    command.target.employerId!==employerId||command.expectedGroupRevision!==member.slot||
    config.approvalId!==pilotId||command.named?.localId!==member.localId)return false;
   const {authorityId,requestId,...intent}=command;
   permits.set(authorityId,{scope:occupationEconomyScope,id:authorityId,epoch,kind:'transition',intent,approved:true,
    eligibilityVerified:true,qualificationVerified:true,assignmentAuthorized:true,materializedInSource:0});
   return true;
  }});
 const payroll=p=>createPilotPayrollCoordinator(db,{...scope,localIds:[p.localId],serverPrincipal:principal,
  clockMode:'approved-isolated-test-clock',authorize:({pilotId:id,selection,action})=>id===pilotId&&selection===p.localId&&
   faculty.includes(p)&&payrollOps.includes(action)});
 return {economy,career,payroll,scene:createPilotSceneOwner(db,scope,{economyOptions:{additionalRoles:catalog}}),
  classroom:createPilotAcademicOwner(db,scope)};
}
function requestFor(action,p,details={}){
 return {action,role:p.title,selection:p.localId,label:labels[action],...details};
}
const point=v=>v?{room:v.room,position:v.position,phase:v.phase,walkedMetres:(v.walked+(v.academic?.walked??0))/24,
 doors:v.crossedDoors+(v.academic?.crossedDoors??0)}:null;

export function createAcademicService(db){
 const {economy,career,scene,classroom,payroll}=owners(db);
 const stmt=(q,...args)=>args.length?db.prepare(q).bind(...args):db.prepare(q);
 const one=(q,...args)=>stmt(q,...args).first(),all=async(q,...args)=>(await stmt(q,...args).all()).results;
 const gate=()=>one(`SELECT c.revision,c.phase,c.seats,c.notebooks,c.placements,c.body AS course_body,c.last_request,
  c.student_cid,s.local_id AS student_id,s.seq AS student_seq,s.state AS student_state,
  h.world_version,h.scene_rev,h.world_ms,h.motion_ms,e.revision AS economy_rev,json_extract(e.body,'$.group') AS group_body,
  json_array_length(e.body,'$.assignments') AS hires,json_array_length(e.body,'$.shifts') AS started,
  (SELECT count(*) FROM json_each(e.body,'$.shifts') WHERE json_extract(value,'$.status')='paid') AS paid_count,
  v.body AS scene_body,l.request_id AS lesson_id,l.started_at AS lesson_start
  FROM pop_pilot_academic_course c JOIN pop_pilot_academic_student s ON s.cid=c.student_cid AND s.pilot_id=c.pilot_id AND s.epoch=c.epoch
  JOIN pop_pilot_duty_head h ON h.epoch_id=c.epoch AND h.scope='private-pop-duty-d1-v1'
  JOIN pop_pilot_economy_head e ON e.epoch=c.epoch AND e.pilot_id=c.pilot_id
  LEFT JOIN pop_pilot_scene_state v ON v.epoch=c.epoch AND v.pilot_id=c.pilot_id
  LEFT JOIN pop_pilot_academic_lessons l ON l.epoch=c.epoch AND l.pilot_id=c.pilot_id AND l.student_cid=c.student_cid
  WHERE c.pilot_id=? AND c.epoch=? AND s.local_id=? AND
   (c.revision=0 AND c.phase='admission' AND c.last_request IS NULL OR EXISTS(
    SELECT 1 FROM pop_pilot_academic_log proof WHERE proof.request_id=c.last_request
     AND proof.pilot_id=c.pilot_id AND proof.epoch=c.epoch AND proof.student_cid=s.cid
     AND proof.after_body=c.body AND proof.to_phase=c.phase AND proof.expected_rev+1=c.revision))
   AND (s.seq=-1 AND s.state IS NULL OR EXISTS(SELECT 1 FROM pop_pilot_academic_actions x
    WHERE x.pilot_id=s.pilot_id AND x.epoch=s.epoch AND x.op IN ('student-start','student-step') AND x.expected_student_seq+1=s.seq AND x.student_body=s.state)
    OR EXISTS(SELECT 1 FROM pop_pilot_academic_log motion WHERE motion.student_cid=s.cid
     AND motion.student_seq+motion.ticks=s.seq AND motion.student_motion=s.state AND motion.ticks>0))
   AND `+academicMarker,pilotId,epoch,learner.localId);
 const posts=()=>all(`SELECT p.local_id,p.role_key,p.body,w.shift_start,w.shift_end
  FROM pop_pilot_academic_post p LEFT JOIN pop_pilot_academic_station w ON w.post_request=p.request_id
  WHERE p.pilot_id=? AND p.epoch=? ORDER BY p.expected_world LIMIT 4`,pilotId,epoch);
 const occupants=async()=>[...classroomOccupants(),...(await posts()).map(r=>JSON.parse(r.body))];
 // The original payroll coordinator owns exact-start reservations. Its
 // convenience advance/settle actions accept one global hold only. For a
 // team, select one exact contract and call the same underlying measured
 // work owner and wage owner with that employee's sealed records.
 async function work(p,k,op,id){
  const hold=await one(`SELECT w.*,json_extract(e.body,'$.employers[0].revision') AS employer_rev
   FROM pop_pilot_work_held w JOIN pop_pilot_economy_head e USING(pilot_id,epoch)
   WHERE w.local_id=? AND w.role_key=? AND w.pilot_id=? AND w.epoch=? AND w.economy_rev=?`,p.localId,p.key,pilotId,epoch,k.economy_rev);
  if(!hold||hold.employer_id!==employerId||hold.shift_id!=='trial-wage:'+hold.actor_index+':'+hold.shift_start)
   return no('contract-required');
  const requestId='course-'+op+':'+p.slot+':'+id,authorityId='permit:'+requestId;
  const base={principal,localId:p.localId,shiftId:hold.shift_id};
  const clockMode='approved-isolated-test-clock';
  const measured=createD1OccupationWorkOwner(db,{requestedScope:workD1Scope,pilotId,epoch,serverPrincipal:principal,clockMode,
   readStepPermit:(key,intent)=>key===authorityId&&op==='advance-work'&&p.localId===teacher&&
    intent.localId===teacher&&intent.shiftId===hold.shift_id&&intent.worldVersion===k.world_version&&
    intent.sceneRevision===k.scene_rev&&intent.economyRevision===k.economy_rev&&intent.identityRevision===hold.identity_rev&&
    intent.fromWorldMs===k.world_ms&&intent.requestId===requestId?
    {id:key,scope:workD1Scope,approved:true,intent,clockMode}:null});
  if(op==='advance-work')return measured.advanceWork({...base,requestId,authorityId});
  if(k.phase!=='completed'||k.world_ms<hold.shift_end||op!=='settle-wage')return no('incomplete-shift');
  const sealed=await measured.readCompletedWork(base);if(!sealed.ok)return sealed;
  const target={principal,shiftId:hold.shift_id,expectedEmployerRevision:hold.employer_rev};
  const writer=createD1OccupationEconomy(db,{requestedScope:occupationEconomyScope,pilotId,epoch,serverPrincipal:principal,
   additionalRoles:catalog,readClock:async()=>{
    const now=await gate();
    return now?.world_version===k.world_version&&now?.scene_rev===k.scene_rev&&now?.economy_rev===k.economy_rev?
     {scope:occupationEconomyScope,epoch,worldMs:k.world_ms,paused:false}:null;
   },readAuthority:(key,kind)=>key===authorityId&&kind==='settle'?
    {scope:occupationEconomyScope,id:key,kind,epoch,approved:true,intent:target,attendanceRecord:sealed.attendanceRecord,
     serviceRecord:sealed.serviceRecord}:null});
  return writer.settleShift({...target,requestId,authorityId});
 }
 async function takePost(p,id,k){
  const d=await one('SELECT * FROM pop_pilot_work_desk WHERE local_id=? AND role_key=?',p.localId,p.key);
  if(!d||d.world_version!==k.world_version||p.localId===teacher||d.world_ms!==d.shift_start)return no('attendance-required');
  const current=await posts();
  if(current.length!==p.slot)return no('station-conflict');
  const {body,ticks}=travelToPost(JSON.parse(k.scene_body),p,current.map(r=>JSON.parse(r.body)),k,id);
  const values=[id,pilotId,epoch,p.localId,d.cid,p.key,d.shift_id,d.checkin_receipt,d.arrival_receipt,
   k.world_version,k.scene_rev,k.world_ms,k.motion_ms,k.economy_rev,ticks,k.scene_body,JSON.stringify(body)];
  const result=await one('INSERT INTO pop_pilot_academic_post VALUES('+values.map(()=>'?').join(',')+') RETURNING request_id',...values);
  return result?yes({posted:true}):no('station-conflict');
 }
 async function course(op,p,id,k){
  const v=JSON.parse(k.scene_body),other=[...await occupants(),v];
  const {phase,body,ticks,motion}=advanceCourse(k,op,id,other);
  const actor=p===learner?k.student_cid:(await one('SELECT cid FROM pop_pilot_academic_station WHERE local_id=? AND role_key=?',p.localId,p.key))?.cid;
  if(!actor)return no('missing-staff');
  const values=[id,op,pilotId,epoch,p.localId,actor,p.key,k.student_cid,k.student_seq,k.world_version,
   k.scene_rev,k.world_ms,k.motion_ms,k.economy_rev,k.revision,k.phase,phase,JSON.stringify(body),ticks,motion&&JSON.stringify(motion)];
  const r=await one('INSERT INTO pop_pilot_academic_log SELECT '+values.map(()=>'?').join(',')+' WHERE '+academicMarker+' RETURNING request_id',...values);
  return r?yes({recorded:true}):no('academic-state-changed');
 }
 async function describe(k){
  const trial=await economy.readTrial(),stationed=[],current=await posts();
  if(!trial.ok||trial.assigned!==k.hires||k.hires>faculty.length||current.length>3||!researchCampus())return no('invalid-school');
  for(const [i,s] of current.entries()){
   const p=faculty[i],v=JSON.parse(s.body);
   if(p.key!==s.role_key||s.local_id!==p.localId||v.room!==p.room||!p.point.every((n,i)=>v.position?.[i]===n)||
    v.localId!==p.localId||v.roleKey!==p.key||v.phase!=='arrived'||blocker(p.room,...p.point,pilotSceneMap(),true))return no('invalid-post');
   stationed.push({role:p.title,...point(v),onDuty:s.shift_start!=null&&k.world_ms>=s.shift_start&&k.world_ms<s.shift_end});
  }
  const b=JSON.parse(k.course_body),student=b.person?.students.self,v=k.scene_body&&JSON.parse(k.scene_body);
  const motion=k.student_state&&JSON.parse(k.student_state);
  if(motion&&(motion.localId!==k.student_id||motion.cid!==k.student_cid||motion.seq!==k.student_seq))return no('student-evidence-changed');
  const records=k.revision?await all(`SELECT l.op,l.role_key,l.expected_ms,l.to_phase FROM pop_pilot_academic_log l
    LEFT JOIN pop_pilot_duty_receipt d ON d.epoch_id=l.epoch AND d.request_id='study:'||l.request_id
    AND d.cid=l.actor_cid AND d.role_key=l.role_key AND d.kind='service' AND d.performed_at=l.expected_ms
    AND d.proof_key='study-receipt:'||l.request_id WHERE l.student_cid=? AND (l.role_key='student' OR d.cid IS NOT NULL)
    ORDER BY l.expected_rev LIMIT 256`,k.student_cid):[];
  if(records.length!==k.revision)return no('unverified-academic-record');
  const state={worldMs:k.world_ms,phase:k.phase,staffing:{offers:faculty.length,assigned:k.hires,stationed},
   worker:v&&{role:find(v.roleKey)?.title,...point(v)},student:{...point(motion),school:researchCampus().name,
    enrolled:!!b.enrollment&&!b.graduation,major:(student?.major??student?.diplomas[0]?.major)===7?'智能制造':null,energy:b.person?.energy??null,
    mastery:student?.mastery??null,homework:b.homeworkScore??null,attempts:b.attempts??0,
    placement:b.placement?.subject??null,score:student?.diplomas[0]?.score??null,graduated:!!b.graduation,
    eligibility:b.eligibility??null,lastResult:b.lastResult??null},
   lesson:k.lesson_start?{start:k.lesson_start,end:k.lesson_start+3600000,attended:!!b.attended}:null,
   records:records.map(r=>({operation:r.op,label:studyLabel(r.op),role:find(r.role_key)?.title,at:r.expected_ms})),
   resources:{seats:k.seats,notebooks:k.notebooks,placements:k.placements},paidWages:trial.wagesPaid,
   currency:trial.currency,tuition:0,settled:k.paid_count};
  const options=choices=>yes({...state,capabilities:choices.map(x=>x.action),choices,next:choices[0]});
  const step=(op,p,d)=>options([requestFor(op,p,d)]);
  const stop=blocked=>yes({...state,blocked,next:null,capabilities:[],choices:[]});
  if(k.hires<faculty.length){
   const p=faculty[k.hires],offer=await career.careerOptions(db,scope,p.localId);
   return offer.ok&&offer.state==='eligible-offer'&&offer.offer?.role===p.title?
    step('seek-work',p,{wageOffer:offer.offer.wagePerShift}):stop('no-funded-offer');
  }
  const p=faculty[current.length];
  if(k.started<faculty.length||p.localId!==teacher){
   const q=await scene.view(p.localId);if(!q.ok)return stop('appointment-or-scene-unavailable');
   const pose=q.scene;
   if(!pose)return step('start-commute',p);
   if(pose.phase!=='arrived')return step('advance-commute',p);
   if(pose.waitingForShift)return step('wait-for-shift',p);
   if(!pose.scheduledNow)return stop('shift-expired');
   if(!pose.confirmedOnDuty)return step('check-in',p);
   if(k.started===p.slot)return step('hold-shift',p);
   return step('take-post',p);
  }
  if(k.phase==='completed'){
   if(k.paid_count===4)return yes({...state,completed:true,next:null,choices:[],capabilities:[]});
   const instructor=await one('SELECT shift_end FROM pop_pilot_work_held WHERE local_id=?',teacher);
   if(!instructor)return stop('incomplete-work-evidence');
   if(k.world_ms<instructor.shift_end)return step('advance-work',p,{label:'在讲台完成课后教学记录'});
   return step('settle-wage',faculty[k.paid_count]);
  }
  if(stationed.some(r=>!r.onDuty))return stop('staff-unavailable');
  if(k.phase==='lecture'){
   if(!motion)return step('student-start',learner);
   if(motion.phase!=='arrived')return step('student-step',learner);
   if(v.phase==='arrived')return step('teacher-prepare',p);
   if(['desk-prep','teaching-transit'].includes(v.phase))return step('teacher-step',p);
   if(v.phase==='classroom-ready')return step('lesson-start',p);
   if(!k.lesson_start||v.phase!=='teaching')return stop('missing-lesson');
   if(k.world_ms<k.lesson_start+3600000)return step('advance-work',p,{label:'在岗授课'});
   if(!await one('SELECT 1 ok FROM pop_pilot_academic_review'))return stop('missing-teaching-interval');
  }
  if(k.phase==='exam'&&student?.retry>k.world_ms)return step('advance-work',p,{label:'答辩辅导与补考等待'});
  if(k.phase==='admission'&&!k.seats||k.phase==='homework'&&!k.notebooks||k.phase==='workshop'&&!k.placements)return stop('resource-unavailable');
  const available=courseOptions(k.phase,b).map(({action,roleKey,...details})=>requestFor(action,find(roleKey),details));
  return available.length?options(available):stop('no-active-study-step');
 }
 async function view(){
  try{
   const k=await gate();if(!k)return no('academic-scope-unavailable');
   const result=await describe(k),after=await gate();
   return after?.world_version===k.world_version&&after?.scene_rev===k.scene_rev&&after?.economy_rev===k.economy_rev?
    result:no('snapshot-changed');
  }catch{return no('academic-service-unavailable')}
 }
 async function previous(id){
  return one(`WITH activity(op,local_id) AS (
   SELECT op,actor_id FROM pop_pilot_academic_log WHERE request_id=?
   UNION ALL SELECT 'take-post',local_id FROM pop_pilot_academic_post WHERE request_id=?
   UNION ALL SELECT op,local_id FROM pop_pilot_scene_receipts WHERE request_id=?
   UNION ALL SELECT op,CASE WHEN op IN('student-start','student-step') THEN ? ELSE teacher_id END
    FROM pop_pilot_academic_actions WHERE request_id=?
   ),career(op,local_id) AS (
   SELECT 'check-in',b.actor_id FROM pop_pilot_duty_receipt d JOIN pop_pilot_duty_binding b
    ON d.epoch_id=b.epoch_id AND d.actor_index=b.actor_index WHERE d.request_id=? AND d.kind='checkin'
   UNION ALL SELECT 'seek-work',json_extract(intent,'$.named.localId') FROM pop_pilot_economy_receipts
    WHERE principal=? AND kind='transition' AND request_id=?
   UNION ALL SELECT 'advance-work',local_id FROM pop_pilot_work_interval
    WHERE principal=? AND substr(request_id,-length(?)-1)=':'||?
   UNION ALL SELECT CASE r.kind WHEN 'reserve' THEN 'hold-shift' ELSE 'settle-wage' END,b.actor_id
    FROM pop_pilot_economy_receipts r JOIN pop_pilot_duty_binding b
     ON json_extract(r.intent,'$.shiftId') LIKE 'trial-wage:'||b.actor_index||':%'
    WHERE r.principal=? AND r.kind IN ('reserve','settle') AND substr(r.request_id,-length(?)-1)=':'||?
   ) SELECT * FROM activity UNION ALL SELECT * FROM career LIMIT 1`,id,id,id,learner.localId,id,id,principal,id,
   principal,id,id,principal,id,id);
 }
 async function act(input){
  if(!input||Object.keys(input).sort().join(',')!=='action,requestId,selection'||!validId(input.requestId)||
   !academicOperations.includes(input.action))return no('invalid-command');
  const {action:op,requestId:id,selection}=input,p=[...faculty,learner].find(r=>r.localId===selection);
  if(!p)return no('actor-not-authorized');
  const replay=old=>old.op===op&&old.local_id===selection?yes({replayed:true}):no('request-conflict');
  try{
   const k=await gate();if(!k)return no('academic-scope-unavailable');
   const old=await previous(id);if(old)return replay(old);
   const current=await describe(k);
   if(!current.ok||!current.choices.some(q=>q.action===op&&q.selection===selection))return no(current.blocked??'action-not-ready');
   const q={selection,requestId:id};
   let r;
   if(op==='seek-work')r=await career.seekWork(db,scope,q);
   else if(Object.hasOwn(sceneOps,op))r=await scene[sceneOps[op]](q);
   else if(op==='take-post')r=await takePost(p,id,k);
   else if(op==='hold-shift')r=await payroll(p).operate(input);
   else if(payrollOps.includes(op))r=await work(p,k,op,id);
   else if(Object.hasOwn(lectureOps,op)){
    if(op==='student-step'||op==='teacher-step'){
     const pose=op==='teacher-step'?JSON.parse(k.scene_body).academic:JSON.parse(k.student_state);
     const h={worldMs:k.world_ms,motionMs:k.motion_ms},others=op==='teacher-step'?[JSON.parse(k.student_state)]:[JSON.parse(k.scene_body)];
     const movement=actors=>pilotSceneAdvance(pilotSceneMap(),pose,actors,h);
     // The old two-person owner retains final authority. Simulate additional
     // occupied stations as well and reject any conflicting step.
     if(JSON.stringify(movement(others))!==JSON.stringify(movement([...others,...await occupants()])))return no('occupied-classroom');
    }
    r=await classroom[lectureOps[op]]({selection:teacher,requestId:id});
   }else r=await course(op,p,id,k);
   if(r?.ok)return yes({replayed:r.replay===true||r.replayed===true});
   const winner=await previous(id);return winner?replay(winner):no(r?.code??r?.reason??'academic-action-unavailable');
  }catch{
   try{if(await gate()){const old=await previous(id);if(old)return replay(old)}}catch{}
   return no('academic-receipt-conflict');
  }
 }
 return Object.freeze({view,act});
}
