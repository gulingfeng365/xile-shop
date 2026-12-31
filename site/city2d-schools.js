import {national,blockKey} from './city2d-grid.js';
import {wards} from './city2d-atlas.js';
import {cityNames} from './city2d-cities.js';

export const stages=['小学','初中','高中','大学','硕士','博士'];
export const levels=['社区','市重点','示范'];
export const subjects=['公共管理','公共安全管理','法学','金融','医学','师范','商贸','智能制造','交通运输','建筑','农学','新闻传播'];
export const tracks=[
 {name:'公共事务',subjects:[0,1,2,11]},
 {name:'工程与产业',subjects:[7,8,9,10]},
 {name:'商科与民生',subjects:[3,4,5,6]}
];
export const schools=[],schoolSites=new Map();
if(national)for(const [city,name] of cityNames.entries()){
 for(const [stage,label] of stages.entries())for(const [grade,rank] of levels.entries()){
  const ward=wards[city*30+stage*3+grade];
  const i=ward.i+1,j=ward.j+1;
  const key=blockKey(i,j);
  const track=stage>=2?(city+grade+stage)%3:null;
  const school={index:schools.length,stage,city,grade,i,j,track,key,id:'road-'+key*4,
   name:name+'·'+(ward.name.startsWith(name)?ward.name.slice(name.length):ward.name)+['小学','中学','高级中学','大学','研究生院','博士研究院'][stage],
   rank,label,quality:55+grade*14+(city*7+stage*3)%9,cut:stage?46+grade*14+stage*2:0};
  schools.push(school);schoolSites.set(key,school)
 }
}
export function organization(f){
 const state=f.sector<3||!f.privateOwner&&!f.registry&&f.sector<=5;
 const kind=f.collective?'合作社':f.ownership||(f.sector<3?'机关':state?'事业单位':f.privateOwner?'私营企业':'国有企业');
 const positions=f.positions??(f.sector<3?160:f.sector===6?18:f.sector===4?450:96);
 return {kind,positions,size:positions<10?'微型':positions<50?'小型':positions<250?'中型':'大型'}
}
export function requirements(f,role,p){
 if(!national)return {questions:0,pass:0,bonus:0};
 const {kind,positions}=organization(f);
 const civil=f.sector<3;
 const threshold=civil?3:kind==='事业单位'?2:positions>=250?2:positions>=50||role>0?1:0;
 const bonus=Math.max(0,...(p.students?.self?.diplomas||[]).map(d=>{
  const q=schools[d.school];
  return q.stage>=2?Math.min(2,q.grade+(q.stage>=4?1:0)):0
 }));
 const specialty=Number(!!p.students?.self?.diplomas?.some(d=>d.major===f.sector&&d.practice));
 const practice=Math.floor(Object.values(p.xp||{}).reduce((n,v)=>n+v,0)/3);
 const pass=Math.max(civil?1:0,threshold-bonus-practice-specialty);
 return {civil,questions:threshold?threshold+1:0,pass,bonus,specialty,practice,threshold}
}

export function schoolPanel({el,body,button,action,card,data,city,travel,travelSchool,dialog,show,person,setPerson}){
 const students=data.me.students||{},student=students[person];
 const box=card('学籍与升学','本人和孩子分别记录成绩。到校上课或在家复习，课程结束后参加考试。');
 for(const [id,label] of [['self','本人'],['child','孩子']]){
  button(box,(person===id?'✓ ':'')+label,()=>{setPerson(id);show(11)})
 }
 const doIt=(host,label,op,params={})=>action(host,label,'school',{op,person,...params});
 const visitSchool=(host,label,target,enrolled)=>{
  const control=button(host,label,()=>{
   if(typeof travelSchool==='function')return travelSchool(target,enrolled,control);
   dialog.close();travel(target)
  });
  return control
 };
 if(student){
  const school=schools[student.school];
  const r=card(school.name+' · '+school.rank,stages[school.stage]+' · 学习质量 '+school.quality+' · 掌握度 '+student.mastery+' / 100');
  if(!student.finished){
   visitSchool(r,'前往学校',school,true);
   if(!student.graduated)el(r,'small',student.reading?'上次阅读 · 《'+student.reading.title+'》':'学校三楼图书馆每天可做一篇笔记，本校阅读另加 2 点掌握度。');
   if(!student.graduated)doIt(r,person==='child'?'陪孩子上课':'到校上课','attend');
   if(school.track!=null&&!student.graduated&&!student.question){
    const track=tracks[school.track];
    if(student.major==null){
     el(r,'p',track.name+'方向 · 选修后可到本校二楼实训');
     for(const major of track.subjects)doIt(r,'选修'+subjects[major],'major',{major})
    }else{
     el(r,'p',subjects[student.major]+' · '+(student.practice?'实训通过，毕业后对口岗位减免一题':'到本校二楼完成实训，毕业后对口岗位减免一题'));
     if(!student.practice)doIt(r,'参加二楼实训','practice')
    }
   }
   doIt(r,person==='child'?'辅导功课':'在家复习','review');
   if(student.question){
    const q=student.question;
    el(r,'p',(q.practice?'专业实训':q.final?'毕业考试':schools[q.target].name)+' · '+q.title);
    q.choices.forEach((label,answer)=>doIt(r,label,'answer',{answer,ticket:q.ticket}))
   }else if(school.stage===5)doIt(r,'博士答辩','exam',{target:school.index});
   else if(!student.graduated)doIt(r,'先毕业，暂不升学','graduate');
   else el(r,'p','已毕业，可在下方报考下一学段，原毕业证继续有效。')
  }
  if(student.retry>data.now)el(r,'p','距离补考还有 '+Math.ceil((student.retry-data.now)/60000)+' 游戏分钟');
  if(student.comment)el(r,'p',student.comment);
  const coursework=Object.values(student.coursework||{});
  if(coursework.length){
   const details=el(r,'details');
   el(details,'summary','学业活动记录');
   el(details,'small','只显示功能启用后的活动，不补算历史。');
   for(const entry of coursework){
    const record=schools[entry.school];
    if(!record)continue;
    const counts=[['上课',entry.attend],['复习',entry.review],['图书馆笔记',entry.read],['通过实训',entry.practice]];
    el(details,'p',record.name+' · '+counts.filter(([,n])=>n>0).map(([label,n])=>label+' '+n+' 次').join('、'));
   }
  }
  if(student.diplomas.length)el(r,'small','毕业记录 · '+student.diplomas.map(d=>schools[d.school].name+'（'+schools[d.school].rank+'）'+(d.practice?' · '+subjects[d.major]+'实训':'')+' '+d.score+' 分').join(' / '));
  if(student.question||school.stage===5)return
 }
 const stage=student?schools[student.school].stage+1:0;
 el(body,'h3',cityNames[city]+' · '+stages[stage]+'招生');
 for(const q of schools.filter(q=>q.city===city&&q.stage===stage)){
  const r=card(q.name+' · '+q.rank,'学习质量 '+q.quality+' · '+(stage?'录取线 '+q.cut+' 分':'小学可直接登记入学'));
  if(q.track!=null)el(r,'p',tracks[q.track].name+' · '+tracks[q.track].subjects.map(n=>subjects[n]).join('、'));
  visitSchool(r,'查看校址',q,false);
  doIt(r,stage?'报考'+stages[stage]:'登记入学',stage?'exam':'enroll',{target:q.index})
 }
}
