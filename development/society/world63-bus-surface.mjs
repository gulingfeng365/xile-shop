// Only a trusted server scene owner may supply this snapshot. It includes
// external bodies, never traffic already simulated inside serverCityFleet.
const natural=n=>Number.isSafeInteger(n)&&n>=0;
const text=s=>typeof s==='string'&&s.trim().length>0;
const groups=['vehicles','parked','pedestrians','closures'];
const sameActor=(a,b)=>a&&b&&a.uid===b.uid&&a.cid===b.cid&&a.generation===b.generation;
const validActor=a=>text(a?.uid)&&text(a.cid)&&natural(a.generation)&&a.generation>0;

export function sceneSurface(readSnapshot){
 if(typeof readSnapshot!=='function')throw TypeError('server snapshot required');
 return async(frame,vehicleId)=>{
  const {clock,epoch,expectedVersion,actor}=frame;
  if(!text(epoch?.id)||!natural(epoch.at)||!natural(clock?.revision)||clock.paused||
    !natural(clock.motionMs)||!natural(clock.worldMs)||!natural(expectedVersion)||
    (actor!==undefined&&!validActor(actor))||(vehicleId!==null&&!text(vehicleId)))return null;
  const key=Object.freeze({epoch:epoch.id+':'+epoch.at,revision:clock.revision,
   worldVersion:expectedVersion,motionMs:clock.motionMs,worldMs:clock.worldMs,vehicleId});
  let snap;
  try{snap=await readSnapshot(key)}catch{return null}
  if(!snap||!natural(snap.version)||Object.keys(key).some(k=>snap[k]!==key[k])||
    Object.hasOwn(snap,'availableSeats')||snap.coverage?.seats!==true||
    !Array.isArray(snap.occupiedSeats)||(!vehicleId&&snap.occupiedSeats.length))return null;
  const seats=new Set();
  for(const id of snap.occupiedSeats){
   if(!text(id)||seats.has(id))return null;
   seats.add(id)
  }
  const bodies=[],ids=new Set();
  let skipped=false;
  for(const group of groups){
   if(snap.coverage[group]!==true||!Array.isArray(snap[group]))return null;
   for(const item of snap[group]){
    if(!text(item?.id)||ids.has(item.id))return null;
    ids.add(item.id);
    const {x,y,c,s,halfLength,halfWidth,level}=item;
    if(![x,y,c,s,halfLength,halfWidth].every(Number.isFinite)||halfLength<=0||halfWidth<=0||
       Math.abs(c*c+s*s-1)>=.0001||!['surface','underpass'].includes(level))return null;
    if(group==='pedestrians'&&item.actor!==undefined){
     if(!validActor(item.actor))return null;
     if(sameActor(actor,item.actor)){
      if(skipped)return null;
      skipped=true;continue
     }
    }
    bodies.push({x,y,c,s,halfLength,halfWidth,level,kind:group==='pedestrians'?'pedestrian':group==='closures'?'closure':'car'})
   }
  }
  return {...key,complete:true,version:snap.version,bodies,occupiedSeats:[...seats],
   coverage:{vehicles:true,parked:true,pedestrians:true,closures:true}}
 }
}
