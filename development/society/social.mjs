// Explicit invitations, independent of who makes a decision. Pass only
// server-resolved participants. Neither side can choose the other's reply.
import {localDay,hobbies} from '../../site/city2d-leisure.js';
import {inCustody} from '../../site/city2d-law.js';
import {recordHobby} from './leisure.mjs';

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
  // Rejected commands must not create or evict either person's relationship
  // record. Capacity is checked for both participants before either is changed.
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
export function peerExchange(s,p,a,spot,peers,check,person){
 const other=spot&&peers.find(q=>q.alias===a.alias);
 check(other&&spot.alias,'请在对方身旁步行发出邀约');
 const from={id:spot.alias,name:'附近的旅伴',actor:p,spot};
 const to={id:other.alias,name:'附近的旅伴',actor:s.people[other.actor]??=person(),spot:{...other,room:spot.room}};
 const result=exchange(s.now,from,to,a,check);
 const log=to.actor.history;
 log.unshift(to.actor.social[from.id].message);log.length=Math.min(12,log.length);
 return result
}
