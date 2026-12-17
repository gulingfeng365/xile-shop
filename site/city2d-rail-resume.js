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
