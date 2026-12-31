import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {create,act,view} from '../society/model.mjs';
import {jobAt} from '../../site/city2d-jobs.js';
import {originalAppointmentAvailability,originalExamAvailability,formalRecruitmentChoices} from '../../site/city2d-society.js';

const uid='isolated-recruitment-eligibility';
const read=(s)=>({...view(s,uid,[0]),preview:false,paused:false});
const apply=(s,firm,role)=>act(s,uid,{type:'apply',firm,role},null,null);
function fixture(){
 const s=create(0),offers=formalRecruitmentChoices(read(s),{city:0});
 const first=offers.find(q=>q.status==='direct'&&q.sector===6&&q.role===0);
 const other=formalRecruitmentChoices(read(s)).find(q=>q.status==='direct'&&q.firm!==first.firm);
 const high=offers.find(q=>q.firm===first.firm&&jobAt(s.firms[q.firm],q.role)?.requires>0);
 assert.ok(first&&other&&high);return {s,first,other,high};
}
test('actual original appointment refuses former-unit experience and low reputation; detailed eligibility now agrees and legitimate internal appointment still passes',()=>{
 const {s,first,other,high}=fixture();apply(s,other.firm,other.role);
 const p=s.people[uid],f=s.firms[high.firm],needed=jobAt(f,high.role).requires;
 p.xp[high.firm]=needed;f.reputation=60;
 assert.equal(originalAppointmentAvailability(f,high.firm,high.role,p).eligible,false);
 assert.match(originalAppointmentAvailability(f,high.firm,high.role,p).condition,/内部任命/);
 assert.throws(()=>apply(s,high.firm,high.role),/任命需要/);
 assert.equal(p.firm,other.firm,'failed old former-unit application did not change employer');
 apply(s,first.firm,first.role);f.reputation=49;
 assert.match(originalAppointmentAvailability(f,high.firm,high.role,p).condition,/信誉 49/);
 assert.equal(formalRecruitmentChoices(read(s),{city:0}).find(q=>q.firm===high.firm&&q.role===high.role).status,'blocked');
 assert.throws(()=>apply(s,high.firm,high.role),/任命需要/);
 f.reputation=50;p.xp[high.firm]=needed-1;
 assert.match(originalAppointmentAvailability(f,high.firm,high.role,p).condition,/履历/);
 p.xp[high.firm]=needed;
 assert.equal(originalAppointmentAvailability({...f,reputation:null},high.firm,high.role,p).known,false);
 assert.ok(originalAppointmentAvailability(f,high.firm,high.role,p).eligible);
 assert.equal(apply(s,high.firm,high.role),0);assert.equal(p.role,high.role);
});
test('actual original exam rejection and eligibility are based on elapsed simulation time, not a displayed year or invented timer',()=>{
 const {s,first}=fixture();apply(s,first.firm,first.role);
 const exam=formalRecruitmentChoices(read(s),{city:0}).find(q=>q.status==='exam');
 assert.ok(exam);const p=s.people[uid],key=exam.firm+'-'+exam.role,cmd={type:'exam',op:'begin',firm:exam.firm,role:exam.role};
 p.retry={[key]:s.now+3600000};
 const before=read(s);
 assert.match(originalExamAvailability(before,exam.firm,exam.role).condition,/60 游戏分钟/);
 assert.equal(formalRecruitmentChoices(before,{city:0}).find(q=>q.firm===exam.firm&&q.role===exam.role).status,'blocked');
 assert.throws(()=>act(s,uid,cmd,null,null),/补考/);
 const changedLabel={...before,calendar:{localIso:'2099-01-01T00:00:00.000+08:00'}};
 assert.equal(originalExamAvailability(changedLabel,exam.firm,exam.role).eligible,false);
 assert.equal(originalExamAvailability({...before,now:null},exam.firm,exam.role).known,false);
 assert.equal(originalExamAvailability({...before,me:{...before.me,retry:{[key]:null}}},exam.firm,exam.role).known,false);
 s.now=p.retry[key];
 assert.equal(originalExamAvailability(read(s),exam.firm,exam.role).eligible,true);
 assert.equal(act(s,uid,cmd,null,null),0);assert.equal(p.exam.key,key);
 assert.equal(originalExamAvailability(read(s),exam.firm,exam.role).eligible,false);
});
test('both actual recommendation and detail card use the same original eligibility helpers, no new application command',()=>{
 const source=readFileSync(new URL('../../site/city2d-society.js',import.meta.url),'utf8');
 assert.match(source,/const appointment=originalAppointmentAvailability\(f,firm,i,me\)/);
 assert.match(source,/departureBlocked\|\|!!appointment&&!appointment\.eligible/);
 assert.match(source,/const exam=originalExamAvailability\(data,firm,i\)/);
 assert.match(source,/刷新考核状态（只读）/);
 assert.match(source,/const q=originalAppointmentAvailability\(firm,index,role,me\)/);
 assert.match(source,/const q=originalExamAvailability\(snapshot,index,role\)/);
});

test('appointment readout keeps training and experience separate and never borrows another employer’s record',async()=>{
 const {appointmentProgress:note}=await import('../../site/city2d-society.js');
 const firm={reputation:49},role={requires:4},me={firm:2,xp:{2:1,5:12}};
 const read=(overrides={})=>note(firm,2,role,{...me,...overrides});
 assert.match(read(),/本单位在职.*履历 1 班.*暂无实训记录.*还差 3 班.*信誉 49/);
 assert.match(read({training:{2:1}}),/实训计入 1 班.*还差 2 班/);
 assert.match(read({firm:5,training:{2:3}}),/内部任命.*履历已达标/);
 assert.match(read({firm:null,xp:{}}),/内部任命.*还差 4 班/);
 for(const entry of [{xp:null},{xp:{2:-1}},{training:[]},{training:null},{training:{2:false}},{training:{2:Number.MAX_SAFE_INTEGER}}])
  assert.equal(read(entry),null);
 assert.equal(note({...firm,reputation:null},2,role,me),null);
 assert.equal(note(firm,2,{requires:0},me),null);
});

test('same employer, training credit and reputation must all pass before a preliminary appointment result',async()=>{
 const {appointmentProgress}=await import('../../site/city2d-society.js');
 const candidate={firm:4,xp:{4:2},training:{4:1}};
 for(const [firm,rep,required,pass] of [[3,50,3,false],[4,49,3,false],[4,50,4,false],[4,50,3,true]]){
  const note=appointmentProgress({reputation:rep},4,{requires:required},{...candidate,firm});
  assert.equal(note.includes('初筛通过'),pass);
  if(pass)assert.match(note,/空岗和任命仍须审核/);
 }
});
