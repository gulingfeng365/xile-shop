import {advanceSprint,outdoorRunScale} from './city2d-body.js';

// Temporary sheets don't replace a physical route. The custody/incident
// and vehicle checks remain in canWalk and continue to stop unsafe motion.
const walkingOverlayIds=['photo','placeNote','npcTalk','transport','travel','society','autoTripApproval','xlCityGuide'];
// Pocket sheets allow ordinary movement and route continuation, but cannot
// trigger a new boarding/door transition until the player sees the map.
export const pocketModalOpen=lookup=>['inventory','streetPhoneDialog','armory'].some(id=>lookup(id)?.open);
// The official backpack shares #armory with equipment and catalog pages.
// Keep only ordinary walking and the bus/metro approaches from 097ad0d.
export function pocketFootRoute(lookup,marker){
 if(marker?.transit!==true||!pocketModalOpen(lookup))return false;
 if(lookup('armory')?.open&&lookup('kitTools')?.hidden!==false)return false;
 return marker.mode==='步行'||!!marker.station&&['公交','地铁'].includes(marker.mode);
}
export const walkingOverlaySuspends=(lookup,hidden,allowHidden=false,allowPocketFoot=false)=>
 (!!hidden&&allowHidden!==true)||(!allowPocketFoot&&pocketModalOpen(lookup))||
 walkingOverlayIds.some(id=>lookup(id)?.open);

// This controller may request ordinary walking, but cannot move a character,
// buy a fare, enter a station, or start a ride. The caller owns those actions.
export function journeyGuide({routeLimit=2800,atPlatform,canWalk,canDepart=canWalk,currentPosition,continueWalk=null,segmentEnded=()=>false,
 startWalk,walkActive,stopWalk,setMarker,clearMarker,publish,retryWhen=()=>false,blockedRetryDelay=0,blockedRetryLimit=0,suspended=()=>false,arrivalHeld=()=>false,planningPending=()=>false,advancePlanning=()=>true,now=()=>performance.now()}){
 let job=null;
 function view(state){
  if(job.state===state)return;
  job.state=state;
  publish({state,station:job.station.name,mode:job.mode});
 }
 function dropWalk(){
  if(job?.walk!==null&&job?.walk!==undefined){stopWalk(job.walk);job.walk=null}
 }
 function cancel(){
  if(!job)return false;
  dropWalk();clearMarker(job.marker);job=null;publish(null);return true
 }
 function reached(){
  dropWalk();clearMarker(job.marker);view('arrived');
  // The planner may explicitly authorize a single existing free ride. The
  // caller's guarded callback, not this controller, decides if it can start.
  const action=job.onArrival;job.onArrival=null;
  if(action&&canWalk()&&canDepart()&&atPlatform(job.station,job.mode))action()
 }
 // Recover only an explicitly opted-in personal walking route, never a
 // transport boarding callback. A new path is planned from the real feet.
 function waitForRoad(){
  if(!job?.retryObstructions)return false;
  dropWalk();job.onArrival=null;
  const pos=currentPosition();
  if(!job.retryAnchor)job.retryAnchor=[...pos];
  else if(Math.hypot(pos[0]-job.retryAnchor[0],pos[1]-job.retryAnchor[1])>96){
   job.retryAnchor=[...pos];job.retries=0
  }
  if(planningPending(job.marker)){job.retryAt=now()+250;view('waiting');return true}
  if(job.retries<4){
   job.retryAt=now()+250;
   view('waiting');return true
  }
  job.retryAt=blockedRetryDelay&&job.retries<4+blockedRetryLimit?now()+blockedRetryDelay:Infinity;
  job.nextEdgeProbe=now()+250;
  view('blocked');return true
 }
 function obstruct(token,step){
  if(!job?.retryObstructions||job.state!=='walking'||token!==job.walk)return false;
  // Only the actually blocked step may shorten the normal backoff. A fixed
  // prop, unrelated traffic by a remote destination, or no evidence cannot.
  job.blockedEdge=Number.isFinite(step?.x)&&Number.isFinite(step?.y)&&retryWhen(step)?{x:step.x,y:step.y}:null;
  return waitForRoad()
 }
 function replan(){
  if(!canWalk())return false;
  job.retries++;
  const start=continueWalk||startWalk;
  job.walk=start(job.marker)??null;
  if(job.walk!==null){job.blockedEdge=null;view('walking');return true}
  if(!waitForRoad())view('blocked');
  return false
 }
 function retry(){
  if(!job?.retryObstructions||!['blocked','waiting'].includes(job.state)||!canWalk())return false;
  job.retries=0;
  return replan()
 }
 function start(station,mode,point,{onArrival,retryObstructions=false}={}){
  if(!station?.name||!Number.isFinite(point?.x)||!Number.isFinite(point?.y))return false;
  cancel();
  const marker={x:point.x,y:point.y,name:station.name,station,mode,transit:true};
  job={station,mode,marker,walk:null,state:null,
    checkpoint:point.checkpoint,retryObstructions:mode==='步行'&&retryObstructions===true,retries:0,retryAt:Infinity,onArrival:typeof onArrival==='function'?onArrival:null};
  if(atPlatform(station,mode)){if(arrivalHeld(mode))view('walking');else reached();return true}
  setMarker(marker);
  if(!canWalk()){job.onArrival=null;view('directions');return true}
  const [x,y]=currentPosition();
  if(!continueWalk&&Math.hypot(x-point.x,y-point.y)>routeLimit){view('directions');return true}
  job.walk=startWalk(point)??null;
  if(job.walk!==null)view('walking');
  else if(job.retryObstructions&&(retryWhen(point)||blockedRetryDelay)){
   waitForRoad()
  }else view('blocked');
  return true
 }
 function tick({manual=false}={}){
  if(!job)return;
  if(manual&&(job.onArrival||['walking','waiting','blocked'].includes(job.state))){dropWalk();job.onArrival=null;view('directions');return}
  // A manual stop during an overlay also revokes automatic departure.
  if(suspended())return;
  if(atPlatform(job.station,job.mode)){if(!arrivalHeld(job.mode))reached();return}
  if(job.state==='arrived'){cancel();return}
  if(job.state==='waiting'||job.state==='blocked'&&job.retryObstructions){
   if(!canWalk()){view('directions');return}
   if(planningPending(job.marker)){if(!advancePlanning(job.marker))return;job.retryAt=0}
   const tickAt=now();
   if(tickAt<job.retryAt){
    if(job.state!=='blocked'||!job.blockedEdge||!Number.isFinite(job.retryAt)||tickAt<job.nextEdgeProbe)return;
    job.nextEdgeProbe=tickAt+250;
    if(retryWhen(job.blockedEdge))return;
    job.blockedEdge=null; // one early search; static failure keeps the ordinary cooldown
   }
   replan();return
  }
  if(job.state!=='walking')return;
  if(!canWalk()){dropWalk();job.onArrival=null;view('directions');return}
  if(!walkActive(job.walk)){
   const mayContinue=continueWalk&&segmentEnded(job.walk);
   dropWalk();const [x,y]=currentPosition();
   const remaining=Math.hypot(x-job.marker.x,y-job.marker.y);
   // Do not restart after the user stopped the plan or a frame was blocked.
   // A completed near-terminal leg waits at the real entrance.
   // A grid segment can end between the real arrival radius and the old
   // 18u cutoff (or less than 18u from a strict physical bus curb).
   // The supplied pedestrian planner still verifies the swept last step.
   if(mayContinue&&(remaining>(job.checkpoint?32:18)||
      job.mode==='步行'&&!job.checkpoint&&remaining>.01)){
    job.walk=continueWalk(job.marker)??null;
    if(job.walk!==null)return;
   }
   if(mayContinue&&job.retryObstructions&&(retryWhen(job.marker)||blockedRetryDelay)){
    if(!retryWhen(job.marker))job.retries=Math.max(4,job.retries);
    waitForRoad();return
   }
   const entrance=job.checkpoint&&Math.hypot(x-job.marker.x,y-job.marker.y)<=32;
   if(!entrance)job.onArrival=null;
   view(entrance?'entrance':'blocked')
  }
 }
 return {start,tick,cancel,obstruct,retry}
}

// Long travel never reserves/eagerly expands 63 cities. Plan one bounded
// segment from the actor's real current location, continuing only on foot.
export function nextFootSegment({from,target,plan,maxSpan=1350}){
 const [x,y]=from,dx=target.x-x,dy=target.y-y,d=Math.hypot(dx,dy);
 if(!Number.isFinite(d)||d<1)return null;
 const direction=Math.atan2(dy,dx);
 let choices=d<=maxSpan?[target]:[];
 const span=Math.min(maxSpan,Math.max(0,d-24));
 if(span>80){
  choices=choices.concat([0,.33,-.33,.73,-.73].map(a=>({
   x:x+span*Math.cos(direction+a),y:y+span*Math.sin(direction+a)
  })));
 }
 for(const {x:u,y:v} of choices){
  const path=plan(u,v);
  const end=path?.at(-1);
  if(!end||path.length<2||d-Math.hypot(end[0]-target.x,end[1]-target.y)<Math.min(16,d*.55))continue;
  return path
 }
 return null
}

// An actor whose expanded avoidance hull is already overlapped may still
// take the existing collision engine's outward-only step. Inspect short
// axis sweeps so the actual walking integrator follows the evaluated edge.
export function outwardFootSegment([x,y],{walkable,occupied,edgePassable}){
 if(!walkable(x,y)||!occupied(x,y))return null;
 let best=null,limit=64;
 for(const [dx,dy] of [[0,-1],[0,1],[-1,0],[1,0]]){
  let u=x,v=y;
  for(let d=2;d<=limit;d+=2){
   const a=x+dx*d,b=y+dy*d;
   if(!walkable(a,b)||!edgePassable(u,v,a,b))break;
   if(!occupied(a,b)){
    best=[[a,b]];limit=d-2;break
   }
   u=a;v=b
  }
 }
 return best;
}

// The current four-lane rural painter uses a ±17-centred 30u footway
// outside roadHalf(), but the next 280/1350u target may already overlap
// an unmarked transverse junction. Use the existing strip and stop before
// that junction. No map edit, new crossing or destination substitution.
export function surveyedRuralShoulderPath(tile,from,target,{layout,localFootwaySpan,roadPlace,groundPassable,edgePassable}){
 if(!tile?.fourLane||!tile.rural||tile.place||tile.water||tile.lake||tile.harbor||
    tile.network||tile.avenue||tile.busCourt||tile.footwayRail?.length||
    !Array.isArray(from)||from.length!==2||![...from,target?.x,target?.y].every(Number.isFinite)||
    target.exactBusPoint||target.exactFootPoint||target.station?.point?.exactBusPoint||
    target.station?.point?.exactFootPoint||roadPlace(...from)!=='road')return null;
 const [x,y]=from,dx=target.x-x,dy=target.y-y,vertical=Math.abs(dy)>Math.abs(dx);
 const along=vertical?dy:dx,across=vertical?dx:dy;
 if(Math.abs(along)<320||Math.abs(across)>Math.abs(along)*.22)return null;
 const axis=vertical?'vertical':'horizontal',start=vertical?y-tile.y:x-tile.x;
 const {cy,end}=layout(tile),cross=vertical?cy:420,bound=vertical?end:840,direction=Math.sign(along);
 if(Math.abs(start-cross)<=161||start<14||start>bound-14)return null;
 const run=Math.min(280,direction>0?bound-14-start:start-14,
  direction*(cross-start)>0?Math.abs(cross-start)-161:Infinity);
 if(run<24)return null;
 const at=(a,b)=>vertical?[tile.x+b,tile.y+a]:[tile.x+a,tile.y+b];
 const before=Math.hypot(dx,dy),choices=[];
 for(const side of [1,-1]){
  const strip=localFootwaySpan(tile,axis,start,side);
  if(!strip)continue;
  const centre=(strip[0]+strip[1])/2,entry=at(start,centre),finish=at(start+direction*run,centre);
  const lateral=Math.hypot(entry[0]-x,entry[1]-y);
  if(lateral>192||lateral<8||roadPlace(...entry)!==null||!groundPassable(x,y,...entry))continue;
  const gain=before-Math.hypot(target.x-finish[0],target.y-finish[1]);
  if(gain<16||!groundPassable(...entry,...finish))continue;
  let clear=true;
  for(let i=0,n=Math.ceil(run/2);i<=n;i++){
   const a=start+direction*run*i/n,p=at(a,centre),span=localFootwaySpan(tile,axis,a,side);
   if(!span||centre<span[0]+7||centre>span[1]-7||roadPlace(...p)!==null){clear=false;break}
  }
  if(clear)choices.push({path:[entry,finish],score:lateral-gain});
 }
 for(const {path} of choices.sort((a,b)=>a.score-b.score)){
  if(edgePassable(x,y,...path[0])&&edgePassable(...path[0],...path[1]))return {path,waiting:false};
 }
 return choices.length?{path:null,waiting:true}:null;
}

// This is an optional, bounded preference, not a new network/sidewalk.
// Only an existing, fully swept off-lane verge or painted crossing is used.
// A narrow road with no valid alternative keeps its normal collision/retry.
export function roadsideWalkingPath(from,target,{roadPlace,edgePassable,keepOnSide=false}){
 const [x,y]=from,[u,v]=target,dx=u-x,dy=v-y,span=Math.hypot(dx,dy);
 const horizontal=Math.abs(dx)>=Math.abs(dy);
 if(!Number.isFinite(span)||span<96||span>1600||Math.min(Math.abs(dx),Math.abs(dy))>Math.max(Math.abs(dx),Math.abs(dy))*.22)return null;
 function exposure([a,b],[c,d],spacing=9){
  const length=Math.hypot(c-a,d-b),samples=Math.max(1,Math.ceil(length/spacing));
  let road=0,zebra=0;
  for(let j=0;j<samples;j++){
   const t=(j+.5)/samples,place=roadPlace(a+(c-a)*t,b+(d-b)*t);
   if(place==='road')road++;
   else if(place==='zebra')zebra++;
  }
  return {road:road*length/samples,zebra:zebra*length/samples}
 }
 const prior=exposure(from,target).road;
 if(prior<Math.min(96,span*.60))return null;
 // A clicked point can be just INSIDE the carriageway, even when the
 // user expects the far curb. Do not convert a deliberate road target into
 // a different destination: approach along surveyed verges and a real
 // zebra, then use only the short final ingress to that exact point.
 if(span<=420&&roadPlace(x,y)==null&&roadPlace(u,v)==='road'){
  let bestRoad=null,lowestRoad=Infinity;
  const directRoad=exposure(from,target,3).road;
  for(const side of [-1,1]){
   for(let n=2;n<=192;n+=2){
    const landing=horizontal?[u+side*n,v]:[u,v+side*n];
    if(roadPlace(...landing)!=null)continue;
    const entryRoad=exposure(landing,target,3).road;
    // Do not spend another local path search proving a detour whose
    // unavoidable final access alone is almost the original exposure.
    if(entryRoad+12>=directRoad||Math.hypot(landing[0]-x,landing[1]-y)>420||
       !edgePassable(...landing,...target))break;
    // The first non-road landing along this axis is the shortest observed
    // entrance on this side. The two off-road endpoints make the recursive
    // check a normal verge/zebra route, never another road-target search.
    const approach=roadsideWalkingPath(from,landing,{roadPlace,edgePassable})??
     (edgePassable(...from,...landing)?[landing]:null);
    if(!approach||!approach.every((q,i)=>edgePassable(...(i?approach[i-1]:from),...q)))break;
    let road=0,distance=0,a=from;
    for(const q of approach){road+=exposure(a,q,3).road;distance+=Math.hypot(q[0]-a[0],q[1]-a[1]);a=q}
    if(road>12)break;
    if(road+entryRoad+12>=directRoad)break;
    const score=distance+n+5*(road+entryRoad);
    if(score<lowestRoad){
     lowestRoad=score;bestRoad=keepOnSide?approach:[...approach,target];
    }
    break
   }
  }
  if(bestRoad)return bestRoad;
 }
 let best=null,lowest=span+2.8*prior;
 // 80u reaches the authored collector shoulder, 96/116u cover the
 // adjacent paved strip/verge behind existing obstacles without widening it.
 for(const offsets of [[80,-80,96,-96,116,-116],[152,-152,164,-164,166,-166,168,-168,176,-176,192,-192,216,-216,248,-248]]){
 for(const offset of offsets){
  const [sx,sy]=horizontal?[0,offset]:[offset,0],entry=[x+sx,y+sy],exit=[u+sx,v+sy];
  const beside=exposure(entry,exit);
  // The unpainted curb edge at a real zebra may still be classified as
  // road. Permit only that small end margin, not an unmarked lane crossing.
  if(beside.road>Math.min(24,beside.zebra*.19))continue;
  const risk=exposure(from,entry).road+beside.road+(keepOnSide?0:exposure(exit,target).road);
  const cost=span+Math.abs(offset)*(keepOnSide?1:2)+2.8*risk;
  if(cost>=lowest||!edgePassable(...from,...entry)||!edgePassable(...entry,...exit)||
      !keepOnSide&&!edgePassable(...exit,...target))continue;
  lowest=cost;best=keepOnSide?[entry,exit]:[entry,exit,target];
 }
 // Modern four-lane roads are 288 units wide; the original offsets
 // lie entirely inside their carriageway. Try wider painted verges
 // only if the ordinary local/ rural road offsets found no safe path.
 if(best)break
 }
 // A short crossing from one real verge to the other can have its
 // painted zebra farther along the curb than the fixed shoulder offsets.
 // The distance score above alone can reject it, exhausting the local
 // grid before the walker reaches a safe crossing. Search the existing
 // markings on each side, not an invented crossing or new pavement.
 if(!best&&span<=420&&roadPlace(x,y)==null&&roadPlace(u,v)==null){
  let probes=0;
  const precise=([a,b],[c,d])=>{
   const length=Math.hypot(c-a,d-b),n=Math.max(1,Math.ceil(length/3));
   let road=0,zebra=0;
   for(let k=0;k<n;k++){
    const t=(k+.5)/n,p=roadPlace(a+(c-a)*t,b+(d-b)*t);
    if(p==='road')road+=length/n;else if(p==='zebra')zebra+=length/n;
   }
   return {road,zebra}
  };
  for(let shift=8;shift<=480&&probes<16&&!best;shift+=8)for(const side of [-1,1]){
   const offset=side*shift,[sx,sy]=horizontal?[0,offset]:[offset,0];
   const entry=[x+sx,y+sy],exit=[u+sx,v+sy];
   if(roadPlace((x+u)/2+sx,(y+v)/2+sy)!=='zebra'||
      roadPlace(...entry)!=null||roadPlace(...exit)!=null)continue;
   if(++probes>16)break;
   const crossing=precise(entry,exit);
   if(crossing.zebra<Math.max(24,prior*.8)||crossing.road>Math.min(12,crossing.zebra*.08))continue;
   if(precise(from,entry).road>2||precise(exit,target).road>2)continue;
   if(!edgePassable(...from,...entry)||!edgePassable(...entry,...exit)||
      !edgePassable(...exit,...target))continue;
   // Even an intermediate goal is already off-road. Finish on that same
   // verified verge, never stop at a provisional point inside the lane.
   best=[entry,exit,target];break
  }
 }
 if(!best&&keepOnSide&&span>420){
  // A long intermediate target can span several real unmarked country
  // junctions. First advance on the verified near verge, then replan at
  // the actual feet. Do not require returning into the lane before that.
  const d=280/span;
  return roadsideWalkingPath(from,[x+dx*d,y+dy*d],{roadPlace,edgePassable,keepOnSide})
 }
 return best
}

// On short cross-street trips, distinguish "no real zebra was found"
// from "a surveyed zebra is temporarily occupied". Never fall back to
// an unmarked lane just because a parked/moving actor masks that crossing.
export function localMarkedCrossing(from,target,{roadPlace,groundPassable,edgePassable}){
 const dx=target[0]-from[0],dy=target[1]-from[1],span=Math.hypot(dx,dy);
 if(!Number.isFinite(span)||span<96||span>420||roadPlace(...from)!=null)return null;
 const oblique=Math.min(Math.abs(dx),Math.abs(dy))>Math.max(Math.abs(dx),Math.abs(dy))*.22;
 if(oblique&&roadPlace(...target)!=null)return null;
 const measure=path=>{
  let road=0,zebra=0,a=from;
  for(const b of path){
   const d=Math.hypot(b[0]-a[0],b[1]-a[1]),n=Math.max(1,Math.ceil(d/3));
   for(let i=0;i<n;i++){
    const k=(i+.5)/n,p=roadPlace(a[0]+(b[0]-a[0])*k,a[1]+(b[1]-a[1])*k);
    if(p==='road')road+=d/n;else if(p==='zebra')zebra+=d/n;
   }a=b;
  }return {road,zebra}
 };
 const direct=measure([target]).road;
 if(direct<Math.min(96,span*.60))return null;
 const marked=path=>{
  if(!path)return false;
  const m=measure(path);
  return m.zebra>=Math.max(24,direct*.65)&&m.road+12<direct
 };
 const clear=(path,edge)=>path.every((p,i)=>edge(...(i?path[i-1]:from),...p));
 // A diagonal destination on the opposite pavement previously skipped this
 // entire marked-crossing guard (and could fall through to an unmarked road).
 // Try both physical axes, but only in the bounded local crossing envelope.
 // A candidate must have dry approach and exit along the two pavements,
 // a continuous surveyed zebra, and the same swept static/dynamic checks.
 if(oblique){
  const choices=[];
  for(const horizontal of [Math.abs(dx)>=Math.abs(dy),Math.abs(dx)<Math.abs(dy)]){
   const side=horizontal?1:0,axis=1-side;
   const low=Math.min(from[side],target[side]),high=Math.max(from[side],target[side]);
   const midpoint=(from[axis]+target[axis])/2;
   // Sample the actual paint bands, group adjacent samples, and test the
   // centre before edges. Never let repeated samples of one band exhaust
   // every candidate before another open crossing is considered.
   let band=[];
   const flush=()=>{
    if(!band.length)return;
    const middle=band[Math.floor(band.length/2)];
    for(const value of new Set([middle,band[0],band.at(-1)])){
     const entry=[...from],exit=[...target];entry[side]=exit[side]=value;
     choices.push({entry,exit,score:Math.abs(value-from[side])+Math.abs(value-target[side])+Math.abs(dx)+Math.abs(dy)});
    }
    band=[];
   };
   const sideOffset=96;
   for(let value=low-sideOffset;value<=high+sideOffset;value+=4){
    const p=horizontal?[midpoint,value]:[value,midpoint];
    if(roadPlace(...p)==='zebra')band.push(value);else flush();
   }flush();
  }
  choices.sort((a,b)=>a.score-b.score);
  let known=false;
  for(const {entry,exit} of choices.slice(0,24)){
   if(roadPlace(...entry)!=null||roadPlace(...exit)!=null)continue;
   const path=[entry,exit,target].filter((p,i,a)=>p[0]!== (i?a[i-1][0]:from[0])||p[1]!== (i?a[i-1][1]:from[1]));
   const m=measure(path);
   // Refuse a path that merely touches stripes while cutting traffic on
   // another leg. Small curb classification margins only (same policy as
   // the ordinary roadside marked-crossing branch).
   if(m.zebra<Math.max(24,direct*.65)||m.road>Math.min(12,m.zebra*.08))continue;
   if(!clear(path,groundPassable))continue;
   known=true;
   if(clear(path,edgePassable))return {path,waiting:false};
  }
  return known?{path:null,waiting:true}:null;
 }
 const horizontal=Math.abs(dx)>=Math.abs(dy),dir=Math.sign(horizontal?dx:dy);
 let proved=false;
 // A two-unit curb-side shift can clear a fixed planter/stone without
 // crossing the kerb. Try only swept, already walkable off-road egress.
 for(const n of [0,2,4,6,8,12]){
  const start=horizontal?[from[0]+dir*n,from[1]]:[from[0],from[1]+dir*n];
  if(n&&(roadPlace(...start)!=null||measure([start]).road>0||
     measure([start]).zebra>0||!groundPassable(...from,...start)))continue;
  const lead=n?[start]:[];
  const ground=roadsideWalkingPath(start,target,{roadPlace,edgePassable:groundPassable});
  const path=ground&&[...lead,...ground];
  if(!marked(path))continue;
  proved=true;
  if(clear(path,edgePassable))return {path,waiting:false};
  // Another currently open marked crossing may exist. It must pass the
  // same strict sweep, not just a cheaper nominal grid path.
  if(n&&!edgePassable(...from,...start))continue;
  const other=roadsideWalkingPath(start,target,{roadPlace,edgePassable});
  const alternate=other&&[...lead,...other];
  if(marked(alternate)&&clear(alternate,edgePassable))return {path:alternate,waiting:false};
  // The ground has already proved a real crossing, but a local actor
  // blocks it. Let the existing retry controller replan after clearance.
  break;
 }
 return proved?{path:null,waiting:true}:null
}

// A saved long-route proof may use a coarse grid through a carriageway.
// Recheck local chunks at the real feet for a swept pavement/zebra detour;
// never change the verified endpoint or an authored crossing waypoint.
export function preferPedestrianPath(from,points,{roadPlace,edgePassable,plan}){
 if(!points?.length)return null;
 const last=points.at(-1);
 const measures=list=>{
  let road=0,distance=0,a=from;
  for(const b of list){
   const d=Math.hypot(b[0]-a[0],b[1]-a[1]),n=Math.max(1,Math.ceil(d/6));
   for(let k=0;k<n;k++)if(roadPlace(a[0]+(b[0]-a[0])*(k+.5)/n,a[1]+(b[1]-a[1])*(k+.5)/n)==='road')road+=d/n;
   distance+=d;a=b
  }
  return {road,distance}
 };
 const before=measures(points);
 if(before.road<24)return null;
 let best=null,bestRoad=before.road,bestScore=before.distance+5*before.road;
 function consider(route){
  if(!route?.length)return;
  const end=route.at(-1);
  const path=end[0]===last[0]&&end[1]===last[1]?route:[...route,last];
  if(!path.every((p,i)=>edgePassable(...(i?path[i-1]:from),...p)))return;
  const result=measures(path),score=result.distance+5*result.road;
  if(result.road+12<bestRoad&&score<bestScore){best=path;bestRoad=result.road;bestScore=score}
 }
 consider(roadsideWalkingPath(from,last,{roadPlace,edgePassable}));
 if(bestRoad>12)consider(markedDetour(from,{x:last[0],y:last[1]},{roadPlace,clear:edgePassable}));
 if(bestRoad>12&&plan)consider(plan(last));
 return best
}

// A nearby door may be on the far side of a large building. The actual
// surveyed frontage box supplies a small, collision-checked candidate set
// instead of letting a synchronous fine grid repeatedly exhaust its frame.
export function buildingDoorDetour(from,to,bounds,{edgePassable,roadPlace}){
 if(!Array.isArray(bounds)||bounds.length!==4||!bounds.every(Number.isFinite))return null;
 const [l,t,w,h]=bounds,r=l+w,b=t+h;
 if(w<=0||h<=0||Math.hypot(to[0]-from[0],to[1]-from[1])>900||edgePassable(...from,...to))return null;
 let best=null,score=Infinity;
 function consider(path){
  let a=from,value=0;
  for(const p of path){
   if(!edgePassable(...a,...p))return;
   const d=Math.hypot(p[0]-a[0],p[1]-a[1]),n=Math.max(1,Math.ceil(d/10));
   value+=d;
   for(let i=0;i<n;i++)if(roadPlace?.(a[0]+(p[0]-a[0])*(i+.5)/n,a[1]+(p[1]-a[1])*(i+.5)/n)==='road')value+=5*d/n;
   a=p
  }
  if(value<score){best=path;score=value}
 }
 for(const pad of [12,30,45]){
  const xs=[l-pad,r+pad],ys=[t-pad,b+pad];
  for(const x of xs)for(const y of [to[1],...ys])consider([[x,from[1]],[x,y],[to[0],y],to]);
  for(const y of ys)for(const x of [to[0],...xs])consider([[from[0],y],[x,y],[x,to[1]],to]);
  if(best)break; // bounded probes; later retries recheck live obstacles
 }
 return best
}

// Narrow local footway repair for a screened ordinary destination. Never
// changes the target, collision hull, existing marked crossing or fares.
// Only a bounded dog-leg around a short fixed prop; no open-road shortcuts.
export function localFootObstacleDetour(from,to,{roadPlace,groundPassable,edgePassable}){
 if(!Array.isArray(from)||!Array.isArray(to)||from.length!==2||to.length!==2||![...from,...to].every(Number.isFinite)||
  typeof roadPlace!=='function'||typeof groundPassable!=='function'||typeof edgePassable!=='function')return null;
 if(groundPassable(...from,...to))return null;
 const dx=to[0]-from[0],dy=to[1]-from[1],span=Math.hypot(dx,dy),horizontal=Math.abs(dx)>=Math.abs(dy);
 const major=horizontal?dx:dy,minor=horizontal?dy:dx,length=Math.abs(major),direction=Math.sign(major);
 if(span<24||span>420||Math.abs(minor)>24||!direction||roadPlace(...from)!=null||roadPlace(...to)!=null)return null;
 const point=(along,off=0)=>horizontal?[from[0]+along*direction,from[1]+off]:[from[0]+off,from[1]+along*direction];
 const lineEnd=point(length);
 // The original frontage itself must be on the same walkable surface,
 // except for a compact physical obstacle. Never use this on a crossing.
 let first=null,last=null,ended=false;
 for(let d=0;d<=length;d+=2){
  const p=point(d);if(roadPlace(...p)!=null)return null;
  if(!groundPassable(...p,...p)){if(ended)return null;first??=d;last=d}
  else if(first!==null)ended=true;
 }
 if(roadPlace(...lineEnd)!=null||!groundPassable(...from,...from)||!groundPassable(...lineEnd,...lineEnd)||
    !groundPassable(...lineEnd,...to)||first===null||!ended||last-first>84)return null;
 const approach=point(Math.max(0,first-2)),leave=point(Math.min(length,last+2));
 // Refuse detours that start inside a wall, or permit an ordinary lane as
 // a new route. The curb excursion is measured and limited to 112 units (under five metres).
 function clean(points){const out=[];let a=from;for(const p of points)if(Math.hypot(p[0]-a[0],p[1]-a[1])>.001){out.push(p);a=p}return out}
 function exposure(path,start=from){
  let road=0,a=start;
  for(const b of path){const d=Math.hypot(b[0]-a[0],b[1]-a[1]),n=Math.max(1,Math.ceil(d/2));
   for(let i=0;i<n;i++){const t=(i+.5)/n,kind=roadPlace(a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t);if(kind==='zebra')return Infinity;if(kind==='road')road+=d/n}
   a=b;
  }
  return road
 }
 const clear=(path,edge,start=from)=>path.every((p,i)=>edge(...(i?path[i-1]:start),...p));
 const a=Math.max(0,first-2),b=Math.min(length,last+2);
 if(!groundPassable(...from,...approach)||!groundPassable(...leave,...lineEnd))return null;
 const sharedClear=edgePassable(...from,...approach)&&edgePassable(...leave,...lineEnd)&&edgePassable(...lineEnd,...to);
 // The common front/back legs stay fixed. Sweep only the short bypass for
 // each candidate instead of repeatedly tracing the entire destination.
 const commonRoad=exposure([lineEnd,to],leave)+exposure([approach]);
 if(commonRoad!==0)return null;
 let best=null,score=Infinity,proved=false;
 for(const reach of [8,12,16,20,24,28,30,32,36,40,48])for(const sign of [-1,1]){
  const off=reach*sign,bypass=[point(a,off),point(b,off),leave];
  if(!clear(bypass,groundPassable,approach))continue;
  const road=exposure(bypass,approach);
  if(road>112)continue;
  proved=true;
  if(!sharedClear||!clear(bypass,edgePassable,approach))continue;
  const path=clean([approach,...bypass,lineEnd,to]);
  const value=road*8+2*reach;
  if(value<score){score=value;best=path}
  if(road===0)return {path,waiting:false};
 }
 return best?{path:best,waiting:false}:proved?{path:null,waiting:true}:null
}

export function findFootPath(start,end,options){
 const search=footSearch(start,end,options);
 return options?.sliceMs>0?search:search.next().value;
}
// A long preview can suspend between expansions without forgetting which
// edges cleared. Synchronous walking keeps its original deadline.
function* footSearch([x,y],[tx,ty],{sliceMs=0,width,maxNodes=Infinity,costAt=null,passable,cell=10,edgePassable=null,deadline=null,lazySweep=false}={}){
  const stride=Math.ceil(width/cell)+2;
  const point=n=>[((n%stride)+stride)%stride*cell,Math.floor(n/stride)*cell];
  let startTurn=null,endTurn=null;
  // Only after the usual snap fails, try a verified turn within the same
  // window. Retain its actual waypoint: a diagonal can cut through a wall.
  function cornerSnap(a,b,from){
    const nearby=[];
    for(let j=Math.round(b/cell)-2;j<=Math.round(b/cell)+2;j++)
      for(let i=Math.round(a/cell)-2;i<=Math.round(a/cell)+2;i++){
        const u=i*cell,v=j*cell;
        if(u<0||u>width||a===u||b===v)continue;
        nearby.push({u,v,id:j*stride+i,d:(a-u)**2+(b-v)**2});
      }
    for(const {u,v,id} of nearby.sort((l,r)=>l.d-r.d)){
      if(deadline!=null&&performance.now()>deadline)return;
      if(!passable(u,v))continue;
      if(from){
        // The normal start snap already tried the horizontal-first turn.
        if(passable(a,v)&&edgePassable(a,b,a,v)&&edgePassable(a,v,u,v)){
          startTurn=[a,v];return id;
        }
      }else{
        for(const turn of [[a,v],[u,b]]){
          if(passable(...turn)&&edgePassable(u,v,...turn)&&edgePassable(...turn,a,b)){
            endTurn=turn;return id;
          }
        }
      }
    }
  }
  function snap(a,b,from=false){
    let best=Infinity,key;
    for(let j=Math.round(b/cell)-2;j<=Math.round(b/cell)+2;j++)
      for(let i=Math.round(a/cell)-2;i<=Math.round(a/cell)+2;i++){
        const d=(a-i*cell)**2+(b-j*cell)**2;
        if(d<best&&passable(i*cell,j*cell)&&
           (!from||!edgePassable||edgePassable(a,b,i*cell,b)&&edgePassable(i*cell,b,i*cell,j*cell))){best=d;key=j*stride+i}
      }
    if(from&&key==null&&edgePassable&&passable(a,b))return cornerSnap(a,b,true);
    // A passable grid point can sit across a pole or a wall corner from
    // the actual door. Retry the same bounded window on the accessible
    // side, keeping the original approach for an occupied destination.
    if(!from&&edgePassable&&key!=null&&best>0&&passable(a,b)&&!edgePassable(...point(key),a,b)){
      const choices=[];
      for(let j=Math.round(b/cell)-2;j<=Math.round(b/cell)+2;j++)
        for(let i=Math.round(a/cell)-2;i<=Math.round(a/cell)+2;i++){
          const id=j*stride+i;
          if(id!==key&&i>=0&&i*cell<=width)choices.push({id,d:(a-i*cell)**2+(b-j*cell)**2});
        }
      for(const {id} of choices.sort((u,v)=>u.d-v.d)){
        if(deadline!=null&&performance.now()>deadline)return undefined;
        const p=point(id);
        if(passable(...p)&&edgePassable(...p,a,b))return id;
      }
      return cornerSnap(a,b,false);
    }
    return key
  }
  const start=snap(x,y,true),end=snap(tx,ty);
  if(start==null||end==null)return [];
  const queue=[[start,0]],prev=new Map([[start,null]]),best=new Map([[start,0]]),closed=new Set();
  // Long terrain checks are expensive. With a static edge predicate,
  // queue candidates first but publish no predecessor until the full edge
  // sweeps clear. Keep alternate parents available if a cheap edge fails.
  const pending=lazySweep&&edgePassable?new Set([start]):null;
  let until=sliceMs>0?performance.now()+sliceMs:Infinity;
  while(queue.length){
    if(sliceMs>0&&performance.now()>=until){
      yield;
      until=performance.now()+sliceMs;
    }
    if((pending??prev).size+closed.size>maxNodes)return [];
    if(deadline!=null&&performance.now()>deadline)return [];
    const [n,cost,,parent]=queue.pop();
    if(pending&&parent!=null){
      if(cost>=(best.get(n)??Infinity)||!edgePassable(...point(parent),...point(n)))continue;
      prev.set(n,parent);best.set(n,cost);
    }
    if(n===end)break;
    if(cost!==best.get(n))continue;
    const [a,b]=point(n);
    for(const d of [stride,-stride,1,-1]){
      const p=n+d;
      if((!costAt&&prev.has(p))||closed.has(p))continue;
      const [i,j]=point(p);
      if(!passable(i,j)){closed.add(p);continue}
      if(!passable((a+i)/2,(b+j)/2)||!pending&&edgePassable&&!edgePassable(a,b,i,j))continue;
      const next=cost+cell+(costAt?costAt(i,j):0);
      if(next>=(best.get(p)??Infinity))continue;
      if(pending)pending.add(p);else{prev.set(p,n);best.set(p,next)}
      const score=next+1.15*(Math.abs(i-tx)+Math.abs(j-ty));
      let l=0,r=queue.length;
      while(l<r){const m=(l+r)>>1;if(queue[m][2]>score)l=m+1;else r=m}
      queue.splice(l,0,[p,next,score,n]);
    }
  }
  if(!prev.has(end))return [];
  const result=[];for(let n=end;n!==null;n=prev.get(n))result.push(point(n));
  result.reverse();
  // Keep the entry and exit turns even when both use the same grid cell.
  // Return the proven elbow if direct access to the first cell is blocked.
  const [u,v]=result[0];
  // A turn can already lie on the first/last grid edge. Don't send the
  // walker backwards to the snap point and then over that same turn again.
  const between=([a,b],[c,d],[e,f])=>
    a===c&&c===e&&(d-b)*(d-f)<=0||b===d&&d===f&&(c-a)*(c-e)<=0;
  if(startTurn){
    if(result.length>1&&between(result[0],startTurn,result[1])&&
       edgePassable(...startTurn,...result[1]))result.shift();
    result.unshift(startTurn);
  }
  else if(edgePassable&&u!==x&&v!==y&&!edgePassable(x,y,u,v))result.unshift([u,y]);
  if(endTurn){
    if(result.length>1&&between(result.at(-2),endTurn,result.at(-1))&&
       edgePassable(...result.at(-2),...endTurn))result.pop();
    result.push(endTurn);
  }
  return result
}

// A touch can be captured while the joystick is still in its dead zone.
// Take over only when the same axes used by movement are actually nonzero.
export const streetMovementInput=(stick,down)=>[
 stick[0]+Number(down.has('ArrowRight')||down.has('KeyD'))-Number(down.has('ArrowLeft')||down.has('KeyA')),
 stick[1]+Number(down.has('ArrowDown')||down.has('KeyS'))-Number(down.has('ArrowUp')||down.has('KeyW'))
];

// Manual input and route following use the same gait and stamina cap.
// Legacy maps retain their original 1.29 path multiplier until cutover.
export function footGait({wantsRun=false,moving=false,outside=true,stride=null,formal=true,seconds=0,alreadyRan=0}={}){
 // The body model keeps its original fitness and injury values; translate
 // its pace into outdoor world units (24 units per metre) only here.
 const outdoorFormal=formal&&outside;
 const walking=(stride?.walk??160)*(outdoorFormal?36/155:1);
 const running=(stride?.speed??325)*(outdoorFormal?outdoorRunScale:1);
 const exerting=wantsRun&&moving&&outside;
 const sprint=exerting&&(!stride||stride.canRun);
 const measured=sprint&&outdoorFormal&&seconds>0&&Number.isFinite(stride?.sprintUnits)
  ?advanceSprint(stride,alreadyRan>0?advanceSprint(stride,stride.reserve,alreadyRan).reserve:stride.reserve,seconds).distance/seconds:null;
 const pace=sprint?measured??Math.max(walking,running):walking;
 return {walking,pace,sprint,exerting,pathPace:formal||sprint?pace:walking*1.29}
}

// Android suspension can discard the queued RAF while retaining its handle.
// Callbacks from an old generation may not clear or advance the new frame.
export function navigationFrameSlot({request,cancel,advance,reset}){
 let handle=null,epoch=0;
 function queue(){
  if(handle!==null)return;
  const issued=epoch;
  handle=request(t=>{if(issued!==epoch)return;handle=null;advance(t)});
 }
 return {queue,resume(){
  epoch++;
  if(handle!==null)cancel(handle);
  handle=null;reset();queue()
 }};
}

// A long diagonal search can place every candidate inside a building.
// Advance along a clear sidewalk before replanning from the new position.
export function frontageWalk([x,y],target,{roadPlace,clear}){
 const dx=target.x-x,dy=target.y-y,prior=Math.hypot(dx,dy);
 if(!Number.isFinite(prior)||prior<=320||roadPlace(x,y)!=null)return null;
 function pavement(a,b){
  if(!clear(...a,...b))return false;
  const count=Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/2);
  for(let n=1;n<=count;n++){
   if(roadPlace(a[0]+(b[0]-a[0])*n/count,a[1]+(b[1]-a[1])*n/count)!=null)return false;
  }
  return true;
 }
 const horizontalFirst=Math.abs(dx)>=Math.abs(dy);
 for(const horizontal of [horizontalFirst,!horizontalFirst]){
  const sign=Math.sign(horizontal?dx:dy);
  if(!sign)continue;
  for(const offset of [0,10,-10,16,-16,24,-24]){
   const corner=horizontal?[x,y+offset]:[x+offset,y];
   if(offset&&!pavement([x,y],corner))continue;
   for(const span of [128,80]){
    const end=horizontal?[x+sign*span,corner[1]]:[corner[0],y+sign*span];
    if(prior-Math.hypot(target.x-end[0],target.y-end[1])>=16&&pavement(corner,end))
     return offset?[corner,end]:[end];
   }
  }
 }
 return null
}

// A stopped vehicle may block every forward approach. Walk sideways on
// the same pavement to a marked crossing before resuming the main route.
export function markedDetour([x,y],target,{roadPlace,clear}){
 const dx=target.x-x,dy=target.y-y,d=Math.hypot(dx,dy);
 if(!Number.isFinite(d)||d<=320||roadPlace(x,y)!=null)return null;
 const vertical=Math.abs(dy)>=Math.abs(dx),sign=Math.sign(vertical?dy:dx);
 const at=(side,forward)=>vertical?[x+side,y+sign*forward]:[x+sign*forward,y+side];
 let entry=0;
 for(let n=2;n<=80;n+=2){
  if(roadPlace(...at(0,n))!=null){entry=n;break}
 }
 if(!entry)return null;
 const prefer=Math.sign(vertical?dx:dy)||1;
 const sides=[prefer,-prefer];
 for(let offset=0;offset<=480&&sides.length;offset+=8){
  for(const side of [...sides]){
   const shift=side*offset,corner=at(shift,0);
   if(offset){
    const prev=at(shift-side*8,0);
    if([2,4,6,8].some(n=>roadPlace(...at(shift-side*8+side*n,0))!=null)||!clear(...prev,...corner)){
     sides.splice(sides.indexOf(side),1);continue
    }
   }
   // The painted stripe ends a few units inside each curb.
   if(roadPlace(...at(shift,entry+6))!=='zebra')continue;
   let stripe=0,rim=0;
   for(let n=entry;n<=entry+384;n+=2){
    const end=at(shift,n),surface=roadPlace(...end);
    if(surface==='zebra'){if(rim)break;stripe+=2;continue}
    if(n<entry+6)continue;
    if(stripe<24)break;
    if(surface==='road'&&(rim+=2)<=6)continue;
    if(surface!=null)break;
    const finish=at(shift,n+2);
    if(roadPlace(...finish)==null&&d-Math.hypot(finish[0]-target.x,finish[1]-target.y)>=16&&
       clear(...corner,...finish))return offset?[corner,finish]:[finish];
    break
   }
  }
 }
 return null
}

// A bounded, resumable local escape search. It does not move actors and never
// infers traversability from a painted road. Each actual edge is collision-swept
// by the caller; the result ends on verified dry non-carriageway ground and
// makes strictly positive progress even if the first steps go sideways/back.
export function* progressFootEscape(from,target,{passable,edgePassable,roadPlace,walkCost,metroApproach=false,cell=16,radius=960,maxNodes=2600,sliceMs=5,now=()=>performance.now()}={}){
 if(!Array.isArray(from)||from.length!==2||![...from,target?.x,target?.y].every(Number.isFinite)||typeof passable!=='function'||typeof edgePassable!=='function'||typeof roadPlace!=='function'||typeof walkCost!=='function')return null;
 const [x,y]=from,d0=Math.hypot(target.x-x,target.y-y);if(d0<=(metroApproach?24:320)||!passable(x,y))return null;
 // The last approach may be shorter than the usual 96-unit objective.
 // Leave the exact gate to the regular final sweep, with no radius change.
 const gain=(a,b)=>d0-Math.hypot(target.x-a,target.y-b),desired=Math.min(220,d0-8,Math.max(96,d0-80));
 // Local lattice relative to the actual starting point; no snap/identity
 // collision at nationwide coordinates. Keep only cardinal checked edges.
 const key=(i,j)=>(i+1024)*2049+(j+1024),coords=(i,j)=>[x+i*cell,y+j*cell];
 const queue=[],seen=new Map(),closed=new Set(),pointCache=new Map();
 function push(q){queue.push(q);let i=queue.length-1;while(i){let p=(i-1)>>1;if(queue[p].score<=q.score)break;queue[i]=queue[p];i=p}queue[i]=q}
 function pop(){let a=queue[0],q=queue.pop();if(queue.length){let i=0;while(i*2+1<queue.length){let p=i*2+1;if(p+1<queue.length&&queue[p+1].score<queue[p].score)p++;if(queue[p].score>=q.score)break;queue[i]=queue[p];i=p}queue[i]=q}return a}
 const ok=(i,j)=>{const k=key(i,j);if(!pointCache.has(k))pointCache.set(k,passable(...coords(i,j)));return pointCache.get(k)};
 const score=(cost,g)=>cost+1.6*Math.max(0,desired-g);
 const source={i:0,j:0,k:key(0,0),cost:0,score:score(0,0),prior:null};seen.set(source.k,source);push(source);
 let best=null,bestValue=-Infinity,expanded=0,until=now()+sliceMs;
 function finish(node){if(!node)return null;const raw=[];for(let q=node;q?.prior;q=q.prior)raw.push(coords(q.i,q.j));raw.reverse();const result=[];
  for(const p of raw){const b=result.at(-1),a=result.at(-2)??from;if(b&&(a[0]===b[0]&&b[0]===p[0]||a[1]===b[1]&&b[1]===p[1]))result[result.length-1]=p;else result.push(p)}
  return result.length?result:null;
 }
 while(queue.length&&expanded<maxNodes){
  if(now()>=until){yield {expanded,frontier:queue.length};until=now()+sliceMs}
  const q=pop();if(closed.has(q.k)||seen.get(q.k)!==q)continue;closed.add(q.k);expanded++;
  const a=coords(q.i,q.j),g=gain(...a);
  if(q.prior&&roadPlace(...a)==null&&g>=16){
   const value=g*2-q.cost*.45;if(value>bestValue){bestValue=value;best=q}
   if(g>=desired)return finish(q)
  }
  for(const [di,dj] of [[0,-1],[-1,0],[1,0],[0,1]]){
   const i=q.i+di,j=q.j+dj,k=key(i,j);if(Math.hypot(i*cell,j*cell)>radius||closed.has(k)||!ok(i,j))continue;
   const b=coords(i,j),mid=[(a[0]+b[0])/2,(a[1]+b[1])/2];
   if(!edgePassable(...a,...b))continue;
   // A marked zebra is inexpensive; ordinary vehicle lanes are penalized.
   const penalty=Math.max(walkCost(...mid),walkCost(...b)),cost=q.cost+cell*(1+5*penalty);
   if(cost>=(seen.get(k)?.cost??Infinity))continue;
   const node={i,j,k,cost,score:score(cost,gain(...b)),prior:q};seen.set(k,node);push(node)
  }
 }
 return finish(best)
}

// The journey controller advances one bounded slice per existing movement
// tick, never on a new timer. Cancel/position/scene/target change invalidates
// all pending data. A completed path is returned only to the original owner.
export function createProgressFootQueue(){
 let job=null;
 const matches=c=>!!job&&c&&job.owner===c.owner&&job.scene===c.scene&&job.from[0]===c.from[0]&&job.from[1]===c.from[1]&&job.target.x===c.target.x&&job.target.y===c.target.y;
 const get=c=>matches(c)?job:(job=null);
 return {
  request(c,options){if(!c?.owner||!c.scene||get(c))return false;job={owner:c.owner,scene:c.scene,from:[...c.from],target:{x:c.target.x,y:c.target.y},generator:progressFootEscape(c.from,c.target,options),done:false,path:null};return true},
  pending(c){const j=get(c);return !!j&&!j.done},
  advance(c){const j=get(c);if(!j||j.done)return true;const r=j.generator.next();if(!r.done)return false;j.done=true;j.path=r.value;return true},
  // Completed search output is single-use, even when it failed or the
  // caller's fresh collision sweep rejects it. Drop that spent job so a
  // later ordinary bounded retry at the same feet may search current
  // ground again after pedestrians/vehicles clear. No new timer.
  take(c){const j=get(c);if(!j)return null;if(!j.done)return {pending:true};const path=j.path;job=null;return {pending:false,failed:!path,path}},
  reset(){job=null}
 }
}
