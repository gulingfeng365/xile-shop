// Asynchronous home activities share existing associations, shift schedules,
// hobbies and community projects. They confer no presence, job or cash rights.
import {national} from '../../site/city2d-grid.js';
import {towns,shiftMs} from '../../site/city2d-jobs.js';
import {identity,routinePhase,day} from '../../site/city2d-routine.js';
import {favorite,hobbies,project} from '../../site/city2d-leisure.js';
import {profile} from '../../site/city2d-reactions.js';
import {inCustody} from '../../site/city2d-law.js';
import {branches} from '../../site/city2d-service.js';
import {associations} from './associations.mjs';
import {communityVolunteerIndex,associationHelpTarget,contributeAssociationHelp} from './community.mjs';
import {recordHobby} from './leisure.mjs';
import {peerLesson} from './world63-career-development.mjs';

const activities={
 guild:     {name:'民间协会',circle:1,title:'手作图样互评',hobby:0,cost:4,seats:8},
 sport:     {name:'体育俱乐部',circle:0,title:'居家节奏操',hobby:3,cost:6,seats:10},
 volunteer: {name:'志愿团体',circle:4,title:'便民资料整理',hobby:4,cost:4,seats:8},
 culture:   {name:'文化团体',circle:10,title:'短篇共读',hobby:4,cost:3,seats:8},
 neighbors: {name:'社区组织',circle:5,title:'阳台种植交流',hobby:5,cost:3,seats:10}
};
const interests={
 favorite:'正好是我的爱好',practice:'想继续练习',familiar:'想和老伙伴再合作',
 trade:'交流工作经验',reading:'在校拓展阅读',fitness:'下班后想活动一下',
 project:'社区项目还缺帮手',help:'想为街坊出力',neighbors:'想改善邻里关系',family:'想和家人一起种花',
 language:'有英语资格，可帮忙对译',member:'参加社团共练',
 coach:'我有这项资格，想帮街坊复习',lesson:'正在进修，想和同伴复习'
};
const kindFor=g=>{
 if(g.workplace!=null||g.circle===2)return;
 if(g.industry===11||g.circle===0)return 'sport';
 if(g.circle===4)return 'volunteer';
 if([3,6,10].includes(g.circle))return 'culture';
 if([5,8].includes(g.circle))return 'neighbors';
 if([1,7,9,11].includes(g.circle))return 'guild';
};
const known=q=>!!q&&Object.hasOwn(activities,q.kind)&&Number.isSafeInteger(q.openedAt);
const active=(q,at)=>known(q)&&q.openedAt<=at&&at<q.openedAt+day;
const validCity=city=>Number.isSafeInteger(city)&&city>=0&&city<towns.length;
const seats=p=>activities[p.kind].seats+(p.guides?2:0);
const available=p=>seats(p)-p.npcs-p.players;
const bilingual=(kind,person,tools)=>['culture','volunteer'].includes(kind)&&tools.hasLanguageCertificate?.(person)===true;
const maxOpen=8;
const noop=()=>{};

function unavailable(p,at,tick,cost){
 if(p.deceased||p.lifeStatus==='deceased'||p.incident||p.suspended||p.knockedOutUntil>at||
    inCustody(p.armory?.case)||(p.health??100)<60)return '先休养或处理当前事务';
 if(p.work||p.assignment||p.tram||p.railJourney||p.outing?.until>at||p.leisure?.active?.until>at||
    p.coverUntil>=tick||p.laborShift?.tick===tick||p.career?.studiedAt===tick)return '本班已另有安排';
 if(p.communityPractice&&p.communityPractice.at+day>at)return '两次共练需相隔一个游戏日';
 if((p.energy??75)<cost+10)return '体力不足，活动后需保留 10 点体力';
}
function liveProject(s,g){
 const id=g.program.project;
 return id&&associationHelpTarget(s,g.city,id)?.id
}
function openProgram(s,g,kind,at,local=false){
 g.program={kind,openedAt:at,local,npcs:0,players:0,guides:0,reasons:{},
  project:kind==='volunteer'?associationHelpTarget(s,g.city)?.id:undefined};
}
function participate(s,g,p,reason,at,npc,log){
 const q=g.program,spec=activities[q.kind],lesson=peerLesson(p,q.kind);
 p.energy=(p.energy??75)-spec.cost-Number(reason==='language'||reason==='coach');
 // Use the same dated album and proficiency rules as solo practice. Duration
 // zero and no spot ensure remote practice never appears as a map invitation.
 const prior=p.leisure?.active,theme=project(spec.hobby,q.openedAt);
 recordHobby({now:at},p,spec.hobby,{},null,0,false,theme);
 if(prior)p.leisure.active=prior;
 else delete p.leisure.active;
 const title=spec.title+' · '+theme;
 p.communityPractice={at,group:g.id,openedAt:q.openedAt,title,reason,convener:q.local&&!q.npcs};
 if(reason==='language')q.guides++;
 // The public round stores the subject, never the teacher's identity or a
 // learner roster. A new exam ticket cannot reuse the old practice.
 if(reason==='coach')q.coach=lesson.course;
 else if(lesson?.ticket){
  p.communityPractice.lessonTicket=lesson.ticket;
  p.communityPractice.generation=p.generation??1
 }
 if(npc){
  // Roster memory is public. Keep individual motivations on the actor.
  p.memory='参加了'+spec.title;
  q.npcs++;q.reasons[reason]=(q.reasons[reason]||0)+1
 }else q.players++;
 if(npc&&q.kind==='volunteer'&&q.npcs===3&&q.project&&contributeAssociationHelp(s,g,at,log)){
  q.outcome='协助社区项目 #'+q.project+'，进度 +1'
 }
 if(q.kind==='neighbors'&&q.npcs+q.players===3&&s.districts[g.city].support<60){
  s.districts[g.city].support++;q.outcome='邻里交流使社区信心 +1'
 }
 return title
}

// Look only at existing economic residents who have a matching ordinary
// schedule. A procedural passer-by, planned vacancy or map crowd is ineligible.
function unavailableResidents(s,at){
 const busy=new Set();
 for(const x of s.projects??[])if(!x.finished||x.end===s.tick)busy.add(communityVolunteerIndex(x,s.tick));
 for(const run of s.couriers??[])if(!run.done)busy.add(run.index);
 for(const p of Object.values(s.people))if(p.outing?.until>at)busy.add(p.outing.id);
 for(const e of s.assemblies??[])if(e.start<=at&&at<e.end)for(const n of e.volunteers)busy.add(n);
 // A duty call takes priority over a leisure invitation, including the
 // shift in which the last responder closes it (see advanceServices).
 for(const [city,d] of s.districts.entries())if(d.call?.start<s.tick&&d.call.due>s.tick)
  branches.forEach(({sector},b)=>busy.add(city*60+sector*5+(s.tick+b)%5));
 return busy
}
function locals(s,city,at,busy){
 const result=[];
 const hour=(Math.floor(at/3600000)+8)%24;
 if(hour<6||hour>=23)return result;
 // Rotate the first invitation daily so the same job slots do not keep all seats.
 const first=(Math.floor(at/day)*17+city)%60;
 for(let offset=0;offset<60;offset++){
  const i=city*60+(first+offset)%60;
  const n=s.npcs[i];
  if(!n||busy.has(i)||unavailable(n,at,s.tick,0)||n.activity&&!['在家休息','待业'].includes(n.activity))continue;
  const actor=identity('civic-'+i);
  if(!actor||busy.has(actor.id)||actor.city!==city||s.firms[actor.firm]?.city!==city||s.routines?.[actor.id]?.end>at)continue;
  if(routinePhase(actor,at).index!==7)continue;
  result.push({n,actor,interest:favorite(actor.seed)})
 }
 return result
}
function motivation(s,person,kind,group,projectId,tools){
 const {n,actor,interest}=person,spec=activities[kind];
 if((n.energy??75)<spec.cost+20)return;
 const lesson=peerLesson(n,kind);
 if(tools.studying?.has(n))return lesson?.ticket&&group?.program?.coach===lesson.course?'lesson':undefined;
 if(lesson?.qualified&&(!active(group?.program,s.tick*shiftMs)||!group.program.coach))return 'coach';
 if(lesson?.ticket)return 'lesson';
 if(bilingual(kind,n,tools))return 'language';
 if(kind==='volunteer'&&projectId&&n.trust>=55)return 'project';
 if(kind==='neighbors'&&s.districts[actor.city].support<45&&n.trust>=60)return 'neighbors';
 if(kind!=='volunteer'&&interest===spec.hobby)return 'favorite';
 if(group&&n.communityPractice?.group===group.id)return 'familiar';
 if(n.leisure?.skills?.[spec.hobby]?.days>0)return 'practice';
 if(kind==='guild'&&n.laborShift&&n.skill>=10)return 'trade';
 if(kind==='culture'&&n.students?.self&&!n.students.self.finished)return 'reading';
 if(kind==='sport'&&profile(actor).fitness>=65)return 'fitness';
 if(kind==='neighbors'&&n.familyVisit?.met)return 'family';
 if(kind==='volunteer'&&n.trust>=70)return 'help'
}
// Existing groups keep two player seats. When a certified coach joins,
// leave one of the remaining NPC seats for a paid learner until the last
// daytime invitation. Other members can take it once the window closes.
function reserveLesson(q,at,tools){
 if(!q.coach||q.reasons.lesson||q.npcs<seats(q)-3)return false;
 let next=Math.floor(at/shiftMs)+1;
 if(next%6>=4)next+=6-next%6;
 if(active(q,next*shiftMs))return true;
 return tools.learners?.some(({n})=>peerLesson(n,q.kind)?.ticket)??false
}
const priority=reason=>['coach','lesson'].includes(reason)?6:['favorite','project','language','neighbors'].includes(reason)?5:1;
function invite(s,groups,residents,at,tools){
 const offers=groups.map(g=>({g,x:g.program.project&&associationHelpTarget(s,g.city,g.program.project)}));
 for(const person of residents){
  if(unavailable(person.n,at,s.tick,0))continue;
  let choice;
  for(const {g,x} of offers){
   const q=g.program;
   // Keep two places for players to join after the background decisions.
   if(available(q)<=0||q.npcs>=seats(q)-2)continue;
   const reason=motivation(s,person,q.kind,g,x&&!x.finished&&!x.associationHelp&&x.id,tools);
   if(reason!=='lesson'&&reserveLesson(q,at,tools))continue;
   if(reason&&(!choice||priority(reason)>priority(choice.reason)))choice={g,reason}
  }
  if(choice)participate(s,choice.g,person.n,choice.reason,at,true,tools.log??noop)
 }
}
function charter(s,actor,city,kind,check){
 const spec=activities[kind];
 associations(s,actor,{op:'create',city,circle:spec.circle,name:towns[city]+spec.name},null,check);
 return s.associations.at(-1)
}
function convene(s,groups,city,residents,at,tools){
 // At most one ongoing resident-led association per city. Its next round
 // requires renewed interest. Never turn a player-run group into a public one.
 const prior=groups.find(g=>g.owner===null&&known(g.program)&&g.program.local);
 if(prior&&active(prior.program,at))return;
 const projectId=associationHelpTarget(s,city)?.id;
 const options=prior?[prior.program.kind]:Object.keys(activities).filter(kind=>!groups.some(g=>kindFor(g)===kind));
 const willing=options.map(kind=>{
  const members=[];
  let score=0;
  for(const person of residents){
   const reason=motivation(s,person,kind,prior,projectId,tools);
   if(!reason)continue;
   // A strong preference or an unmet local need outweighs casual interest.
   score+=priority(reason);
   members.push(person)
  }
  return {kind,members,score,host:members.find(({n})=>n.trust>=60)}
 }).filter(x=>x.host&&x.members.length>=3).sort((a,b)=>b.score-a.score);
 const offer=willing[0];
 if(!offer)return;
 let g=prior;
 if(!g){
  const actor=offer.host.actor.id;
  if(Object.hasOwn(s.people,actor))return;
  const refused=Symbol(),check=ok=>{if(!ok)throw refused};
  try{g=charter(s,actor,city,offer.kind,check)}catch(e){if(e===refused)return;throw e}
  // The founding resident has no player login, management rights or dividend
  // entitlement. The founder's own record preserves their role in this round.
  g.owner=null;g.members=[];g.since=at;
 }
 openProgram(s,g,offer.kind,at,true);
 invite(s,[g],[offer.host,...offer.members.filter(x=>x!==offer.host)],at,tools);
 return g
}
export function advanceActivities(s,log=noop,tools={}){
 // runPeriod advances tick before assigning s.now; sparse catch-up must make
 // exactly the same decisions as six separate calls per world day.
 if(!national||s.communityPracticeTick>=s.tick)return;
 s.communityPracticeTick=s.tick;
 if(s.tick%6>=4)return; // Local midnight and 04:00
 const at=s.tick*shiftMs,busy=unavailableResidents(s,at);
 const byCity=towns.map(()=>[]);
 for(const g of s.associations??[])if(validCity(g.city)&&kindFor(g))byCity[g.city].push(g);
 for(const [city,groups] of byCity.entries()){
  const open=groups.filter(g=>active(g.program,at));
  const mayStart=(city+1)%4===s.tick%6&&!open.length;
  if(!open.length&&!mayStart)continue;
  const residents=locals(s,city,at,busy);
  const learners=[],others=[];
  for(const person of residents)(tools.studying?.has(person.n)?learners:others).push(person);
  // Hold a scheduled student's rest slot for their course. If no teacher
  // or seat is available, the original solo exam still goes ahead.
  const invitations={...tools,log,learners};
  if(mayStart){
   const hosted=convene(s,groups,city,others,at,invitations);
   if(hosted)open.push(hosted)
  }else invite(s,open,others,at,invitations);
  if(learners.length)invite(s,open.filter(g=>g.program.coach),learners,at,invitations)
 }
}
function eligible(p,g,id,s,op,tools){
 const q=g.program;
 if(!active(q,s.now))return '本期已结束';
 if(available(q)<=0)return '名额已满';
 if(!g.members.includes(id))return '请先加入社团';
 if(op==='guide'&&!bilingual(q.kind,p,tools))return '需有英语结业资格';
 if(op==='coach'){
  if(!peerLesson(p,q.kind)?.qualified)return '需取得对口职业资格后才能带练';
  if(q.coach)return '本期已有带练成员'
 }
 if(s.assemblies?.some(e=>e.start<=s.now&&s.now<e.end&&e.participants.includes(id)))return '另有集体活动';
 return unavailable(p,s.now,s.tick,activities[q.kind].cost+Number(op!=='attend'))
}
export function communityActivitiesAct(s,id,a,check,tools={}){
 const p=s.people[id];
 check(national&&typeof id==='string'&&Object.hasOwn(s.people,id)&&p&&a.type==='communityActivities','社群活动暂未开放');
 const group=s.associations?.find(g=>g.id===a.group);
 // Keep this panel's actor/lifetime check on the linked route. The existing
 // directory still owns membership rules and is the only list we modify.
 if(a.op==='join'){
  check(group&&kindFor(group),'请核对本市社团');
  return associations(s,id,{op:'join',group:group.id},null,check)
 }
 if(a.op==='found'||a.op==='host'){
  const found=a.op==='found',city=found?a.city:group?.city,kind=found?a.kind:group&&kindFor(group);
  check(validCity(city)&&typeof kind==='string'&&Object.hasOwn(activities,kind),'请选择本市活动');
  const here=(s.associations??[]).filter(g=>g.city===city);
  check(here.filter(g=>active(g.program,s.now)).length<maxOpen,'本市活动已满，请稍后再试');
  if(found)check(!here.some(g=>kindFor(g)===kind),'本市已有同类社团，请加入或到「结社」另行成立');
  else{
   check(group.owner===id&&group.members.includes(id),'仅负责人可发起');
   check(!active(group.program,s.now)&&a.previous===(group.program?.openedAt??null),'活动状态已变化，请刷新')
  }
  const g=found?charter(s,id,city,kind,check):group;
  openProgram(s,g,kind,s.now);
  invite(s,[g],locals(s,city,s.now,unavailableResidents(s,s.now)),s.now,tools);
  return [0,g.name+'发起了'+activities[kind].title+'，已有 '+g.program.npcs+' 位街坊响应']
 }
 check(group&&kindFor(group)&&group.program&&group.program.openedAt===a.openedAt&&['attend','guide','coach'].includes(a.op),'请核对本期活动');
 const blocked=eligible(p,group,id,s,a.op,tools);
 check(!blocked,blocked);
 const lesson=peerLesson(p,group.program.kind);
 const reason=a.op==='coach'?'coach':a.op==='guide'?'language':lesson?.ticket?'lesson':'member';
 const title=participate(s,group,p,reason,s.now,false,tools.log??noop);
 return [0,'完成'+title+'，体力 −'+(activities[group.program.kind].cost+Number(a.op!=='attend'))]
}

export function activitiesView(s,id,focus,tools={}){
 if(!national)return;
 const p=s.people[id]??{},mine=p.communityPractice;
 const cities=new Set(focus?.length?focus:[0]);
 const groups=[];
 for(const g of s.associations??[]){
  const kind=kindFor(g);
  if(!cities.has(g.city)||!kind)continue;
  const q=g.program;
  const row={id:g.id,city:g.city,name:g.legalName??g.name,kind:active(q,s.now)?q.kind:kind,
   manager:typeof id==='string'&&g.owner===id,member:g.members.includes(id),previous:q?.openedAt??null};
  if(known(q)){
   const joined=mine?.group===g.id&&mine.openedAt===q.openedAt;
   row.session={at:q.openedAt,until:q.openedAt+day,open:active(q,s.now),joined,
    local:q.local,npcs:q.npcs,players:q.players,guides:q.guides,capacity:seats(q),
    reasons:Object.entries(q.reasons).map(([key,count])=>({text:interests[key],count})),
    theme:project(activities[q.kind].hobby,q.openedAt),project:liveProject(s,g),outcome:q.outcome,
    blocked:eligible(p,g,id,s,'attend',tools),guide:!eligible(p,g,id,s,'guide',tools)};
   const lesson=peerLesson(p,q.kind);
   if(lesson)row.session.lesson={label:lesson.label,coached:q.coach===lesson.course,
    canCoach:!eligible(p,g,id,s,'coach',tools),studying:!!lesson.ticket&&(!joined||mine.lessonTicket===lesson.ticket)};
  }
  groups.push(row)
 }
 return {groups,maxOpen,choices:Object.entries(activities).map(([kind,q])=>({kind,name:q.name,title:q.title,cost:q.cost,hobby:hobbies[q.hobby].name,lesson:peerLesson(p,kind)?.label})),
  last:mine&&{title:mine.title,reason:interests[mine.reason],at:mine.at}}
}
