import {exchange} from './social.mjs';
import {topics,contactLine,streetInvite} from '../../site/city2d-life.js';
import {favorite,hobbies,project} from '../../site/city2d-leisure.js';
import {recordHobby} from './leisure.mjs';
import {participantsNear} from './armory-impact.mjs';
import {householdNote,errandChoice,identity,second,day,delayAt} from '../../site/city2d-routine.js';
import {profile} from '../../site/city2d-reactions.js';

export function activeRoutines(s){
 return Object.fromEntries(Object.entries(s.routines||{}).filter(([,v])=>v.end>s.now));
}
// Existing reunion promises remain the source of truth; no second calendar
// clock, extra copy of the appointment, or automatic attendance is created.
export function reunionAgenda(s,player){
 const entries=[];
 for(const [resident,bond] of Object.entries(player.streetBonds||{})){
  const at=bond?.appointment;
  if(!Number.isSafeInteger(at)||at<=0||at>8640000000000000||!identity(resident))continue;
  entries.push({resident,name:bond.name||identity(resident).name,at,
   state:at<=s.now?'ready':'upcoming'});
 }
 entries.sort((a,b)=>a.at-b.at||a.resident.localeCompare(b.resident));
 return {total:entries.length,entries:entries.slice(0,12)};
}
// Households keep a small participant-only delivery log. Never copy message
// text into long-lived receipts or the world-wide event stream.
function receipt(p,letter,status,at){
 const row={from:letter.from,to:letter.to,by:letter.by,name:letter.name,status,at};
 p.letterJournal=[row,...(p.letterJournal??[])].slice(0,8)
}

// Existing private actor rows only. Unknown outcomes are not withdrawals and
// this projection never recovers message text or updates the saved receipt.
export function letterJournalView(rows,worldMs){
 if(!Array.isArray(rows)||!Number.isSafeInteger(worldMs)||worldMs<0)return [];
 const label=x=>typeof x==='string'&&x.length<=120&&x.trim()!=='';
 const slots=new Map();
 for(const row of rows.slice(0,8)){
  if(!label(row?.from)||!label(row.to)||row.from===row.to||!label(row.by)||!label(row.name)||
   !Number.isSafeInteger(row.at)||row.at<0||row.at>Math.min(worldMs,8640000000000000))continue;
  const key=JSON.stringify([row.from,row.to,row.at]);
  if(row.status!=='delivered'&&row.status!=='withdrawn'){slots.set(key,null);continue}
  const safe={by:row.by,name:row.name,status:row.status,at:row.at};
  if(slots.has(key)){
   const prior=slots.get(key);
   if(!prior||prior.status!==safe.status||prior.by!==safe.by||prior.name!==safe.name)slots.set(key,null);
  }else slots.set(key,safe)
 }
 return [...slots.values()].filter(Boolean)
}
export function advanceOutings(s){
 let changed=false;
 for(const [id,q] of Object.entries(s.routines||{}))if(q.end<=s.now){
  delete s.routines[id];changed=true;
 }
 for(const p of Object.values(s.people)){
  if(!p.outing||s.now<p.outing.until)continue;
  const q=p.outing;
  const bond=p.streetBonds[q.id];
  bond.memory='上次说好同行，后来走散了。';bond.at=s.now;
  bond.trust=Math.max(-5,bond.trust-1);
  p.history.unshift(q.name+' 等了一会儿，独自出发了。');p.history.length=Math.min(p.history.length,12);
  delete p.outing;changed=true;
 }
 return changed;
}
export function mealVendor(firms,city){
 return firms.map((f,index)=>({f,index})).filter(({f})=>f.city===city&&f.sector===6&&f.open&&!f.sealed&&f.stock>0)
  .sort((a,b)=>b.f.stock-a.f.stock||a.index-b.index)[0];
}
function pause(s,q,label,duration,check){
 const entries=s.routines??={},last=entries[q.id];
 check(!last||last.until<=s.now,'对方还在忙，请稍等');
 check(last||Object.keys(entries).length<256,'街区内正在交谈的人太多，请稍后再试');
 const delay=delayAt(last,s.now)+duration*second;
 check(delay<=45*second,'对方赶时间，暂时不愿停留');
 const until=s.now+duration*second;
 entries[q.id]={label,until,delay,end:until+delay*4};
}
export function outingAction(s,p,a,spot,check,quote){
 const id=a.resident,person=identity(id);
 check(person,'请选一位正在生活的街坊');
 if(a.op==='cancelReunion'){
  const bond=p.streetBonds?.[id];
  check(Number.isSafeInteger(a.at)&&a.at>0&&bond?.appointment===a.at,'约定已变更，请刷新后再试');
  delete bond.appointment;
  return [0,'已取消与'+person.name+'的约定'];
 }
 if(a.op==='leave'){
  check(p.outing?.id===id,'没有这次同行');
  const bond=p.streetBonds[id];
  bond.memory='上次你提前向我道别了。';bond.at=s.now;
  delete p.outing;
  return [0,'已向'+person.name+'道别'];
 }
 check(spot&&!p.tram,'请先步行到附近');
 const q=participantsNear(s,spot).find(n=>n.id===id);
 check(q&&Math.hypot(spot.x-q.x,spot.y-q.y)<=155,'对方已经走远，请再靠近一些');
 if(a.op==='observe'){
  check(typeof q.activity==='string'&&q.activity.length>0,'暂未看到对方在做什么');
  // Only the NPC already in this server-resolved, unobstructed room counts.
  // This is a private log of past sightings, not a live tracker.
  const sightings=p.routineSightings??[],last=sightings.find(e=>e.resident===id);
  const job=typeof q.job==='string'?q.job:null;
  if(last?.activity===q.activity&&last.job===job&&last.day===Math.floor((s.now+28800000)/day))
   return [0,q.name+'的近况没有变化'];
  p.routineSightings=[{resident:id,name:q.name,job,activity:q.activity,at:s.now,day:Math.floor((s.now+28800000)/day)},...sightings].slice(0,12);
  return [0,'已记下 '+q.name+' · '+q.activity];
 }

 const all=p.streetBonds??={},bond=all[id]??={trust:0};
 const n=s.npcs[person.index],temper=profile(person),today=Math.floor((s.now+28800000)/day);
 const name=q.name,join=p.outing;
 function remember(memory,delta,cost=0){
  bond.memory=memory;bond.name=name;bond.at=s.now;
  bond.trust=Math.min(10,Math.max(-5,bond.trust+delta));
  if(n){
   const connection=(p.friends??={})[person.index]??={trust:0};
   connection.trust=Math.max(0,Math.min(10,connection.trust+delta));
   n.memory=memory;
  }
  return [cost?-cost:0,name+' · '+memory+' 交情 '+bond.trust];
 }
 if(a.op==='arrive'){
  check(join?.id===id&&join.until>s.now,'同行已结束');
  check(q.room===join.entrance&&(q.room!=='street'||Math.hypot(q.x-join.door[0],q.y-join.door[1])<48),'还没抵达约好的地方');
  check(s.now>=join.after,'刚刚出发，请稍等');
  delete p.outing;
  const earned=bond.walked!==today;
  bond.walked=today;
  return remember('谢谢你陪我到'+join.destination+'。',earned?1:0);
 }
 check(!(bond.next>s.now),'请等对方说完');
 if(['promise','deliver','withdraw'].includes(a.op)){
  const choice=errandChoice(p,q,s.now);
  check(choice?.op===a.op,'口信已处理或找错人了');
  if(a.op==='promise'){
   const note=householdNote(q,s.now);
   pause(s,q,'托人带话',5,check);
   p.letter=note;bond.letterDay=today;
   return remember('请帮我转告'+note.name+'：“'+note.line+'”',0)
  }
  const letter=p.letter;
  if(a.op==='withdraw'){
   receipt(p,letter,'withdrawn',s.now);
   delete p.letter;
   return remember('谢谢你回来告诉我，我自己联系吧。',0)
  }
  pause(s,q,'听家里捎来的话',12,check);
  s.routines[id].hobby=letter.hobby;
  if(n)recordHobby(s,n,letter.hobby,q,letter.by,12);
  const sender=all[letter.from];
  sender.trust=Math.min(10,sender.trust+1);
  sender.at=s.now;sender.memory=name+'收到口信了，谢谢你。';
  sender.souvenir=letter.answer;
  receipt(p,letter,'delivered',s.now);
  delete p.letter;
  return remember(letter.answer,1)
 }
 if(a.op==='respond'){
  const offer=streetInvite(q,p,s.now);
  check(offer&&offer.until===a.until&&offer.index===a.index,'对方已结束邀请，请看看街坊现在的行程');
  check(['accept','decline'].includes(a.reply),'请选择是否参加');
  if(a.reply==='decline'){
   bond.declined=today;
   return remember('没关系，今天不再打扰你。',0)
  }
  const {index}=offer;
  pause(s,q,'一起'+hobbies[index].action,15,check);
  s.routines[id].hobby=index;
  recordHobby(s,p,index,spot,name,15);
  if(n)recordHobby(s,n,index,q,'同行的街坊',15);
  const earned=bond.practice!==today;
  bond.practice=today;bond.sharedDay=today;
  return remember('你来啦，一起'+hobbies[index].action+'吧。',earned?1:0)
 }
 if(a.op==='propose'||a.op==='answer'){
  check(n&&spot.alias,'需要一位在场的常驻职工');
  const npc={actor:n,id,name,spot:q},human={actor:p,id:spot.alias,name:'街坊',spot};
  if(a.op==='propose'){
   if(bond.trust<0||n.energy<25||q.activity==='代班')return remember('我想先忙完，改天吧。',0);
   const index=favorite(q.seed);
   exchange(s.now,npc,human,{op:'invite',index},check);
   return remember('要不要一起'+hobbies[index].action+'？到语言面板回复我吧。',0)
  }
  check(['accept','decline'].includes(a.reply),'请确认是否参加');
  const message=exchange(s.now,human,npc,{op:a.reply,until:a.until},check);
  if(a.reply==='accept'){
   pause(s,q,'一起'+hobbies[p.social[id].index].action,15,check);
   s.routines[id].hobby=p.social[id].index
  }
  return remember(message,0)
 }
 if(a.op==='topic'){
  const k=a.index;
  check(Number.isInteger(k)&&k>=0&&k<topics.length,'请选择话题');
  if(k===3&&bond.trust<1)return remember('我们还不太熟，先聊聊天吧。',0);
  if(k===4)check(bond.contact&&!bond.appointment,'请先交换联系方式或完成上次约定');
  if(k===5)check(bond.appointment&&s.now>=bond.appointment,'还没到约好的时间');
  pause(s,q,k===5?'赴约叙旧':k===3?'交换联系方式':'驻足交谈',4,check);
  if(k<3){
   const known=bond.talked?.[k]!=null;
   const earned=bond.conversation!==today;
   (bond.talked??={})[k]=today;bond.conversation=today;
   const fulfilled=k===2&&p.letterJournal?.find(e=>e.status==='delivered'&&(e.from===id||e.to===id));
   if(fulfilled&&bond.letterRecallAt!==fulfilled.at){
    bond.letterRecallAt=fulfilled.at;
    const detail=fulfilled.from===id?'上次多亏你把话带给'+fulfilled.name+'。':'我还记得你替'+fulfilled.by+'捎过口信。';
    return remember(detail,earned?1:0)
   }
   const note=k===2&&householdNote(q,s.now);
   const reply=note?(person.old?'我和邻居':'我和家里人')+note.name+'很熟。'+(p.letter?.from===id?'别忘了上次的口信。':note.line):k===0&&n?.daily?.last?n.daily.last:contactLine(q,k,Math.min(2,Math.floor(temper.impulse*3)),known);
   return remember((known?'上回说到这儿了。':'')+reply,earned?1:0)
  }
  if(k===3){
   bond.contact=true;
   return remember('记下了，之后可以从街坊通讯录找我。',0)
  }
  if(k===4){
   bond.appointment=s.now+20*second;
   return remember('二十秒后再来找我吧。到时一起练练'+hobbies[favorite(person.seed)].name+'。',0)
  }
  delete bond.appointment;
  const index=favorite(person.seed);
  s.routines[id].hobby=index;
  recordHobby(s,p,index,spot,name,4);
  const earned=bond.reunion!==today;
  bond.reunion=today;
  return remember('你还记得约定！我们一起'+hobbies[index].action+'吧。',earned?1:0)
 }
 if(a.op==='walk'){
  check(!join,'请先结束上一次同行');
  check(q.room==='street','请在街上约同行');
  check(!q.step||q.remaining>1,'快到门口了，等会儿再约吧');
  bond.next=s.now+3*second;
  if(bond.trust<0||q.activity==='出门通勤'&&temper.impulse>.8&&bond.trust<1)
   return remember('今天我想自己走。',0);
  p.outing={id,name,destination:q.destination,entrance:q.entrance,door:q.door,
   after:s.now+3*second,until:s.now+(q.remaining+60)*second};
  return remember('一起去'+q.destination+'吧，到那里再聊。',0);
 }
 if(a.op==='hobby'){
  const index=favorite(person.seed);
  check(a.index===index,'请先问问对方的爱好');
  if(bond.trust<0)return remember('今天我想自己待一会儿。',0);
  if(q.activity==='代班'||q.activity==='在岗'||n?.energy<15)
   return remember('现在抽不开身，晚点再约吧。',0);
  pause(s,q,'一起'+hobbies[index].action,12,check);
  s.routines[id].hobby=index;
  recordHobby(s,p,index,spot,name,12);
  const earned=bond.practice!==today;
  bond.practice=today;
  const memory='还记得我们一起'+hobbies[index].action+'《'+project(index,s.now)+'》吗？';
  bond.souvenir=memory;
  if(n&&earned)n.energy=Math.min(100,(n.energy??75)+3);
  return remember(memory,earned?1:0)
 }
 if(a.op==='meal'||a.op==='share'){
  const share=a.op==='share',shop=!share&&mealVendor(s.firms,person.city);
  if(share)check(p.servings>0,'请先在装备里用餐刀分餐');
  else check(shop&&shop.index===a.vendor&&quote(shop.f)===a.price,'库存或价格已变化，请重新选择');
  check(bond.meal!==today&&(!n||n.treated!==today),'今天已经一起吃过了');
  if(bond.trust<0)return remember('我暂时不想和你一起吃饭。',0);
  pause(s,q,'一起吃饭',12,check);
  bond.meal=today;
  if(n){
   const gain=share?(p.servings%2?18:17):20;
   n.energy=Math.min(100,(n.energy??70)+gain);
   n.meal=share?'街坊分享的餐点':shop.f.name;n.treated=today
  }
  if(share){
   p.servings--;
   return remember('谢谢你把自己的餐点分给我。',2)
  }
  const price=quote(shop.f);
  shop.f.stock--;shop.f.cash+=price;
  p.energy=Math.min(100,p.energy+10);
  return remember('记得你请我吃过'+shop.f.name+'的面包。',2,price);
 }
 if(a.op==='interrupt'){
  pause(s,q,'停下交谈',6,check);
  const upset=temper.impulse>.5||q.activity==='出门通勤';
  return remember(upset?'我正赶时间，别再拦我了。':'我停下来听你说，差点耽搁了。',upset?-2:-1);
 }
 if(a.op==='sorry'){
  check(bond.trust<0&&bond.apology!==today,'今天不需要再道歉了');
  bond.apology=today;
  return remember('这次我接受你的道歉。',1);
 }
 check(a.op==='chat','没有这项活动');
 pause(s,q,'驻足聊天',5,check);
 const earned=bond.chat!==today;
 bond.chat=today;
 return remember(earned?'聊得真投缘，下次还想见到你。':'今天我们已经聊过啦。',earned?1:0);
}
