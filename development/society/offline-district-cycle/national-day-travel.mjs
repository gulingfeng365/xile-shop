// Link a finite schedule to actual residents of the isolated simulation.
// Optional transit evidence is kept with the day, so reloading an old day
// never reallocates a seat against a new transport plan.
import {nationalRidership,ridershipAt} from './national-ridership.mjs';
import {check} from './national-roster.mjs';
import {decodeJoint} from './national-coop.mjs';

const ms=60000;
export function closeJourneys(r,queued,homeAt){
 Object.assign(r,{busRiders:0,busLegs:0,busDenied:0,walkOnly:r.worked});
 if(!queued)return;
 const city=nationalRidership([r]).cities[0];
 if(!city)return;
 r.busDenied=city.denied;
 r.rides=[];
 for(const t of city.trips){
  const group=queued.get(r.flows[t.flowIndex]);
  const slots=group.slice(t.first,t.first+t.count);
  check(slots.length===t.count,'bus-passengers');
  const depart=Math.ceil(t.outbound.departMs/ms),arrive=Math.ceil(t.inbound.arriveMs/ms);
  const delta=t.start-depart+arrive-t.end-2*t.walkMinutes;
  r.commuteMinutes+=delta*t.count;
  for(const i of slots){
   check(homeAt[i]===t.end+t.walkMinutes,'bus-journey');
   homeAt[i]=arrive;
  }
  r.rides.push({...t,slots});
  r.busRiders+=slots.length;
 }
 r.busLegs=r.busRiders*2;
 r.walkOnly-=r.busRiders;
 check(r.walkOnly===city.walkOnly&&r.busLegs===city.busLegs,'bus-ledger');
}
export function passengerTrip(r,i){
 for(const t of r?.rides??[]){
  const offset=t.slots.indexOf(i);
  if(offset<0)continue;
  const summary=({vehicleId,from,to,boardMs,alightMs,seatFirst,access,last,departMs,queueMs,arriveMs})=>
   ({vehicleId,from,to,boardMs,alightMs,seat:seatFirst+offset,access:structuredClone(access),last:structuredClone(last),
    departMs,queueMs,arriveMs});
  function at(minute){
   const point=ridershipAt(t,minute);
   check(point,'unavailable-bus');
   return point;
  }
  return {at,depart:Math.ceil(t.outbound.departMs/ms),arrive:Math.ceil(t.inbound.arriveMs/ms),
   bus:{outbound:summary(t.outbound),inbound:summary(t.inbound)}};
 }
 return null;
}

export function commuteOf(r,i,minute){
 const trip=passengerTrip(r,i);
 if(!trip)return null;
 const {at,...details}=trip;
 return {...at(minute),...details};
}

// A household sends one adult. Someone on a late shift cannot also be
// counted in the evening shop until their return trip has finished.
export function shoppingVisits(book,r,homeAt,buyers,joint){
 function shopper(h){
  for(let i=book.families[h];i<book.families[h+1];i++)if(buyers[i])return i;
  throw Error('co-buyer-unavailable');
 }
 for(const [k,{home,end}] of book.places.entries()){
  // Both households send their adult to one local pickup. Do not start
  // either walk until the later commuter has actually returned.
  if(joint)for(let h=home;h<end;h++)if(joint[h]>0){
   const {partner,price}=decodeJoint(joint[h]);
   check(partner>=home&&partner<end&&partner!==h&&joint[partner]===-((h+1)*32+price),'co-buyer-mismatch');
   const a=shopper(h),b=shopper(partner);
   homeAt[a]=homeAt[b]=Math.max(homeAt[a],homeAt[b]);
  }
  const groups=new Map();
  let shoppers=0;
  for(let i=book.families[home];i<book.families[end];i++)if(buyers[i]){
   const start=Math.max(1080,homeAt[i]);
   check(start+60<=1440,'late-shopper');
   groups.set(start,1+(groups.get(start)??0));
   shoppers++;
  }
  check(shoppers===r[k].shoppers,'shoppers');
  r[k].visits=[...groups].sort((a,b)=>a[0]-b[0]);
 }
}
