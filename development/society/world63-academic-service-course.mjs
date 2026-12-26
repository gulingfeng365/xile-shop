// The existing academic owner retains the classroom and the original school
// owner marks all campus coursework, practice and final exam papers. This
// adapter adds assignment review, a real transfer walk and evidence links.
import {academicScope,academicSite,office,hall,lectureSeat,researchCampus} from './world63-academic-service-plan.mjs';
import {pilotSceneMap,pilotScenePath,pilotSceneAdvance,stepMs} from './world63-occupation-pilot-scene.mjs';
import {width,originY} from '../../site/city2d-region.js';
import {desks} from '../../site/city2d-lesson.js';
import {schooling} from './qualifications.mjs';
import {requirements,subjects} from '../../site/city2d-schools.js';
import {careerScope} from './world63-career-mobility.mjs';
import {createPopulationLifecycle,planPopulationLifecycleTransition,approvedLifecycleEvidence} from './world63-occupation-lifecycle.mjs';

const {epoch}=academicScope,city=2,desk=[420,250],exit=[420,490],stairs=[630,450],landing=[161,490];
const seatPoint=(v,room,p)=>v?.room===room&&v.position?.[0]===p[0]&&v.position?.[1]===p[1]&&v.phase==='arrived';
const ensure=(ok,msg='academic proof missing')=>{if(!ok)throw Error(msg)};
const actionSet={
 admission:['enroll','base:3','核准研究院联合课程入学'],
 lecture:['attendance','extra:assistant-teacher','核对完整课堂出勤'],
 grade:['mark','extra:assistant-teacher','批阅课堂作业'],
 travel:['walk-campus','student','从大学步行到研究院'],
 campus:['campus-class','student','在本院一楼签到上课'],
 stairs:['walk-workshop','student','上楼前往实训台'],
 workshop:['internship','student','领取实习任务'],
 retry:['repeat-practice','student','重新领取实习任务'],
 verify:['verify-practice','base:2','核验实习成绩和实训记录'],
 exam:['exam','student','领取博士答辩试卷'],
 archive:['archive','base:3','复核毕业记录和求职资格']
};
const homework={title:'银杏观察课中，叶柄处的两条细脉有什么变化？',choices:['逐渐分开','合成一个圆环','完全消失']};
const answers=['a','b','c'];
export const courseActions=Object.freeze([...Object.values(actionSet).map(row=>row[0]),
 ...['homework','practice','defense'].flatMap(key=>answers.map(a=>key+'-'+a))]);
export function courseOptions(phase,body){
 const row=actionSet[phase];
 if(row)return [{action:row[0],roleKey:row[1],label:row[2]}];
 const paper=phase==='homework'||phase==='revise'?homework:body.person?.students?.self?.question;
 if(!paper||paper.choices?.length!==3||!['homework','revise','practice','defense'].includes(phase))return [];
 return paper.choices.map((label,i)=>({action:(phase==='revise'?'homework':phase)+'-'+answers[i],
  roleKey:'student',question:paper.title,label}));
}

export const classroomOccupants=()=>desks.map(([x,y])=>({room:hall,position:[x,y]}));
const path=(room,a,b)=>pilotScenePath(pilotSceneMap(),room,city,a,b);
export function hallPaths(from,to){
 return [path(office,from,stairs),path(hall,landing,to)];
}
export function travelToPost(start,post,others,k,requestId){
 const segments=post.room===office?[path(office,start.position,post.point)]:hallPaths(start.position,post.point);
 ensure(segments.every(Boolean)&&seatPoint(start,office,desk)&&start.crossedDoors===2);
 let ticks=0,v={...start,segments,phase:'work-interior',segment:0,cursor:0};
 while(ticks<6&&v.phase!=='arrived'){
  v=pilotSceneAdvance(pilotSceneMap(),v,[...others,...classroomOccupants()],
   {worldMs:k.world_ms+ticks*stepMs,motionMs:k.motion_ms+ticks*stepMs});
  ticks++;
 }
 ensure(seatPoint(v,post.room,post.point)&&v.walked>start.walked&&v.waitMs===start.waitMs);
 return {ticks,body:{...v,lastReceipt:requestId}};
}
function campusDoor(site){
 const t=pilotSceneMap().at(site.i*width,originY(site.j)),plot=site.id??site.plotId;
 const lot=t?.lots?.find(x=>x.plotId===plot),door=t?.stops?.[plot]?.slice(0,2);
 ensure(door?.length===2&&lot?.use==='education'&&lot.city===city&&!lot.closed);
 return door;
}
function startTrip(v,campus,workshop){
 const r=campus.id+':1';
 const gate=campusDoor(campus);
 let segments;
 if(workshop){
  ensure(seatPoint(v,r,desk)&&v.crossedDoors===6);
  segments=[path(r,desk,stairs),path(campus.id+':2',exit,desk)];
 }else{
  ensure(seatPoint(v,hall,lectureSeat)&&v.crossedDoors===3);
  // Downstairs from the district classroom actually lands next to the
  // ground-floor exit in city2d.enterFloor. Both door crossings are kept.
  const door=campusDoor(addressForUniversity());
  segments=[path(hall,lectureSeat,landing),path(office,exit,exit),path('street',door,gate),path(r,exit,desk)];
 }
 ensure(segments.every(Boolean));
 return {...v,segments,phase:'work-interior',segment:0,cursor:0};
}
import {address} from '../../site/city2d-jobs.js';
function addressForUniversity(){
 const place=address(city,5);ensure(place?.id===academicSite.plotId);return place;
}
function campusStep(k,requestId,workshop,others){
 const campus=researchCampus();
 let ticks=0,v=JSON.parse(k.student_state);
 ensure(v.seq===k.student_seq&&v.cid===k.student_cid&&v.city===city&&v.localId===k.student_id);
 if(v.phase==='arrived')v=startTrip(v,campus,workshop);
 while(v.phase!=='arrived'&&ticks<4){
  v=pilotSceneAdvance(pilotSceneMap(),v,others,{worldMs:k.world_ms+ticks*stepMs,motionMs:k.motion_ms+ticks*stepMs});
  ticks++;
 }
 if(v.phase==='arrived')ensure(seatPoint(v,campus.id+(workshop?':2':':1'),desk)&&v.crossedDoors===(workshop?7:6));
 return {ticks,motion:{...v,lastReceipt:requestId}};
}

// Ask the original lifecycle planner about one existing, non-working learner.
// Persist only its signed-off transition projection. No parallel POP balance,
// labor-market entry, certificate, vacancy or appointment is created here.
function lifecycle(group,k,body,requestId,graduated){
 const who=k.student_cid,age=body.admission.age,education=body.admission.education;
 const c={id:who,revision:1,city,districtId:group.districtId,count:1,status:'otherInactive',age,education,
  experience:0,minWage:0,certificates:[],preferences:Array(12).fill(0),job:null};
 const membershipKey=body.admission.proofId;
 const m={source:'approved-synthetic-cohort-membership',verified:true,cohortId:who,cohortRevision:1,count:1,
  membershipKey,membershipRevision:1,memberKeys:[who],ageAnchor:age,anchorWorldMs:body.enrolledAt,
  lastWorldMs:body.enrolledAt,clockRevision:0,schooling:null};
 const result=createPopulationLifecycle({scope:careerScope,formal:false,epoch,revision:0,workingAge:18,
  retirementAge:65,groups:[group],cohorts:[c],employers:[]},[m],approvedLifecycleEvidence);
 ensure(result.ok,result.reason);
 let state=result.state;
 function commit(action,eventId,when,evidence){
  const intent={action,eventId,epoch,expectedRevision:state.revision,cohortId:who,cohortRevision:state.career.cohorts[0].revision};
  const proof={...intent,scope:'isolated-world63-lifecycle-evidence-v1',approved:true,synthetic:true,formal:false,
   membershipKey,membershipRevision:1,count:1,worldMs:when,sourceRef:'study:'+eventId,
   complete:true,membershipVerified:true,schoolId:body.admission.school,...evidence};
  const r=planPopulationLifecycleTransition(state,intent,proof,approvedLifecycleEvidence);ensure(r.ok,r.reason);
  state=r.next;return r.receipt;
 }
 const enrollment=commit('enroll',body.enrollmentId,body.enrolledAt,
  {source:'approved-synthetic-school-register',mode:'full-time',enrollmentConfirmed:true});
 if(!graduated)return enrollment;
 ensure(JSON.stringify(enrollment)===JSON.stringify(body.enrollment));
 return commit('graduate',requestId,k.world_ms,
  {source:'approved-synthetic-diploma-register',educationLevel:20,diplomaVerified:true});
}

export function advanceCourse(k,op,requestId,others){
 const b=JSON.parse(k.course_body),campus=researchCampus(),state={now:k.world_ms,nextPaper:b.nextPaper??0};
 const spot=k.student_state?JSON.parse(k.student_state):null;
 const choice=answers.indexOf(op.split('-').at(-1)),group=()=>JSON.parse(k.group_body);
 const school=(action,fields={})=>{
  const message=schooling(state,b.person,{op:action,person:'self',...fields},spot?
   {room:spot.room,x:spot.position[0],y:spot.position[1]}:null,ensure);
  b.nextPaper=state.nextPaper;b.lastResult=message;
 };
 let phase=k.phase,ticks=0,motion=null;
 ensure(campus&&b.admission.school===campus.index);
 const student=b.person?.students.self;
 switch(phase){
  case 'admission':
   // An explicitly approved incoming research student, not automatic entry
   // from a new primary-school account or an inferred earlier diploma.
   ensure(k.seats===1&&b.admission.age===25&&b.admission.mastery===35&&b.admission.education===19);
   b.enrolledAt=k.world_ms;b.enrollmentId=requestId;
   b.enrollment=lifecycle(group(),k,b,requestId,false);
   b.person={energy:80,students:{self:{school:campus.index,mastery:b.admission.mastery,diplomas:[]}}};
   school('major',{major:7});phase='lecture';break;
  case 'lecture':
   ensure(k.lesson_start&&k.world_ms>=k.lesson_start+3600000&&seatPoint(spot,hall,lectureSeat));
   b.attended={lesson:k.lesson_id,start:k.lesson_start,end:k.lesson_start+3600000,receipt:requestId};
   phase='homework';break;
  case 'homework':case 'revise':
   ensure(choice>=0&&seatPoint(spot,hall,lectureSeat)&&b.attended&&(!b.attempts?k.notebooks===1:true));
   b.attempts=(b.attempts??0)+1;b.assignment={choice,receipt:requestId};phase='grade';break;
  case 'grade':
   ensure(b.assignment&&seatPoint(spot,hall,lectureSeat));
   b.homeworkScore=b.assignment.choice===0?100:0;
   if(b.homeworkScore===100){school('review');phase='travel'}
   else{b.lastResult='作业待订正，可在原练习册上修改。';phase='revise'}
   break;
  case 'travel':case 'stairs':{
   const workshop=phase==='stairs';
   ({motion,ticks}=campusStep(k,requestId,workshop,others));
   if(motion.phase==='arrived')phase=workshop?'workshop':'campus';break;
  }
  case 'campus':
   ensure(seatPoint(spot,campus.id+':1',desk)&&b.homeworkScore===100);
   school('attend');phase='stairs';break;
  case 'workshop':case 'retry':
   ensure(seatPoint(spot,campus.id+':2',desk)&&student.coursework?.[5]?.attend===1);
   school('practice');phase='practice';break;
  case 'practice':case 'defense':
   ensure(seatPoint(spot,campus.id+':2',desk)&&choice>=0&&student.question);
   school('answer',{answer:choice,ticket:student.question.ticket});
   phase=phase==='practice'?(student.practice?'verify':'retry'):(student.finished?'archive':'exam');
   break;
  case 'verify':
   ensure(student.practice===true&&student.major===7&&student.coursework[5].practice===1&&seatPoint(spot,campus.id+':2',desk));
   b.placement={subject:subjects[student.major],receipt:requestId,verifiedAt:k.world_ms};phase='exam';break;
  case 'exam':
   ensure(b.placement&&seatPoint(spot,campus.id+':2',desk));school('exam',{target:campus.index});phase='defense';break;
  case 'archive':{
   const diploma=student.diplomas[0];
   ensure(b.placement&&student.finished&&student.diplomas.length===1&&diploma.school===campus.index&&
    diploma.practice&&diploma.score>=82&&diploma.major===7);
   b.graduation=lifecycle(group(),k,b,requestId,true);
   // Compare the same established industry qualification screen. This is
   // an application prerequisite, not evidence that there is an open job.
   const firm={sector:7},before=requirements(firm,0,{}),after=requirements(firm,0,b.person);
   b.eligibility={sector:7,specialty:subjects[7],requiredBefore:before.pass,requiredAfter:after.pass,
    specialtyCredit:after.specialty,education:b.graduation.educationAfter,grantsJob:false,grantsLicense:false,paid:0};
   phase='completed';break;
  }
  default:throw Error('invalid academic stage');
 }
 return {phase,ticks,motion,body:b};
}
