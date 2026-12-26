// CITY_NATIONAL=1 XILE_WORKPLACE_MODULE=/path/to/world63-workplace-space.mjs node tools/xl32-g08-academic-campus.qa.mjs
// The integration must use the actual workplace owner, never a fallback
// coordinate table. This script is off the Worker build path.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {campusFixture,campusMap,students,courseFor,preparePreschoolMap} from './xl32-g08-academic-campus-fixture.mjs';
import {campusVenue,campusIndoorRoute} from '../development/society/world63-academic-service-campus-places.mjs';
import {address} from '../site/city2d-jobs.js';
import {schools} from '../site/city2d-schools.js';
const workplaces=await import(process.env.XILE_WORKPLACE_MODULE??'../development/society/world63-workplace-space.mjs');
assert.equal(process.env.CITY_NATIONAL,'1');
const pass=r=>{assert.equal(r?.ok,true,JSON.stringify(r));return r};
test('the approved course requires a real school, mapped job, open classroom and unoccupied seat',()=>{
 const map=campusMap(),course=courseFor(students[0]),get=q=>campusVenue(map,workplaces,q);
 assert.equal(get(course),null);
 preparePreschoolMap(map);
 assert.equal(get({...course,preschoolApproved:false}),null);
 assert.equal(get({...course,city:3}),null);
 const preschool=get(course);assert.ok(preschool);
 assert.equal(preschool.venue,'社区学堂');
 const gate={room:preschool.room,position:[420,490]};
 assert.equal(campusIndoorRoute(map,workplaces,course,gate,'student',[preschool.student]),null);
 assert.equal(campusIndoorRoute(map,workplaces,course,{...gate,position:[420,250]},'student',[]),null);
 const primary=courseFor(students[1]);
 assert.equal(get({...primary,kind:'research'}),null);
 assert.equal(get({...primary,schoolIndex:39}),null);
 const lab=courseFor(students.at(-1));
 assert.equal(get({...lab,major:5}),null);
 assert.equal(get({...lab,plotId:address(2,5).id}),null);
 const uni=get({kind:'university',plotId:address(2,5).id,city:2});
 assert.equal(uni.room,'district-2-5:2');assert.deepEqual(uni.staff.position,[420,250]);
 assert.equal(uni.formalPresence,false);
 map.syncSites({});
 assert.equal(get(course),null);
});

const answers=['红','12','6 公里','核实原单据','注明数据来源','分类并保留分歧','98%','180','5','25%','保留并解释'];
for(const row of students)test('verified school session '+row[0]+' / '+(row[1]??'community'),async t=>{
 const {api,f,read,one,run,attend,advance,site,instructor,pupil,slot,transcript,head}=await campusFixture(t,workplaces,row);
 const {kind,stage}=site;
 const preschool=kind==='kindergarten',workshop=site.major!=null;
 let serial=0;
 const cmd=(view,answer)=>({requestId:'campus-op-'+(++serial),action:view.next,revision:view.revision,
   ...(answer==null?{}:{answer})});
 const before=()=>one(`SELECT revision,slot,person,(SELECT count(*) FROM pop_pilot_campus_receipt) AS receipts,
  (SELECT count(*) FROM pop_pilot_campus_seat) AS seats,(SELECT revision FROM pop_pilot_economy_head) AS economy FROM pop_pilot_campus_slot`);
 async function reject(q,change,reason){
  const old=before(),result=await api(frame=>{change(frame);return frame}).act(q);
  assert.equal(result.ok,false);
  if(reason)assert.equal(result.reason,reason);
  assert.deepEqual(before(),old);
 }
 const initial=pass(await api().view()),open=cmd(initial);
 assert.equal(initial.next,'begin');
 await reject({...open,score:100},()=>{},'invalid-action');
 await reject({...open,city:2},()=>{},'invalid-action');
 await reject(open,x=>{x.formal=true},'clock-unavailable');
 await reject(open,x=>{x.head.paused=true},'clock-unavailable');
 await reject(open,x=>{x.authority.qualified=false},'appointment-required');
 await reject(open,x=>{x.authority.funded=false},'appointment-required');
 await reject(open,x=>{x.duty.confirmedOnDuty=false},'teacher-not-present');
 await reject(open,x=>{x.duty.x+=20},'teacher-not-present');
 await reject(open,x=>{x.learner.sampleWorldMs-=1},'learner-not-present');
 await reject(open,x=>{x.learner.room='street'},'learner-not-present');
 await reject(open,x=>{x.slot.book.seats=0},'resources-unavailable');
 await reject(open,x=>{x.slot.book.notebooks=0},'resources-unavailable');
 if(workshop){
  await reject(open,x=>{x.slot.book.placements=0},'resources-unavailable');
  await reject(open,x=>{delete x.person.students.self.coursework},'first-floor-class-required');
 }
 if(row[2]<18)await reject(open,x=>{x.learner.guardian=null},'guardian-required');
 else await reject(open,x=>{x.learner.id=x.duty.id},'learner-not-present');
 if(kind==='secondary')await reject(open,x=>{x.person.students.self.school=38},'enrolment-required');
 if(preschool)await reject(open,x=>{x.learner.age=6},'age-not-eligible');
 run(`CREATE TRIGGER fail_lesson AFTER INSERT ON pop_pilot_campus_receipt BEGIN SELECT RAISE(ABORT,'fixture rollback'); END`);
 await reject(open,()=>{},'transaction-conflict');
 run('DROP TRIGGER fail_lesson');
 const competing=cmd(initial),wins=await Promise.all([api().act(open),api().act(competing)]);
 assert.equal(wins.filter(x=>x.ok).length,1,JSON.stringify(wins));
 if(wins[1].ok)open.requestId=competing.requestId;
 f.open();
 assert.equal(pass(await api().act(open)).replayed,true);
 const started=pass(await api().view());assert.equal(started.phase,'attending');
 const join=cmd(started);
 await reject(join,()=>{},'attendance-required');
 await reject(join,x=>{x.opening=null},'lesson-unverified');
 await reject(join,x=>{x.slot.book.learner.cid='someone-else'},'seat-occupied');
 await reject(join,x=>{x.duty.city=0},'teacher-not-present');
 await attend();
 await reject(join,x=>x.attendance.splice(1,1),'attendance-gap');
 await reject(join,x=>{x.attendance[2].learner.x++},'attendance-gap');
 await reject(join,x=>{x.attendance[2].instructor.y++},'attendance-gap');
 await reject(join,x=>{x.attendance[2].receiptId=x.attendance[1].receiptId},'attendance-gap');
 assert.equal(pass(await api().act(join)).replayed,false);
 f.open();assert.equal(pass(await api().act(join)).replayed,true);
 let v=pass(await api().view()),loops=0,homework=0,practical=0,exams=0;
 assert.equal(v.phase,'homework');
 while(v.phase!=='complete'&&loops++<25){
  if(v.retryAt){
   assert.equal(v.next,null);
   const request={...cmd(v),action:'graduate'};
   await reject(request,()=>{},'school-refused');
   const now=(await read()).head.worldMs;
   assert.equal(v.retryAt-now,3600000);
   await advance(v.retryAt-now);v=pass(await api().view());
   assert.equal(v.next,'graduate');
  }
  assert.ok(v.next,JSON.stringify(v));
  let answer;
  if(v.question){
   const proper=v.question.choices.findIndex(x=>answers.includes(x));
   assert.ok(proper>=0,JSON.stringify(v.question));
   const wrong=v.phase==='homework'?++homework===1:v.phase==='practice'?++practical===1:++exams===1&&kind==='primary';
   answer=wrong?(proper+1)%3:proper;
  }
  const q=cmd(v,answer);
  const current=pass(await api().act(q));
  assert.equal(current.replayed,false);
  if(q.action==='answer'){
   f.open();assert.equal(pass(await api().act(q)).replayed,true);
   await reject({...q,answer:(answer+1)%3},()=>{},'request-conflict');
  }
  v=pass(await api().view());
 }
 assert.equal(v.phase,'complete');
 assert.equal(v.attempts,2);assert.equal(v.studentWork,100);
 assert.equal(v.grantsJob,false);assert.equal(v.grantsLicense,false);assert.equal(v.paid,0);
 assert.equal(v.graduated,!preschool);
 const state=await read(),{book}=state.slot;
 assert.equal(book.notebooks,0);assert.equal(book.seats,0);assert.equal(book.placements,0);
 assert.equal(book.attendance.end-book.attendance.start,site.minutes*60000);
 assert.equal(book.attendance.receipts.length,site.minutes);
 assert.equal(state.opening.verified.completedShift,false);
 assert.equal(one('SELECT count(*) n FROM pop_pilot_campus_seat').n,1);
 assert.equal(one('SELECT count(*) n FROM pop_pilot_campus_receipt WHERE lesson IS NOT NULL').n,1);
 assert.equal(one("SELECT count(*) n FROM pop_pilot_economy_receipts WHERE kind='transition'").n,1);
 assert.equal(one("SELECT count(*) n FROM pop_pilot_economy_receipts WHERE kind='settle'").n,0);
 assert.equal(one("SELECT count(*) n FROM pop_pilot_duty_receipt").n,0);
 if(preschool){
  assert.equal(state.person.students,undefined);assert.equal(v.eligibility,null);
 }else{
  const record=state.person.students.self;
  assert.equal(record.school,row[1]);assert.equal(record.diplomas.length,1);
  assert.equal(record.coursework[stage].attend,1);assert.equal(record.coursework[stage].review,1);
  assert.equal(record.coursework[stage].practice,Number(workshop));
  assert.equal(record.diplomas[0].score,v.eligibility.score);
  assert.equal(v.eligibility.specialtyCredit,Number(workshop));
  assert.equal(exams,kind==='primary'?2:1);
  if(workshop)assert.equal(practical,2);
  assert.equal(schools[record.school].id,site.plotId);
 }
 f.open();assert.deepEqual(pass(await api().view()),v);
 assert.equal(pass(await api().act(open)).replayed,true);
 const authorization=async()=>({...state.learner,...await head(),approved:true,formal:false});
 assert.equal(await transcript(),null);
 assert.equal(await transcript(async()=>({...await authorization(),id:'legacy-user'})),null);
 const expired=await authorization();
 await advance(slot.closeMs+1000-expired.worldMs);f.open();
 assert.equal((await api().view()).ok,false);
 assert.equal(await transcript(()=>expired),null);
 const record=await transcript(authorization);
 assert.ok(record);assert.equal(record.grade,v.eligibility?.score??null);
 assert.equal(record.homework,100);assert.equal(record.practice,workshop?100:null);
 assert.equal(record.minutes,site.minutes);
 assert.equal('cid' in record,false);
 run('CREATE TABLE users(id TEXT PRIMARY KEY)');
 assert.equal(await transcript(authorization),null);
 console.log(JSON.stringify({kind,stage,school:site.venue,staff:site.teacherTitle,teacherMetres:Math.round(instructor.v.walked/24),
  pupilMetres:Math.round(pupil.v.walked/24),doors:pupil.v.crossedDoors,minutes:site.minutes,grade:v.eligibility?.score,
  practice:v.eligibility?.specialtyCredit,events:before().receipts,verifiedAppointment:true,fixtureAttendance:true,formal:false}));
});
