// Shared official railway passage projection; no client-supplied times or trips.
export const railMotionProtocol='world63-dual-phase-v1';
import {serviceRate} from './city2d-rail-time.js';
// Only recognise this exact historical duration on unversioned records.
// Newly issued tickets always carry the current distance-based timetable.
function previousRunMs(journey,line){
 if(journey.timing!=null||!Number.isFinite(line.km)||line.km<=0)return null;
 const speed=line.mode==='高铁'?240:100;
 return (24+Math.ceil(line.km*3600/(speed*50)))*1000;
}
const natural=v=>Number.isSafeInteger(v)&&v>=0;
export function railwayPassage(journey,line,generation){
 if(!line||!['高铁','普通铁路'].includes(line.mode)||journey?.line!==line.name||
    typeof journey.id!=='string'||journey.id.length===0||journey.motionProtocol!==railMotionProtocol||
    !natural(journey.generation)||journey.generation!==(generation??0)||
    !line.path.includes(journey.from)||!line.path.includes(journey.to)||journey.from===journey.to||
    !natural(journey.departMotion)||!natural(journey.arriveMotion)||
    !natural(line.seconds*1000)||![line.seconds*1000,previousRunMs(journey,line)].includes(journey.arriveMotion-journey.departMotion))return null;
 return journey;
}
// Old unbound tickets remain valid under their original evidence. A partially
// bound ticket is not legacy: require the precise authenticated CID, generation
// and server-derived world scope; neither the train id nor generation alone suffices.
const railScope=v=>typeof v==='string'&&/^[a-f0-9]{64}$/.test(v);
export const hasRailwayRoleBinding=entry=>!!entry&&(Object.hasOwn(entry,'cid')||Object.hasOwn(entry,'worldScope'));
export function railwayRoleBinding(role,scope){
 const cid=role?.cid,generation=role?.generation;
 return typeof cid==='string'&&cid.length>0&&cid.length<=128&&cid.trim()===cid&&natural(generation)&&generation>0&&railScope(scope)?
  {cid,generation,worldScope:scope}:null
}
export function sameRailwayRole(entry,role,scope){
 const binding=railwayRoleBinding(role,scope);
 return !!binding&&!!entry&&Object.entries(binding).every(([k,v])=>Object.hasOwn(entry,k)&&entry[k]===v)
}
export function railwayRestorablePassage(journey,line,role,scope){
 return railwayPassage(journey,line,role?.generation)&&(!hasRailwayRoleBinding(journey)||sameRailwayRole(journey,role,scope))?journey:null
}
export function railwayReceiptConfirms(journey,receipt){
 if(hasRailwayRoleBinding(journey)!==hasRailwayRoleBinding(receipt))return false;
 return !hasRailwayRoleBinding(journey)||sameRailwayRole(receipt,journey,journey.worldScope)&&
  natural(journey.arriveMotion)&&natural(receipt.confirmedMotion)&&receipt.confirmedMotion>=journey.arriveMotion
}
export function railwayElapsed(journey,motion){
 if(!natural(journey?.departMotion)||!natural(journey.arriveMotion)||journey.arriveMotion<=journey.departMotion||
    !Number.isFinite(motion)||motion<journey.departMotion)return null;
 return Math.min(journey.arriveMotion-journey.departMotion,motion-journey.departMotion)
}

// Camera commands do not board, alter the ride clock, or move the passenger.
export function railCameraControls({inside,setInside,repaint}){
 return {
  follow(change){
   if(inside())setInside(false);
   change?.();
   repaint();
  },
  toggle(){
   setInside(!inside());
   repaint();
  },
  label:()=>inside()?'车外跟车':'回车厢'
 };
}

// Legacy actions have a calendar deadline only. This gate says whether the
// existing receipt may be checked; it never projects an in-flight position.
export function legacyRailArrival(journey,line,clock){
 if(!line||!journey||hasRailwayRoleBinding(journey)||journey.motionProtocol||journey.id!=null||
   !['高铁','普通铁路'].includes(line.mode)||line.name!==journey.line||
   !line.path.includes(journey.from)||!line.path.includes(journey.to)||journey.from===journey.to||
   !natural(journey.departedAt)||!natural(journey.until)||journey.until-journey.departedAt!==(journey.timing==='distance-v2'?
    line.seconds*serviceRate*1000:(previousRunMs(journey,line)??line.seconds*1000)*50))return null;
 const {from,to,departedAt,until}=journey;
 return {line:line.name,from,to,departedAt,until,ready:clock?.protocol===railMotionProtocol&&
  clock.paused===false&&natural(clock.worldMs)&&clock.worldMs>=until};
}

// Existing cabin identity, shared with the same-room server check.
export function transitCabinLocation(mode,name,from,to){
 let hash=2166136261;
 for(const ch of [mode,name,from,to].join('/'))hash=Math.imul(hash^ch.codePointAt(0),16777619);
 return 'metro-ride-'+(hash>>>0)
}
export const g102RestSeat=Object.freeze({x:504,y:369,radius:56,duration:6500});
export function atG102RestSeat(x,y){
 return Number.isFinite(x)&&Number.isFinite(y)&&Math.hypot(x-g102RestSeat.x,y-g102RestSeat.y)<=g102RestSeat.radius
}

/* G102 reuses a visible cabin rider at metroRiders[1], not a fabricated stop. */
export const g102JourneyNeighbor=Object.freeze({x:300,y:225,radius:55});
export function atG102JourneyNeighbor(x,y){
 return Number.isFinite(x)&&Number.isFinite(y)&&Math.hypot(x-g102JourneyNeighbor.x,y-g102JourneyNeighbor.y)<=g102JourneyNeighbor.radius
}

// Older hall reloads could persist the local gate point as a street pose in
// the NW corner. A timestamped, completed trip is the only station source.
export function misplacedRailArrival(pose,me,now,lines,gates){
 if(pose?.scene!=='street'||!Number.isFinite(pose.at)||pose.at>=Date.UTC(2026,11,20,17)||!gates.some(g=>
    Math.hypot(pose.x-g.x,pose.y-g.y)<g.radius))return null;
 const q=me?.railHistory?.[0];
 if(!q||hasRailwayRoleBinding(q)||me.railJourney||me.metro2Journey||me.tram||me.ride||me.incident||
    typeof q.id!=='string'||!q.id||q.generation!==(me.generation??0)||
    !natural(q.arrivedAt)||!natural(q.departedAt)||q.departedAt>=q.arrivedAt||
    !natural(now)||now<q.arrivedAt||now-q.arrivedAt>3600000||q.from===q.to)return null;
 const line=lines.find(l=>l.name===q.line&&['普通铁路','高铁'].includes(l.mode));
 if(!line?.path.includes(q.from)||!line.path.includes(q.to))return null;
 return {id:q.id,to:q.to,mode:line.mode};
}

// Same-tab pending physical arrival: intent is not a receipt. Recover only
// after the latest authenticated server history confirms this exact journey.
const pendingRailArrivalKey='xile.world63.rail-arrival.v1';
export function checkpointRailArrival(storage,scope,journey,me,line){
 if(!railScope(scope)||!natural(journey?.departedAt)||!railwayRestorablePassage(journey,line,me,scope))return false;
 try{
  storage().setItem(pendingRailArrivalKey,JSON.stringify({scope,id:journey.id,
   cid:me.cid??null,generation:journey.generation,line:journey.line,from:journey.from,to:journey.to,
   departedAt:journey.departedAt,...(hasRailwayRoleBinding(journey)?{worldScope:scope,arriveMotion:journey.arriveMotion}:{})}));
  return true
 }catch{return false}
}
export function confirmedPendingRailArrival(storage,scope,me,lines){
 try{
  const pending=JSON.parse(storage().getItem(pendingRailArrivalKey));
  if(!pending||!railScope(scope)||!me)return null;
  if(pending.scope!==scope||pending.cid!==(me.cid??null)||pending.generation!==(me.generation??0)){
   clearPendingRailArrival(storage);return null
  }
  // Never resume a previous arrival through another transit or incident.
  if(me.metro2Journey||me.tram||me.ride||me.incident||me.railJourney&&me.railJourney.id!==pending.id){
   clearPendingRailArrival(storage);return null
  }
  if(me.railJourney){
   // An id alone cannot carry a pending exit across a changed train or direction.
   if(!matchesPending(me.railJourney)||hasRailwayRoleBinding(me.railJourney)!==Object.hasOwn(pending,'worldScope')||
      hasRailwayRoleBinding(me.railJourney)&&(!sameRailwayRole(me.railJourney,me,scope)||me.railJourney.arriveMotion!==pending.arriveMotion))clearPendingRailArrival(storage);
   return null
  }
  function matchesPending(entry){
   return entry&&['id','generation','line','from','to','departedAt'].every(k=>entry[k]===pending[k])
  }
  const receipt=me.railHistory?.[0];
  const line=lines.find(l=>l.name===pending.line&&['高铁','普通铁路'].includes(l.mode));
  if(!line||!line.path.includes(pending.from)||!line.path.includes(pending.to)||pending.from===pending.to||
     typeof pending.id!=='string'||!pending.id||!natural(pending.departedAt)||
     !matchesPending(receipt)||hasRailwayRoleBinding(receipt)!==Object.hasOwn(pending,'worldScope')||
     hasRailwayRoleBinding(receipt)&&(!sameRailwayRole(receipt,me,scope)||!railwayReceiptConfirms(pending,receipt))||
     !natural(receipt.arrivedAt)||receipt.arrivedAt<=pending.departedAt){
   clearPendingRailArrival(storage);return null
  }
  return {id:pending.id,to:pending.to,mode:line.mode}
 }catch{return null}
}
export function clearPendingRailArrival(storage){
 try{storage().removeItem(pendingRailArrivalKey)}catch{}
}
