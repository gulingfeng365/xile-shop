import {share} from './home-market.mjs';
// Public needs emerge from actual workplaces. Private identity and the origin
// of each person's contribution are kept out of the public feed.
import {towns,resident,shiftMs} from '../../site/city2d-jobs.js';
const definitions={
 kitchen:{title:'夜班食堂',goal:6,sector:6,days:1},
 shelter:{title:'临时安置点',goal:5,sector:9,days:1},
 festival:{title:'周末街市',goal:8,sector:11,days:2},
 library:{title:'街坊夜校',goal:6,sector:5,days:2}
};
export const commonActions=['organize','donate','cook','volunteer','grant','sponsor','tutor','busSeats','openRoom'];
const topic=(s,city,kind)=>s.projects?.find(x=>x.city===city&&x.kind===kind&&!x.finished);
function add(s,city,kind,why,log,source=null){
 const d=definitions[kind];
 const id=s.projects.length+1;
 const target=source==null?city*60+id%60:source*5;
 const x={id,city,kind,source,target,why,goal:d.goal,progress:0,start:s.tick,due:s.tick+6*d.days,
  volunteers:{},donors:{},sponsors:[],messages:[],finished:false};
 s.projects.push(x);
 log(s,towns[city]+' · '+d.title+'开始招募');
 return x
}
function nameOf(n){return resident(Math.floor(n/5),n%5).name}
function addLine(x,line){
 x.messages.unshift(line);x.messages.length=Math.min(6,x.messages.length)
}
function contribute(s,x,points,line,log,at=s.tick*shiftMs){
 addLine(x,line);x.progress=Math.min(x.goal,x.progress+points);
 if(x.progress===x.goal)finish(s,x,true,log,at)
}
function finish(s,x,ok,log,at=s.tick*shiftMs){
 if(x.finished)return;
 const d=definitions[x.kind],label=towns[x.city]+d.title;
 x.finished=true;x.success=ok;x.end=s.tick;
 const area=s.districts[x.city];
 area.support=Math.min(100,Math.max(0,area.support+(ok?4:-3)));
 const base=x.city*12,bakery=s.firms[base+6],clinic=s.firms[base+4],school=s.firms[base+5];
 const beneficiary=s.npcs[x.target];
 if(ok){
  for(const n of x.sponsors)s.firms[n].reputation=Math.min(100,s.firms[n].reputation+5);
  for(const id of Object.keys(x.volunteers)){
   const p=s.people[id];
   p.service=(p.service||0)+1;
   p.history.unshift(label+'顺利结束，获得一份志愿履历');p.history.length=Math.min(p.history.length,12)
  }
  if(x.kind==='kitchen'){
   for(let n=0;n<5;n++){
    const npc=s.npcs[x.source==null?x.city*60+(x.target+n)%60:x.target+n];
    npc.energy=Math.min(100,(npc.energy||0)+35);npc.meal='街坊夜班食堂'
   }
   area.mealsUntil=s.tick+6;x.outcome='夜班职员有了热饭，医院未来六班减少餐食压力'
  }else if(x.kind==='festival'){
   area.fairUntil=s.tick+12;x.outcome='街市开张两天，当地面包房增加客流'
  }else if(x.kind==='shelter'){
   area.housingUntil=s.tick+12;x.outcome='开放两天临时床位，居民可免费休息'
  }else{
   school.stock+=2;area.schoolUntil=s.tick+12;x.outcome='夜校开课两天，进修费用减半'
  }
 }else{
  beneficiary.energy=Math.max(0,(beneficiary.energy||0)-15);
  if(x.kind==='kitchen'){
   const meals=Math.min(clinic.cash>=20?1:0,bakery.stock,Number(bakery.open&&!bakery.sealed));
   clinic.cash-=meals*20;bakery.cash+=meals*20;bakery.stock-=meals;
   x.outcome=meals?'医院花 20 元紧急补餐':'医院未能补餐，夜班职员体力下降'
  }else x.outcome='未达到目标，活动暂停，街坊信心下降'
 }
 // The public result eventually leaves the local feed; participants keep a
 // bounded record of their actual contribution without a public donor list.
 for(const [id,points] of Object.entries(x.donors)){
  const p=s.people[id];
  if(!p)continue;
  const proof={project:x.id,city:x.city,title:d.title,points,volunteered:!!x.volunteers[id],
   success:ok,at};
  p.communityHistory=[proof,...(p.communityHistory??[])].slice(0,12)
 }
 const register=s.communityBulletins??={};
 const prior=register[x.city]??[];
 // Use the verified end state, not the organizer's announcement or a
 // list of contributors. Keep a bounded directory for each affected city.
 register[x.city]=[{project:x.id,name:d.title,success:ok,publishedAt:at,summary:x.outcome},...prior].slice(0,8);
 beneficiary.memory=x.outcome;log(s,label+' · '+x.outcome)
}
export function initializeCommunity(s){
 s.projects??=[];
 s.districts??=towns.map(()=>({support:50}))
}
export function emergency(s,source,why,log){
 initializeCommunity(s);
 const {city}=s.firms[source];
 const kind=why==='破产'?'shelter':'kitchen';
 if(!topic(s,city,kind))add(s,city,kind,s.firms[source].name+why+'，员工请求援助',log,source)
}
// Reserve the existing volunteer's time even if the project finishes during this shift.
export const communityVolunteerIndex=(x,tick)=>x.city*60+(x.id*13+tick*7)%60;
export function associationHelpTarget(s,city,project){
 return s.projects?.find(x=>x.city===city&&(project===undefined||x.id===project)&&
  !x.finished&&!x.associationHelp&&x.start<=s.tick&&s.tick<x.due&&x.progress<x.goal)
}
// Only the server's group activity reducer calls this after three different
// off-duty residents have contributed. No player volunteer or donor is added.
export function contributeAssociationHelp(s,group,at,log){
 const q=group?.program;
 if(q?.kind!=='volunteer'||q.npcs!==3||!q.project||!s.associations?.includes(group))return false;
 const x=associationHelpTarget(s,group.city,q.project);
 if(!x)return false;
 x.associationHelp=true;
 contribute(s,x,1,'街坊志愿团整理了项目资料',log,at);
 return true
}
export function advanceCommunity(s,log){
 initializeCommunity(s);
 for(let city=0;city<towns.length;city++){
  const area=s.districts[city],bakery=s.firms[city*12+6];
  if(s.tick%6===4&&bakery.stock<3&&!topic(s,city,'kitchen')){
   add(s,city,'kitchen','营养餐库存不足，医院正在找晚班餐食',log,city*12+4)
  }
  if(s.tick%42===(city*6+8)%42&&!topic(s,city,'festival')){
   add(s,city,'festival','社区商户申请开放周末集市',log)
  }
  if(area.fairUntil>s.tick&&bakery.open&&!bakery.sealed&&bakery.stock){
   const buyer=s.npcs[city*60+(s.tick*7)%60];
   if(buyer.funds>=20){
    bakery.stock--;bakery.cash+=20;buyer.funds-=20;buyer.meal='周末街市'
   }
  }
 }
 for(const x of s.projects){
  if(x.finished)continue;
  if(x.due<=s.tick){finish(s,x,false,log);continue}
  // Nearby residents volunteer based on their own savings, energy and trust.
  const n=communityVolunteerIndex(x,s.tick),npc=s.npcs[n];
  if(npc.trust+Math.floor((50-s.districts[x.city].support)/4)>=60&&npc.energy>=20){
   npc.energy-=5;npc.memory='帮忙'+definitions[x.kind].title;
   contribute(s,x,1,nameOf(n)+' 过来帮了一班',log)
  }
 }
}
export function communityAction(s,id,p,a,tools){
 initializeCommunity(s);
 const {check,log}=tools;
 const local=s.firms[p.firm];
 if(a.type==='organize'){
  check(Number.isInteger(a.city)&&s.districts[a.city]&&Object.hasOwn(definitions,a.kind));
  check(!(p.nextProject>s.tick)&&!topic(s,a.city,a.kind),'同类活动进行中，或今天已经发起过活动');
  const x=add(s,a.city,a.kind,'居民提议，欢迎不同职业的街坊一起参加',log);
  p.nextProject=s.tick+6;
  return '发起'+definitions[x.kind].title+'，编号 '+x.id
 }
 const x=s.projects.find(project=>project.id===a.project&&!project.finished);
 check(x,'活动已结束');
 const area=s.districts[x.city],kind=x.kind;
 let score=1,message;
 if(a.type==='donate'||a.type==='cook'){
  const item=a.type==='cook'?7:6;
  check(p.bag[item]>0,'需要先从市集购买物资');
  p.bag[item]--;score=item===7&&local?.sector===6?3:2;
  message=item===7?'现场用面粉烘烤点心':'送来一份营养餐'
 }else if(a.type==='grant'){
  check(local?.city===x.city&&local.sector===0&&!local.publicOffice&&p.role>=2&&p.work?.done&&!x.grant&&s.treasury>=60);
  const provider=s.firms[x.city*12+definitions[kind].sector];
  check(provider.open&&!provider.sealed);
  provider.cash+=60;s.treasury-=60;x.grant=true;
  message='市政厅拨款 60 元委托本地单位支援';score=3
 }else if(a.type==='sponsor'){
  const f=s.firms[a.firm];check(f&&f.owner===id&&f.open&&!f.sealed&&f.cash>=40&&!x.sponsors.includes(a.firm));
  f.cash-=40;s.treasury+=40;x.sponsors.push(a.firm);
  message=f.name+' 向公用基金捐款 40 元';score=2
 }else{
  check(x.volunteers[id]==null&&p.energy>=10,'每人只能报名一次，至少需要 10 体力');
  if(a.type==='tutor'){
   check(kind==='library'&&(local?.sector===5||p.training?.[p.firm]));message='志愿教师来上公开课';score=3
  }else if(a.type==='openRoom'){
   share(p,x,s.tick,kind,check);message='住户腾出一间客房';score=3
  }else if(a.type==='busSeats'){
   check(local?.sector===8&&p.work?.done&&!p.work.shuttle&&local.cash>=6);
   p.work.shuttle=true;local.cash-=6;s.treasury+=6;score=2;message='调度员安排接驳车'
  }else message='街坊赶来布置场地';
  x.volunteers[id]=a.type;p.energy-=10
 }
 x.donors[id]=(x.donors[id]||0)+score;
 contribute(s,x,score,message,log,s.now);
 if(area.support<50&&kind==='kitchen')area.support++;
 return message+' · 进度 '+x.progress+'/'+x.goal
}
export function communityView(s,id,focus){
 const recent=(s.projects||[]).filter(x=>!x.finished||s.tick-x.end<18);
 const bulletins=Object.fromEntries(Object.entries(s.communityBulletins??{}).filter(([k])=>!focus||focus.includes(Number(k))));
 return {communityBulletins:bulletins,districts:s.districts?.map(({call,subcontracts,preowned,...area})=>({
  ...area,...(Array.isArray(preowned)?{preowned:preowned.map(({plate,legacyPlateUnknown,vehicleInstanceId,...listing})=>listing)}:{})
 }))||towns.map(()=>({support:50})),projects:recent.map(({volunteers,donors,target,...x})=>({
  ...x,...definitions[x.kind],contact:nameOf(target),volunteered:!!volunteers[id],contributed:donors[id]||0
 })).reverse()}
}
