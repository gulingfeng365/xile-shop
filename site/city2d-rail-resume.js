// Shared official railway passage projection; no client-supplied times or trips.
export const railMotionProtocol='world63-dual-phase-v1';
const natural=v=>Number.isSafeInteger(v)&&v>=0;
export function railwayPassage(journey,line,generation){
 if(!line||!['高铁','普通铁路'].includes(line.mode)||journey?.line!==line.name||
    typeof journey.id!=='string'||journey.id.length===0||journey.motionProtocol!==railMotionProtocol||
    !natural(journey.generation)||journey.generation!==(generation??0)||
    !line.path.includes(journey.from)||!line.path.includes(journey.to)||journey.from===journey.to||
    !natural(journey.departMotion)||!natural(journey.arriveMotion)||
    !natural(line.seconds*1000)||journey.arriveMotion-journey.departMotion!==line.seconds*1000)return null;
 return journey;
}
// Compatibility: an older ride may have neither field. An incomplete
// binding is never a legacy ride and must fail closed.
const roleToken=v=>typeof v==='string'&&v.length>0&&v.length<=128&&v===v.trim();
const scopeToken=v=>typeof v==='string'&&/^[a-f0-9]{64}$/.test(v);
export const hasRailwayRoleBinding=ride=>!!ride&&(Object.hasOwn(ride,'cid')||Object.hasOwn(ride,'worldScope'));
export function railwayRoleBinding(role,scope){
 if(!role||!Object.hasOwn(role,'cid')||!roleToken(role.cid)||
    !Object.hasOwn(role,'generation')||!natural(role.generation)||role.generation===0||
    !scopeToken(scope))return null;
 return {cid:role.cid,worldScope:scope};
}
export function sameRailwayRole(ride,role,scope){
 const binding=railwayRoleBinding(role,scope);
 return !!binding&&ride?.cid===binding.cid&&ride.worldScope===binding.worldScope&&ride.generation===role.generation;
}
export function railwayRestorablePassage(ride,line,role,scope){
 if(!role||!railwayPassage(ride,line,role.generation))return null;
 return !hasRailwayRoleBinding(ride)||sameRailwayRole(ride,role,scope)?ride:null;
}
export function matchesRailwayArrival(entry,ride,role,scope){
 if(!role||typeof ride?.id!=='string'||!ride.id||!entry||
    ride.generation!==(role.generation??0)||entry.generation!==ride.generation||
    entry.id!==ride.id||entry.line!==ride.line||entry.from!==ride.from||entry.to!==ride.to||
    entry.departedAt!==ride.departedAt||!natural(entry.arrivedAt)||
    natural(ride.departedAt)&&entry.arrivedAt<ride.departedAt)return false;
 if(!hasRailwayRoleBinding(ride))return !hasRailwayRoleBinding(entry);
 return sameRailwayRole(ride,role,scope)&&sameRailwayRole(entry,role,scope)&&
  natural(ride.arriveMotion)&&natural(entry.confirmedMotion)&&entry.confirmedMotion>=ride.arriveMotion;
}
// A same-tab handoff only for a confirmed recent arrival whose map update
// might have been interrupted by reload. The latest authenticated receipt
// must match. Keep a placed marker until real destination presence catches up;
// an older authenticated station hall can otherwise win the next cold load.
const railArrivalKey='xile:world63:rail-arrival:v1',railArrivalWindow=180000;
export function railwayArrivalMemory({storage,now=Date.now}={}){
 let pending=null;
 try{pending=JSON.parse(storage()?.getItem(railArrivalKey)??'null')}catch{}
 const clear=()=>{
  pending=null;
  try{storage()?.removeItem(railArrivalKey)}catch{}
 };
 const save=next=>{
  pending=next;
  try{storage()?.setItem(railArrivalKey,JSON.stringify(pending))}catch{}
 };
 const fresh=()=>{
  const age=now()-pending?.recordedAt;
  return natural(pending?.recordedAt)&&natural(age)&&age<=railArrivalWindow;
 };
 const confirmed=(role,scope,motion)=>{
  if(!pending||!role||!scope)return null;
  if(!fresh()||!sameRailwayRole(pending,role,scope)){clear();return null}
  if(role.railJourney){
   if(role.railJourney.id!==pending.id)clear();
   return null;
  }
  const entry=role.railHistory?.[0];
  if(!matchesRailwayArrival(entry,pending,role,scope)){clear();return null}
  if(!Number.isFinite(motion)||motion<entry.confirmedMotion)return null;
  if(motion-entry.confirmedMotion>railArrivalWindow){clear();return null}
  return entry;
 };
 const placed=(role,scope,motion)=>{
  const entry=confirmed(role,scope,motion);
  return entry&&natural(pending.placedAt)
   ?{entry,at:pending.placedAt,acceptedRoom:pending.acceptedRoom??null}:null;
 };
 return {
  remember(ride,role,scope){
   if(!sameRailwayRole(ride,role,scope)||!roleToken(ride.id)||!natural(ride.departedAt)||!natural(ride.arriveMotion))return false;
   if(pending?.id===ride.id&&sameRailwayRole(pending,role,scope)&&fresh())return true;
   const {id,line,from,to,departedAt,arriveMotion,cid,generation,worldScope}=ride;
   save({id,line,from,to,departedAt,arriveMotion,cid,generation,worldScope,recordedAt:now()});
   return true;
  },
  receipt(role,scope,motion){
   const entry=confirmed(role,scope,motion);
   return entry&&!natural(pending.placedAt)?entry:null;
  },
  markPlaced(entry,role,scope,motion){
   if(!entry||entry!==confirmed(role,scope,motion))return false;
   if(!natural(pending.placedAt))save({...pending,placedAt:now()});
   return true;
  },
  placed,
  presenceTicket(role,scope,motion,sample,matchesDestination){
   const hold=placed(role,scope,motion);
   if(!hold||!sample||sample.vehicle||typeof sample.room!=='string'||!matchesDestination?.(sample,hold.entry))return null;
   // Captured by the request handling this particular destination sample,
   // never by an earlier in-flight request from the original hall.
   return {marker:pending,room:sample.room};
  },
  acceptPresence(ticket,result,role,scope,motion){
   if(!ticket||ticket.marker!==pending||!placed(role,scope,motion)||
      result?.paused===true||result?.error||typeof result?.alias!=='string'||!result.alias)return false;
   if(pending.acceptedRoom!==ticket.room)save({...pending,acceptedRoom:ticket.room});
   return true;
  },
  clear(ride){
   if(pending&&ride&&pending.id===ride.id&&pending.cid===ride.cid&&pending.worldScope===ride.worldScope)clear();
  }
 };
}
export function railwayElapsed(journey,motion){
 if(!Number.isFinite(motion)||motion<journey.departMotion)return null;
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
 if(!line||!journey||journey.motionProtocol||journey.id!=null||
   !['高铁','普通铁路'].includes(line.mode)||line.name!==journey.line||
   !line.path.includes(journey.from)||!line.path.includes(journey.to)||journey.from===journey.to||
   !natural(journey.departedAt)||!natural(journey.until)||journey.until-journey.departedAt!==line.seconds*50000)return null;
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
