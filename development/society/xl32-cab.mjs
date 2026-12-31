// Independent, explicitly provisioned two-stop taxi/ride-hail pilot. No automatic
// vehicle creation, formal account allocation or pricing-policy change.
import {cabLegs} from '../../site/city2d-cab-route.js';
import {cabMayEnter,dispatchCab,cabFareConfirmed} from '../../site/city2d-cab-dispatch.js';
import {pilotCabRoadWorld,proveCabCorridor,cabPhysicalDoor} from '../../site/city2d-cab-road-proof.js';
import {vehicleInstanceId} from './world63-registered-vehicle-key.mjs';
const fares=new Map([['出租车',6],['网约车',8]]);
const near=(spot,{point})=>spot?.room==='street'&&Math.hypot(spot.x-point.x,spot.y-point.y)<29&&(spot.vehicle===undefined||spot.vehicle===0);
function tripPlan(s,leg,clock,start=0){
 let delay=0;
 const waits=[];
 for(const {at,node,axis} of leg.signals){
  if(at<start)continue;
  const arrival=at-start+delay;
  let t=arrival;
  for(;t-arrival<=30000;t+=100){
   const sample={...clock,worldMs:clock.worldMs+Math.round(t*clock.rate),motionMs:clock.motionMs+t};
   if(cabMayEnter({node,axis,clock:sample,orders:s.trafficOrders??[],events:s.assemblies??[],clear:true}))break;
  }
  if(t-arrival>30000)return null;
  if(t>arrival)waits.push({at,arrival,until:t});
  delay+=t-arrival;
 }
 return {start,waits,depart:clock.motionMs,until:clock.motionMs+leg.duration-start+delay};
}


const eligible=(car,mode)=>vehicleInstanceId(car?.id)&&car.mode===mode&&car.city===0&&
 car.ownerKind==='enterprise'&&typeof car.operatorId==='string'&&car.operatorId.length>0&&
 car.licensed===true&&car.serviceStatus==='active'&&[0,1].includes(car.stopIndex)&&
 Number.isSafeInteger(car.seats)&&car.seats>=1;
const identity=(p,actor)=>typeof actor==='string'&&actor.length>0&&typeof p.cid==='string'&&p.cid.length>0&&Number.isSafeInteger(p.generation)&&p.generation>0;
const idMatches=(q,p,actor)=>q?.actor===actor&&q.cid===p.cid&&q.generation===p.generation;
// The independent fixture/approved pilot must provide registered, licensed
// vehicles with actual curb-side position and operator assignment. Missing
// or ambiguous registry is a hard failure, never a fabricated fleet.
function registry(s,check){
 const rows=s.cabFleetPilot?.scope==='isolated-cab-pilot-v1'?s.cabFleetPilot.vehicles:null;
 check(Array.isArray(rows)&&rows.length>0,'尚无已核验营运车队');
 check(new Set(rows.map(c=>c?.id)).size===rows.length,'车辆编号须核验');
 return rows;
}
function refreshCar(car,now){
 if(car.reposition?.until<=now){
  car.stopIndex=car.reposition.to;delete car.reposition;
 }
}
function releaseWaiting(car,q,now){
 if(now<q.plan.until)car.reposition={until:q.plan.until,to:q.index,plan:q.plan};
 else car.stopIndex=q.index;
 delete car.reservation;
}
function releaseExpired(s,rows,now){
 for(const car of rows){
  refreshCar(car,now);
  const r=car.reservation,q=r&&s.people?.[r.actor]?.cabJourney;
  if(q&&q.id===r.id&&q.state==='waiting'&&q.expires<=now&&idMatches(q,s.people[r.actor],r.actor)&&idMatches(r,s.people[r.actor],r.actor)){
   releaseWaiting(car,q,now);delete s.people[r.actor].cabJourney
  }
 }
}
const occupied=p=>!!(p.railJourney||p.metro2Journey||p.tram||p.ride||p.flight);
export function cabAction(s,p,a,check,spot,clock,actor){
 check(clock?.protocol==='world63-dual-phase-v1'&&clock.paused===false&&Number.isSafeInteger(clock.motionMs)&&Number.isFinite(clock.rate)&&clock.rate>0,'交通时钟不可用');
 check(identity(p,actor)&&a.generation===p.generation&&typeof a.request==='string'&&a.request.length>0,'角色已变更');
 const now=clock.motionMs,rows=registry(s,check);
 releaseExpired(s,rows,now);
 const q=p.cabJourney;
 if(a.op==='call'){
  check(!q&&!occupied(p),'已有行程');
  const index=cabLegs.findIndex(l=>l.name===a.from);
  check(index>=0&&cabLegs[1-index].name===a.to&&fares.has(a.mode),'未运营路线');
  check(near(spot,cabLegs[index]),'请到指定候车点');
  const world=pilotCabRoadWorld(s);
  check(proveCabCorridor(world),'已勘察的接驳道路暂不可用');
  const boardDoor=cabPhysicalDoor(world,index),exitDoor=cabPhysicalDoor(world,1-index);
  check(boardDoor&&exitDoor,'接驾或下车的实际车门暂不可核验');
  const plans=new Map(),order={id:a.request,mode:a.mode,city:0,from:a.from,to:a.to};
  const ridePlan=tripPlan(s,cabLegs[index],clock);check(ridePlan,'乘车道路暂不可用');
  const cars=rows.filter(c=>eligible(c,a.mode)&&!c.reservation&&!c.reposition).map(c=>{
   // Already parked at the correct physical curb, or traverse the entire
   // surveyed opposite leg. Never materialize a vehicle near the caller.
   const pickup=c.stopIndex===index?tripPlan(s,cabLegs[1-index],clock,cabLegs[1-index].duration):
     tripPlan(s,cabLegs[c.stopIndex],clock);
   if(pickup)plans.set(c.id,pickup);
   return {id:c.id,mode:c.mode,city:c.city,available:!!pickup,freeSeats:c.seats};
  });
  const choice=dispatchCab(order,cars,clock,c=>({pickupMs:plans.get(c.id).until-now,rideMs:ridePlan.until-now}));
  check(choice,'暂无空车');
  const car=rows.find(c=>c.id===choice.vehicleId),plan=plans.get(car.id);
  car.reservation={id:order.id,actor,cid:p.cid,generation:p.generation};
  p.cabJourney={...order,actor,cid:p.cid,vehicleId:car.id,index,generation:p.generation,state:'waiting',plan,
    expires:plan.until+90000,quoteId:a.request,fare:fares.get(a.mode),boardDoor,exitDoor};
  return [0,'已派实际登记车辆，确认上车时扣费'];
 }
 check(idMatches(q,p,actor)&&q.id===a.id,'行程已变更');
 const car=rows.find(c=>c.id===q.vehicleId&&eligible(c,q.mode));
 check(car&&car.reservation?.id===q.id&&idMatches(car.reservation,p,actor),'车辆预约须核验');
 if(a.op==='cancel'){
  check(q.state==='waiting','不能取消已出发的行程');
  releaseWaiting(car,q,now);delete p.cabJourney;return [0,'叫车已取消，未扣费'];
 }
 if(a.op==='board'){
  check(q.state==='waiting'&&now>=q.plan.until&&now<q.expires,'车辆未到或已离开');
  check(near(spot,cabLegs[q.index])&&!occupied(p),'请在原站候车');
  check(a.quoteId===q.quoteId&&a.fare===q.fare,'请确认最新报价');
  const world=pilotCabRoadWorld(s);
  check(proveCabCorridor(world),'已勘察的乘车道路暂不可用');
  const boardDoor=cabPhysicalDoor(world,q.index,spot),exitDoor=cabPhysicalDoor(world,1-q.index);
  check(boardDoor&&exitDoor,'请走到实际车辆侧门；下车点也须可用');
  const plan=tripPlan(s,cabLegs[q.index],clock);check(plan,'线路暂不可用');
  car.stopIndex=q.index;q.plan=plan;q.state='riding';q.boardDoor=boardDoor;q.exitDoor=exitDoor;
  const {id,mode,city,from,to,vehicleId,quoteId,fare}=q;
  p.cabReceipt={id,mode,city,from,to,vehicleId,quoteId,fare,receiptId:a.request,status:'settled'};
  s.treasury+=fare;return [-fare,mode+'已出发，车费 '+fare];
 }
 check(a.op==='arrive'&&q.state==='riding'&&now>=q.plan.until&&cabFareConfirmed(q,p.cabReceipt),'尚未到站或回执未核验');
 const world=pilotCabRoadWorld(s);
 const landing=cabPhysicalDoor(world,1-q.index,q.exitDoor);
 check(landing,'原下车侧门暂不可用，保留已付费车程');
 car.stopIndex=1-q.index;delete car.reservation;
 // The original successful arrival receipt is also the exact cold-reload
 // witness. No new payment, extra ledger or second action is introduced.
 p.cabArrival={id:q.id,generation:p.generation,motionMs:now,to:q.to,point:landing,stationPoint:cabLegs[car.stopIndex].point,
  arrivalRequest:a.request,receiptId:p.cabReceipt.receiptId,vehicleId:q.vehicleId};
 delete p.cabJourney;return [0,'已到站 '+q.to];
}
