import {trades,tagChoices} from '../../site/city2d-trades.js';
import {industries,resident,shiftMs} from '../../site/city2d-jobs.js';
export const tradeActions=['takeTrade','packTrade','deliverTrade','cancelTrade'];
const open=f=>f&&f.open&&!f.sealed;
const second=50000;
function release(s,p){
 const q=p.trade;
 if(!q)return;
 const source=s.firms[q.source];
 if(source.packageNo===q.number){source.stock++;delete source.packageNo}
 delete p.trade
}
export function advanceTrades(s){
 for(const p of Object.values(s.people)){
  if(!p.trade)continue;
  const {until,source,target}=p.trade;
  if(until<=s.tick*shiftMs||!open(s.firms[source])||!open(s.firms[target])){
   release(s,p);p.history.unshift('临时委托结束，货物已退回原单位');p.history.length=Math.min(12,p.history.length)
  }
 }
}
export function tradeAct(s,p,a,check,log){
 const q=p.trade;
 if(a.type==='cancelTrade'){
  check(q&&q.number===a.number,'该委托已结束');release(s,p);return [0,'已归还委托物品']
 }
 check(!p.tram&&!p.assignment&&!p.work&&!p.ride,'请先完成当前班次或行程');
 if(a.type==='takeTrade'){
  const n=a.resident;
  check(!q&&Number.isInteger(n)&&n>=0&&n<180&&s.npcs[n],'请先办完已有委托');
  const source=Math.floor(n/5),f=s.firms[source],sector=f.sector,b=trades[sector];
  const city=a.cross?(f.city+1)%3:f.city;
  const target=city*12+b.receiver,g=s.firms[target];
  check(open(f)&&open(g),'当前有单位暂停营业');
  check(f.stock>0&&!f.packageNo,'这批货物刚被领走，等下次补货吧');
  check(!g.material||g.material<5,'对方仓库已满');
  check(p.lastTrade!==s.tick,'每班可承接一次临时委托');
  const skilled=p.firm===source||p.firm===target||s.firms[p.firm]?.sector===8;
  const cost=skilled?3:6,fee=(a.cross?7:4)+(skilled?1:0);
  check(p.energy>=cost&&g.cash>=80+fee,'体力不足或收货方预算不足');
  const number=s.tradeSequence=(s.tradeSequence||0)+1;
  f.stock--;f.packageNo=number;p.energy-=cost;
  p.trade={number,n,source,target,fee,skilled,stage:'pack',ready:s.now+second*(skilled?2:4),
   until:(s.tick+(a.cross?3:2))*shiftMs};
  return [0,'已领 '+industries[sector].product+' · '+b.prepare]
 }
 check(q&&q.number===a.number,'委托已更新');
 const f=s.firms[q.source],g=s.firms[q.target],sector=f.sector;
 check(f.packageNo===q.number&&open(f)&&open(g)&&s.now<q.until,'当前委托已失效，请退回');
 check(s.now>=q.ready,'还在办理，请稍候');
 if(a.type==='packTrade'){
  check(q.stage==='pack'&&Number.isInteger(a.tag)&&a.tag>=0&&a.tag<3,'请核对交接单');
  if(tagChoices(q)[a.tag]!==industries[sector].product){
   q.ready=s.now+second*3;return [0,'标签不符，已退回重整']
  }
  q.ready=s.now+second*(g.city===f.city?8:28);
  q.stage='carry';return [0,'封装完成，送往'+g.name]
 }
 check(q.stage==='carry'&&a.target===q.target,'请送到指定单位');
 check(g.cash>=30+q.fee&&(!g.material||g.material<5),'对方暂时无法收货，请稍后再试或退还');
 g.cash-=30+q.fee;f.cash+=30;f.orders++;g.material=(g.material||0)+1;
 g.handDelivered=(g.handDelivered||0)+1;
 const npc=s.npcs[q.n],name=resident(q.source,q.n%5).name;
 const bond=((p.friends??={})[q.n]??={trust:0});bond.trust=Math.min(10,bond.trust+1);
 (p.tradeXP??={})[sector]=(p.tradeXP[sector]||0)+1;
 npc.memory='和街坊一起把'+industries[sector].product+'送到'+g.name;
 p.lastTrade=s.tick;delete f.packageNo;delete p.trade;
 log(s,name+' · '+npc.memory);
 return [q.fee,'交付完成，报酬 '+q.fee+' 元，'+name+' 交情 +1']
}
