import {nextOfKin} from '../../site/city2d-routine.js';
import {publicCrewEntry} from './workforce.mjs';
import {resident,industries,towns} from '../../site/city2d-jobs.js';
// Old snapshots and the initial base roster may not carry an energy value.
const energyOf=npc=>npc.energy??75;
export const conversations=['introduce','helpNeighbor','askFavor','introduceFriend','hireMentor'];
function task(s,n){
 const npc=s.npcs[n],firm=Math.floor(n/5),f=s.firms[firm];
 const day=Math.floor(s.tick/6);
 const dayOff=!f.open||f.sealed;
 const relative=firm*5+nextOfKin(n%5);
 const kind=dayOff?'resume':energyOf(npc)<40?'meal':['garden','school','meal','errand','clinic'][(day+n)%5];
 const mentor=industries[f.sector].jobs[n%5].title;
 const details={
  garden:['社区花圃缺人，陪我去浇一回水吧。','浇花 · 10 体力',10],
  school:['夜校有个新学员听不懂，能帮我备一堂课吗？','帮忙备课 · 15 体力',15],
  meal:['晚上还有一班，能给我捎一份营养餐吗？','捎一份餐',0],
  resume:['店里没法开工了。能陪我去大学改简历吗？','帮改简历 · 10 体力',10],
  errand:['家里约了人来修水管，我在忙。帮我等一会儿好吗？','代为照看 · 10 体力',10],
  clinic:['家人要去复诊，能陪着去一趟吗？','陪同就诊 · 10 体力',10]
 };
 const [story,label,energy]=details[kind];
 return {day,kind,story,label,energy,firm,mentor,city:f.city,relative:s.npcs[relative]?relative:undefined,
  done:npc.helped===day}
}
function history(p,line){
 (p.letters??=[]).unshift(line);p.letters.length=Math.min(16,p.letters.length)
}
function meet(p,n){
 p.friends??={};
 return p.friends[n]??={trust:0}
}
function who(n){
 return resident(Math.floor(n/5),n%5).name
}
function guidance(s,p,n){
 const k=Math.floor(n/5),local=s.firms[k];
 const candidate=s.firms.map((f,i)=>({f,i})).filter(({f})=>f.city===local.city&&f.open&&!f.sealed&&f.hiring&&f.staff.length<4)
  .sort((a,b)=>a.f.stock-b.f.stock||a.i-b.i)[0];
 return candidate?{target:candidate.i,text:candidate.f.name+' 只剩 '+candidate.f.stock+' 份库存，正缺人手。'}:null
}
function rememberedHelp(s,p,n,actor){
 const from='civic-'+n;
 const memory=p.verifiedNeighborRelationships?.[from];
 if(memory?.version===1&&memory.reason==='verifiedHelp'&&memory.from===from&&memory.to===actor&&
    Number.isSafeInteger(memory.worldMs)&&memory.worldMs<=s.now&&
    Number.isSafeInteger(memory.dimensions?.trust)&&memory.dimensions.trust>=2&&
    typeof memory.lastEventId==='string'&&!memory.repaid)
  return memory.lastEventId;
}
export function network(s,p,actor){
 return Object.entries(p.friends||{}).map(([key,bond])=>{
  const n=Number(key),npc=s.npcs[n],request=task(s,n);
  const next=request.relative;
  return {...request,index:n,name:who(n),trust:bond.trust,kin:next==null?'':who(next),met:next!=null&&!!p.friends[next],
    mealFavorAvailable:bond.trust>=2||Boolean(rememberedHelp(s,p,n,actor)),
    cityName:towns[request.city],activity:publicCrewEntry(s,request.firm,n%5).candidate.activity,energyLeft:energyOf(npc),
    // Acquaintance is not proof that this caller completed the task.
    ...(request.done?{thanks:'今天这件家事已经办妥。',memory:'今天有件家事办妥了。'}:{}),
    tip:bond.trust>=2?guidance(s,p,n):null,cooldown:Math.max(0,(bond.nextFavor||0)-s.tick)}
 }).sort((a,b)=>b.trust-a.trust||a.index-b.index)
}
export function converse(s,p,a,check,actor){
 const n=a.resident,npc=s.npcs[n];
 check(Number.isInteger(n)&&npc,'这位居民已搬走');
 const q=task(s,n),local=s.firms[q.firm],name=who(n);
 if(a.type==='introduce'){
  check(!p.friends?.[n],'已经互留联系方式了');
  meet(p,n);
  history(p,name+' · 我在'+local.name+'做'+q.mentor+'，有空来坐坐。');
  return '认识了'+name
 }
 const bond=p.friends?.[n];check(bond,'请先打个招呼');
 if(a.type==='introduceFriend'){
  check(bond.trust>=2&&q.relative!=null&&!p.friends[q.relative]);
  meet(p,q.relative);
  const message=name+' 介绍了家人 '+who(q.relative);
  history(p,message);return message
 }
 if(a.type==='helpNeighbor'){
  check(q.day===a.day&&q.kind===a.kind&&!q.done,'事情已办完或需求发生变化');
  const peer=s.npcs[q.relative]||npc;
  const skilled={school:5,clinic:4,resume:11,garden:10,errand:8}[q.kind]===s.firms[p.firm]?.sector;
  const cost=skilled?5:q.energy;
  check(p.energy>=cost,'体力不足');
  let result='';
  if(q.kind==='meal'){
   check(p.bag[6]>0,'需要先买一份营养餐');
   p.bag[6]--;npc.energy=Math.min(100,(npc.energy??70)+40);
   result='夜班前吃上了热饭'
  }else if(q.kind==='clinic'){
   const clinic=s.firms[q.city*12+4];
   check(clinic.open&&!clinic.sealed&&clinic.stock>0&&npc.funds>=12,'医院暂停服务或居民付不起诊费');
   clinic.stock--;npc.funds-=12;clinic.cash+=12;
   peer.energy=Math.min(100,(peer.energy??70)+40);result='自付 12 元看完了病'
  }else if(q.kind==='garden'){
   const d=s.districts[q.city];
   d.support=Math.min(100,d.support+1);result='社区信心增加了'
  }else if(q.kind==='resume'||q.kind==='school'){
   npc.skill+=2;result='学会了一项新技能'
  }else{
   peer.energy=Math.min(100,(peer.energy??70)+15);result='家里人终于能休息了'
  }
  p.energy-=cost;npc.helped=q.day;
  npc.memory='今天有件家事办妥了。';
  bond.trust=Math.min(10,bond.trust+(skilled?2:1));
  history(p,name+' · 谢谢帮忙，'+result+'。');
  return name+' · '+result+'，交情 '+bond.trust
 }
 const remembered=a.type==='askFavor'&&bond.trust<2&&rememberedHelp(s,p,n,actor);
 check((bond.trust>=2||remembered)&&!(bond.nextFavor>s.tick),'交情不足，或对方刚帮过忙');
 check(energyOf(npc)>=20,'对方需要休息');
 let message;
 if(a.type==='hireMentor'){
  check(p.firm===q.firm&&p.xp[q.firm]>=1&&!p.training?.[q.firm]&&npc.skill>=6&&local.open&&!local.sealed,'需同单位有出勤记录，且未取得培训资格');
  p.training??={};p.training[q.firm]=1;message='带你跟了一次班，任命履历可抵一班'
 }else{
  check(!p.work&&p.energy<=80&&npc.funds>=18,'请先下班，或对方手头不宽裕');
  const shop=s.firms[q.city*12+6];
  check(shop.open&&!shop.sealed&&shop.stock,'面包房暂时没有现货');
  shop.stock--;npc.funds-=18;shop.cash+=18;
  p.energy=Math.min(100,p.energy+20);
  if(remembered){
   const key='civic-'+n, kept=p.verifiedNeighborRelationships;
   kept[key]={...kept[key],repaid:true};
  }
  message=remembered?'还记得上次你帮我，这顿我请。体力 +20':'请你吃了顿饭，体力 +20'
 }
 npc.energy=energyOf(npc)-10;bond.nextFavor=s.tick+12;
 history(p,name+' · '+message);
 return name+message
}
