import {campusAt,centerAt,course,clubs,familyPlans,eventAt,posting} from '../../site/city2d-life.js';
import {localDay} from '../../site/city2d-leisure.js';
import {atWork} from './attendance.mjs';
import {recordHobby} from './leisure.mjs';
import {inCustody} from '../../site/city2d-law.js';
import {address,resident} from '../../site/city2d-jobs.js';

const valid=(i,n)=>Number.isInteger(i)&&i>=0&&i<n;
const second=50000;
export function perform(s,p,a,spot,check,now=s.now,shift=p){
 const day=localDay(now),{op,index}=a;
 check(spot&&!p.tram&&!inCustody(p.armory?.case)&&!(p.knockedOutUntil>now),'请先步行到现场');
 check(a.day===day,'已经过了午夜，请重新查看今天的安排');
 const book=p.daily??={};
 const spend=n=>{
  check((p.energy??75)>=n,'体力不足，请先休息');
  p.energy=(p.energy??75)-n
 };
 const done=(message,hobby,pay=0)=>{
  book.last=message;
  if(hobby!=null&&Number.isFinite(spot.x))recordHobby({now},p,hobby,spot,null,10);
  return [pay,message]
 };
 if(op==='call'||op==='later'||op==='decline'||op==='visit'){
  check(valid(index,3),'没有这位亲人');
  if(book.generation!==(p.generation||1)){
   book.family=[];book.generation=p.generation||1
  }
  const kin=book.family[index]??={closeness:0};
  const [question,task,reply,hobby]=familyPlans[index];
  if(op==='call'){
   check(kin.day!==day&&!kin.pending,'今天已联系过了');
   kin.day=day;kin.pending='asked';
   return done(kin.closeness>0?'上次有你在真好。'+question:question)
  }
  check(kin.pending,'请先打个电话');
  if(op==='later'){
   check(kin.pending==='asked','已经约好了');
   kin.pending='later';return done('那就改天吧，有空回家找我。')
  }
  if(op==='decline'){
   if(kin.pending==='later')kin.closeness--;
   delete kin.pending;return done('好，我自己安排。')
  }
  check(spot.room==='street'&&Math.hypot(spot.x-160,spot.y-200)<78||spot.relativePresent,'请到银杏路的家门口');
  delete kin.pending;kin.closeness++;
  p.energy=Math.min(100,(p.energy??75)+6);
  return done(task+' · '+reply,hobby)
 }
 if(op==='class'||op==='club'){
  check(campusAt(spot),'请到银杏路校门或大学教学楼');
  const study=book.school??={credits:0};
  if(op==='class'){
   check(valid(index,3)&&study.day!==day,'今天已经交卷');
   spend(2);study.day=day;
   const q=course(now),correct=index===q.answer;
   if(correct)study.credits++;
   return done(q.name+(correct?'答对了，学分 +1':'订正 · '+q.choices[q.answer]),4)
  }
  check(valid(index,clubs.length)&&study.clubDay!==day,'今天已参加社团');
  spend(2);study.clubDay=day;
  const [name,first,show,hobby]=clubs[index],finish=study.rehearsal===index;
  study.rehearsal=finish?null:index;
  if(finish){study.credits+=2;p.classTrust=(p.classTrust||0)+1}
  return done(name+' · '+(finish?show+'，学分 +2，课堂信任 +1':first+'，下次可参加'+show),hobby)
 }
 if(op==='workEvent'){
  const f=s.firms[shift.firm];
  check(shift.work&&!shift.work.done&&f?.open&&!f.sealed&&atWork(f,spot)&&valid(index,3),'请先到在职单位接班');
  check(!shift.work.event,'本班突发事件已处理');
  const e=eventAt(f,shift.role);
  if(index===0)spend(book.school?.credits>=3?2:4);
  const skill=book.career??={handled:0,reported:0,missed:0};
  const kind=['handled','reported','missed'][index];
  skill[kind]++;shift.work.event=kind;
  const change=[2,1,-2][index];
  book.reputation=Math.min(100,Math.max(-100,(book.reputation||0)+change));
  const occupied=new Set(f.staff.map(id=>s.people[id]?.role));
  const role=[1,2,3,4].map(step=>(shift.role+step)%5).find(r=>{
   const peer=s.npcs[shift.firm*5+r];
   return peer&&!occupied.has(r)&&!inCustody(peer.armory?.case)&&!(peer.knockedOutUntil>now)&&!(peer.coverUntil>s.tick)
  });
  let reaction='';
  if(role!=null){
   const id=shift.firm*5+role,peer=s.npcs[id];
   const link=(p.friends??={})[id]??={trust:0};
   const pressure=p.strain??={};
   const strain=[-1,0,1][index];
   pressure[id]=Math.max(0,Math.min(10,(pressure[id]||0)+strain));
   link.trust=Math.max(0,Math.min(10,link.trust-strain));
   peer.energy=Math.max(0,(peer.energy??75)-[0,1,4][index]);
   peer.memory=['多亏你腾出手来，我可以按时下班了。','收到交接记录了，我去跟进。','又要我来收尾，今晚得晚回家了。'][index];
   reaction=' · '+resident(shift.firm,role).name+'说「'+peer.memory+'」'
  }
  return done(e.news+' · '+[e.solve,'记录情况，通知负责人','暂不处理'][index]+' · 职业口碑 '+book.reputation+reaction)
 }
 if(op==='applyGig'||op==='deliver'||op==='cancelGig'){
  if(op==='cancelGig'){
   check(book.gig,'暂无委托');delete book.gig;return done('已退回委托')
  }
  const city=centerAt(spot);
  check(city>=0&&valid(index,3),'到远行菜单中的任一城市中心接单');
  check(book.gigDay!==day,'今天已结算过一单');
  const gig=book.gig;
  if(op==='applyGig'){
   check(!gig||gig.day!==day,'还有一单没交付');
   const job=posting(city,index,day);
   book.gig={day,city,index,ready:now+6*second};
   return done(job.title+' · '+job.task+'，单号 '+job.number+'，6 秒后交付',4)
  }
  check(gig?.day===day&&gig.city===city&&now>=gig.ready,'请在接单城市完成工作后再交付');
  const job=posting(city,gig.index,day);
  check(job.labels[index]==='交付 '+job.number+' 号','单号不匹配，请核对委托');
  const reward=(book.reputation||0)>0?10:8;
  check(s.treasury>=reward,'公共委托预算不足，稍后再来');
  spend(4);book.gigDay=day;delete book.gig;
  s.treasury-=reward;
  const counts=book.jobs??={},key=city*3+gig.index;
  counts[key]=(counts[key]||0)+1;
  return done(job.title+' · '+job.task+'完成，报酬 '+reward+' 元',null,reward)
 }
 check(false,'没有此活动')
}

// Advance one scheduled decision at the actor's actual destination.
// The command reducer above owns all rules. No balance changes on refusal.
export function decide(s,n,person,at,phase){
 if(inCustody(n.armory?.case)||n.knockedOutUntil>at||n.coverUntil>s.tick||n.tram)return false;
 const day=localDay(at),pick=Math.abs(person.seed+day*7),firm=s.firms[person.firm];
 const shift={firm:person.firm,role:person.slot,work:{}};
 const spot={room:'street'};
 const skip=Symbol();
 const check=ok=>{if(!ok)throw skip};
 function choose(op,index){
  const [pay]=perform(s,n,{op,index,day},spot,check,at,shift);
  n.funds+=pay
 }
 try{
  if(phase==='visit'){
   spot.relativePresent=true;
   const index=n.daily?.family?.findIndex(q=>q?.pending)??-1;
   if(index<0)return false;
   choose('visit',index)
  }else if(phase==='call'){
   const index=pick%3;
   if(n.daily?.family?.[index]?.pending)return false;
   choose('call',index);
   choose(pick%7===0?'decline':'later',index)
  }else{
   if(!firm?.open||firm.sealed)return false;
   spot.room=address(firm.city,firm.sector).id+':1';
   if(phase==='pickup'||phase==='delivery'){
    if(firm.sector!==0||pick%5!==0||n.energy<30)return false;
    if(phase==='pickup')choose('applyGig',pick%3);
    else{
     const job=n.daily?.gig;
     if(!job||job.day!==day)return false;
     const {number,labels}=posting(job.city,job.index,day);
     choose('deliver',labels.indexOf('交付 '+number+' 号'))
    }
   }else if(campusAt(spot)&&pick%3!==0){
    if(pick%2)choose('class',pick%5?course(at).answer:(course(at).answer+1)%3);
    else choose('club',n.daily?.school?.rehearsal??pick%3)
   }else choose('workEvent',pick%8===0?2:(n.energy??75)<32?1:pick%2)
  }
  return true
 }catch(e){if(e!==skip)throw e;return false}
}
