import {observeCase,statute} from './statutes.mjs';
import {formalConflictKind,formalConflictTarget,applyContestPressure,eligibleNpcParcel,noteFormalConflict} from './world63-npc-conflicts.mjs';
import {profile} from '../../site/city2d-reactions.js';
import {classmates,lessonState,reactInClass} from '../../site/city2d-lesson.js';
import {challenges,duel,spendEffort,endurance} from '../../site/city2d-body.js';
import {industries,resident} from '../../site/city2d-jobs.js';
const second=50000;
const random=()=>crypto.getRandomValues(new Uint32Array(1))[0]/4294967296;
export const contestActions=['compete','returnParcel','issueChallenge','cancelChallenge','joinChallenge','acceptChallenge','declineChallenge'];
export function competitor(npc,index){
 return {...npc,fitness:npc.fitness??(32+(index*23+17)%44),health:npc.health??100,energy:npc.energy??70}
}
const nameOf=n=>resident(Math.floor(n/5),n%5).name;
function ready(p,kind,s,check){
 check(!p.suspended&&!p.incident&&!p.tram&&!p.assignment&&!p.work,'请先结束当前任务');
 check(!(p.nextContest>s.now),'还没缓过劲来');
 const b=endurance(p,s.now);
 check(b.energy>=challenges[kind].cost&&b.health>=35&&b.ratio>=.18,'体力、耐力或健康不足，请先休息或去医院')
}
function save(p,result,now){
 p.nextContest=now+8*second;
 (p.contests??=[]).unshift({...result,time:now});
 p.contests.length=Math.min(p.contests.length,8)
}
// One completed friendly effort per shift, shared by every opponent type.
function trainFriendly(p,tick){
 if(p.practice===tick)return '';
 p.practice=tick;
 const before=p.fitness??50;
 if(before>=90)return '';
 p.fitness=Math.min(90,before+1);
 return '，体魄 +1'
}
export function contestView(s,p){
 const challenges=[];
 for(const actor of Object.values(s.people)){
  const match=actor.challenge;
  if(match&&s.now<match.until){
   const mine=actor===p,joined=p.entry===match.number;
   if(mine||joined||!match.pending)challenges.push({...match,mine,joined})
  }
 }
 return {challenges:challenges.slice(-48)}
}
function remember(p,n,delta){
 const bond=((p.friends??={})[n]??={trust:0});
 bond.trust=Math.max(0,Math.min(10,bond.trust+delta))
}
export function contestAct(s,p,a,check,log,roll=random,spot,actor,formal=null){
 if(a.type==='returnParcel'){
  const q=p.disputed;
  check(q&&q.number===a.number&&p.bag[q.item]>0,'请先从市集购回一件同类物品');
  p.bag[q.item]--;s.firms[q.firm].stock++;
  if(q.evidence){const e=s.legalEvents?.find(item=>item.number===q.evidence&&item.actor===actor&&item.law==='theft');
   if(e&&!Number.isSafeInteger(e.propertyReturnedAt))e.propertyReturnedAt=s.now;
  }
  remember(p,q.npc,1);delete p.disputed;
  const match=p.contests?.find(m=>m.parcel===q.number);
  if(match)match.settled=true;
  s.npcs[q.npc].memory='刚才拿走的'+industries[q.item].product+'已经还回来了';
  const d=s.districts[q.city];d.support=Math.min(100,d.support+1);
  return '已将'+industries[q.item].product+'归还给'+nameOf(q.npc)
 }
 if(a.type==='cancelChallenge'){
  check(p.challenge&&p.challenge.number===a.number);
  delete p.challenge;return '已收起约赛牌'
 }
 if(a.type==='issueChallenge'){
  check(['race','tug','seize'].includes(a.kind)&&Number.isInteger(a.city)&&s.districts[a.city]);
  ready(p,a.kind,s,check);
  const item=a.kind==='seize'?a.item:null;
  if(item!==null)check(Number.isInteger(item)&&p.bag[item]>0,'需要一件可交接的物品');
  check(!p.challenge||p.challenge.until<=s.now,'请先收起旧约赛');
  delete p.entry;
  p.challenge={kind:a.kind,city:a.city,item,number:s.contestNumber=(s.contestNumber||0)+1,
   until:s.now+90*second};
  return '约赛已发出，有效期 90 秒'
 }
 if(a.type==='joinChallenge'||a.type==='declineChallenge'){
  const owner=Object.values(s.people).find(v=>v.challenge?.number===a.number);
  const match=owner?.challenge;
  check(match&&owner!==p&&match.until>s.now&&a.kind===match.kind&&a.item===match.item,'约赛已更新');
  if(a.type==='declineChallenge'){
   check(p.entry===match.number);
   delete p.entry;delete match.pending;return '已退出约赛'
  }
  check(!match.pending&&(!p.challenge||p.challenge.until<=s.now),'已有人应约或你已发起约赛');
  check(!Object.values(s.people).some(v=>v.challenge?.number===p.entry&&v.challenge?.until>s.now),'请先退出之前的约赛');
  ready(p,match.kind,s,check);ready(owner,match.kind,s,check);
  if(match.item!==null)check(p.bag[match.item]>0,'你没有约定的物品');
  p.entry=match.number;match.pending=true;
  return '已应约，等待发起人确认'
 }
 if(a.type==='acceptChallenge'){
  const match=p.challenge;
  check(match&&match.number===a.number&&match.pending&&match.until>s.now,'约赛已过期');
  const other=Object.values(s.people).find(v=>v.entry===match.number);
  check(other&&other!==p,'对方已离开');
  ready(p,match.kind,s,check);ready(other,match.kind,s,check);
  const q=duel(p,other,match.kind,s.now,roll);
  if(match.item!==null){
   const item=match.item;
   check(p.bag[item]>0&&other.bag[item]>0,'双方都需要持有约定的物品');
   const [from,to]=q.won?[other,p]:[p,other];
   from.bag[item]--;to.bag[item]++
  }
  spendEffort(p,match.kind,s.now);spendEffort(other,match.kind,s.now);
  delete other.entry;delete p.challenge;
  const caption=challenges[q.kind].name+' · '+(match.item===null?'友谊赛':industries[match.item].product+' 1 件');
  const friendly=match.item===null&&['race','tug'].includes(q.kind);
  const mine=friendly?trainFriendly(p,s.tick):'',theirs=friendly?trainFriendly(other,s.tick):'';
  save(p,{...q,summary:caption+mine,other:'参赛街坊'},s.now);
  save(other,{...q,left:q.right,right:q.left,chance:-q.chance,margin:-q.margin,won:!q.won,summary:caption+theirs,other:'参赛街坊'},s.now);
  return caption+(q.won?' · 胜出':' · 对方胜出')+mine
 }
 if(a.seat!=null){
  const city=a.city;
  check(a.type==='compete'&&a.kind==='scuffle'&&Number.isInteger(city)&&city>=0&&city<3&&
   spot?.room==='district-'+city+'-5:2'&&Number.isInteger(a.seat));
  const target=classmates(city)[a.seat];
  if(target?.seat===1)reactInClass(lessonState(city,s.lessons?.[city],p,s.now,spot.x,spot.y),target,0);
  check(target&&Math.hypot(spot.x-target.x,spot.y-target.y)<125,'对方已经走远');
  ready(p,a.kind,s,check);
  const other=(s.classmates??={})[target.id]??={fitness:profile(target).fitness,energy:80,health:100};
  check(!(other.nextContest>s.now),'对方已离开冲突现场');
  const q=duel(p,other,a.kind,s.now,roll);
  spendEffort(p,a.kind,s.now);
  other.nextContest=s.now+15*second;
  p.health=Math.max(10,(p.health??100)-(q.won?5:18));
  p.disturbances=(p.disturbances||0)+1;
  p.classTrust=(p.classTrust||0)-4;
  const d=s.districts[city];d.support=Math.max(0,d.support-1);
  const summary='课堂冲突 · '+(q.won?'你占上风':'对方制止了你')+'，健康降至 '+p.health+'，课堂信任 −4';
  save(p,{...q,summary,other:target.name,target:target.id},s.now);
  log(s,'大学课堂发生冲突，目击者已报告校方');
  return summary
 }
 if(formal?.enabled===true&&formalConflictKind(a)){
  const {kind,npc:n}=a;
  check(a.seat===undefined,'此处还没有可核验的成年街坊');
  const previous=typeof a.request==='string'&&p.contests?.find(result=>result.formalRequest===a.request);
  if(previous){
   check(previous.npc===n&&previous.action===kind,'请求已用于其他互动');
   return previous.summary;
  }
  const subject=formalConflictTarget(s,spot,n,formal.epoch);
  check(subject,'只能选择当前在场且不受保护的成年街坊');
  const npc=subject.npc,opponent=competitor(npc,n);
  ready(p,kind,s,check);
  check((npc.nextContest??0)<=s.now&&opponent.energy>=challenges[kind].cost&&opponent.health>=35,'街坊需要休息');
  const base={other:'在场街坊',npc:n,action:kind,...(typeof a.request==='string'?{formalRequest:a.request}:{})};
  if(kind==='seize'&&!eligibleNpcParcel(s,p,n)){
   const summary='本次尝试未转移物品或余额';
   npc.memory='我拒绝了这次游戏物品请求。';
   save(p,{...base,won:false,summary,noticeOnly:true},s.now);
   return summary;
  }
  const result=duel(p,opponent,kind,s.now,roll);
  let injury=null,otherInjury=null,parcel=null,evidence=null,summary;
  if(kind==='scuffle'){
   const ownEffect=applyContestPressure(p,result.won?5:18),otherEffect=applyContestPressure(npc,result.won?18:5);
   check(ownEffect&&otherEffect,'人物状态暂时不能参与冲突');
   const {health,vitals}=ownEffect;
   Object.assign(p,{health,vitals});
   Object.assign(npc,{health:otherEffect.health,vitals:otherEffect.vitals});
   injury=ownEffect.injury;otherInjury=otherEffect.injury;
   npc.memory='我会先拉开距离，避开这次街区冲突。';
   evidence=noteFormalConflict(s,actor,spot,subject,kind);
   summary=injury==='requires-care'?'街区冲突已记录 · 需要休养':injury==='major'?'街区冲突已记录 · 重伤':injury==='minor'?'街区冲突已记录 · 轻伤':'街区冲突已记录 · 护盾先吸收';
  }else{
   if(result.won){
    const firm=Math.floor(n/5),f=s.firms[firm];
    f.stock--;p.bag[f.sector]=(p.bag[f.sector]||0)+1;
    evidence=noteFormalConflict(s,actor,spot,subject,kind);
    p.disputed={number:(p.disturbances||0)+1,npc:n,firm,item:f.sector,city:f.city,evidence};
    parcel=p.disputed.number;
    npc.parcelAt=s.tick;
    npc.memory='我发现一件既有库存物品不在了，等候处理。';
    summary='已记下游戏物品纠纷；取走一件实际库存，未扣余额，可归还';
   }else{
    npc.memory='我拒绝了夺取物品，库存未变化。';
    summary='夺物未成功；库存、物品与余额均未变化';
   }
  }
  const f=s.firms[Math.floor(n/5)],district=s.districts[f?.city];
  if(district)district.support=Math.max(0,district.support-1);
  remember(p,n,-2);p.disturbances=(p.disturbances||0)+1;
  spendEffort(p,kind,s.now);spendEffort(npc,kind,s.now);npc.nextContest=s.now+15*second;
  delete p.challenge;
  log(s,kind==='scuffle'?'城区记录一宗街区冲突':'城区记录一宗游戏物品纠纷');
  save(p,{...result,...base,summary,injury,otherInjury,parcel},s.now);
  return summary;
 }
 const {kind,npc:n}=a;
 const unregulated=kind==='seize'&&!statute(s,'theft').enabled;
 check(['race','tug','seize','scuffle'].includes(kind)&&Number.isInteger(n)&&n>=0&&n<180);
 ready(p,kind,s,check);
 const npc=s.npcs[n],opponent=competitor(npc,n),firm=Math.floor(n/5),f=s.firms[firm],d=s.districts[f.city];
 check(npc.nextContest==null||npc.nextContest<=s.now,'街坊正在休息');
 check(opponent.energy>=challenges[kind].cost&&opponent.health>=35,'街坊需要休息');
 if(kind==='seize'){
  check([6,7,8,10].includes(f.sector)&&f.open&&!f.sealed&&f.stock>0&&npc.parcelAt!==s.tick,'手头没有可交接的货物');
  check(unregulated||!p.disputed,'上一次的物品纠纷尚未解决');
  npc.parcelAt=s.tick
 }
 const q=duel(p,opponent,kind,s.now,roll),other=nameOf(n);
 spendEffort(p,kind,s.now);spendEffort(npc,kind,s.now);npc.nextContest=s.now+15*second;
 delete p.challenge;
 let summary=challenges[kind].name+' · '+(q.won?'你胜出':other+'胜出');
 if(unregulated){
  if(q.won){
   f.stock--;p.bag[f.sector]=(p.bag[f.sector]||0)+1;
   observeCase(s,actor,spot,'theft','拿走'+industries[f.sector].product);
   summary+='，拿走了'+industries[f.sector].product;
  }
 }else if(kind==='seize'||kind==='scuffle'){
  d.support=Math.max(0,d.support-1);remember(p,n,-2);
  p.disturbances=(p.disturbances||0)+1;
  if(kind==='seize'&&q.won){
   f.stock--;p.bag[f.sector]=(p.bag[f.sector]||0)+1;
   observeCase(s,actor,spot,'theft','抢走'+industries[f.sector].product);
   p.disputed={number:p.disturbances,npc:n,firm,item:f.sector,city:f.city};
   summary+='，拿走了'+industries[f.sector].product+'，可归还'
  }
  if(kind==='scuffle'){
   p.health=Math.max(10,(p.health??100)-(q.won?5:18));
   npc.health=Math.max(10,opponent.health-(q.won?18:5));
   summary+='，健康降至 '+p.health
  }
  npc.memory=summary;log(s,other+' 与人发生纠纷，街坊已上报');summary+='，社区信心下降'
 }else{
  remember(p,n,1);npc.memory='参加了'+challenges[kind].name;
  summary+=trainFriendly(p,s.tick);
 }
 save(p,{...q,summary,other,npc:n,...(kind==='seize'&&q.won&&!unregulated?{parcel:p.disputed.number}:{})},s.now);
 return summary
}
