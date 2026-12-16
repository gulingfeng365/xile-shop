import {towns} from '../../site/city2d-jobs.js';
const threat=['河道涨水','海雾封港','山洪漫桥'];
export function forecast(tick,city){
 // The same low-pressure front travels from the mountains through the capital to the sea.
 const day=42,offset=[14,19,9][city%3]+Math.floor(city/3)%13;
 const week=Math.floor((tick-offset)/day);
 const date=w=>day*w+offset+((Math.abs(w)*19+Math.floor(Math.abs(w)/7))%6);
 let start=date(week);
 if(tick>=start+3)start=date(week+1);
 const until=start-tick,active=until<=0,alert=until<=4;
 return {start,until,active,alert,kind:threat[city%3],
  sky:active?['大雨','浓雾','暴雨'][city%3]:alert?'阴天':(tick+city*3)%11===5?'小雨':'晴'}
}
export function access(s,city){
 const d=s.districts?.[city];
 return !forecast(s.tick,city).active||d?.passUntil>s.tick||d?.protectedUntil>s.tick
}
export function weatherReport(s,city){
 const q=forecast(s.tick,city),d=s.districts?.[city]||{};
 const built=d.protectedUntil>s.tick;
 return {...q,pass:access(s,city),built,need:built||d.passUntil>=q.start+3?0:Math.max(0,5-(d.barriers||0)),
  consequence:built?'改造工程已投入使用':q.active?(access(s,city)?'应急通道开放':'跨城货运暂停'):q.alert?q.until+' 班后可能停运':'下轮预警还有 '+(q.until-4)+' 班'}
}
export function advanceWeather(s,log){
 for(const [city,d] of s.districts.entries()){
  const q=forecast(s.tick,city),hub=s.firms[city*12+8];
  if(q.until===4){
   d.barriers=0;
   log(s,towns[city]+' · '+q.kind+'预警，货运站招募志愿者')
  }
  if(q.alert&&!q.active&&d.barriers<5){
   const n=s.npcs[city*60+40+(s.tick%5)];
   if(n.energy>=30&&n.trust+d.support>=110){
    n.energy-=10;n.memory='支援货运站';d.barriers++
   }
   if(d.barriers>=5)d.passUntil=q.start+3
  }
  if(q.until===0){
   if(!access(s,city)){
    d.support=Math.max(0,d.support-2);
    log(s,towns[city]+' · '+q.kind+'，货车暂缓发车')
   }else log(s,hub.name+' 提前做好准备，车辆照常通行')
  }
  if(d.buildDue===s.tick){
   d.protectedUntil=s.tick+84;delete d.buildDue;
   log(s,towns[city]+' · '+d.improvement+'竣工，未来两周可正常发货')
  }
 }
}
export const civilActions=['prepareRoad','supplyDepot','buildBypass'];
export function respondToWeather(s,p,a,check,log){
 const city=a.city,d=s.districts[city],local=s.firms[p.firm];
 check(Number.isInteger(city)&&d);
 const q=weatherReport(s,city);
 const trained=local?.city===city&&[8,9,10].includes(local.sector);
 let amount=1;
 if(a.type==='buildBypass'){
  check(!q.built&&!d.buildDue&&local?.city===city&&local.sector===9&&p.work?.done&&!p.work.project);
  check(s.treasury>=300&&d.support>=40&&local.open&&!local.sealed,'需财政 300 元和 40 点社区信心');
  p.work.project=true;s.treasury-=300;local.cash+=300;
  d.improvement=['河堤排水沟','港区引导灯','高架便桥'][city%3];
  d.buildDue=s.tick+6;
  log(s,towns[city]+' · '+d.improvement+'动工');
  return d.improvement+'将在一天后通车'
 }
 check(q.alert&&q.need>0&&a.start===q.start,'本轮无需支援');
 if(a.type==='supplyDepot'){
  check(p.bag[6]>0,'请先购买营养餐');
  p.bag[6]--;amount=2
 }else{
  check(p.emergency!==s.tick&&p.energy>=10,'每班可帮忙一次，需 10 体力');
  p.emergency=s.tick;p.energy-=10;
  if(trained)amount=3
 }
 d.barriers=Math.min(5,(d.barriers||0)+amount);
 if(d.barriers===5){
  d.passUntil=q.start+3;d.support=Math.min(100,d.support+3);
  log(s,towns[city]+' · 应急通道准备完毕，跨城货运恢复')
 }
 return '货运站准备进度 '+d.barriers+'/5'
}
