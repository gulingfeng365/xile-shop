// Shared official railway passage projection; no client-supplied times or trips.
export const railMotionProtocol='world63-dual-phase-v1';
const natural=v=>Number.isSafeInteger(v)&&v>=0;
// The existing G-series command authorizes only a free manual passage.
// Do not infer an order, fare, seat reservation, or real-time departure
// from the gate check or the opaque ID of the accepted passage.
export const highSpeedManualPassageBasis=Object.freeze({
 id:'manual-gate-free-no-ticket-v1',
 heading:'高铁现场试乘 · 暂无正式购票',
 description:'到出发站候车厅检票口登记试乘。本流程不出票、不扣费，也不出售座位。',
 action:'登记并试乘'
});
export function railwayPassage(journey,line,generation){
 if(!line||!['高铁','普通铁路'].includes(line.mode)||journey?.line!==line.name||
    typeof journey.id!=='string'||journey.id.length===0||journey.motionProtocol!==railMotionProtocol||
    !natural(journey.generation)||journey.generation!==(generation??0)||
    !line.path.includes(journey.from)||!line.path.includes(journey.to)||journey.from===journey.to||
    !natural(journey.departMotion)||!natural(journey.arriveMotion)||
    !natural(line.seconds*1000)||journey.arriveMotion-journey.departMotion!==line.seconds*1000)return null;
 return journey;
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
