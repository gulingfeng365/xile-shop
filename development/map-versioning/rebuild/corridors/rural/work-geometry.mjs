// Align anonymous catchments with the measured city, without inventing
// a work door, assigning a family to a unit, or snapping to a clear point.
// The only relocated origins allowed are exact public dwelling receipts.
import {ruralHousingSites} from '../../../../../site/city2d-rural-housing-manifest.js';
import {ruralFeederSites} from '../../../../../site/city2d-rural-feeder-manifest.js';
import {existingRuralHomes} from '../../../../../site/city2d-rural-existing-manifest.js';
import {pixelsPerKm,metre} from '../../../../../site/city2d-grid.js';
import {planFootway} from '../../../../../site/city2d-rebuild-itinerary.js';
import {approved} from '../evidence.mjs';
import {districtAt} from '../rural-roads.mjs';

export const approachLimitM=2000;
export const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])/metre;
const homes=Map.groupBy([...existingRuralHomes,...[...ruralHousingSites,...ruralFeederSites].flatMap(s=>
  s.receipts.map(([door,point,landing])=>({door,point,landing,source:s.spec.source,district:s.spec.district})))
],q=>q.source);
export function alignProfile(view,g,v,place){
  const home=place==='home',id=home?v.origin:v.destination;
  // Model endpoints are in kilometres. Keep sub-unit positions on the
  // grid, with rounding only for the floating-point residue of old pins.
  const raw=v[place].map(n=>n*pixelsPerKm).map(n=>Math.abs(n-Math.round(n))<1e-7?Math.round(n):n);
  const basis=home?v.homeBasis:v.workBasis;
  const endpoint={id,raw,basis,correspondence:'representative-grid',point:raw};
  if(districtAt(raw)!==view.district)return {...endpoint,reason:'outside-district'};
  if(home&&basis==='housing-landing'){
    const receipts=(homes.get(id)??[]).filter(t=>t.district===view.district&&distance(t.point,raw)<1e-6);
    const keys=new Set(receipts.map(t=>t.door));
    if(keys.size!==1)return {...endpoint,reason:'unresolved-legacy-door'};
    const door=keys.values().next().value;
    const lot=view.locate(door);
    if(!lot||lot.spec.kind!=='housing'||lot.settlementId!==id||districtAt(lot.point)!==view.district)
      return {...endpoint,reason:'unresolved-current-door'};
    Object.assign(endpoint,{correspondence:'public-door-receipt',door,point:lot.point,relocatedM:distance(raw,lot.point)});
  }
  if(!g.clear(endpoint.point,endpoint.point,9))return {...endpoint,reason:'blocked-projection'};
  return endpoint;
}
export const approachKey=(p,s)=>[p.point[0],p.point[1],s.id].join('/');
function walking(v){
  if(!v)return null;
  return {ms:v.durationMs,m:v.distanceM,passages:v.legs.filter(l=>l.kind==='passage').length};
}
export function stationAccess(g,end,stop,cache=new Map()){
  const lowerM=distance(end.point,stop.point);
  if(end.reason)return {reason:end.reason,lowerM};
  if(lowerM+stop.walkM>approachLimitM)return {reason:'beyond-study-radius',lowerM};
  const key=approachKey(end,stop);
  if(cache.has(key))return cache.get(key);
  const foot=(from,to)=>walking(planFootway({pin:approved,ground:g,from,to,walkLimitM:approachLimitM-stop.walkM}));
  const out=foot(end,stop),back=foot(stop,end);
  const result={lowerM,out,back};
  if(!out||!back)result.reason='unverified-two-way-walk';
  else result.maxM=Math.max(out.m,back.m)+stop.walkM;
  cache.set(key,result);return result;
}
export function matchProfile({view,g,cache},v,choices){
  const home=alignProfile(view,g,v,'home'),work=alignProfile(view,g,v,'work');
  const options=choices.map(({legs})=>{
    const forward=legs.find(q=>q.origin.settlement===v.origin);
    const reverse=legs.find(q=>q.origin.settlement===v.destination);
    const first=stationAccess(g,home,forward.origin,cache),last=stationAccess(g,work,forward.destination,cache);
    const route={key:forward.key,from:forward.origin.id,to:forward.destination.id,first,last,
      arms:[forward,reverse].map(leg=>({
        service:leg.service,segments:leg.segments,timetable:leg.timetable,seats:leg.capacity,
        anchorMs:leg.origin.walkMs,endMs:leg.destination.doorMs+leg.destination.walkMs
      }))};
    if(first.reason||last.reason)return {...route,reason:first.reason??last.reason};
    const times=[forward,reverse].map((leg,i)=>{
      const [a,b]=i?[last.out,first.back]:[first.out,last.back];
      return {accessM:a.m+b.m+leg.origin.walkM+leg.destination.walkM,
        accessMs:a.ms+b.ms+leg.origin.walkMs+leg.destination.walkMs,
        fastestMs:a.ms+b.ms+leg.fastestMs,worstMs:a.ms+b.ms+leg.worstMs};
    });
    return {...route,times,maxM:Math.max(first.maxM,last.maxM)};
  });
  // If the same pair has multiple approaches, never load all of them.
  // Keep every alternative for independent review, defer any allocation.
  return {home,work,options};
}
