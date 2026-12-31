import {catalog} from '../../site/city2d-catalog.js';
import {permitted,fleet,jobs,fleetPlate,parseFleetPlate,quoteCar,usedValue,secondHand} from '../../site/city2d-fleet.js';
import {resident,towns} from '../../site/city2d-jobs.js';
import {access} from './weather.mjs';
import {vehicleInstanceId} from './world63-registered-vehicle-key.mjs';
import {wetVehicle} from './world63-vehicle-water.mjs';
const available=f=>f.open&&!f.sealed;
export const fleetActions=['sellCar','buyUsed','returnCar','rentCar','insureCar','registerCar','serviceCar','acceptRide','claimRide','abandonRide'];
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
function* savedPlateRows(s){
 for(const actor of Object.values(s.people??{}))if(actor.caravan)yield actor.caravan;
 for(const area of s.districts??[])for(const item of area.preowned??[])yield item
}
function hasPlate(s,plate,except){
 for(const holder of savedPlateRows(s))if(holder!==except&&holder.plate===plate)return true;
 return false
}
function nextPlate(s,city,d,check){
 let count=d.licenses===undefined?0:d.licenses;
 check(Number.isSafeInteger(count)&&count>=0&&!!fleetPlate(city,1),'上牌号段不可用，请联系车行核验');
 for(const holder of savedPlateRows(s)){
  const parsed=parseFleetPlate(holder.plate);
  if(parsed?.city===city)count=Math.max(count,parsed.number)
 }
 const plate=fleetPlate(city,count+1);
 check(plate,'上牌号段已满，暂不能办理');
 return {plate,number:count+1}
}

function uniqueInstance(s,id,except,check){
 check(vehicleInstanceId(id),'车辆实例编号须核验');
 for(const item of savedPlateRows(s))if(item!==except)check(item.vehicleInstanceId!==id,'车辆实例编号重复，暂不办理');
 return id;
}
export function fleetAct(s,p,a,check,log,issueInstances=false,spot=null){
 const {caravan:car,ride}=p;
 const authorize=model=>check(permitted(model,p,s.firms[p.firm]),'当前身份无权购买、租借或运营该特种车辆');
 if(a.type==='buyUsed'){
  const d=s.districts[a.city];
  check(!car&&Number.isInteger(a.city)&&d&&available(s.firms[a.city*12+8]));
  const matches=d.preowned?.filter(q=>q.listing===a.listing)??[];
  check(matches.length===1,'此车已售出、下架或库存须核验');
  const title=matches[0],index=d.preowned.indexOf(title),q=secondHand(title,s.now);
  check(q.total===a.price,'二手车报价已变化，请重新确认');
  authorize(title.model);
  const existing=parseFleetPlate(title.plate);
  check(!title.plate||existing?.city===a.city&&!hasPlate(s,title.plate,title),'此车原牌须核验，暂不能过户');
  // Historical used lots did not save plates. The first successful transfer
  // after the fix issues one new plate only for those unnumbered titles.
  if(Object.hasOwn(title,'vehicleInstanceId'))uniqueInstance(s,title.vehicleInstanceId,title,check);
  const replacement=existing?null:nextPlate(s,a.city,d,check);
  d.preowned.splice(index,1);
  d.dealer+=q.asking;s.treasury+=q.transfer+q.insurance;
  if(replacement)d.licenses=replacement.number;
  const {listing,plate:original,legacyPlateUnknown,...history}=title;
  p.caravan={...history,city:a.city,deliveries:0,income:0,basis:Math.floor(q.asking*.95),
   paid:q.total,plate:replacement?.plate??original,
   insuredUntil:q.insurance?s.now+365*86400000:title.insuredUntil};
  return [-q.total,'二手车已过户 · '+p.caravan.plate]
 }
 if(a.type==='registerCar'||a.type==='rentCar'){
  const model=fleet[a.model],d=s.districts[a.city];
  check(Number.isInteger(a.model)&&model&&Number.isInteger(a.city)&&d);
  authorize(a.model);
  check(!car,'已有车辆，请先转让或退租');
  const f=s.firms[a.city*12+8],invoice=quoteCar(a.model);
  const renting=a.type==='rentCar',charge=renting?invoice.daily:invoice.total;
  check(available(f)&&a.price===charge,'报价已更新或车行暂停营业');
  const fresh=nextPlate(s,a.city,d,check);
  // Never derive a physical vehicle ID from a plate, an account, an old
  // save or client input. Issuance commits in the existing purchase CAS.
  const instance=issueInstances===true?uniqueInstance(s,crypto.randomUUID(),null,check):null;
  d.licenses=fresh.number;
  p.caravan={city:a.city,plate:fresh.plate,model:a.model,...(instance?{vehicleInstanceId:instance}:{}),
   deliveries:0,condition:100,income:0,purchased:s.now,invoice,
   ...(renting?{rentedUntil:s.now+86400000}:{insuredUntil:s.now+365*86400000})};
  if(renting)f.cash+=charge;
  else{
   // Separate dealership proceeds from the operator's working capital.
   d.dealer=(d.dealer||0)+invoice.retail;
   s.treasury+=invoice.registration+invoice.tax+invoice.insurance
  }
  return [-charge,model[0]+(renting?' 日租成功 · ':' 购车上牌成功 · ')+p.caravan.plate]
 }
 check(car,'请先购车或租车');
 if(['returnCar','sellCar','serviceCar','acceptRide'].includes(a.type)&&wetVehicle(car)){
  const w=car.waterIncident;
  check(['returnCar','serviceCar'].includes(a.type)&&Number.isSafeInteger(w.depotRecoveredAt)&&w.recoveryDepot&&w.pose&&spot?.room==='street'&&!spot.vehicle&&Math.hypot(spot.x-w.pose.x,spot.y-w.pose.y)<=120,'车辆未真实回库或本人尚未到接收车位，不能办理退租、保养、营运或转让');
 }
 const rental=!!car.rentedUntil;
 // A roadside stop fixes the driver's location only; it does not fulfil
 // parking requirements for a rental return or transfer. Preserve all original
 // expiry/disablement and water-recovery exits.
 if(car.vehicleParking?.status==='stopped'&&['returnCar','sellCar'].includes(a.type)&&car.condition>0&&!wetVehicle(car)&&(car.rentedUntil??car.insuredUntil)>s.now)check(false,'车辆仍在路边临停，请先驶入正式车位再办理还车或转让');
 if(a.type==='returnCar'){
  check(rental&&!ride&&car.plate===a.plate,'请先结清本车订单');
  delete p.caravan;return [0,'已还车，不再续租']
 }
 if(a.type==='sellCar'){
  check(!rental&&!ride&&car.plate===a.plate,'有未结订单、租赁车辆或车牌已更新');
  const d=s.districts[car.city],f=s.firms[car.city*12+8],price=usedValue(car,s.now);
  check(available(f)&&Number.isSafeInteger(a.minimum)&&price>=a.minimum,'估价发生变化，请重新确认');
  if(car.invoice){
   check(d.dealer>=price,'车行资金不足');
   const parsed=parseFleetPlate(car.plate);
   check(!parsed||parsed.city===car.city&&!hasPlate(s,car.plate,car),'此车原牌须核验，暂不能转让');
   if(Object.hasOwn(car,'vehicleInstanceId'))uniqueInstance(s,car.vehicleInstanceId,car,check);
   d.dealer-=price;
   // A local lot retains the last twelve vehicles. No previous actor,
   // account, plate, earnings or order details are published.
   d.nextListing=(d.nextListing||0)+1;
   (d.preowned??=[]).unshift({listing:d.nextListing,model:car.model,condition:car.condition,
    insuredUntil:car.insuredUntil,purchased:car.purchased,invoice:car.invoice,basis:car.basis,
    ...(Object.hasOwn(car,'vehicleInstanceId')?{vehicleInstanceId:car.vehicleInstanceId}:{}),
    ...(parsed?{plate:car.plate}:{legacyPlateUnknown:true}),
    priorTrips:(car.priorTrips||0)+car.deliveries,deliveries:0});
   if(d.preowned.length>12)d.preowned.pop()
  }else{check(f.cash>=price);f.cash-=price}
  delete p.caravan;
  return [price,'已办理车辆转让 +'+price]
 }
 if(a.type==='insureCar'){
  check(!rental&&car.insuredUntil<=s.now&&a.plate===car.plate);
  car.insuredUntil=s.now+365*86400000;
  s.treasury+=car.invoice.insurance;
  return [-car.invoice.insurance,'车险已续保一年']
 }
 if(a.type==='serviceCar'){
  const workshop=s.firms[car.city*12+7];
  check(!rental&&!ride&&car.condition<100&&available(workshop)&&workshop.stock>0);
  const price=quoteCar(car.model).service;
  check(a.plate===car.plate&&price===a.price,'保养报价已更新');
  workshop.stock--;workshop.cash+=price;car.condition=100;
  if(wetVehicle(car)&&car.waterIncident.depotRecoveredAt!=null){const w=car.waterIncident;car.waterIncident={...w,stage:'cleared',dispatch:null,repairedAt:s.now,recoveryDeparturePending:true,revision:w.revision+1}}
  return [-price,'车辆保养完成']
 }
 if(a.type==='acceptRide'){
  authorize(car.model);
  check(!rental||car.rentedUntil>s.now,'租期已结束，请还车');
  check(!car.insuredUntil||car.insuredUntil>s.now,'请先续保');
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
  car.condition-=order.boxes>2?2:1;
  return [0,order.title+' · '+duration*50+' 游戏秒后预计到达，运费已托管']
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
 return p.caravan&&permitted(p.caravan.model,p,s.firms[p.firm])&&!p.ride&&!(p.caravan.rentedUntil<=s.now||p.caravan.insuredUntil<=s.now)?contracts(s,p.caravan.city,p.caravan.model,p):[]
}
