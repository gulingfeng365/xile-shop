import assert from 'node:assert/strict';
import {test as run} from 'node:test';

import {national} from '../../site/city2d-grid.js';
import {shiftMs} from '../../site/city2d-jobs.js';
import {identity,routinePhase,day} from '../../site/city2d-routine.js';
import {create,advance,act} from './model.mjs';
import {newBlankPlayer} from './player-shape.mjs';
import {communityVolunteerIndex,contributeAssociationHelp} from './community.mjs';
import {communityActivitiesAct,activitiesView,advanceActivities} from './world63-community-activities.mjs';
import {afterProduction} from './world63-linked-simulation.mjs';
import {recordLaborCost} from './world63-labor-relations.mjs';
import {careerAct,careerView} from './world63-career-development.mjs';
import {activitiesPanel} from '../../site/city2d-community-activities.js';
import {sandbox} from './preview.mjs';
import {readState,writeState} from './storage.mjs';
const test=national?run:run.skip;
const check=(ok,reason)=>{if(!ok)throw Error(reason)};
const perform=(s,id,op,args,tools)=>communityActivitiesAct(s,id,{type:'communityActivities',op,...args},check,tools);
function fixture(){
 const s=create(0);
 s.people.starter=newBlankPlayer();s.people.peer=newBlankPlayer();
 return s
}
const join=(s,id,group)=>act(s,id,{type:'association',op:'join',group});
const found=(s,kind,city=0)=>perform(s,'starter','found',{city,kind});
const money=s=>[s.treasury,...s.firms.map(f=>f.cash),...s.npcs.map(n=>n.funds)];
const eligibleAtStart=i=>{
 const actor=identity('civic-'+i);
 return actor&&routinePhase(actor,0).index===7
};

run('legacy three-city mode does not mutate or open new associations',{skip:national},()=>{
 const s=fixture(),before=structuredClone(s);
 assert.throws(()=>found(s,'sport'));
 assert.equal(activitiesView(s,'starter',[0]),undefined);
 advanceActivities(s);
 assert.deepEqual(s,before)
});
test('existing charters, owner and membership checks, language, energy and one practice per game day',()=>{
 const s=fixture(),p=s.people.starter,cash=money(s);
 const before=structuredClone(s);
 assert.deepEqual(activitiesView(s,'peer',[0]).groups,[]);
 for(const k of ['constructor','__proto__',null])assert.throws(()=>found(s,k));
 assert.deepEqual(s,before);
 act(s,'starter',{type:'association',op:'create',circle:2,city:0,name:'工会'});
 assert.throws(()=>perform(s,'starter','host',{group:1,previous:null}));
 act(s,'starter',{type:'association',op:'create',circle:3,city:0,name:'新叶读书会'});
 const g=s.associations.at(-1),group=g.id;
 assert.throws(()=>perform(s,'peer','host',{group,previous:null}),/负责人/);
 perform(s,'starter','host',{group,previous:null});
 const round={group,openedAt:0},guide={hasLanguageCertificate:person=>person===p};
 assert.throws(()=>perform(s,'peer','attend',round),/加入/);
 assert.throws(()=>perform(s,'starter','guide',{...round,certificate:true}),/资格/);
 assert.throws(()=>perform(s,'starter','attend',{group,openedAt:1}),/核对/);
 const own=activitiesView(s,'starter',[0],guide).groups;
 assert.equal(own.length,1);
 assert.equal(own[0].session.guide,true);
 assert.equal(perform(s,'starter','guide',round,guide)[0],0);
 assert.equal(p.energy,66);
 assert.equal(p.leisure.skills[4].days,1);
 assert.equal(p.leisure.active,undefined);
 assert.equal(g.program.guides,1);
 assert.equal(activitiesView(s,'peer',[0]).groups[0].session.capacity,own[0].session.capacity+2);
 join(s,'peer',group);
 perform(s,'peer','attend',round);
 assert.equal(g.program.players,2);
 assert.throws(()=>perform(s,'starter','guide',round,guide),/相隔/);
 assert.throws(()=>perform(s,'peer','attend',round),/相隔/);
 assert.equal(p.energy,66);
 assert.deepEqual(money(s),cash);
 const visible=JSON.stringify(activitiesView(s,'observer',[0]));
 assert.doesNotMatch(visible,/starter|peer|memberIds|convener|civic-|npc:/);
 assert.deepEqual(activitiesView(s,'peer',[1]).groups,[]);
 s.now=day;s.tick=6;
 assert.throws(()=>perform(s,'starter','host',{group,previous:null}),/状态/);
 perform(s,'starter','host',{group,previous:0});
 assert.throws(()=>perform(s,'starter','attend',round),/核对/);
 perform(s,'starter','attend',{group,openedAt:day});
 assert.equal(p.leisure.skills[4].days,2);
 assert.equal(g.program.guides,0);
 assert.equal(g.program.players,1)
});
test('off-duty, local and available actors only, no duplicate choice or fabricated participation',()=>{
 const s=fixture(),roster=s.npcs.slice(),cash=money(s);
 const candidates=roster.map((_,i)=>i).filter(i=>i<60&&eligibleAtStart(i));
 for(const n of roster)n.energy=0;
 const exclusions=[
  {activity:'在岗'},{laborShift:{tick:0}},{activity:'罢工'},{career:{studiedAt:0}},
  {health:30},{energy:12},{armory:{case:{stage:'custody'}}},{coverUntil:1},
  {leisure:{active:{until:1}}},{knockedOutUntil:2},{deceased:true}
 ];
 for(const fields of exclusions)Object.assign(roster[candidates.shift()],{energy:90,trust:90},fields);
 const [reserved,busy,together,marcher,free,other]=candidates;
 assert.ok(other);
 s.routines={['civic-'+busy]:{end:1}};
 s.couriers=[{index:reserved}];
 s.people.peer.outing={id:'civic-'+together,until:1};
 s.assemblies=[{start:0,end:1,volunteers:[marcher],participants:['peer']}];
 for(const i of [reserved,busy,together,marcher,free,other,60,61,62,63,64])Object.assign(roster[i],{energy:90,trust:90});
 found(s,'volunteer');
 const g=s.associations[0];
 assert.equal(g.program.npcs,2);
 assert.deepEqual(roster.flatMap((n,i)=>n.communityPractice?[i]:[]),[free,other]);
 for(const i of [free,other]){
  assert.equal(s.npcs[i],roster[i]);
  assert.equal(s.npcs[i].energy,86);
  assert.equal(s.npcs[i].communityPractice.group,g.id);
  assert.equal(s.npcs[i].communityPractice.reason,'help');
  assert.equal(s.npcs[i].memory,'参加了便民资料整理');
  assert.equal(s.npcs[i].leisure.skills[4].days,1)
 }
 found(s,'culture');
 assert.equal(s.associations.at(-1).program.npcs,0);
 assert.deepEqual(money(s),cash);
 assert.equal(s.npcs.length,roster.length);
 assert.equal(s.associations[0].members.length,1)
});
test('three NPC contributions support an existing same-city project once, using the original completion and private service history',()=>{
 const s=fixture(),school=s.firms[5],stock=school.stock,cash=money(s);
 act(s,'starter',{type:'organize',city:0,kind:'library'});
 const x=s.projects[0],reserved=communityVolunteerIndex(x,s.tick);
 for(let i=0;i<x.goal-1;i++)act(s,'helper'+i,{type:'volunteer',project:x.id});
 assert.equal(x.finished,false);
 assert.equal(contributeAssociationHelp(s,{city:0,program:{kind:'volunteer',npcs:3,project:x.id}},s.now,()=>{}),false);
 found(s,'volunteer');
 assert.equal(s.npcs[reserved].communityPractice,undefined);
 assert.ok(s.associations[0].program.npcs>=3);
 assert.match(s.associations[0].program.outcome,/项目/);
 assert.equal(x.progress,x.goal);
 assert.equal(x.success,true);
 assert.equal(x.associationHelp,true);
 assert.equal(school.stock,stock+2);
 assert.equal(s.people.helper0.service,1);
 assert.equal(s.people.starter.service,undefined);
 assert.equal(s.communityBulletins[0].length,1);
 assert.equal(contributeAssociationHelp(s,s.associations[0],s.now,()=>{}),false);
 assert.equal(school.stock,stock+2);
 assert.equal(s.people.helper0.service,1);
 assert.deepEqual(money(s),cash)
});
test('two residents cannot advance a project, and finished or replaced projects are no longer solicited',()=>{
 const s=fixture();
 act(s,'starter',{type:'organize',city:0,kind:'library'});
 const x=s.projects[0],reserved=communityVolunteerIndex(x,s.tick);
 const two=s.npcs.map((_,i)=>i).filter(i=>i<60&&i!==reserved&&eligibleAtStart(i)).slice(0,2);
 s.npcs.slice(0,60).forEach((n,i)=>Object.assign(n,{trust:80,energy:two.includes(i)?80:0}));
 found(s,'volunteer');
 const g=s.associations[0],session=()=>activitiesView(s,'peer',[0]).groups[0].session;
 assert.equal(g.program.npcs,2);
 assert.equal(session().project,x.id);
 assert.equal(contributeAssociationHelp(s,g,s.now,()=>{}),false);
 assert.equal(x.progress,0);
 for(let i=0;i<x.goal;i++)act(s,'helper'+i,{type:'volunteer',project:x.id});
 act(s,'peer',{type:'organize',city:0,kind:'kitchen'});
 assert.equal(session().project,undefined);
 for(const n of s.npcs.slice(0,60))n.energy=80;
 s.tick=1;s.now=shiftMs;
 advanceActivities(s);
 assert.ok(g.program.npcs>2);
 assert.equal(g.program.reasons.project,2);
 assert.equal(g.program.outcome,undefined);
 assert.equal(s.projects[1].progress,0);
 assert.equal(s.communityBulletins[0].length,1)
});
test('one theme lasts across midnight and does not start or erase a physical invitation',()=>{
 const s=fixture(),p=s.people.starter;
 s.tick=3;s.now=4*shiftMs-1000;
 found(s,'culture');
 const round={group:s.associations[0].id,openedAt:s.now};
 const theme=activitiesView(s,'starter',[0]).groups[0].session.theme;
 const old={index:0,until:s.now,open:true};
 p.leisure={skills:{},album:[],active:old};
 s.tick++;s.now+=2000;
 perform(s,'starter','attend',round);
 assert.equal(p.leisure.active,old);
 assert.ok(p.leisure.album[0].line.includes(theme));
 assert.ok(p.communityPractice.title.includes(theme));
 assert.equal(p.leisure.skills[4].together,0);
 s.now=round.openedAt+day;
 assert.throws(()=>perform(s,'starter','attend',round),/结束/)
});
test('NPC-initiated rounds rotate, retain the same organizations and never create cash, voters or map attendance',()=>{
 const s=fixture(),cash=money(s);
 for(let i=1;i<=13;i++){
  s.tick=i;s.now=i*shiftMs;
  advanceActivities(s);
  if(i===6){
   assert.equal(s.associations.length,63);
   assert.equal(new Set(s.associations.map(g=>g.program.kind)).size,5);
   join(s,'peer',s.associations[0].id)
  }
 }
 assert.equal(s.nextAssociation,63);
 assert.equal(new Set(s.associations.map(g=>g.city)).size,63);
 assert.ok(s.associations.every(g=>g.program.openedAt>g.since&&g.program.npcs>=3&&g.program.npcs<=8));
 assert.deepEqual(s.associations[0].members,['peer']);
 assert.equal(s.people.peer.communityPractice,undefined);
 assert.equal(s.npcs[32].communityPractice,undefined);
 assert.equal(s.assemblies.length,0);
 assert.deepEqual(money(s),cash)
});
test('same-shift conflict, membership loss, capacity and support limits',()=>{
 const s=fixture(),p=s.people.peer;
 s.districts[0].support=30;
 found(s,'neighbors');
 const g=s.associations[0],round={group:g.id,openedAt:0};
 assert.equal(g.program.npcs,8);
 assert.equal(s.districts[0].support,31);
 join(s,'peer',g.id);
 for(const extras of [{work:{}},{assignment:{}},{energy:12},{tram:{}},{outing:{until:1}}]){
  Object.assign(p,extras);
  assert.throws(()=>perform(s,'peer','attend',round));
  for(const k of Object.keys(extras))delete p[k];
  p.energy=70
 }
 act(s,'peer',{type:'association',op:'leave',group:g.id});
 assert.throws(()=>perform(s,'peer','attend',round),/加入/);
 join(s,'peer',g.id);
 perform(s,'peer','attend',round);
 perform(s,'starter','attend',round);
 join(s,'third',g.id);
 assert.throws(()=>perform(s,'third','attend',round),/名额/);
 assert.equal(s.districts[0].support,31);
 assert.equal(s.people.third.energy,70)
});
test('one city cannot create an unlimited set of simultaneous rounds or inflate high district support',()=>{
 const s=fixture(),view=()=>activitiesView(s,'starter',[0]);
 s.districts[0].support=60;
 for(const n of s.npcs.slice(0,60))n.familyVisit={at:0,met:true};
 found(s,'neighbors');
 assert.ok(s.associations[0].program.npcs>=3);
 assert.equal(s.districts[0].support,60);
 const max=view().maxOpen;
 for(let i=1;i<max;i++){
  act(s,'starter',{type:'association',op:'create',circle:3,city:0,name:'读书社'+i});
  perform(s,'starter','host',{group:s.associations.at(-1).id,previous:null})
 }
 assert.throws(()=>found(s,'sport'),/已满/);
 assert.equal(s.associations.length,max);
 const contributions=s.associations.reduce((n,g)=>n+g.program.npcs,0);
 assert.equal(s.npcs.filter(n=>n.communityPractice).length,contributions);
 assert.equal(s.districts[0].support,60)
});
test('same world tick survives restart, with no invented actors, salaries, maps or account balances',async t=>{
 const s=fixture();
 advance(s,shiftMs);
 const env=sandbox();t.after(()=>env.db.close());
 const before=money(s),people=Object.keys(s.people),count=s.npcs.length;
 const catchingUp=structuredClone(s);catchingUp.now=0;
 advanceActivities(s);
 advanceActivities(catchingUp);
 assert.deepEqual(catchingUp.associations,s.associations);
 assert.deepEqual(catchingUp.npcs,s.npcs);
 assert.ok(s.associations.length>0&&s.associations.length<=63);
 assert.equal(s.npcs.length,count);
 assert.deepEqual(Object.keys(s.people),people);
 for(const g of s.associations){
  assert.equal(g.owner,null);
  assert.deepEqual(g.members,[]);
  assert.equal(g.cash,0);
  const same=s.npcs.filter(n=>n.communityPractice?.group===g.id);
  assert.equal(same.filter(n=>n.communityPractice.convener).length,1);
  assert.equal(same.length,g.program.npcs);
  assert.ok(same.length>=3);
  assert.equal(Object.values(g.program.reasons).reduce((a,b)=>a+b),same.length)
 }
 assert.deepEqual(money(s),before);
 await env.XILE_DB.batch(writeState(env.XILE_DB,s,1));
 const {state}=await readState(env.XILE_DB),saved=structuredClone(state.associations);
 advanceActivities(state);
 assert.deepEqual(state.associations,saved);
 assert.deepEqual(money(state),before);
 assert.equal(env.db.prepare('SELECT COUNT(*) n FROM bank_accounts').get().n,0);
 assert.equal(env.db.prepare('SELECT COUNT(*) n FROM society_presence').get().n,0)
});
test('panel links founder, player contribution and the existing association directory',()=>{
 const s=fixture(),sent=[],controls={},labels=[];
 const render=()=>activitiesPanel({
  data:{activities:activitiesView(s,'starter',[0]),me:s.people.starter,now:s.now},city:0,body:{},
  el:(root,tag,value)=>{labels.push(value);return {setAttribute(){}}},
  button:(root,label,fn)=>controls[label]=fn,card:()=>({}),
  action:(root,label,type,args)=>controls[label]=()=>sent.push({type,...args}),show:i=>sent.push(i)
 });
 render();controls['成立体育俱乐部并发起']();
 communityActivitiesAct(s,'starter',sent.shift(),check);
 render();controls['参加居家节奏操 · 体力 −6']();
 communityActivitiesAct(s,'starter',sent.shift(),check);
 render();assert.match(labels.join(),/本期已完成/);
 assert.equal(s.people.starter.energy,64);
 controls['结社与成员管理']();
 assert.deepEqual(sent,[12])
});

test('driving and English coaches need matching live credentials, seats and energy; the server expires each hint',()=>{
 for(const [kind,course,price,answers] of [
  ['volunteer','driving',18,['停在停止线前','让行人先通过']],
  ['culture','english',12,['车站','星期五之前']]
 ]){
  const s=fixture(),teacher=s.people.starter,student=s.people.peer;
  const start=id=>careerAct(s,id,{op:'enroll',city:0,course,price},check);
  const question=id=>careerView(s,id,[0]).question;
  const submit=(id,text)=>{
   const q=question(id);
   return careerAct(s,id,{op:'answer',answer:q.choices.indexOf(text),ticket:q.ticket},check)
  };
  start('starter');
  for(const text of answers)submit('starter',text);
  found(s,kind);
  const g=s.associations.at(-1),round={group:g.id,openedAt:g.program.openedAt};
  join(s,'peer',g.id);
  const saved=teacher.energy;
  teacher.energy=kind==='volunteer'?14:13;
  assert.throws(()=>perform(s,'starter','coach',round),/体力/);
  teacher.energy=saved;teacher.generation=2;
  assert.throws(()=>perform(s,'starter','coach',round),/资格/);
  teacher.generation=1;
  perform(s,'starter','coach',round);
  assert.equal(g.program.guides,0);
  assert.equal(g.program.coach,course);assert.equal(g.program.players,1);
  start('peer');assert.equal(question('peer').hint,undefined);
  perform(s,'peer','attend',round);
  assert.ok(question('peer').hint);
  const old=student.communityPractice.generation;
  student.communityPractice.generation=old+1;
  assert.equal(question('peer').hint,undefined);
  student.communityPractice.generation=old;
  s.now=day-1;assert.ok(question('peer').hint);
  s.now=day;assert.equal(question('peer').hint,undefined);
  student.energy=1;
  assert.throws(()=>submit('peer',answers[0]),/体力/);
  assert.equal(question('peer').attempts,0);
  perform(s,'starter','host',{group:g.id,previous:round.openedAt});
  perform(s,'starter','coach',{group:g.id,openedAt:s.now});
  assert.equal(question('peer').hint,undefined);
  assert.throws(()=>perform(s,'peer','attend',{group:g.id,openedAt:s.now}),/体力/);
  student.energy=45;
  perform(s,'peer','attend',{group:g.id,openedAt:s.now});
  assert.ok(question('peer').hint);
  student.energy=1;
  submit('peer',answers[0]);
  assert.equal(student.energy,0);
  assert.equal(question('peer').hint,undefined);
 }
});

test('a scheduled courier can use one reserved NPC seat for the actual exam, with no second shift',()=>{
 for(const present of [true,false]){
  const s=fixture(),teacher=s.people.starter,f=s.firms[8],courier=s.npcs[42];
  careerAct(s,'starter',{op:'enroll',course:'driving',city:0,price:18},check);
  for(const answer of ['停在停止线前','让行人先通过']){
   const {ticket,choices}=careerView(s,'starter',[0]).question;
   careerAct(s,'starter',{op:'answer',ticket,answer:choices.indexOf(answer)},check)
  }
  for(const n of s.npcs.slice(0,60))n.activity='在岗';
  found(s,'volunteer');
  const g=s.associations.at(-1),q=g.program;
  perform(s,'starter','coach',{group:g.id,openedAt:q.openedAt});
  assert.equal(q.npcs,0);assert.equal(q.coach,'driving');
  assert.equal(teacher.communityPractice.reason,'coach');
  s.now=++s.tick*shiftMs;
  for(const n of s.npcs.slice(0,60))n.activity='在家休息';
  Object.assign(courier,{activity:'在岗',energy:60,skill:11,loyalty:90,xp:{8:3}});
  f.cash-=16;courier.funds+=16;recordLaborCost(s,f,16,courier,8);
  afterProduction(s,()=>{});
  assert.equal(q.npcs,5);
  const school=f.cash,saved=courier.funds;
  s.now=++s.tick*shiftMs;
  if(present)courier.activity='在家休息';
  afterProduction(s,()=>{});
  if(present){
   assert.equal(q.npcs,6);assert.equal(q.reasons.lesson,1);
   assert.equal(courier.communityPractice.reviewed,true);
   assert.equal(courier.career.studiedAt,undefined);
   assert.equal(courier.career.pending.attempts,1);
   assert.equal(courier.career.pending.assisted,1);
   assert.equal(courier.energy,55);
   assert.equal(f.cash,school+18);assert.equal(courier.funds,saved-18);
   afterProduction(s,()=>{});
   assert.equal(courier.career.pending.attempts,1);
   assert.equal(q.npcs,6);assert.equal(courier.funds,saved-18)
  }else{
   assert.equal(q.npcs,5);
   s.now=++s.tick*shiftMs;
   afterProduction(s,()=>{});
   assert.equal(q.npcs,6);assert.equal(q.reasons.lesson,undefined);
   assert.equal(courier.career,undefined)
  }
  join(s,'peer',g.id);
  perform(s,'peer','attend',{group:g.id,openedAt:q.openedAt});
  assert.equal(q.players,2);assert.equal(q.npcs+q.players,8)
 }
});
