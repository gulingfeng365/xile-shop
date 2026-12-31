import {schools} from '../../site/city2d-schools.js';
import {towns,baseFirms,fixedWorkers} from '../../site/city2d-jobs.js';
import {routinePhase,identity,activityAt,delayAt} from '../../site/city2d-routine.js';
import {inCustody} from '../../site/city2d-law.js';
// Economic residents keep their identity and savings when a shop closes.
import {resident} from '../../site/city2d-jobs.js';
export function recruit(s){
 while(s.npcs.length<s.firms.length*5){
  const n=s.npcs.length;
  s.npcs.push({funds:0,energy:75,trust:50+n%40,skill:3+n%8,loyalty:30+n%71,
   household:Math.floor(n/5)*2+Number(n%5>=2),memory:'刚来报到',activity:'待命'})
 }
}
const roster=(s,i)=>s.npcs.slice(i*5,i*5+5);
const ballot=(s,i)=>roster(s,i).filter(n=>n.funds>=65&&n.trust>=55);
export function succession(s,i){
 const f=s.firms[i];
 if(f.open||i<baseFirms||f.publicOffice||f.sealed)return null;
 const bank=s.firms[12*f.city+3];
 const due=Math.max(0,f.debt-f.cash);
 const votes=ballot(s,i).length;
 const contested=s.cases.some(c=>c.target===i&&!c.result);
 const waiting=!!f.staff.length||contested;
 return {votes,waiting,price:300+due,relief:Math.max(0,300+due-votes*50),
  bank:bank.name,eligible:!waiting&&votes>=3,round:f.round||0}
}
export function reopen(s,i,buyer,collective,log){
 const f=s.firms[i],plan=succession(s,i),bank=s.firms[12*f.city+3];
 const old=f.owner;
 if(collective){
  for(const n of ballot(s,i)){
   n.funds-=50;f.cash+=50;n.memory='合资重开'+f.name
  }
  f.cash+=plan.relief;
  f.owner='coop:'+i;f.collective=true;
 }else{
  f.cash+=plan.price;f.owner=buyer;f.collective=false
 }
 bank.cash+=f.debt;f.cash-=f.debt;f.debt=0;
 delete f.founder;
 f.open=true;f.hiring=true;f.round=plan.round+1;
 delete f.closedAt;
 f.reputation=Math.max(45,f.reputation);
 const story=f.name+(collective?' 由员工合作社复业':' 新东家接手，原址复业');
 if(s.people[old]){
  const h=s.people[old].history;h.unshift(story);h.length=Math.min(h.length,12)
 }
 log(s,story);
 return collective?plan.relief:plan.price
}
export function settleWorkforce(s,log){
 const locals=towns.map(()=>[]);
 for(const [i,f] of s.firms.entries()){
  const staff=roster(s,i);
  locals[f.city].push(...staff);
  if(!f.open){
   f.closedAt??=s.tick;
   for(const n of staff)n.activity='待业';
   // A voluntary or court-supervised restart cannot cancel pending wages,
   // nor can it dispose of a human owner's estate automatically.
   if(f.founder!=null||f.collective){
    const plan=succession(s,i);
    if(plan?.eligible&&s.tick-f.closedAt>=12&&s.districts[f.city].support>=30&&s.treasury>=plan.relief){
     s.treasury-=reopen(s,i,null,true,log)
    }
   }
  }else if(!f.sealed&&s.tick%6===0){
   // Distribute surplus, without drawing on private human capital.
   const surplus=f.cash-(f.owner?650:6800);
   if(surplus>0&&(!f.owner||f.collective||f.founder!=null)){
    const amount=Math.min(20,Math.floor(surplus/5));
    for(const n of staff){n.funds+=amount;f.cash-=amount}
   }
  }
 }
 return locals
}
function scheduledCandidate(s,i,r){
 const index=i*5+r,n=s.npcs[index]||{};
 const profile=identity('civic-'+index);
 const note=s.routines?.['civic-'+index];
 const active=n.coverUntil>s.tick;
 const inactive=!s.firms[i].open||s.firms[i].sealed;
 const activity=profile?activityAt(profile,routinePhase(profile,s.now,delayAt(note,s.now)).index,
  n,inactive,active,note,s.now):active?'代班':n.activity;
 return {index,n,active,activity}
}
// Trusted simulation only. The HTTP projection uses publicCrew below.
export function rosterEntry(s,i,r){
 const {index,n,active,activity}=scheduledCandidate(s,i,r);
 const record=n.students?.self||n.students?.child;
 const study=record&&(n.students.child?'孩子':'进修')+' · '+schools[record.school].name+' · '+record.comment;
 return {...resident(i,r),study,index,plan:n.plan,familyVisit:n.familyVisit,receipt:n.receipt,coverStart:active?n.coverStart:undefined,coverUntil:active?n.coverUntil:undefined,pastime:n.leisure?.active?.until>s.now?n.leisure.active:undefined,recent:n.daily?.last,memory:n.memory,detained:inCustody(n.armory?.case),resting:n.knockedOutUntil>s.now,foundItem:n.foundProperty?.firm,activity,household:n.household,energy:n.energy,meal:n.meal}
}

const publicActivity=new Map([
 ['代班','代班'],['在岗','在岗'],['在工作地点','在岗'],['等同事','在岗'],
 ['出门通勤','通勤中'],['去交班','通勤中'],['准备出门','通勤中'],
 ['下班买饭','外出'],['选购晚餐','外出'],['去买饭','外出'],['挑选面包','外出'],
 ['前往亲友家','外出'],['在校门等家人','外出'],['探亲','外出'],['去见亲友','外出'],
 ['等家人','外出'],['前往医院','外出'],['复诊','外出'],['和家人聊天','外出'],['给家人留话','外出'],
 ['买好饭回家','返家'],['回家','返家'],['避雨回家','返家'],['提早回家','返家'],
 ['在家门口','休息中'],['在家休息','休息中'],['在家吃晚饭','休息中'],
 ['购买晚餐','外出'],['回家探亲','外出'],['去求职','求职中'],['求职登记','求职中']
]);
// Publish exactly three candidate fields. Never assemble a private profile
// before this filter, even if an old school or receipt record is malformed.
export function publicCrewEntry(s,i,r){
 const {index,n,active,activity}=scheduledCandidate(s,i,r);
 const unavailable=inCustody(n.armory?.case)||n.knockedOutUntil>s.now;
 const candidate={index,name:resident(i,r).name,activity:unavailable?'暂不在场':publicActivity.get(activity)??'待命'};
 const cover=active&&Number.isSafeInteger(n.coverStart)&&n.coverStart>=0&&n.coverStart<=s.now&&
  Number.isSafeInteger(n.coverUntil)&&n.coverUntil>0&&Number.isSafeInteger(n.coverUntil*14_400_000)&&
  n.coverStart<n.coverUntil*14_400_000;
 const scene=unavailable?{unavailable:true}:{
  ...(n.plan?.visit==='home'?{returnHome:true}:{}),
  ...(activity==='购买晚餐'?{shopWalk:true}:{}),
  ...(cover?{coverStart:n.coverStart,coverUntil:n.coverUntil}:{})
 };
 return {candidate,scene:Object.keys(scene).length?scene:null}
}
export function publicCrew(s,i,roles){
 if(!roles)return {crew:undefined,sceneCrew:undefined};
 const rows=roles.map((_,role)=>publicCrewEntry(s,i,role));
 return {crew:rows.map(row=>row.candidate),
  sceneCrew:rows.some(row=>row.scene)?rows.map(row=>row.scene):undefined}
}
