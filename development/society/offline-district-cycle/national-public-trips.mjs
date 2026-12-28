import {mealVisitRows} from './national-meal-trips.mjs';

const natural=n=>Number.isSafeInteger(n)&&n>=0;

// Export a timetable, never a seat list, address, vehicle or resident key.
// Each threshold is the first whole minute at or after the recorded instant.
export function publicTrips(row,r){
 const {rides=[],visits}=row;
 const check=ok=>{if(!ok)throw TypeError('invalid street journeys')};
 const leg=q=>{
  const a=[q?.departMs,q?.queueMs,q?.boardMs,q?.alightMs,q?.arriveMs];
  check(a.every(natural)&&a[0]<a[1]&&a[1]<=a[2]&&a[2]<a[3]&&a[3]<a[4]&&a[4]<=86400000);
  return a.map(t=>Math.ceil(t/60000));
 };
 if(row.rides!=null||r.busRiders!=null||r.walkOnly!=null){
  check(Array.isArray(rides));
  const remaining=r.flows.map(f=>f[3]);
  let riders=0;
  r.rides=rides.map(t=>{
   const {flowIndex:i,count}=t;
   check(natural(i)&&natural(count)&&count>0&&remaining[i]>=count);
   const [start,end,walk,,destination]=r.flows[i];
   check(destination===r.id&&t.start===start&&t.end===end&&t.walkMinutes===walk);
   const out=leg(t.outbound),back=leg(t.inbound);
   check(out[4]<=start&&t.inbound.departMs===end*60000);
   remaining[i]-=count;
   riders+=count;
   return [i,count,out,back];
  });
  r.busRiders??=riders;
  r.walkOnly??=r.worked-riders;
  check(r.busRiders===riders&&r.walkOnly+riders===r.worked&&(r.busDenied??0)<=r.walkOnly);
 }
 if(row.mealVisits!=null){
  r.mealVisits=mealVisitRows(row);
  check(r.mealVisits);
 }
 if(visits!=null){
  check(Array.isArray(visits));
  let buyers=0;
  r.visits=visits.map(v=>{
   check(Array.isArray(v)&&v.length===2&&v.every(natural)&&v[0]>=1080&&v[0]<=1380&&v[1]>0);
   buyers+=v[1];
   return [v[0],v[1]];
  }).sort((a,b)=>a[0]-b[0]);
  r.shoppers??=buyers;
  check(buyers===r.shoppers&&buyers<=r.population);
 }
}
