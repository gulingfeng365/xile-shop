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

// Only the user's selected post-arrival walk is browser-local. The signed
// active ride (never an entry in history) is checked again on every reload.
export const metroFollowthroughKey='xile.world63.metro2.followthrough.v1';
export function metroFollowthroughMemory({storage,validRide}){
 const scopeOk=s=>typeof s==='string'&&/^[a-f0-9]{64}$/.test(s);
 const point=p=>p&&typeof p.name==='string'&&p.name.length>0&&p.name.length<=160&&
  [p.x,p.y].every(n=>Number.isFinite(n)&&n>=0&&n<=30000000)?{name:p.name,x:p.x,y:p.y}:null;
 const ticket=(me)=>{
  const a=me?.metro2Journey,g=me?.generation??0;
  if(!a||!natural(g)||a.generation!==g||!validRide(a))return null;
  const {id,from,to,depart,until,generation}=a;
  return {id,from,to,depart,until,generation};
 };
 let cache;
 function clear(){
  cache=null;
  try{storage()?.removeItem(metroFollowthroughKey)}catch{}
 }
 function read(){
  if(cache!==undefined)return cache;
  try{
   const raw=storage()?.getItem(metroFollowthroughKey);
   cache=typeof raw==='string'&&raw.length<=1024?JSON.parse(raw):null;
  }catch{cache=null}
  if(cache&&(!scopeOk(cache.scope)||!cache.ticket||!point(cache.destination)))clear();
  return cache;
 }
 function remember(plan,{scope,me}){
  const a=ticket(me),p=point(plan?.destination);
  if(!scopeOk(scope)||!p||!a||!plan?.metro||plan.state!=='metro-riding'||plan.scope!==scope||
     a.id!==plan.service||a.from!==plan.from||a.to!==plan.to)return false;
  cache={scope,ticket:a,destination:p,longEgress:plan.longEgress===true};
  try{storage()?.setItem(metroFollowthroughKey,JSON.stringify(cache))}catch{}
  return true;
 }
 function restore({scope,me,rejected=false,ready=false}){
  if(rejected){if(cache!==null)clear();return null}
  const saved=read();
  // No identity yet during authenticating/loading. A confirmed different
  // role, or a current authoritative view without this active ride, wins.
  if(!saved||!scopeOk(scope))return null;
  if(scope!==saved.scope){clear();return null}
  if(!ready)return null;
  const a=ticket(me);
  if(!a||Object.keys(a).some(k=>a[k]!==saved.ticket[k])){clear();return null}
  return {state:'metro-riding',metro:true,from:a.from,to:a.to,service:a.id,scope,
   destination:point(saved.destination),longEgress:saved.longEgress===true};
 }
 return {remember,restore,clear};
}
