import {fleet,jobs,badges} from '../../site/city2d-fleet.js';
import {resident,towns} from '../../site/city2d-jobs.js';
import {access} from './weather.mjs';
const available=f=>f.open&&!f.sealed;
export const fleetActions=['sellCar','registerCar','serviceCar','acceptRide','claimRide','abandonRide'];
function contracts(s,city){
 const d=s.districts?.[city];
 if(!d)return [];
 const result=[];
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
 if(ride.boxes){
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
  const order=contracts(s,car.city).find(r=>r.kind===a.kind);
  check(order,'已被接单或供需发生变化');
  const m=fleet[car.model];
  check(order.seats<=m[5]&&order.boxes<=m[6],'座位或载重不足');
  const d=s.districts[car.city];
  (d.rides??={})[order.kind]=s.tick;
  if(order.boxes){
   const a=s.firms[order.origin],b=s.firms[order.destination];
   a.stock-=order.boxes;a.orders+=order.boxes;
   b.cash-=order.wholesale+order.pay;a.cash+=order.wholesale
  }else s.npcs[order.npc].funds-=order.pay;
  const qualified=s.firms[p.firm]?.sector===8;
  const duration=Math.ceil(order.seconds*(qualified?.8:1));
  p.ride={...order,rough:car.model===2,due:s.now+duration*50000,escrow:order.pay};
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
 return p.caravan&&!p.ride?contracts(s,p.caravan.city):[]
}
