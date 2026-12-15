import {catalog} from '../../site/city2d-catalog.js';
import {fleet,jobs,badges} from '../../site/city2d-fleet.js';
import {resident,towns} from '../../site/city2d-jobs.js';
import {access} from './weather.mjs';
const available=f=>f.open&&!f.sealed;
export const fleetActions=['sellCar','registerCar','serviceCar','acceptRide','claimRide','abandonRide'];
// Public commissions are budgeted per city, category and shift. The vehicle
// title determines eligibility, never the model or fee sent by the driver.
const commissions={
 6:['夜校末班接驳',8,5,55,18,'schoolUntil','夜校进修半价'],
 7:['应急餐食补给',6,4,65,21,'mealsUntil','医院减轻供餐压力'],
 8:['道路抢修',9,8,95,30,'passUntil','抢通货运站'],
 9:['清理临时安置点',0,9,70,22,'housingUntil','居民可免费休息'],
 10:['应急通道巡护',1,8,80,26,'passUntil','保障风雨天通行'],
 11:['巡回义诊',4,5,75,24,'support','社区信心增加 3 点'],
 12:['周末街市筹备',10,6,60,19,'fairUntil','面包房客流增加']
};
function contracts(s,city,model,driver){
 const d=s.districts?.[city];
 if(!d)return [];
 const result=[];
 const group=catalog[fleet[model]?.[4]]?.group;
 // A temporary shuttle is available once per shift to a different driver.
 // Keep the disruption number so a late vehicle cannot clear a newer event.
 const seats=fleet[model]?.[5];
 if(d.delayUntil>s.now&&d.rides?.[13]!==s.tick&&seats>=4&&driver.disrupted!==s.tick&&
   s.treasury>=14&&available(s.firms[city*12+8])){
  result.push({kind:13,city,title:'电车停运接驳',origin:city*12+8,destination:city*12+8,
   seats:Math.min(12,seats),boxes:0,seconds:18,pay:14,effect:'shuttle',
   disruption:d.disruptions,service:'送走滞留乘客，提前恢复本线发车',tick:s.tick})
 }
 const spec=commissions[group];
 if(spec&&d.rides?.[group]!==s.tick){
  const [title,from,to,seconds,pay,effect,detail]=spec;
  const origin=city*12+from,destination=city*12+to;
  if(s.treasury>=pay&&available(s.firms[origin])&&available(s.firms[destination])){
   result.push({kind:group,title,city,origin,destination,seats:0,boxes:0,seconds,pay,effect,
    service:detail+(effect==='support'?'':'，持续 3 班'),tick:s.tick})
  }
 }
 for(const [kind,[title,from,to,seats,boxes,seconds,pay]] of jobs.entries()){
  if(d.rides?.[kind]===s.tick)continue;
  const origin=city*12+from,destination=city*12+to;
  const a=s.firms[origin],b=s.firms[destination];
  if(!available(a)||!available(b))continue;
  const n=origin*5+(kind+s.tick)%5;
  const passenger=s.npcs[n];
  const wholesale=boxes*30;
  if(seats?passenger.funds<pay+25:a.stock<boxes||b.cash<pay+wholesale+100)continue;
  result.push({kind,title,city,origin,destination,npc:n,client:resident(origin,n%5).name,
    seats,boxes,seconds,pay,tick:s.tick,wholesale})
 }
 return result
}
function deliver(s,ride,log){
 s.shipments=(s.shipments||0)+1;
 const f=s.firms[ride.destination];
 if(ride.effect){
  const d=s.districts[ride.city];
  if(ride.effect==='shuttle'){
   d.shuttleRiders=(d.shuttleRiders||0)+ride.seats;
   if(d.disruptions===ride.disruption)d.delayUntil=0;
   ride.service='接驳车送达 '+ride.seats+' 位滞留乘客'
  }else if(ride.effect==='support')d.support=Math.min(100,d.support+3);
  else d[ride.effect]=Math.max(d[ride.effect]||0,s.tick+3);
  log(s,towns[ride.city]+' · '+ride.service)
 }else if(ride.boxes){
  f.material=(f.material||0)+ride.boxes;
  f.delivered=(f.delivered||0)+ride.boxes
 }else{
  const n=s.npcs[ride.npc];
  n.energy=Math.min(100,(n.energy??70)+8);n.memory='拼车到'+f.name;
  if(ride.kind===0)s.districts[ride.city].mealsUntil=Math.max(s.districts[ride.city].mealsUntil||0,s.tick+2);
  if(ride.kind===1||ride.kind===5)s.districts[ride.city].fairUntil=Math.max(s.districts[ride.city].fairUntil||0,s.tick+2)
 }
 ride.received=true;
 log(s,towns[ride.city]+' · '+ride.title+'，'+f.name+' 已签收')
}
export function progressRides(s,now,log){
 for(const p of Object.values(s.people)){
  const r=p.ride;
  if(!r||r.received||r.due>now)continue;
  if(!access(s,r.city)&&!r.rough){r.delayed=true;continue}
  deliver(s,r,log);
  p.history.unshift(r.title+' · 对方已签收，运费待领取');p.history.length=Math.min(p.history.length,12)
 }
}
export function fleetAct(s,p,a,check,log){
 const {caravan:car,ride}=p;
 if(a.type==='registerCar'){
  const model=fleet[a.model],d=s.districts[a.city];
  check(Number.isInteger(a.model)&&model&&Number.isInteger(a.city)&&d);
  check(!car,'已经有一辆营运车');
  const f=s.firms[a.city*12+8];check(available(f)&&a.price===model[7]);
  d.licenses=(d.licenses||0)+1;
  p.caravan={city:a.city,plate:badges[a.city]+'·'+String(d.licenses).padStart(5,'0'),model:a.model,
   deliveries:0,condition:100,income:0};
  f.cash+=model[7];
  return [-model[7],model[0]+' 营运登记成功 · '+p.caravan.plate]
 }
 check(car,'请先登记一辆营运车');
 if(a.type==='sellCar'){
  check(!ride&&car.plate===a.plate,'有未结订单或车牌已更新');
  const f=s.firms[car.city*12+8],price=Math.floor(fleet[car.model][7]*car.condition/200);
  check(f.cash>=price&&available(f));
  f.cash-=price;delete p.caravan;
  return [price,'已办理车辆转让 +'+price]
 }
 if(a.type==='serviceCar'){
  const workshop=s.firms[car.city*12+7];check(!ride&&car.condition<100&&available(workshop)&&workshop.stock>0);
  workshop.stock--;workshop.cash+=12;car.condition=100;
  return [-12,'车辆保养完成']
 }
 if(a.type==='acceptRide'){
  check(!ride&&car.condition>=10&&a.tick===s.tick,'已有订单、车辆需要保养，或班次已变化');
  const order=contracts(s,car.city,car.model,p).find(r=>r.kind===a.kind);
  check(order,'已被接单或供需发生变化');
  if(order.effect==='shuttle')check(order.disruption===a.disruption,'接驳需求已更新');
  const m=fleet[car.model];
  check(order.seats<=m[5]&&order.boxes<=m[6],'座位或载重不足');
  const d=s.districts[car.city];
  (d.rides??={})[order.kind]=s.tick;
  if(order.effect)s.treasury-=order.pay;
  else if(order.boxes){
   const a=s.firms[order.origin],b=s.firms[order.destination];
   a.stock-=order.boxes;a.orders+=order.boxes;
   b.cash-=order.wholesale+order.pay;a.cash+=order.wholesale
  }else s.npcs[order.npc].funds-=order.pay;
  const qualified=s.firms[p.firm]?.sector===8;
  const duration=Math.ceil(order.seconds*(qualified?.8:1));
  p.ride={...order,rough:order.effect==='passUntil'||car.model===2||!!catalog[m[4]]?.rough,due:s.now+duration*50000,escrow:order.pay};
  car.condition-=order.boxes>2?10:5;
  return [0,order.title+' · '+duration+' 秒后预计到达，运费已托管']
 }
 check(ride,'没有待处理订单');
 if(a.type==='abandonRide'){
  check(!ride.received);
  const carrier=s.firms[ride.city*12+8];
  check(available(carrier));
  carrier.cash+=ride.escrow;
  (s.districts[ride.city].subcontracts??=[]).push(ride);
  ride.escrow=0;delete p.ride;
  return [0,'委托货运站接手，运费转给承运方']
 }
 check(ride.received,'还未签收');
 car.deliveries++;car.income+=ride.escrow;
 delete p.ride;
 return [ride.escrow,'收取运费 +'+ride.escrow]
}
export function processSubcontracts(s,now,log){
 for(const d of s.districts||[]){
  if(!d.subcontracts?.length)continue;
  d.subcontracts=d.subcontracts.filter(r=>{
   if(now<r.due||!access(s,r.city)&&!r.rough)return true;
   deliver(s,r,log);return false
  })
 }
}
export function rideBoard(s,p){
 return p.caravan&&!p.ride?contracts(s,p.caravan.city,p.caravan.model,p):[]
}
