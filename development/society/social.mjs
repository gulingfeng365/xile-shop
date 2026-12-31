import {loanOps,exchangeItemLoan} from './item-loans.mjs';
// Explicit invitations, independent of who makes a decision. Pass only
// server-resolved participants. Neither side can choose the other's reply.
import {localDay,hobbies} from '../../site/city2d-leisure.js';
import {inCustody} from '../../site/city2d-law.js';
import {recordHobby} from './leisure.mjs';
import {industries} from '../../site/city2d-jobs.js';

const lifeSecond=50000;
const available=(p,now)=>!inCustody(p.armory?.case)&&!p.incident&&!p.tram&&!(p.knockedOutUntil>now);
function side(actor,id,now){
 const list=actor.social??={};
 if(!list[id]){
  const ordered=Object.entries(list).sort((a,b)=>a[1].at-b[1].at);
  if(ordered.length>=32){
   const stale=ordered.find(([,q])=>!(q.until>now));
   if(!stale)return;
   delete list[stale[0]]
  }
  list[id]={affinity:0}
 }
 return list[id]
}
function hasRoom(actor,id,now){
 const list=actor.social||{};
 if(list[id]||Object.keys(list).length<32)return true;
 return Object.values(list).some(q=>!(q.until>now))
}
export function exchange(now,a,b,cmd,check){
 check(a.id!==b.id&&a.actor!==b.actor&&available(a.actor,now)&&available(b.actor,now),'对方现在不方便');
 check(a.spot&&b.spot&&a.spot.room===b.spot.room&&Math.hypot(a.spot.x-b.spot.x,a.spot.y-b.spot.y)<=155,'请到对方身旁');
 const today=localDay(now);
 if(cmd.op==='invite'){
  check(Number.isInteger(cmd.index)&&hobbies[cmd.index],'请选择活动');
  const currentLeft=a.actor.social?.[b.id],currentRight=b.actor.social?.[a.id];
  check(!(currentLeft?.until>now||currentRight?.until>now||
   currentLeft?.cooldown>now||currentRight?.cooldown>now),'已有邀约或刚刚结束，请稍后再试');
  // NPC daily activity catches rejected invitations and continues the tick.
  // Check both capacities before either relationship can be created or evicted.
  check(hasRoom(a.actor,b.id,now)&&hasRoom(b.actor,a.id,now),'邀约过多，请稍后再试');
  const left=side(a.actor,b.id,now),right=side(b.actor,a.id,now);
  check(left&&right,'邀约过多，请稍后再试');
  const request={at:now,index:cmd.index,until:now+45*lifeSecond};
  const title=hobbies[cmd.index].name;
  Object.assign(left,request,{incoming:false,message:'等候回复 · '+title});
  Object.assign(right,request,{incoming:true,message:a.name+'约你一起'+title});
  return left.message
 }
 const left=a.actor.social?.[b.id],right=b.actor.social?.[a.id];
 check(['accept','decline','withdraw'].includes(cmd.op)&&left?.until>now&&right?.until===left.until&&cmd.until===left.until,
  '该邀约已结束');
 check(cmd.op==='withdraw'?!left.incoming:left.incoming,'请等对方自己决定');
 const join=cmd.op==='accept',title=hobbies[left.index].name;
 if(join){
  recordHobby({now},a.actor,left.index,a.spot,b.name,15);
  recordHobby({now},b.actor,left.index,b.spot,a.name,15)
 }
 for(const link of [left,right]){
  if(join&&link.lastDay!==today){
   link.affinity=Math.min(10,link.affinity+1);link.lastDay=today
  }
  Object.assign(link,{at:now,until:0,cooldown:now+15*lifeSecond,
   message:join?'一起'+title+' · 交情 '+link.affinity:cmd.op==='withdraw'?'邀约已撤回':'今天不方便，下次再约'})
 }
 return left.message
}
// Match two participant-only references; the item stays in the sender's
// ordinary inventory until the recipient explicitly accepts in person.
const activeGift=(q,now)=>q&&q.until>now;
export function giftView(p,now){
 const project=q=>({offer:q.offer,alias:q.alias,item:q.item,until:q.until});
 return {outgoing:activeGift(p.outgoingGift,now)?project(p.outgoingGift):null,
  incoming:activeGift(p.incomingGift,now)?project(p.incomingGift):null};
}
function gift(s,p,target,source,a,spot,other,check){
 const now=s.now,op=a.op;
 check(available(p,now)&&available(target,now)&&Math.hypot(spot.x-other.x,spot.y-other.y)<=155,'双方需要在场并靠近');
 if(op==='giftOffer'){
  check(typeof a.request==='string'&&/^[-a-zA-Z0-9]{8,64}$/.test(a.request),'请求编号无效');
  check(Number.isSafeInteger(a.item)&&a.item>=0&&industries[a.item]&&Number.isSafeInteger(p.bag[a.item])&&p.bag[a.item]>0,'背包里没有这件物品');
  check(!activeGift(p.outgoingGift,now)&&!activeGift(target.incomingGift,now),'有一份礼物正在等待答复');
  const shared={offer:a.request,item:a.item,until:now+45*lifeSecond};
  p.outgoingGift={...shared,peer:other.actor,alias:other.alias};
  target.incomingGift={...shared,peer:source,alias:spot.alias};
  return '已提出赠送'+industries[a.item].product+'，等待对方确认';
 }
 const withdraw=op==='giftWithdraw',giver=withdraw?p:target,receiver=withdraw?target:p;
 const from=withdraw?source:other.actor,to=withdraw?other.actor:source;
 const q=giver.outgoingGift,back=receiver.incomingGift;
 check(activeGift(q,now)&&back&&q.offer===a.offer&&back.offer===q.offer&&q.peer===to&&back.peer===from&&
       q.item===back.item&&q.until===back.until,'礼物已处理或邀请已过期');
 const name=industries[q.item].product;
 if(op==='giftAccept'){
  const left=giver.bag[q.item],held=receiver.bag[q.item]??0;
  check(Number.isSafeInteger(left)&&left>0,'对方已不再持有这件物品');
  check(Number.isSafeInteger(held)&&held>=0&&held<Number.MAX_SAFE_INTEGER,'背包无法接收');
  giver.bag[q.item]=left-1;receiver.bag[q.item]=held+1;
  giver.history.unshift('对方收下了你赠送的'+name);giver.history.length=Math.min(12,giver.history.length);
 }
 delete giver.outgoingGift;delete receiver.incomingGift;
 return op==='giftAccept'?'收到'+name:withdraw?'已撤回礼物邀请':'已婉拒礼物';
}
export function peerExchange(s,p,a,spot,peers,check,person,source){
 if(a.op==='loanInspect'){
  check(p.loanCustody&&p.loanCustody.key===a.key&&industries[p.loanCustody.item],'没有这件借物');
  return '暂借保管：'+industries[p.loanCustody.item].product+'。未转为背包资产，可当面归还。';
 }
 const other=spot&&peers.find(q=>q.alias===a.alias);
 check(other&&spot.alias,'请在对方身旁步行发出邀约');
 if(loanOps.includes(a.op)){
  const target=s.people[other.actor]??=person();
  check(available(p,s.now)&&available(target,s.now)&&Math.hypot(spot.x-other.x,spot.y-other.y)<=155,'双方需要在场并靠近');
  return exchangeItemLoan(s,p,target,source,other,spot.alias,a,check);
 }
 if(['giftOffer','giftAccept','giftDecline','giftWithdraw'].includes(a.op)){
  const target=s.people[other.actor]??=person();
  return gift(s,p,target,source,a,spot,other,check)
 }
 const from={id:spot.alias,name:'附近的旅伴',actor:p,spot};
 const to={id:other.alias,name:'附近的旅伴',actor:s.people[other.actor]??=person(),spot:{...other,room:spot.room}};
 const result=exchange(s.now,from,to,a,check);
 const log=to.actor.history;
 log.unshift(to.actor.social[from.id].message);log.length=Math.min(12,log.length);
 return result
}
