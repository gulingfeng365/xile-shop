import {metro2Stops,metro2Gate,metro2Link,metro2Sample} from '../../site/city2d-corridors.js';
import {habits} from '../../site/city2d-habits.js';
import {connections,terminals,ordinaryRailGate} from '../../site/city2d-hubs.js';
import {blockKey,placeBlock} from '../../site/city2d-grid.js';
import {profile} from '../../site/city2d-reactions.js';
import {freshArmory,lawRecord} from './armory-law.mjs';
import {statute} from './statutes.mjs';
import {g102LuggageCooldown,g102LuggageRelief,g102NearbyRack,g102RackApproaches} from '../../site/city2d-g102-cabin.js';
import {atG102JourneyNeighbor,atG102RestSeat,g102RestSeat,legacyRailArrival,railMotionProtocol,railwayPassage,hasRailwayRoleBinding,transitCabinLocation} from '../../site/city2d-rail-resume.js';
import {passTime,habitView,smoke} from './habits.mjs';

import {serviceRate} from '../../site/city2d-rail-time.js';
const slotMs=3600000/8;
const trains=connections.filter(q=>q.mode==='高铁'||q.mode==='普通铁路');
const g102=trains.find(q=>q.name==='G102'&&q.mode==='高铁');

const limit=habits.tobacco.limit;
function onBoard(s,p,line){
 const prohibited=statute(s,'railSmoke');
 const message=smoke(p);
 if(!prohibited.enabled)return message+'。邻座咳嗽着换了座位，乘务员请你收好。';
 const a=p.armory??=freshArmory();
 lawRecord(a,s.now,line+' 次列车内吸烟',4,prohibited.classification);
 p.railWarnings=(p.railWarnings||0)+1;
 return message+'。邻座叫来乘务员，列车员制止吸烟并登记违规，信誉 −4。'
}
// Invert a round-trip timetable instead of assigning an actor to a train.
// Eight departures per world hour, with overlapping services. In each pair of time blocks the
// second block carries the same residents home in the opposite direction.
// A resident's base, departure slot and travel days are independent of line.
const hour=3600000;
const hubs=terminals.filter(t=>t.mode==='高铁');
const byHome=new Map(hubs.map(t=>[t.name,trains.filter(q=>q.mode==='高铁'&&q.path.includes(t.name))]));
const purposes=['探亲','去复诊','出差','去看展','上夜班','赶集','参加培训','去探望朋友'];
export function passengerPlan(now,line,from){
 const day=Math.floor(now/(24*hour)),slot=Math.floor(now/slotMs)%192;
 const minuteSlot=slot%8,stay=[1,2,3,4,6,3,4,2][minuteSlot];
 const returning=Math.floor(slot/(8*stay))%2===1;
 const depart=returning?slot-stay*8:slot;
 const other=line.path.find(t=>t!==from);
 const home=returning?other:from,away=returning?from:other;
 const options=byHome.get(home),homeIndex=hubs.findIndex(t=>t.name===home);
 // Two groups alternate travel days. On the next travel day people based
 // at a hub may be headed to another city. No actor can occupy two lines.
 const ordinary=line.mode==='普通铁路';
 const seat=ordinary?0:(options.indexOf(line)+Math.floor(day/2))%options.length;
 const id=(ordinary?'ordinary-'+line.name+'-':'traveler-')+[homeIndex,day%2,depart,seat].join('-');
 const seed=((homeIndex*2+day%2)*192+depart)*10+seat;
 const name='林沈周秦叶夏方黎何宋程郑杨顾许黄'[seed%16]+
  '子书文安乐雅景清雨嘉远庭楚沐之知'[Math.floor(seed/16)%16]+
  '晴晨帆羽朗桐月宁澜洲霖禾岚阳南溪'[Math.floor(seed/256)%16];
 return {id,name,seed,home,away,returning,reason:purposes[(seed+day)%purposes.length],
  outbound:day*24*hour+depart*slotMs,returnAt:day*24*hour+(depart+8*stay)*slotMs}
}
export function commuter(s,line,from,roll=Math.random){
 const plan=passengerPlan(s.now,line,from);
 const {id,seed,name}=plan;
 const passengers=s.railPassengers??={};
 const smoker=seed%4===0;
 const n=passengers[id]??={id,name,at:s.now,energy:80,tobacco:smoker?3:0,lighter:smoker&&seed%12===0?20:0,matches:smoker&&seed%12===4?5:0,
  habits:smoker?{tobacco:{level:limit-seed%5,elapsed:0,rising:true}}:{}};
 if(n.until>s.now)return n.last;
 passTime(n,s.now-n.at);
 n.at=s.now;n.until=s.now+line.seconds*serviceRate*1000;
 const {impulse}=profile(n);
 const {mood}=habitView(n);
 const support=n.supportUntil>s.now?.23:0;
 const risk=impulse*.7+(100-mood)*.005-(statute(s,'railSmoke').enabled?.18:0)-.16*(n.railWarnings||0)-support;
 const tempted=n.habits.tobacco?.level===limit;
 const take=tempted&&n.tobacco>0&&(n.lighter>0||n.matches>0)&&roll()<risk;
 n.action=take?'stopped':tempted?'restless':'settled';
 n.last=take?n.name+'忍不住点烟。'+onBoard(s,n,line.name):
  tempted?n.name+'攥紧衣角：“有点难熬，等下车再说吧。”':n.name+'放好行李，坐在窗边看风景。';
 return n.last
}
function completeJourney(p,worldNow,motionNow){
 const journey=p.railJourney;
 const {line,from,to,until,departedAt}=journey;
 const entry={line,from,to,arrivedAt:journey.motionProtocol?worldNow:until};
 if(journey.motionProtocol)Object.assign(entry,{id:journey.id,generation:journey.generation});
 if(Number.isSafeInteger(departedAt))entry.departedAt=departedAt;
 if(hasRailwayRoleBinding(journey))Object.assign(entry,{cid:journey.cid,worldScope:journey.worldScope,confirmedMotion:motionNow,departMotion:journey.departMotion,arriveMotion:journey.arriveMotion,timing:journey.timing});
 p.railHistory=[entry,...(p.railHistory??[])].slice(0,12);
 delete p.railJourney
}

export function formalHighSpeedBoard(command,clock){
 return command?.type==='railLife'&&command.op==='board'&&clock?.protocol===railMotionProtocol&&trains.some(t=>
  t.mode==='高铁'&&t.name===command.line&&command.from!==command.to&&t.path.includes(command.from)&&t.path.includes(command.to));
}
const validMotion=clock=>clock?.protocol===railMotionProtocol&&Number.isSafeInteger(clock.motionMs)&&clock.motionMs>=0&&clock.paused===false;
function railInProgress(journey,worldNow,clock){
 if(!journey)return false;
 return journey.motionProtocol?!validMotion(clock)||clock.motionMs<journey.arriveMotion:journey.until>worldNow;
}
export function railAction(s,p,a,check,spot,clock=null,boardReceipt=null){
 if(a.op==='lighter'||a.op==='matches'){
  const lighter=a.op==='lighter',cost=lighter?5:1;
  check(!p[a.op],'还有可用的点火工具');
  p[a.op]=lighter?20:5;s.treasury+=cost;
  return [-cost,lighter?'打火机可用 20 次':'火柴 +5']
 }
 if(a.op==='stock'){
  check((p.tobacco||0)<=15,'随身空间不足');
  p.tobacco=(p.tobacco||0)+5;s.treasury+=10;
  return [-10,'随身烟草 +5']
 }
 if(a.op==='board'){
  check(!p.metro2Journey||p.metro2Journey.generation!==(p.generation??0),'请先结束地铁行程');
  check(!railInProgress(p.railJourney,s.now,clock),'列车尚未到站');
  const line=trains.find(t=>t.name===a.line&&t.path.includes(a.from)&&t.path.includes(a.to)&&a.from!==a.to);
  check(line,'车次不匹配');
  if(line.mode==='普通铁路'){
   const origin=hubs.find(t=>t.name===a.from),g=ordinaryRailGate;
   check(origin&&spot?.room==='metro-'+blockKey(origin.i,origin.j)+':1'&&
    Math.hypot(spot.x-g.x,spot.y-g.y)<g.radius,'请走到本站 02 普铁检票口');
  }
  // A reconnect can miss the arrival callback. Preserve the old leg only
  // once its canonical duration has elapsed and the next route is valid.
  const dual=clock?.protocol===railMotionProtocol;
  check(!dual||validMotion(clock)&&Number.isSafeInteger(clock.motionMs+line.seconds*1000)&&typeof a.request==='string','铁路运行时钟尚未确认');
  if(dual&&line.mode==='高铁'){
   const origin=hubs.find(t=>t.name===a.from),g=metro2Gate;
   // Existing accepted presence is a station gate guard, not occupancy or ticket proof.
   check(origin&&spot?.room==='metro-'+blockKey(origin.i,origin.j)+':1'&&
    Math.hypot(spot.x-g.x,spot.y-g.y)<g.radius,'请走到本站高铁检票口');
  }
  // A clock-domain passage is never settled implicitly at the next boarding.
  check(!p.railJourney?.motionProtocol,'请先完成上次铁路行程');
  if(p.railJourney)completeJourney(p,s.now);
  const plan=passengerPlan(s.now,line,a.from),route=plan.id;
  const scene=commuter(s,line,a.from);
  const n=s.railPassengers[route];
  const seen=p.railContacts?.[route];
  const greeting=seen&&seen.trip!==n.until?n.name+'朝你点头：“上回多谢了。”':'';
  p.railJourney={line:line.name,route,departedAt:s.now,timing:'distance-v2',until:s.now+line.seconds*(dual?clock.rate:serviceRate)*1000,from:a.from,to:a.to,
   ...(dual?{id:a.request,generation:p.generation??0,motionProtocol:railMotionProtocol,
    departMotion:clock.motionMs,arriveMotion:clock.motionMs+line.seconds*1000}:{}),
   scene:greeting+scene,passenger:n.name,action:n.action,trip:n.until,spoke:seen?.trip===n.until,
   home:plan.home,reason:plan.reason,returning:plan.returning,returnAt:plan.returnAt,
   ...(dual&&line.mode==='高铁'&&line.name==='G102'?{cabinLuggage:{carrying:true,stowed:false}}:{})};
  return [0,p.railJourney.scene]
 }
function g102Luggage(active){
 return active.cabinLuggage??{carrying:true,stowed:false}
}
 const journey=p.railJourney;
 if(a.op==='askNextStop'){
  const active=railwayPassage(journey,g102,p.generation);
  check(active&&g102.path.length===2&&a.line===g102.name&&a.journey===active.id&&validMotion(clock)&&
   clock.motionMs>=active.departMotion&&clock.motionMs<active.arriveMotion,'当前没有可问询的 G102 在途行程');
  check(spot?.room===transitCabinLocation('高铁',active.line,active.from,active.to)+':1'&&
   atG102JourneyNeighbor(spot.x,spot.y),'请在车厢内走到同车旅客旁，等位置同步。');
  const neighbor=s.railPassengers?.[active.route];
  check(neighbor?.id===active.route&&neighbor.name===active.passenger&&neighbor.until===active.trip,'暂未查到同车旅客');
  check(!active.nextStopInquiry,'本程已经问过下一站');
  const station=g102.path.find(name=>name!==active.from);
  check(station===active.to,'暂未确认实际下一站');
  const answer=neighbor.name+'：“下一站是'+station+'。”';
  active.nextStopInquiry={station,passenger:neighbor.name,at:s.now,answer};
  return [0,answer];
 }
 if(a.op==='cabinRest'||a.op==='cabinRestFinish'){
  const active=railwayPassage(journey,g102,p.generation);
  check(active&&a.line===g102.name&&a.journey===active.id&&validMotion(clock)&&
   clock.motionMs>=active.departMotion&&clock.motionMs<active.arriveMotion,'当前没有可小憩的 G102 在途行程');
  check(spot?.room===transitCabinLocation('高铁',active.line,active.from,active.to)+':1'&&
   atG102RestSeat(spot.x,spot.y),'请先走到车厢内标有「小憩位」的座椅旁，等位置同步。');
  const existing=active.cabinRest;
  if(a.op==='cabinRest'){
   check(!existing,'本程已登记小憩');
   check(Number.isFinite(p.energy)&&p.energy>=0&&p.energy<100,'体力已满，无需小憩');
   check(clock.motionMs+g102RestSeat.duration<active.arriveMotion,'即将到站，本程不再开始小憩');
   active.cabinRest={beganAt:s.now,readyMotion:clock.motionMs+g102RestSeat.duration};
   return [0,'已在座位旁小憩，稍后可结束并恢复体力'];
  }
  check(existing&&existing.completedAt==null&&clock.motionMs>=existing.readyMotion,'小憩还没结束，或本程已领取体力');
  check(Number.isFinite(p.energy)&&p.energy>=0&&p.energy<=100,'体力状态暂不可用');
  const gain=Math.min(6,100-p.energy);
  p.energy+=gain;existing.completedAt=s.now;existing.recovered=gain;
  return [0,gain?'小憩结束 · 体力 +'+gain:'小憩结束 · 体力已满'];
 }
 if(a.op==='cabinLuggageStow'||a.op==='cabinLuggageRetrieve'){
  const active=railwayPassage(journey,g102,p.generation);
  check(active&&a.line===g102.name&&a.journey===active.id&&validMotion(clock)&&
   clock.motionMs>=active.departMotion&&clock.motionMs<active.arriveMotion,'当前没有可存取行李的 G102 在途行程');
  const nearby=spot?.room===transitCabinLocation('高铁',active.line,active.from,active.to)+':1'&&
   g102NearbyRack({line:{mode:'高铁',name:'G102'},from:active.from,to:active.to},spot.x,spot.y);
  check(nearby,'请先走到车厢内标有「大件行李」的行李架旁，等位置同步。');
  const bag=g102Luggage(active);
  check(!Number.isSafeInteger(bag.lastMotion)||clock.motionMs>=bag.lastMotion+g102LuggageCooldown,'行李刚放下或取回，请稍后再试');
  if(a.op==='cabinLuggageStow'){
   check(bag.carrying!==false&&bag.stowed!==true,'行李已经放在行李架上');
   const first=!bag.relieved;
   let recovered=0;
   if(first){
    check(Number.isFinite(p.energy)&&p.energy>=0&&p.energy<=100,'体力状态暂不可用');
    recovered=Math.min(g102LuggageRelief,100-p.energy);
    p.energy+=recovered;
   }
   active.cabinLuggage={carrying:false,stowed:true,rack:nearby.rack,lastMotion:clock.motionMs,changedAt:s.now,
    relieved:true,recovered:(bag.recovered||0)+recovered};
   return [0,recovered?'已把行李放到'+(nearby.rack?'右侧':'左侧')+'行李架 · 体力 +'+recovered:
    '已把行李放到'+(nearby.rack?'右侧':'左侧')+'行李架'];
  }
  check(bag.stowed===true&&Number.isInteger(bag.rack)&&g102RackApproaches[bag.rack],'请先把行李放到行李架');
  check(nearby.rack===bag.rack,'请走到放着自己行李的那一侧行李架');
  active.cabinLuggage={carrying:true,stowed:false,rack:null,lastMotion:clock.motionMs,changedAt:s.now,
   relieved:!!bag.relieved,recovered:bag.recovered||0};
  return [0,'已从'+(bag.rack?'右侧':'左侧')+'行李架取回行李'];
 }
 if(a.op==='talk'){
  check(journey&&railInProgress(journey,s.now,clock)&&journey.line===a.line&&!journey.spoke,'已经交谈过或列车已到站');
  const n=s.railPassengers[journey.route];
  check(n&&n.until===journey.trip,'对方已经下车');
  const contacts=p.railContacts??={};
  const old=contacts[journey.route];
  check(old?.trip!==n.until,'这一程已经聊过了');
  journey.spoke=true;
  const trust=Math.min(10,(old?.trust||0)+1);
  let answer;
  if(n.action==='restless'){
   n.supportUntil=s.now+4*3600000;
   n.energy=Math.min(100,n.energy+4);
   n.action='settled';
   answer='跟你说说话好多了。我把烟收起来，等到站再说。'
  }else if(n.action==='stopped'){
   answer='我知道刚才影响大家了，下次会记住的。'
  }else if(journey.returning){
   answer=trust>1?'又见面了！事情办完了，我这就回'+journey.home+'。':'忙完了，终于可以回家了。'
  }else{
   const h=Math.floor(journey.returnAt/3600000+8)%24,m=Math.floor(journey.returnAt/60000)%60;
   answer='我去'+journey.to+journey.reason+'，订了 '+h+'点'+String(m).padStart(2,'0')+' 分的回程票。'
  }
  n.last=n.name+'：“'+answer+'”';
  contacts[journey.route]={name:n.name,trust,trip:n.until,at:s.now,memory:answer,
   line:journey.line,from:journey.from,to:journey.to};
  if(Object.keys(contacts).length>64){
   const oldest=Object.keys(contacts).sort((a,b)=>contacts[a].at-contacts[b].at)[0];
   delete contacts[oldest]
  }
  journey.scene=n.last;journey.action=n.action;
  return [0,n.last]
 }
 if(a.op==='legacyArrive'){
  const line=trains.find(q=>q.name===a.line);
  const saved=legacyRailArrival(journey,line,clock);
  check(saved?.ready&&saved.from===a.from&&saved.to===a.to&&saved.departedAt===a.departedAt,'未找到已到期限的原铁路行程');
  check(boardReceipt&&boardReceipt.world_ms===saved.departedAt&&typeof boardReceipt.request_id==='string','未核对到原检票回执');
  const entry={line:saved.line,from:saved.from,to:saved.to,departedAt:saved.departedAt,arrivedAt:saved.until,
   legacyBoardReceipt:boardReceipt.request_id,generation:p.generation??0};
  p.railHistory=[entry,...(p.railHistory??[])].slice(0,12);
  delete p.railJourney;
  return [0,'旧铁路行程已在 '+saved.to+' 确认到站。'];
 }
 if(a.op==='arrive'){
  check(journey?.line===a.line,'车次不匹配');
  if(journey.motionProtocol)check(validMotion(clock)&&journey.id===a.journey&&journey.generation===(p.generation??0),'未找到此行程');
  check(!railInProgress(journey,s.now,clock),'列车尚未到站');
  completeJourney(p,s.now,clock?.motionMs);return [0,'已下车']
 }
 check(a.op==='smoke'&&p.tobacco>0&&!p.tram,'没有烟草或正在值乘');
 check(p.lighter>0||p.matches>0,'需要打火机或火柴');
 const aboard=!!journey&&railInProgress(journey,s.now,clock);
 check(!a.line||aboard&&a.line===journey.line,'列车已经到站');
 return [0,aboard?onBoard(s,p,journey.line):smoke(p)]
}

// Reuse society persistence/receipt log and the shared world clock. Location
// is the latest accepted room report; neither it nor the client sets time.
export function metro2Action(s,p,a,spot,check,clock=null){
 // Metro's persisted depart/until numbers use historical 50-ms timetable
 // ticks per physical ms, never the new calendar progression. The legacy
 // phase is identical; active legacy journeys need no deadline rescaling.
 const dual=clock?.protocol==='world63-dual-phase-v1';
 const motion=dual&&Number.isSafeInteger(clock.motionMs)&&clock.motionMs>=0?clock.motionMs*50:null;
 check(!dual||Number.isSafeInteger(motion)&&clock.paused===false,'地铁运行时钟尚未确认');
 check(clock?.rate!==1.5||dual,'地铁运行时钟尚未确认');
 const scheduledNow=dual?motion:s.now;
 const generation=p.generation??0,journey=p.metro2Journey;
 if(a.op==='arrive'){
  check(journey&&journey.generation===generation&&journey.id===a.service,'未找到此行程');
  check(!journey.motionProtocol||dual,'地铁运行时钟尚未确认');
  check(scheduledNow>=journey.until,'列车尚未到站');
  p.metro2History={id:journey.id,to:journey.to,at:dual?s.now:journey.until};
  // Preserve the original accepted boarding role and actual times. Older
  // unbound histories remain unchanged; never backfill a guessed life.
  if(hasRailwayRoleBinding(journey)&&dual&&typeof a.request==='string'&&
    typeof journey.boardRequest==='string'&&Number.isSafeInteger(journey.boardedWorldMs)&&Number.isSafeInteger(journey.boardedMotionMs)){
   Object.assign(p.metro2History,{cid:journey.cid,generation:journey.generation,worldScope:journey.worldScope,
    from:journey.from,depart:journey.depart,until:journey.until,motionProtocol:journey.motionProtocol,
    boardRequest:journey.boardRequest,boardedWorldMs:journey.boardedWorldMs,boardedMotionMs:journey.boardedMotionMs,
    arrivalRequest:a.request,confirmedMotion:clock.motionMs});
  }
  delete p.metro2Journey;
  return [0,'已到 '+journey.to+'，可从站厅出站。'];
 }
 check(a.op==='board'&&metro2Link(a.from,a.to),'这段地铁尚未通车');
 check(!p.ride&&!p.tram&&!railInProgress(p.railJourney,s.now,clock)&&!(p.flight?.until>s.now),'已有其他行程');
 check(!journey||journey.generation!==generation,'请先结束上次地铁行程');
 const service=metro2Sample(scheduledNow);
 check(service&&service.id===a.service&&service.from===a.from&&service.docked&&service.doors>=0.8,'下一班尚未停稳开门');
 const [i,j]=a.from===metro2Stops[0]?placeBlock(0,0,0):placeBlock(0,60,4);
 const gate=metro2Gate,room='metro-'+(a.from===metro2Stops[0]?0:blockKey(i,j))+':1';
 check(spot?.room===room&&Math.hypot(spot.x-gate.x,spot.y-gate.y)<gate.radius,'请先走到实际站台上车点');
 p.metro2Journey={id:service.id,from:service.from,to:service.to,depart:service.depart,until:service.until,generation,...(dual?{motionProtocol:clock.protocol}:{})};
 return [0,'已上车 · 喜乐 2 号线'];
}
