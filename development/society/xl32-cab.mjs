// Two-stop isolated pilot. The Worker owns command receipts and bank posting.
import {cabLegs} from '../../site/city2d-cab-route.js';
import {cabMayEnter,dispatchCab} from '../../site/city2d-cab.js';
const fares=new Map([['出租车',6],['网约车',8]]);
const near=(spot,{point})=>spot?.room==='street'&&Math.hypot(spot.x-point.x,spot.y-point.y)<29;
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

export function cabAction(s,p,a,check,spot,clock){
 check(clock?.protocol==='world63-dual-phase-v1'&&clock.paused===false&&Number.isSafeInteger(clock.motionMs),'交通时钟不可用');
 const now=clock.motionMs,generation=p.generation??0,q=p.cabJourney;
 check(a.generation===generation,'角色已变更');
 if(a.op==='call'){
  check(!q||q.state==='waiting'&&q.expires<=now,'已有行程');
  check(!p.railJourney&&!p.metro2Journey&&!p.tram&&!p.ride&&!(p.flight?.until>s.now),'请先结束当前行程');
  const index=cabLegs.findIndex(l=>l.name===a.from);
  check(index>=0&&cabLegs[1-index].name===a.to&&fares.has(a.mode),'未运营路线');
  check(near(spot,cabLegs[index]),'请到指定候车点');
  const vehicleId='xl32-'+a.mode+'-'+index;
  const busy=Object.values(s.people).some(({cabJourney:j})=>j?.vehicleId===vehicleId&&
    (j.state==='waiting'?j.expires>now:j.plan.until>now));
  const pickup=cabLegs[1-index],plan=tripPlan(s,pickup,clock,pickup.duration-3500);
  check(plan,'接驾道路暂不可用');
  const order={id:a.request,mode:a.mode,city:0,from:a.from,to:a.to};
  const choice=dispatchCab(order,[{id:vehicleId,mode:a.mode,city:0,available:!busy,freeSeats:1}],clock,
   ()=>({pickupMs:plan.until-now,rideMs:cabLegs[index].duration}));
  check(choice,'暂无空车');
  p.cabJourney={...order,vehicleId,index,generation,state:'waiting',plan,expires:plan.until+90000,
   quoteId:a.request,fare:fares.get(a.mode)};
  return [0,'已派车，确认上车时扣费'];
 }
 check(q&&q.generation===generation&&q.id===a.id,'行程已变更');
 if(a.op==='cancel'){
  check(q.state==='waiting','不能取消已出发的行程');
  delete p.cabJourney;return [0,'叫车已取消，未扣费'];
 }
 if(a.op==='board'){
  check(q.state==='waiting'&&now>=q.plan.until&&now<q.expires,'车辆未到或已离开');
  check(near(spot,cabLegs[q.index])&&!p.railJourney&&!p.metro2Journey&&!p.tram&&!p.ride&&!(p.flight?.until>s.now),'请在原站候车');
  check(a.quoteId===q.quoteId&&a.fare===q.fare,'请确认最新报价');
  const plan=tripPlan(s,cabLegs[q.index],clock);
  check(plan,'线路暂不可用');
  q.plan=plan;q.state='riding';
  const {id,mode,city,from,to,vehicleId,quoteId,fare}=q;
  p.cabReceipt={id,mode,city,from,to,vehicleId,quoteId,fare,receiptId:a.request,status:'settled'};
  s.treasury+=fare;
  return [-fare,mode+'已出发，车费 '+fare];
 }
 check(a.op==='arrive'&&q.state==='riding'&&now>=q.plan.until,'尚未到站');
 p.cabArrival={id:q.id,generation,motionMs:now,to:q.to,point:cabLegs[1-q.index].point};
 delete p.cabJourney;
 return [0,'已到站 '+q.to];
}
