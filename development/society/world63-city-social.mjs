import {routinePhase,delayAt,locate,gatheringSite,canReachMeeting,second} from '../../site/city2d-routine.js';
import {inCustody} from '../../site/city2d-law.js';
import {localDay} from '../../site/city2d-leisure.js';
import {rememberOuting} from './social.mjs';
import {offer,admitPair} from './world63-city-business.mjs';
import {reservedSeats} from './world63-city-admission.mjs';

const conversations={
 '餐厅':['一起吃饭','这碗汤好鲜，你尝尝。','下次叫上大家一起来吧。'],
 '商场':['结伴购物','这家店的面包刚出炉。','给家里也带一份吧。'],
 '电影院':['聊电影','结尾那趟列车，你看懂了吗？','我觉得她还是回家了。'],
 KTV:['唱歌','下一首你来点吧。','好，咱们合唱一首。'],
 '体育场':['聊球赛','刚才那个进球太精彩了！','下周的比赛还来看吗？'],
 '公园':['散步聊天','树荫下凉快，我们走走吧。','好啊，正好聊聊近况。']
};
// Each event runs on the initiator's existing shift clock, including pauses.
// An invitation, a response, and the physical meeting are separate events.
export const socialTimes=[[722,'invite'],[748,'reply'],[856,'meet'],[899,'deadline']];
const phone=n=>n.phone??={messages:[]};
const phase=(s,p,at)=>routinePhase(p,at,delayAt(s.routines?.[p.id],at));
function canGo(s,p,at){
 const n=s.npcs[p.index];
 return n?.plan?.visit==='visit'&&!n.incident&&!n.tram&&!n.plan.rain&&
  !(n.knockedOutUntil>at||n.coverUntil>s.tick||s.routines?.[p.id]?.until>at)&&
  !inCustody(n.armory?.case)&&(n.health??100)>=85&&(n.energy??75)>=30;
}
// A forwarded story is the edition that was actually sent. Do not forward
// a link to changing headlines, private reading history or the reader counts.
function story({at,edition,block,title,effect}){
 return {at,edition,block,title,effect};
}
const recent=(news,at)=>news&&news.at<=at&&at-news.at<86400000;
function send(n,peer,at,text,article){
 const box=phone(n).messages;
 box.unshift({from:peer.id,at,text,...(article&&{shared:story(article)})});
 box.length=Math.min(6,box.length);
}
function read(n,d,news,at,via){
 if(!recent(news,at)||phone(n).article?.edition>=news.edition)return;
 const device=phone(n);
 device.article={...story(news),readAt:at,via};
 const issue=d.headlines?.find(item=>item.edition===news.edition);
 const channel=via==='本地新闻'?'direct':'forwarded';
 if(issue)issue[channel]=(issue[channel]??0)+1;
 // A public-service headline affects civic approval, never a ballot.
 n.civicApproval=Math.max(0,Math.min(100,(n.civicApproval??50)+news.effect*2));
}
function reserveSeat(s,d,v,at){
 const taken=reservedSeats(s,d,v,at);
 for(let seat=0;seat<v.capacity;seat+=2)if(!taken.has(seat)&&!taken.has(seat+1))return seat;
}
function invite(s,d,p,people,at,quote){
 const n=s.npcs[p.index],today=localDay(at);
 // Alternate which shift partner takes the initiative. The role belongs to
 // the invitation, even when the meeting straddles local midnight.
 if(p.firm%2!==today%2)return false;
 if(!canGo(s,p,at)||n.plan.meeting||n.phone?.booking?.expires>at)return false;
 const device=phone(n);
 if(device.invitedDay===today)return false;
 read(n,d,d.bulletin,at,'本地新闻');
 const article=recent(device.article,at)?device.article:null;
 device.invitedDay=today;
 n.plan.phone=article?'看手机新闻':'查看手机';
 // Established friends first. Otherwise meet a fellow shift worker at
 // the common shopping stop, forming a contact only on a successful visit.
 const affinity=q=>n.social?.[q.id]?.affinity??0;
 const candidates=people.slice(p.city*60,p.city*60+60).filter(q=>{
  if(!q||q.firm%2===p.firm%2||q.slot!==p.slot||!canGo(s,q,at))return false;
  const other=s.npcs[q.index],time=phase(s,q,at).time;
  return time>=700&&time<740&&!other.plan.meeting&&!(other.phone?.booking?.expires>at)&&
   ![n.social?.[q.id],other.social?.[p.id]].some(link=>link?.until>at||link?.cooldown>at);
 });
 const partner=p.firm%2?p.firm-1:p.firm+1;
 candidates.sort((a,b)=>affinity(b)-affinity(a)||Math.abs(a.firm-partner)-Math.abs(b.firm-partner));
 const q=candidates[0];
 if(!q)return true;
 const arrival=at+(856-722)*second;
 const venues=d.venues.filter(v=>v.kind!=='餐厅'||n.treated!==localDay(arrival));
 const preference=(Math.floor(p.firm/2)+p.slot+today)%Math.max(1,venues.length);
 const ranked=venues.map((v,i)=>({v,weight:(i+venues.length-preference)%venues.length-
  (v.block===article?.block&&p.slot%2===0?article.effect*venues.length:0)}));
 for(const {v} of ranked.sort((a,b)=>a.weight-b.weight)){
  const sale=offer(s,v,arrival,quote);
  if(!sale||n.funds<sale.price||reserveSeat(s,d,v,at)===undefined)continue;
  const booking={at,host:p.index,block:v.block,licence:v.contract.licence,price:sale.price,expires:at+300*second,status:'sent'};
  device.booking={...booking,peer:q.index};
  const guest=s.npcs[q.index];
  phone(guest).booking={...booking,peer:p.index};
  n.plan.phone='发消息约朋友';
  guest.plan.phone='收到朋友邀约';
  send(guest,p,at,'下班去'+v.name+'吗？'+(sale.price?'每人 '+sale.price+' 元。':'不用门票。'),article);
  return true;
 }
 return true;
}
function respond(s,map,d,p,q,v,at,b,quote){
 const n=s.npcs[p.index],other=s.npcs[q.index],message=other.phone.messages[0];
 if(message?.from!==p.id||message.at!==b.at)return false;
 message.readAt=at;
 const sale=offer(s,v,at+(856-748)*second,quote);
 const seat=reserveSeat(s,d,v,at);
 const yes=sale&&sale.price===b.price&&v.contract.licence===b.licence&&seat!==undefined&&
  [p,q].every((person,index)=>{
   const actor=s.npcs[person.index];
   return canGo(s,person,at)&&phase(s,person,at).index===3&&actor.funds>=b.price&&
    !(v.kind==='餐厅'&&actor.treated===localDay(at))&&
    canReachMeeting(map,person,{plot:v.plot,block:v.block,seat:seat+index});
  });
 read(other,d,message.shared,at,p.id);
 send(n,q,at,yes?'好，门口见！':'今天不方便，改天再约。');
 n.phone.messages[0].readAt=at;
 for(const [index,person] of [p,q].entries()){
  const actor=s.npcs[person.index],booking=actor.phone.booking;
  actor.plan.phone=index?'回复朋友邀约':'查看邀约回复';
  booking.status=yes?'accepted':'declined';
  if(!yes){booking.expires=at;continue}
  actor.plan.meeting={block:v.block,plot:v.plot,seat:seat+index,name:v.name};
 }
 return true;
}
function present(s,map,p,v,at){
 const n=s.npcs[p.index],plan=n.plan.meeting;
 if(plan?.plot!==v.plot||!canGo(s,p,at)||phase(s,p,at).index!==5)return;
 const point=gatheringSite(map,p.city,v.block)?.places[plan.seat];
 if(!point)return;
 const companies=[],crew=[];
 crew[p.slot]={id:p.id,index:p.index,name:p.name,plan:n.plan};
 companies[p.firm]={...s.firms[p.firm],crew};
 const pos=locate(map,p,at,companies,s.routines);
 return pos?.room==='street'&&pos.x===point[0]&&pos.y===point[1]?pos:null;
}
function meet(s,map,d,p,q,v,at,b,quote,lastChance){
 const positions=[p,q].map(person=>present(s,map,person,v,at));
 const together=positions.every(Boolean)&&Math.hypot(positions[0].x-positions[1].x,positions[0].y-positions[1].y)<=155;
 if(!together&&!lastChance)return false;
 const guests=[s.npcs[p.index],s.npcs[q.index]];
 const paid=together&&admitPair(s,d,v,at,quote,guests,b);
 const [activity,...lines]=conversations[v.kind];
 for(const [i,actor] of guests.entries()){
  const peer=i?p:q,device=actor.phone,plan=actor.plan.meeting;
  device.booking.status=paid?'visited':together?'unavailable':'missed';
  if(!together)device.booking.expires=at;
  if(!plan)continue;
  plan.finished=true;
  plan.activity=together?(paid?activity:'门口聊天'):'结束等候';
  if(!together){plan.line='没等到朋友，准备回去了。';continue}
  plan.metAt=at;
  plan.line=paid?lines[i]:'今天没能进去，下次再来吧。';
  const news=device.article,shared=paid&&recent(news,at)&&news.block===v.block&&news.effect>0;
  rememberOuting(actor,peer.id,at,plan.line,shared);
  actor.memory='和'+peer.name+'在'+v.name+plan.activity+'。';
  (actor.daily??={}).last=actor.memory;
  if(paid&&v.kind==='餐厅')actor.treated=localDay(at);
 }
 return true;
}
export function socialEvent(s,map,people,p,at,op,quote){
 const d=s.cityLife.districts[p.city];
 if(op==='invite')return invite(s,d,p,people,at,quote);
 const n=s.npcs[p.index],b=n.phone?.booking,q=people[b?.peer];
 if(!q||b.host!==p.index||q.city!==p.city||b.at>=at||b.expires<=at)return false;
 const back=s.npcs[q.index]?.phone?.booking;
 if(back?.peer!==p.index||back.host!==p.index||back.at!==b.at||back.status!==b.status||back.block!==b.block||
    back.licence!==b.licence||back.price!==b.price)return false;
 const venue=d.venues.find(v=>v.block===b.block);
 if(!venue)return false;
 if(op==='reply'&&b.status==='sent')return respond(s,map,d,p,q,venue,at,b,quote);
 if((op==='meet'||op==='deadline')&&b.status==='accepted')
  return meet(s,map,d,p,q,venue,at,b,quote,op==='deadline');
 return false;
}
