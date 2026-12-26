import {instruction} from './city2d-junction.js';
import {readPublicClock} from './city2d-world-calendar.js';
// The dispatcher only recommends a vehicle. Fleet ownership, reservations,
// physical boarding and the debit all require authoritative confirmation.
const named=value=>typeof value==='string'&&value.trim().length>0;
const validRequest=q=>['出租车','网约车'].includes(q?.mode)&&named(q.id)&&
 Number.isSafeInteger(q.city)&&q.city>=0&&q.city<63&&named(q.from)&&named(q.to)&&q.from!==q.to;

// Use the same junction orders and motion phase as street rendering. A
// caller supplies the next stop line before entering, never mid-crossing.
export function cabMayEnter({clock,node,axis,orders,events,clear}){
 const time=readPublicClock(clock);
 if(!time||time.paused||clear!==true||!named(node?.key)||![0,1].includes(axis)||
    ![node.x,node.y].every(Number.isFinite)||typeof node.signal!=='boolean'||
    !Array.isArray(orders)||!Array.isArray(events))return false;
 const {mode,lights}=instruction(node,time.worldMs,orders,events,time.phase);
 return mode==='自动'&&!node.signal||lights[axis]===2
}

// roadPlan must verify drivable pickup and passenger paths, including
// closures and legal curb access, and return travel times in motion ms.
export function dispatchCab(request,fleet,clock,roadPlan){
 const time=readPublicClock(clock);
 if(!time||time.paused||!validRequest(request)||!Array.isArray(fleet)||typeof roadPlan!=='function')return null;
 let best=null;
 for(const car of fleet){
  if(!named(car?.id)||car.mode!==request.mode||car.city!==request.city||
     car.available!==true||car.tripId!=null||!Number.isSafeInteger(car.freeSeats)||car.freeSeats<1)continue;
  const plan=roadPlan(car,request,time);
  if(!plan||!Number.isFinite(plan.pickupMs)||plan.pickupMs<0||
     !Number.isFinite(plan.rideMs)||plan.rideMs<=0)continue;
  if(!best||plan.pickupMs<best.pickupMs||plan.pickupMs===best.pickupMs&&car.id<best.vehicleId){
   best={requestId:request.id,vehicleId:car.id,pickupMs:plan.pickupMs,rideMs:plan.rideMs}
  }
 }
 return best
}

// Compare an authenticated receipt to the accepted quote. No balance is
// stored here. Replaying a receipt never invokes a payment operation.
export function cabFareConfirmed(quote,receipt){
 return validRequest(quote)&&named(quote.vehicleId)&&named(quote.quoteId)&&
  Number.isSafeInteger(quote.fare)&&quote.fare>=0&&named(receipt?.receiptId)&&
  receipt.status==='settled'&&['id','mode','city','from','to','vehicleId','quoteId','fare']
   .every(k=>receipt[k]===quote[k])
}
