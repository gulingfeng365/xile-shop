import {licences,orderCost,openingCapital} from '../../site/city2d-enterprise.js';
import {byDoor} from '../../site/city2d-development.js';
import {mapCities} from '../../site/city2d-cities.js';
import {travelKm} from '../../site/city2d-nation.js';
import {address,shiftMs} from '../../site/city2d-jobs.js';
import {originY} from '../../site/city2d-region.js';
import {localDay} from '../../site/city2d-leisure.js';
import {inCustody} from '../../site/city2d-law.js';
import {prepareTrialBatch,receiveTrialBatch,recordTrialSale,recordTrialCashFlow,projectTrialCashDay,allowCashShadowRead} from './enterprise-trial-cost.mjs';

function entry(q,text){
 q.journal.unshift(text);q.journal.length=Math.min(6,q.journal.length)
}
function sale(s,q,channel='到店',request=null){
 const tax=Math.floor(q.price/10);
 recordTrialSale(s,q,q.price,tax,channel,request);
 q.stock--;q.sales++;q.cash+=q.price-tax;s.treasury+=tax;
 entry(q,channel+'成交 '+q.price+' 元，税费 '+tax+' 元')
}
function receive(s,q,now){
 if(!q.delivery||q.delivery.due>now)return false;
 receiveTrialBatch(s,q,6);
 entry(q,q.delivery.source+' 已交付 6 份物资');
 q.stock+=6;delete q.delivery;return true
}
// Reuse the payroll's city rosters. A meal or treatment requires a local
// customer. Lodging and tuition can also receive a remote reservation.
function customer(pool,key,busy,q,s){
 if(!pool?.length)return;
 const start=(key+s.tick*17)%pool.length,now=s.tick*shiftMs;
 for(let n=0;n<Math.min(pool.length,12);n++){
  const p=pool[(start+n)%pool.length];
  if(busy.has(p)||p.funds<100+q.price||inCustody(p.armory?.case)||p.knockedOutUntil>now||p.tram)continue;
  if(q.kind===2&&(p.health??100)>=100)continue;
  if(q.kind===3&&p.tuitionDay===localDay(now))continue;
  if(q.kind<2&&(p.energy??75)>85)continue;
  return p
 }
}
export function commerceTick(s,locals){
 if(!s.enterprises)return;
 const busy=new Set();
 for(const [door,q] of Object.entries(s.enterprises)){
  receive(s,q,s.tick*shiftMs);
  if(!q.open||!q.stock||q.price>licences[q.kind].price+6||q.lastBooking===s.tick)continue;
  const {city,key}=byDoor.get(door);
  const pool=locals?.[city]??s.npcs.filter((_,n)=>s.firms[Math.floor(n/5)].city===city);
  let p=customer(pool,key,busy,q,s),remote=false;
  if(!p&&(q.kind===0||q.kind===3)){
   p=customer(s.npcs,key,busy,q,s);
   remote=!!p&&!pool.includes(p)
  }
  if(!p)continue;
  busy.add(p);p.funds-=q.price;
  q.lastBooking=s.tick;
  const field=remote?'remoteBookings':'localBookings';
  q[field]=(q[field]||0)+1;
  sale(s,q,remote?'异地预约':'本市街坊');
  benefit(p,q.kind,s.tick*shiftMs);
  p.memory='预约了'+mapCities[city].name+'的'+licences[q.kind].item
 }
}
export function processDeliveries(s,now){
 let changed=false;
 for(const q of Object.values(s.enterprises||{}))if(receive(s,q,now))changed=true;
 return changed
}
function benefit(p,kind,now){
 if(kind===2)p.health=Math.min(100,(p.health??100)+12);
 else if(kind===3){
  p.tuitionDay=localDay(now);
  const daily=p.daily??={},school=daily.school??={credits:0};school.credits++
 }else p.energy=Math.min(100,(p.energy??75)+(kind===0?24:12))
}
export function enterpriseView(s,actor){
 if(!s.enterprises)return;
 return Object.fromEntries(Object.entries(s.enterprises).map(([door,{owner,inventoryCostTrial:unused,...q}])=>[door,owner===actor?
  {...q,mine:true,...(allowCashShadowRead(s)&&projectTrialCashDay({...q,owner,inventoryCostTrial:unused},door,actor,s.people?.[actor],s.now)?{cashShadowReadable:true}:{})}:{kind:q.kind,open:q.open,stock:q.stock,price:q.price,number:q.number}]))
}
export function enterprise(s,id,p,a,spot,check){
 const door=a.id,parcel=byDoor.get(door),site=s.development?.[door];
 check(parcel&&site?.phase==='open'&&spot?.room===door+':1'&&Math.hypot(spot.x-420,spot.y-250)<84,'请在已竣工楼内的一楼服务台办理');
 const db=s.enterprises??={},q=db[door],kind=site.kind,license=licences[kind];
 const office=mapCities[parcel.city].id+'/'+license.office;
 if(a.op==='register'){
  check(!q,'该门牌已登记');
  const number=office+'/'+door;
  db[door]={owner:id,number,kind,open:false,cash:openingCapital,price:license.price,stock:0,sales:0,journal:['登记成功，实缴 '+openingCapital+' 元']};
  return [-openingCapital,license.desk+'成功 · '+number]
 }
 check(q,'请先办理登记');
 if(a.op==='buy'){
  check(q.open&&q.stock>0&&q.price===a.price,'库存或报价已变化');
  check(kind!==3||p.tuitionDay!==localDay(s.now),'今天已经补习');
  check(kind!==2||(p.health??100)<100,'当前无需康复');
  check(kind>=2||(p.energy??75)<100,'当前体力已满');
  const beforeCash=q.cash,beforeTax=s.treasury,gross=q.price;
  sale(s,q,'到店',a.request);benefit(p,kind,s.now);
  recordTrialCashFlow(s,q,{site:door,actor:id,request:a.request,kind:'retail',
   gross,tax:s.treasury-beforeTax,credited:q.cash-beforeCash});
  return [-gross,license.benefit]
 }
 check(q.owner===id,'仅经营者可以管理此店');
 switch(a.op){
 case 'order':{
  check(!q.delivery&&q.cash>=orderCost&&q.stock<=18,'请检查在途订单、企业余额和仓容');
  const options=s.firms.filter(f=>f.sector===license.input&&f.open&&!f.sealed&&f.stock>=2);
  const km=f=>{
   const {i,j}=address(f.city,f.sector);
   return travelKm(i*840+300,originY(j)+360,parcel)
  };
  const f=options.sort((a,b)=>km(a)-km(b))[0];
  check(f,'上游暂无可供物资');
  const distance=km(f);
  check(Number.isFinite(distance),'暂无可达公路');
  const carrier=s.firms[f.city*12+8];
  check(carrier.open&&!carrier.sealed,'本期承运站暂停营业');
  const procurement=36,freight=12,oldSupplier=f.cash,oldCarrier=carrier.cash,oldStore=q.cash;
  f.stock-=2;f.cash+=procurement;q.cash-=orderCost;carrier.cash+=freight;
  q.delivery={source:f.name,carrier:carrier.name,km:+distance.toFixed(1),due:s.now+300000+Math.ceil(distance*60000)};
  prepareTrialBatch(s,q,a.request,procurement,freight);
  recordTrialCashFlow(s,q,{site:door,actor:id,request:a.request,kind:'supply',
   procurement:f.cash-oldSupplier,freight:carrier.cash-oldCarrier,debited:oldStore-q.cash});
  entry(q,'订货 36 元，承运 12 元 · '+q.delivery.km+' km');break
 }
 case 'open':case 'close':
  check(q.open!==(a.op==='open'),'营业状态未变');q.open=!q.open;entry(q,q.open?'已开门营业':'已暂停营业');break;
 case 'price':
  check(Number.isInteger(a.price)&&Math.abs(a.price-license.price)<=8,'报价超出本店价格范围');
  q.price=a.price;entry(q,'新报价 '+a.price+' 元');break;
 case 'deposit':case 'withdraw':{
  const fromOwner=a.op==='deposit',before=q.cash;
  if(!fromOwner)check(q.cash>=orderCost+30,'需保留一批进货款');
  q.cash+=fromOwner?60:-30;
  recordTrialCashFlow(s,q,{site:door,actor:id,request:a.request,kind:fromOwner?'capital-in':'capital-out',
   amount:Math.abs(q.cash-before)});
  entry(q,fromOwner?'经营者增资 60 元':'经营者取回 30 元');return [fromOwner?-60:30,q.journal[0]]
 }
 default:check(false,'未知经营操作')
 }
 return [0,q.journal[0]]
}
