// Isolated owner adapter for a scheduled lesson. The calling service is
// responsible for resolving one authorized subject, the employer, current
// immutable movement/attendance observations, and a transactionally shared
// room slot. This adapter stores no students, credentials, clocks or money.
import {campusVenue} from './world63-academic-service-campus-places.mjs';
import {readOccupationServiceEvent} from './world63-occupation-service-event.mjs';
import {schooling} from './qualifications.mjs';
import {schools,requirements} from '../../site/city2d-schools.js';
import {localDay} from '../../site/city2d-leisure.js';

const exercises={
 kindergarten:['红、黄、红、黄。接下来是什么颜色？','红','蓝','绿'],
 primary:['书架有三排，每排四本书，一共有几本？','12','7','10'],
 secondary:['地图上一厘米代表两公里，三厘米代表多远？','6 公里','5 公里','2 公里'],
 vocational:['实习时发现两份工单日期不一致，应先做什么？','核实原单据','直接覆盖','只保留一份'],
 research:['整理研究记录时，哪项有助于他人复核？','注明数据来源','删去原始记录','省略单位']
};
const key=s=>typeof s==='string'&&/^[a-zA-Z0-9._:-]{1,140}$/.test(s);
const number=(n,min=0)=>Number.isSafeInteger(n)&&n>=min;
const no=reason=>({ok:false,formal:false,reason});
const ok=extra=>({ok:true,formal:false,...extra});
class CampusError extends Error{}
function requireFact(value,code){if(!value)throw new CampusError(code)}
const at=(who,station)=>who?.room===station.room&&who.x===station.position[0]&&who.y===station.position[1];
const stamp=(a,h)=>a?.epochId===h.epochId&&a.worldVersion===h.worldVersion&&a.sceneRevision===h.sceneRevision&&
 a.sampleWorldMs===h.worldMs;
const linked=(a,b)=>a?.id===b.id&&a.cid===b.cid&&a.generation===b.generation;
const personKey=p=>({id:p.id,cid:p.cid,generation:p.generation});
const sameSession=(a,p)=>a?.epochId===p.head.epochId&&a.slot===p.slot.id&&a.learner===p.learner.cid&&
 a.generation===p.learner.generation;

// Ordinary classroom operations continue to use the existing university
// pilot. Campus courses use the same school owner for enrolment, attendance,
// workshop papers, exams and any eventual job-application credit.
function validate(frame,place){
 const {head:h,slot,learner:l,duty:d,authority:a}=frame;
 requireFact(h?.epochId?.startsWith('synthetic.')&&key(h.epochId)&&number(h.worldVersion,1)&&
  number(h.sceneRevision,1)&&number(h.worldMs,1)&&h.paused===false&&frame.formal===false,'clock-unavailable');
 requireFact(key(slot?.id)&&number(slot.revision)&&number(slot.startMs,1)&&
  number(slot.closeMs,slot.startMs+place.minutes*60000+1)&&slot.closeMs<=slot.startMs+14400000&&
  h.worldMs>=slot.startMs&&h.worldMs<slot.closeMs&&
  slot.approved===true&&slot.employerId===d?.employerId&&slot.room===place.room&&
  slot.seat===place.student.id&&slot.staff===place.staff.id&&slot.open===true&&
  slot.authorizedRole===place.roleKey&&slot.approvedCapacity===1,'room-not-approved');
 requireFact(a?.approved===true&&a.formal===false&&a.scope==='isolated-nonplayer-v1'&&
  a.epochId===h.epochId&&a.slot===slot.id&&number(a.revision,1)&&a.roleKey===place.roleKey&&
  a.assignmentRevision===d.assignmentRevision&&a.employerRevision===d.employerRevision&&
  a.employerId===slot.employerId&&a.staffCid===d.cid&&a.generation===d.generation&&
  a.qualified===true&&a.funded===true&&a.registered===true,'appointment-required');
 requireFact(d?.ok&&stamp(d,h)&&d.city===place.city&&d.sector===5&&d.roleKey===place.roleKey&&
  d.state==='working'&&d.confirmedOnDuty===true&&d.intent==='work'&&at(d,place.staff)&&
  number(d.shiftStart)&&number(d.shiftEnd,d.shiftStart+1)&&d.shiftStart<=slot.startMs&&
  d.shiftEnd>=slot.closeMs&&h.worldMs<d.shiftEnd,'teacher-not-present');
 requireFact(l?.ok&&key(l.cid)&&key(l.id)&&l.cid!==d.cid&&l.id!==d.id&&number(l.generation,1)&&
  l.city===place.city&&number(l.age,3)&&l.age<=120&&l.source==='authoritative-scene'&&stamp(l,h)&&
  l.active===true&&l.slot===slot.id&&l.admitted===true&&key(l.arrivalReceipt)&&key(l.enrollmentProof)&&
  at(l,place.student)&&number(l.revision,1),'learner-not-present');
 if(l.age<18)requireFact(l.guardian?.approved===true&&linked(l.guardian,l)&&l.guardian.slot===slot.id&&
  l.guardian.epochId===h.epochId&&number(l.guardian.expiresAt,h.worldMs)&&key(l.guardian.receipt),'guardian-required');
 if(place.kind==='kindergarten')requireFact(l.age<6,'age-not-eligible');
 else requireFact(l.age>=6,'age-not-eligible');
 const b=slot.book;
 requireFact(b&&number(b.seats)&&b.seats<=1&&number(b.notebooks)&&number(b.placements),'resources-unavailable');
 if(b.phase!=='open'){
  requireFact(linked(b.learner,l)&&linked(b.instructor,d)&&b.assignmentRevision===d.assignmentRevision&&
   b.employerRevision===d.employerRevision&&b.shiftStart===d.shiftStart&&b.enrollmentProof===l.enrollmentProof&&
   b.roleKey===place.roleKey&&b.schoolIndex===place.schoolIndex&&b.major===place.major&&b.kind===place.kind&&
   b.seats===0&&b.startMs===slot.startMs,'seat-occupied');
  const {event,performer,verified}=frame.opening??{};
  requireFact(event?.reference===b.lesson&&event.employerId===slot.employerId&&event.kind==='lesson'&&
   event.room===place.room&&event.at===b.startMs&&event.end===event.at+place.minutes*60000&&
   performer?.receiptId==='teach:'+b.openingId&&performer.reference===event.reference&&
   linked(performer,d)&&performer.roleKey===b.roleKey&&performer.assignmentRevision===b.assignmentRevision&&
   performer.employerRevision===b.employerRevision&&performer.shiftStart===b.shiftStart&&
   performer.epochId===h.epochId&&performer.worldVersion===b.version&&performer.sceneRevision===b.scene&&
   verified?.ok===true&&verified.service==='lesson'&&verified.performedAt===b.startMs&&
   !verified.payable&&!verified.completedShift,'lesson-unverified');
 }
}

// A point-in-time check-in or a future timestamp cannot stand in for a
// lesson. Every interval must attest both people in the same actual room.
export function confirmClass(frame,place,b){
 let cursor=b.startMs,version=b.version,scene=b.scene;
 const {head:h,attendance}=frame;
 const keys=new Set(),end=b.startMs+place.minutes*60000;
 requireFact(h.worldMs>=end&&Array.isArray(attendance)&&attendance.length>0&&attendance.length<=512,'attendance-required');
 for(const r of attendance){
  requireFact(r?.source==='employer-attendance'&&r.epochId===h.epochId&&r.slot===frame.slot.id&&
   r.lesson===b.lesson&&r.confirmed===true&&r.immutable===true&&key(r.receiptId)&&!keys.has(r.receiptId)&&
   r.startMs===cursor&&number(r.endMs,cursor+1)&&r.endMs<=Math.min(end,cursor+600000)&&
   number(r.worldVersion,version+1)&&r.worldVersion<=h.worldVersion&&
   number(r.sceneRevision,scene+1)&&r.sceneRevision<=h.sceneRevision&&
   linked(r.learner,b.learner)&&linked(r.instructor,b.instructor)&&at(r.learner,place.student)&&at(r.instructor,place.staff)&&
   r.roleKey===b.roleKey&&r.assignmentRevision===b.assignmentRevision&&r.employerRevision===b.employerRevision&&
   r.shiftStart===b.shiftStart&&r.employerId===frame.slot.employerId,'attendance-gap');
  keys.add(r.receiptId);cursor=r.endMs;version=r.worldVersion;scene=r.sceneRevision;
 }
 requireFact(cursor===end,'attendance-gap');
 return {start:b.startMs,end,receipts:[...keys]};
}

async function openClass(frame,place,b,requestId){
 const {head:h,duty:d,learner:l,slot}=frame;
 requireFact(b.seats===1&&b.notebooks>=1&&(place.major==null||b.placements>=1),'resources-unavailable');
 requireFact(slot.startMs===h.worldMs,'class-not-starting');
 const event={kind:'lesson',reference:'class:'+slot.id,employerId:d.employerId,city:place.city,room:place.room,
  at:h.worldMs,end:h.worldMs+place.minutes*60000,phase:'active'};
 const performer={...h,...personKey(d),source:'service-owner',principalKind:'npc',kind:'lesson',
  participation:'instructor',receiptId:'teach:'+requestId,employerId:d.employerId,roleKey:d.roleKey,
  assignmentRevision:d.assignmentRevision,employerRevision:d.employerRevision,shiftStart:d.shiftStart,
  reference:event.reference,performedAt:h.worldMs};
 const verified=await readOccupationServiceEvent(d,'lesson',{readHead:()=>h,readPerformer:()=>performer,
  readEvent:()=>({...h,source:'service-owner',event})});
 requireFact(verified?.ok===true&&!verified.payable&&!verified.completedShift,'lesson-unverified');
 Object.assign(b,{phase:'attending',openingId:requestId,lesson:event.reference,instructor:personKey(d),learner:personKey(l),
  enrollmentProof:l.enrollmentProof,assignmentRevision:d.assignmentRevision,employerRevision:d.employerRevision,
  shiftStart:d.shiftStart,roleKey:d.roleKey,kind:place.kind,schoolIndex:place.schoolIndex,major:place.major,
  startMs:h.worldMs,version:h.worldVersion,scene:h.sceneRevision,seats:0,notebooks:b.notebooks-1,
  placements:b.placements-Number(place.major!=null)});
 const origin=frame.authority.origin;
 return origin?{event,performer,verified,origin}:{event,performer,verified};
}

function homework(kind,revision){
 const row=exercises[kind],offset=revision%3;
 return {title:row[0],choices:[0,1,2].map(i=>row[1+(i+offset)%3])};
}
function question(b,p){
 const q=b.phase==='homework'?b.homework:p.students?.self?.question;
 if(!q||!['homework','practice','exam'].includes(b.phase))return null;
 return {title:q.title,choices:q.choices.slice()};
}
const action={open:'begin',attending:'attend',homework:'answer',marking:'mark',workshop:'practice',
 practice:'answer',graduation:'graduate',exam:'answer'};
function projection(frame){
 const b=frame.slot.book,retry=frame.person.students?.self?.retry;
 const retryAt=b.phase==='graduation'&&retry>frame.head.worldMs?retry:null;
 return {revision:frame.slot.revision,phase:b.phase,retryAt,next:retryAt?null:action[b.phase]??null,
  question:question(b,frame.person),attempts:b.attempts??0,studentWork:b.score??null,
  graduated:b.graduated===true,participated:b.phase==='complete',eligibility:b.eligibility??null,
  formal:false,grantsJob:false,grantsLicense:false,tuition:0,paid:0};
}
async function transition(frame,place,input){
 const {slot,head,learner}=frame,b=structuredClone(slot.book),p=structuredClone(frame.person);
 requireFact(input.revision===slot.revision&&action[b.phase]===input.action,'stale-course');
 const schoolState={now:head.worldMs,nextPaper:slot.nextPaper??0};
 const spot={room:learner.room,x:learner.x,y:learner.y};
 const school=(op,fields={})=>{
  try{return schooling(schoolState,p,{op,person:'self',...fields},spot,(ok)=>requireFact(ok,'school-refused'))}
  catch{throw new CampusError('school-refused')}
 };
 const record=()=>p.students?.self;
 const level=place.schoolIndex;
 const workshop=place.major!=null;
 let teaching=null;
 if(b.phase==='open'){
  if(place.kind==='primary'&&!record())school('enroll',{target:level});
  if(level!=null){
   const r=record();
   requireFact(r?.school===level&&!r.finished&&!r.graduated&&!r.question&&Array.isArray(r.diplomas)&&
    r.diplomas.every(d=>Number.isInteger(d.school)&&schools[d.school]),'enrolment-required');
   if(workshop){
    requireFact(r.coursework?.[place.stage]?.school===level&&r.coursework[place.stage].attend>0&&!r.practice,
     'first-floor-class-required');
    if(r.major==null)school('major',{major:place.major});
    requireFact(r.major===place.major,'wrong-workshop');
   }else requireFact(r.attend!==localDay(head.worldMs)&&r.review!==localDay(head.worldMs)&&p.energy>=6,'daily-class-unavailable');
  }
  teaching=await openClass(frame,place,b,input.requestId);
 }else if(b.phase==='attending'){
  b.attendance=confirmClass(frame,place,b);
  if(level!=null&&!workshop)school('attend');
  b.phase='homework';b.homework=homework(place.kind,slot.revision);
 }else if(b.phase==='homework'){
  b.attempts=(b.attempts??0)+1;b.choice=input.answer;b.phase='marking';
 }else if(b.phase==='marking'){
  b.score=b.homework.choices[b.choice]===exercises[place.kind][1]?100:0;
  if(!b.score)b.phase='homework';
  else if(level==null)b.phase='complete';
  else{
   if(record().review!==localDay(head.worldMs))school('review');
   b.phase=workshop?'workshop':record().mastery>=40&&slot.finalExamApproved===true?'graduation':'complete';
  }
 }else if(b.phase==='workshop'){
  school('practice');b.phase='practice';
 }else if(b.phase==='practice'||b.phase==='exam'){
  const practical=b.phase==='practice';
  school('answer',{ticket:record().question.ticket,answer:input.answer});
  if(practical){
   b.practicalScore=record().practice?100:0;
   b.phase=record().practice?(slot.finalExamApproved===true&&record().mastery>=40?'graduation':'complete'):'workshop';
  }else{
   const diploma=record().diplomas.find(d=>d.school===level);
   b.graduated=!!diploma&&(record().graduated===true||record().finished===true);
   b.phase=b.graduated?'complete':'graduation';
   if(b.graduated){
    const sector=place.major??5,rule=requirements({sector},0,p);
    b.eligibility={sector,score:diploma.score,requiredAnswers:rule.pass,specialtyCredit:rule.specialty,grantsJob:false,grantsLicense:false};
   }
  }
 }else if(b.phase==='graduation'){
  if(place.stage===5)school('exam',{target:level});else school('graduate');
  b.phase='exam';
 }
 return {slot:{...slot,book:b,nextPaper:schoolState.nextPaper,revision:slot.revision+1},person:p,teaching};
}

// Storage is an existing owner adapter, never an alternate identity store.
// read() binds one authorized synthetic learner and a fresh common snapshot.
// commit() must compare all expected versions, reserve the physical seat
// across courses, and write the patch and receipt in a single transaction.
export function createCampusService({map,workplaces,read,receipt,commit}={}){
 if(!map?.at||!workplaces?.workplaceSpace||![read,receipt,commit].every(f=>typeof f==='function'))
  throw Error('authoritative campus readers required');
 function place(frame){
  const v=campusVenue(map,workplaces,frame.slot.course);
  requireFact(v,'unavailable-campus');
  requireFact(v.kind!=='university','use-existing-university-owner');
  validate(frame,v);return v;
 }
 async function view(){
  try{
   const frame=await read(),v=place(frame);
   return ok({...projection(frame),title:v.title,venue:v.venue,room:v.room,role:v.teacherTitle});
  }catch{return no('campus-unavailable')}
 }
 async function act(input){
  if(!key(input?.requestId)||!number(input?.revision)||!Object.values(action).includes(input.action)||
   (input.action==='answer'?(!number(input.answer)||input.answer>2||
    Object.keys(input).sort().join(',')!=='action,answer,requestId,revision'):
    Object.keys(input).sort().join(',')!=='action,requestId,revision'))return no('invalid-action');
  try{
   const frame=await read(),venue=place(frame);
   const intent={epochId:frame.head.epochId,slot:frame.slot.id,learner:frame.learner.cid,generation:frame.learner.generation,
    requestId:input.requestId,action:input.action,revision:input.revision,answer:input.answer??null};
   const replay=old=>sameSession(old,frame)&&Object.keys(intent).every(k=>old[k]===intent[k])?
    ok({replayed:true}):no('request-conflict');
   const prior=await receipt(input.requestId);
   if(prior)return replay(prior);
   const patch=await transition(frame,venue,input);
   const expected={...frame.head,economyRevision:frame.economyRevision,role:venue.roleKey,authority:frame.authority.revision,learner:frame.learner.revision,
    slot:frame.slot.revision,seat:venue.student.id,staff:venue.staff.id};
   const saved=await commit({expected,patch,receipt:intent});
   if(saved===true)return ok({replayed:false});
   const winner=await receipt(input.requestId);
   return winner?replay(winner):no('transaction-conflict');
  }catch(e){return no(e instanceof CampusError?e.message:'campus-unavailable')}
 }
 return {act,view};
}
