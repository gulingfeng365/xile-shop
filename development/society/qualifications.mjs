import {campusPilot,campusRosterEnrollment} from '../../site/city2d-campus-pilot.js';
import {identity,locate} from '../../site/city2d-routine.js';
import {region,simulate} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {stacks,volume} from '../../site/city2d-reading.js';
import {inCustody} from '../../site/city2d-law.js';
import {schools,stages,requirements,tracks,subjects} from '../../site/city2d-schools.js';
import {localDay} from '../../site/city2d-leisure.js';
import {national} from '../../site/city2d-grid.js';
import {jobAt,industries,shiftMs} from '../../site/city2d-jobs.js';

const papers=[
 ['三角形内角和是多少度？','180','90','360'],
 ['3x + 2 = 17，x 是多少？','5','6','7'],
 ['一项支出从 80 增至 100，涨幅是？','25%','20%','15%'],
 ['两个独立事件概率各为一半，同时发生的概率是？','1/4','1/2','1'],
 ['比较教学方法时，哪项最能减少分组偏差？','随机分组','只选高分学生','只公布最好一组'],
 ['采集到与假设相反的数据，应该怎样处理？','保留并解释','删除记录','调换标签']
];
const workshops=[
 ['收到多份群众意见，该怎样形成简报？','分类并保留分歧','只写赞同意见','删掉原始记录'],
 ['大型活动前应优先安排哪项工作？','评估场地容量','取消出口标志','关闭广播'],
 ['合同出现争议，先核对什么？','签署的条款和事实','签字的颜色','纸张的厚度'],
 ['投入 100 元，一年单利 5%，利息是多少？','5 元','10 元','105 元'],
 ['如何保护就诊者信息？','限授权人员查阅','公开病历','张贴姓名'],
 ['一半同学没有理解新知识，如何调整？','用例子重新讲解','跳过讲解','删除作业'],
 ['进价 18 元，售价 25 元，单件毛利多少？','7 元','43 元','18 元'],
 ['500 件产品有 10 件不合格，合格率多少？','98%','90%','2%'],
 ['时速 60 公里，半小时走多远？','30 公里','60 公里','120 公里'],
 ['长 12 米宽 8 米的房间面积是多少？','96 平方米','40 平方米','20 平方米'],
 ['如何避免过量灌溉？','根据土壤湿度调整','每天固定翻倍','全年停止浇水'],
 ['发布新闻之前应当做什么？','交叉核实消息来源','只看转发量','编造目击者']
];
const civic=[
 ['办事人缺少必要材料，应当怎么办？','一次告知缺项','扣留其证件','直接销毁申请'],
 ['亲属参与自己评审的项目，应如何处理？','申报并回避','自行评分','私下约定'],
 ['面对申请人隐私信息，应当怎么办？','按职权和必要范围处理','公布给无关人员','带回家保存'],
 ['公共款项报销前应先做什么？','核验凭据和用途','只看金额','代签空白单']
];
function question(row,ticket){
 // Only presentation order travels to the client. Resolve the correct text
 // against the server's paper, never against a client-supplied index.
 const order=(Math.imul(ticket,2654435761)>>>16)%3;
 return {ticket,title:row[0],choices:[0,1,2].map((_,i)=>row[1+(i-order+3)%3])}
}
function mark(q,a,row,check){
 check(q&&q.ticket===a.ticket&&Number.isInteger(a.answer)&&a.answer>=0&&a.answer<3,'题目已变化，请重新查看');
 return q.choices[a.answer]===row[1]
}
// Record successful, server-validated activity per stage. No reconstruction
// from mastery: old records don't tell us how many lessons were attended.
function creditCoursework(student,school,kind,day){
 const progress=student.coursework??={};
 const entry=progress[school.stage]??={school:school.index,attend:0,review:0,read:0,practice:0,lastDay:day};
 entry[kind]=Math.min(entry[kind]+1,65535);
 entry.lastDay=day;
}
export function schooling(s,p,a,spot,check){
 check(national&&['self','child'].includes(a.person),'请选择学生');
 const family=p.students??={},person=a.person,student=family[person],day=localDay(s.now);
 const target=Number.isInteger(a.target)&&schools[a.target];
 if(a.op==='enroll'){
  check(!student&&target&&target.stage===0,'请先选择小学');
  family[person]={school:target.index,mastery:10,diplomas:[]};
  return '已入学 · '+target.name
 }
 check(student&&!student.finished,'请先办理入学，或查看毕业档案');
 const school=schools[student.school];
 if(a.op==='answer'){
  const q=student.question;
  if(q?.practice){
   student.practice=mark(q,a,workshops[student.major],check);
   if(student.practice)creditCoursework(student,school,'practice',day);
   delete student.question;
   return student.comment=student.practice?subjects[student.major]+'实训通过':'实训未通过，可重新练习'
  }
  const correct=mark(q,a,papers[school.stage],check),next=schools[q.target];
  const score=Math.min(100,Math.round(student.mastery*.7)+(correct?30:0));
  const line=q.final?60:school.stage===5?82:next.cut;
  delete student.question;
  if(score<line){
   student.retry=s.now+3600000;
   return student.comment=score+' 分，未达到 '+line+' 分。游戏一小时后可再考。'
  }
  if(!student.graduated)student.diplomas.push({school:school.index,score,day,major:student.major,practice:student.practice});
  if(q.final){
   student.graduated=true;
   return student.comment=score+' 分 · '+school.name+'毕业'
  }
  delete student.graduated;delete student.major;delete student.practice;
  if(school.stage===5)student.finished=true;
  else{student.school=next.index;student.mastery=10}
  return student.comment=score+' 分 · '+(student.finished?'博士答辩通过，已毕业':'录取至'+next.name)
 }
 check(!student.question,'请先提交当前试卷');
 if(a.op==='read'){
  const shelf=Number.isInteger(a.index)&&stacks[a.index];
  const source=a.campus===-1?'school':Number.isInteger(a.campus)&&schools[a.campus]?.id;
  check(shelf&&source&&spot?.room===source+':3'&&Math.hypot(spot.x-shelf.x,spot.y-shelf.y)<=48,'请到图书馆相应的书架前');
  check(!student.graduated&&student.reading?.day!==day&&day===a.day,'当日笔记已完成或书目已更新');
  const book=volume(a.index,day,a.campus+1);
  check(a.answer===book.correct&&p.energy>=2,'请重读原文，记笔记需要 2 点体力');
  const gain=6+(school.index===a.campus?2:0);
  student.reading={day,title:book.title,campus:a.campus};p.energy-=2;
  creditCoursework(student,school,'read',day);
  student.mastery=Math.min(100,student.mastery+gain);
  return student.comment='读完《'+book.title+'》 · 掌握度 '+student.mastery
 }
 if(a.op==='major'){
  check(!student.graduated&&student.major==null&&tracks[school.track]?.subjects.includes(a.major),'请选择本校开设的专业');
  student.major=a.major;
  return student.comment='已选修'+subjects[a.major]
 }
 if(a.op==='practice'){
  check(!student.graduated&&student.major!=null&&!student.practice&&spot?.room===school.id+':2','请前往本校二楼实训');
  student.question={...question(workshops[student.major],s.nextPaper=(s.nextPaper||0)+1),practice:true};
  return '已领取实训题'
 }
 if(a.op==='graduate'){
  check(!student.graduated&&school.stage<5&&student.mastery>=40&&!(student.retry>s.now),'掌握度须达到 40，补考需间隔一游戏小时');
  student.question={...question(papers[school.stage],s.nextPaper=(s.nextPaper||0)+1),final:true};
  return '已领取毕业试卷'
 }
 if(a.op==='exam'){
  check(target&&target.stage===Math.min(5,school.stage+1),'请按学段报名');
  check(!(student.retry>s.now)&&student.mastery>=40,'掌握度须达到 40，补考需间隔一游戏小时');
  check(school.stage!==5||target===school,'请在本校答辩');
  student.question={...question(papers[school.stage],s.nextPaper=(s.nextPaper||0)+1),target:target.index};
  return '已报名 · '+(school.stage===5?'博士答辩':stages[target.stage]+'入学考试')
 }
 const attend=a.op==='attend';
 check(attend||a.op==='review','未知学业操作');
 if(attend)check(!student.graduated&&spot?.room===school.id+':1','请前往所读学校一楼');
 check(student[a.op]!==day,'今天已经完成，明天继续');
 check(p.energy>=3,'体力不足');
 student[a.op]=day;p.energy-=3;
 creditCoursework(student,school,a.op,day);
 const gain=attend?Math.round(school.quality*.52)+(s.schoolProjects?.[school.city]?.level?3:0):12;
 student.mastery=Math.min(100,student.mastery+gain);
 return student.comment=(attend?'上课':'复习')+'完成 · 掌握度 '+student.mastery
}
function jobPaper(f,e,civil){
 if(civil)return civic[e.done];
 if(e.done)return papers[e.done+1];
 return ['哪项属于本岗职责？',jobAt(f,e.role).duty,'私自更改工时','替别人签字']
}
export function examination(s,p,f,a,check){
 if(a.op==='cancel'&&p.exam){delete p.exam;return '已取消考核'}
 check(national&&f?.open&&!f.sealed&&f.hiring&&Number.isInteger(a.role)&&industries[f.sector].jobs[a.role],'岗位未开放');
 const key=a.firm+'-'+a.role,rule=requirements(f,a.role,p);
 if(a.op==='begin'){
  check(rule.pass>0&&!p.exam&&!(p.retry?.[key]>s.now),'请先完成考试或等待补考');
  p.exam={key,firm:a.firm,role:a.role,pass:rule.pass,total:rule.questions,score:0,done:0};
 }else{
  const e=p.exam;
  check(a.op==='answer'&&e?.key===key,'请先报名');
  if(mark(e.question,a,jobPaper(f,e,rule.civil),check))e.score++;
  e.done++;
  if(e.done===e.total){
   delete p.exam;
   if(e.score<e.pass){
    (p.retry??={})[key]=s.now+3600000;
    return '未通过，答对 '+e.score+' 题。一游戏小时后可再考'
   }
   (p.certificates??={})[key]=true;
   return '通过考核 · '+f.name+'，可申请入职'
  }
 }
 const e=p.exam,ticket=s.nextPaper=(s.nextPaper||0)+1;
 const row=jobPaper(f,e,rule.civil);
 e.question=question(row,ticket);
 return '第 '+(e.done+1)+' 题，共 '+e.total+' 题'
}

// One household per company follows a school path. Model the lesson at
// shift resolution, keeping the public clock independent of online presence.
let attendanceMap;
function verifyPilotAttendance(s,firm,check){
 // 16:00 local game time. The projected 15:45 class arrival and onward
 // departure use the very same real-world sample as the map scene.
 if(s.tick%6!==2)return;
 const i=campusPilot.index,n=s.npcs[i],p=identity('civic-'+i),now=s.tick*shiftMs,day=localDay(now),book=n?.students?.self;
 const campusSchool=campusRosterEnrollment(i,book);
 if(campusSchool==null||book.attend===day||book.question||book.retry>now||
    n.energy==null||n.energy<3||n.knockedOutUntil>now||inCustody(n.armory?.case)||n.coverUntil>s.tick)return;
 attendanceMap??=expand(region(simulate(0)),0,()=>{});
 const companies=[],crew=[];crew[p.slot]={...n,index:i,campusSchool};companies[p.firm]={...firm,crew};
 const spot=locate(attendanceMap,p,now,companies,s.routines||{});
 if(spot?.campusPilotOnsite!==campusSchool||spot.room!==schools[campusSchool].id+':1')return;
 schooling({now,schoolProjects:s.schoolProjects},n,{op:'attend',person:'self'},spot,check)
}
export function campusDay(s,firm,index,check){
 if(!national)return;
 if(index===campusPilot.firm){verifyPilotAttendance(s,firm,check);return}
 if(index%6!==s.tick%6)return;
 const actor=s.npcs[index*5+index%5];
 if(actor.energy<6||actor.knockedOutUntil>s.tick*shiftMs||inCustody(actor.armory?.case))return;
 const person=index%3?'child':'self';
 const now=s.tick*shiftMs;
 const day=localDay(now);
 const book=actor.students?.[person];
 if(book?.finished||book?.attend===day||book?.retry>now)return;
 const clock={now,schoolProjects:s.schoolProjects};
 function study(op,params={}){
  const current=schools[actor.students?.[person]?.school];
  schooling(clock,actor,{op,person,...params},current&&{room:current.id+(op==='practice'?':2':':1')},check)
 }
 if(!book)study('enroll',{target:firm.city*18+(index+firm.city)%3});
 const student=actor.students[person];
 const current=schools[student.school];
 if(current.track!=null&&!student.practice){
  const options=tracks[current.track].subjects;
  if(student.major==null)study('major',{major:options.includes(firm.sector)?firm.sector:options[index%4]});
  study('practice');
  const question=student.question;
  const correct=(index*23+day*13)%100<actor.skill+65;
  study('answer',{ticket:question.ticket,answer:question.choices.indexOf(workshops[student.major][correct?1:2])})
 }
 study('attend');
 if(actor.trust>55)study('review');
 if((day+index)%3===0&&actor.energy>=2&&student.reading?.day!==day){
  const shelf=(index+day)%4;
  const chapter=volume(shelf,day,current.index+1);
  schooling(clock,actor,{op:'read',person,index:shelf,campus:current.index,day,answer:chapter.correct},
   {...stacks[shelf],room:current.id+':3'},check)
 }
 const q=schools[student.school];
 if(student.mastery<60)return;
 const grade=student.mastery>=78?2:student.mastery>=69?1:0;
 const target=q.stage===5?q.index:firm.city*18+(q.stage+1)*3+grade;
 study('exam',{target});
 const row=papers[q.stage];
 const correct=(index*31+day*17)%100<student.mastery;
 const question=student.question;
 study('answer',{answer:question.choices.indexOf(row[correct?1:2]),ticket:question.ticket});
 if(person==='self'&&student.diplomas.at(-1)?.day===day)actor.skill+=1+q.grade
}
