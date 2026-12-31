import {instruction,overLine} from './city2d-junction.js';
import {compiledPhysicalBusAt} from './city2d-physical-bus.js';
import {roadVehicleContact,roadVehicleFootprint,stationaryRoadOverlap} from './city2d-traffic.js';

// One surveyed surface junction, not a timetable rewrite. The passage
// cursor is the existing compiled-route phase; world/motion clocks are
// read separately. Neither client visibility nor a nominal arrival is proof.
const bounds=(node,pad=0)=>({x:node.x,y:node.y,c:1,s:0,level:'surface',
 halfLength:node.bars[0]+pad,halfWidth:node.bars[1]+pad});
const support=(b,axis)=>axis?Math.abs(b.s)*b.halfLength+Math.abs(b.c)*b.halfWidth:
 Math.abs(b.c)*b.halfLength+Math.abs(b.s)*b.halfWidth;
const axisCoord=(b,axis)=>axis?b.y:b.x;
const nose=(b,p)=>p.direction*(axisCoord(b,p.axis)-p.bar)+support(b,p.axis);
const goodId=s=>typeof s==='string'&&s.length>0&&s.length<=128;
const int=n=>Number.isSafeInteger(n)&&n>=0;
const bodyValid=b=>b&&[b.x,b.y,b.c,b.s,b.halfWidth,b.halfLength].every(Number.isFinite)&&
 b.halfWidth>0&&b.halfLength>0&&Math.abs(Math.hypot(b.c,b.s)-1)<.001&&['surface','underpass'].includes(b.level);

const sameBody=(a,b)=>bodyValid(a)&&bodyValid(b)&&a.level===b.level&&
 a.halfLength===b.halfLength&&a.halfWidth===b.halfWidth;

function threshold(lo,hi,condition){
 if(!(lo<hi)||condition(lo)||!condition(hi))return null;
 for(let i=0;i<24;i++){
  const mid=(lo+hi)/2;
  if(condition(mid))hi=mid;else lo=mid;
 }
 return {before:lo,after:hi}
}
function findTransition(start,end,condition,step=16){
 let low=start;
 if(condition(low))return null;
 for(let t=start+step;low<end;t+=step){
  const high=Math.min(end,t);
  if(condition(high))return threshold(low,high,condition);
  low=high
 }
 return null
}
function junctionKey(node){
 if(!goodId(node?.key)||node.signal!==true||![node.x,node.y].every(Number.isFinite)||
    !Array.isArray(node.bars)||node.bars.length!==2||![...node.bars].every(n=>Number.isFinite(n)&&n>0))return null;
 const widths=[node.widths?.[0]??72,node.widths?.[1]??72],median=node.median??0;
 if(!widths.every(w=>Number.isFinite(w)&&w>0)||!Number.isFinite(median)||median<0)return null;
 return JSON.stringify([node.key,node.x,node.y,...node.bars,...widths,median])
}
export function surveyScheduledBusJunction(route,node){
 const junction=junctionKey(node);
 if(!junction||!goodId(route?.key)||!Number.isFinite(route.cycleMs)||route.cycleMs<=0||
    !Array.isArray(route.stations)||route.stations.length!==2||!Array.isArray(route.legs)||route.legs.length!==2||
    ![...route.legs].every(s=>Number.isFinite(s?.travel)&&s.travel>0&&Array.isArray(s.poses)&&s.poses.length>=2))return [];
 const [first,second]=route.legs;
 const dwell=(route.cycleMs-first.travel-second.travel)/2;
 if(!(dwell>0&&Number.isFinite(dwell)))return [];
 const box=bounds(node,2),passages=[];
 const body=t=>{
  const vehicle=compiledPhysicalBusAt(t,route),p=roadVehicleFootprint(vehicle);
  return p&&{...p,level:'surface'};
 };
 for(const [leg,segment] of route.legs.entries()){
  const phaseStart=leg?2*dwell+first.travel:dwell;
  const phaseEnd=Math.min(phaseStart+segment.travel,route.cycleMs-.001);
  for(let i=1;i<segment.poses.length;i++){
   const [a,b]=[segment.poses[i-1],segment.poses[i]];
   const mark=overLine(node,{...a,at:phaseStart+a.travel},{...b,at:phaseStart+b.travel});
   if(!mark)continue;
   const p={route:route.key,node:node.key,junction,leg,axis:mark.axis,direction:mark.dir<2?1:-1};
   p.bar=axisCoord(node,p.axis)-p.direction*node.bars[p.axis];
   // Center crosses for discovery only. Hold the leading edge three map units
   // behind the painted line, and wait for the entire tail to exit the box.
   const start=Math.max(phaseStart,mark.at-4600),end=Math.min(phaseEnd,mark.at+6300);
   const stop=findTransition(start,mark.at,t=>nose(body(t),p)>=-3);
   const ingress=stop&&findTransition(stop.before,mark.at,t=>nose(body(t),p)>=0);
   const tail=ingress&&stationaryRoadOverlap(box,body(ingress.after))&&
    findTransition(ingress.after,end,t=>!stationaryRoadOverlap(box,body(t)));
   if(!tail)continue;
   // Include actual route interpolation joints to cover curves, not just
   // the apparent straight chord between two sampled poses.
   const knots=Object.freeze(segment.poses.map(q=>phaseStart+q.travel).filter(t=>t>stop.before&&t<tail.after));
   const samples=(a,b)=>[a,...knots.filter(t=>t>a&&t<b),b].map(body);
   passages.push(Object.freeze({...p,id:JSON.stringify([route.key,node.key,leg,i]),hold:stop.before,
    ingress:ingress.after,clear:tail.after,body,samples,
    protectedPoses:Object.freeze(samples(stop.before,tail.after).map(Object.freeze))}));
  }
 }
 return passages;
}

const coverageKeys=['entrance','exit','players','pedestrians','ordinaryVehicles','scheduledVehicles'];
const out=(state,events=[])=>({state,events});
export function initialScheduledJunctionState(){
 return {epoch:null,revision:null,geometryRevision:null,junction:null,sequence:-1,lastMotion:-1,lastWorld:-1,owner:null,waiting:[]};
}
const validCrossing=(p,junction)=>typeof p?.id==='string'&&p.id.length>0&&goodId(p.route)&&p.junction===junction&&[0,1].includes(p.axis)&&[-1,1].includes(p.direction)&&
 [p.hold,p.ingress,p.clear].every(Number.isFinite)&&p.hold<p.ingress&&p.ingress<p.clear&&
 typeof p.body==='function'&&typeof p.samples==='function'&&Array.isArray(p.protectedPoses)&&p.protectedPoses.length>=2;
const phaseLights=(node,point,orders,events)=>instruction(node,point.worldMs,orders,events,point.motionMs).lights;

// Missing observations must be resupplied, not silently bridged. A hold
// or a reservation belongs to the same surveyed junction and both clocks.
function completeFrame(frame,clock,state,junction){
 if(state.epoch===null){
  if(state.sequence!==-1||state.owner!==null||state.waiting.length||state.junction!==null)return false;
 }else if(state.junction!==junction||!int(state.sequence)||frame?.sequence!==state.sequence+1||
    frame.from?.motionMs!==state.lastMotion||frame.from?.worldMs!==state.lastWorld)return false;
 if(!goodId(clock?.epoch)||!goodId(clock?.revision)||!goodId(clock?.geometryRevision)||clock.paused!==false||
    (state.epoch!==null&&(state.epoch!==clock.epoch||state.revision!==clock.revision||state.geometryRevision!==clock.geometryRevision))||
    clock.epoch!==frame?.epoch||clock.revision!==frame.revision||clock.geometryRevision!==frame.geometryRevision||
    clock.motionMs!==frame.to?.motionMs||
    clock.worldMs!==frame.to?.worldMs||!int(frame.sequence)||frame.sequence<=state.sequence||
    ![frame.from?.motionMs,frame.to?.motionMs,frame.from?.worldMs,frame.to?.worldMs].every(int)||
    frame.from.motionMs<state.lastMotion||frame.to.motionMs<=frame.from.motionMs||
    frame.to.motionMs-frame.from.motionMs>100||frame.to.worldMs<frame.from.worldMs||
    coverageKeys.some(k=>frame.coverage?.[k]!==true)||!Array.isArray(frame.occupants)||frame.occupants.length>128)return false;
 const ids=new Set();
 return Array.from(frame.occupants).every(q=>{
  if(!goodId(q?.id)||ids.has(q.id)||!sameBody(q.from,q.to))return false;
  ids.add(q.id);return true;
 });
}
// Caller must supply a private, server-level complete occupancy frame and
// persist this pure transition atomically with the vehicle movement. There
// is intentionally no route, storage or client-sourced authority in here.
export function stepScheduledJunction({node,passages,state,requests=[],frame,clock,orders=[],events=[]}={}){
 const junction=junctionKey(node);
 if(!junction||!Array.isArray(state?.waiting)||state.waiting.length>128||
    !Array.from(state.waiting).every(q=>goodId(q?.vehicle)&&typeof q.passage==='string'&&q.passage.length>0)||
    !completeFrame(frame,clock,state,junction)||!Array.isArray(passages)||
    !Array.isArray(orders)||!Array.isArray(events)||
    !Array.isArray(requests)||requests.length>128)return out(state);
 const byId=new Map();
 for(const p of passages){
  if(!validCrossing(p,junction)||byId.has(p.id))return out(state);
  byId.set(p.id,p)
 }
 if(state.owner){
  const {vehicle,passage,phase}=state.owner,p=byId.get(passage);
  if(!p||!Number.isFinite(phase)||phase<p.ingress||phase>=p.clear||
     !matchesPose(frame.occupants,vehicle,p,phase))return out(state);
 }
 const dt=frame.to.motionMs-frame.from.motionMs,zone=bounds(node);
 const waiting=state.waiting.filter(q=>{
  const p=byId.get(q.passage);
  return p&&matchesPose(frame.occupants,q.vehicle,p,p.hold);
 });
 const arrivals=new Set(waiting.map(q=>q.vehicle));
 if(state.owner)arrivals.add(state.owner.vehicle);
 const fresh=requests.filter(q=>goodId(q?.vehicle)&&byId.has(q.passage)).sort(
  (a,b)=>a.vehicle<b.vehicle?-1:a.vehicle>b.vehicle?1:a.passage.localeCompare(b.passage));
 for(const q of fresh){
  // Scope from the actual authoritative pose, not a claimed coordinates pair
  // or a request from a viewer. The vehicle must be stopped outside the line.
  const p=byId.get(q.passage);
  if(arrivals.has(q.vehicle)||q.phase!==p.hold||!matchesPose(frame.occupants,q.vehicle,p,p.hold))continue;
  waiting.push({vehicle:q.vehicle,passage:q.passage});
  arrivals.add(q.vehicle)
 }
 const next={...state,waiting,epoch:clock.epoch,revision:clock.revision,geometryRevision:clock.geometryRevision,
  junction,sequence:frame.sequence,lastMotion:clock.motionMs,lastWorld:clock.worldMs};
 const owner=state.owner;
 const intersects=(p,from,to,except)=>conflicts(p.samples(from,to),frame.occupants,except);
 const outsideSlot=(q,except)=>q.id===except||!mayMeet(zone,zone,q.from,q.to);
 if(owner){
  const p=byId.get(owner.passage);
  const phase=Math.min(p.clear,owner.phase+dt);
  if(intersects(p,owner.phase,phase,owner.vehicle))return out(next);
  if(phase===p.clear){
   next.owner=null;
   return out(next,[{kind:'clear',vehicle:owner.vehicle,passage:p.id,phase}])
  }
  next.owner={...owner,phase};
  return out(next,[{kind:'advance',vehicle:owner.vehicle,passage:p.id,phase}]);
 }
 // First complete, green, empty approach wins. A red approach does not
 // block a legal green approach. Reserve the whole junction (all axes)
 // until a later fresh tick physically clears its tail.
 // Endpoint lamps cannot see a complete temporary override inside this
 // tick. Hold new admissions at order boundaries, never strand the owner.
 const changesDuringTick=t=>t>frame.from.worldMs&&t<=frame.to.worldMs;
 if(Array.from(orders).some(o=>!o||o.key===node.key&&
    (!Number.isFinite(o.at)||!Number.isFinite(o.until)||o.until<=o.at||
     changesDuringTick(o.at)||changesDuringTick(o.until))))return out(next);
 for(const [index,q] of waiting.entries()){
  const p=byId.get(q.passage);
  if(dt<p.ingress-p.hold||!matchesPose(frame.occupants,q.vehicle,p,p.hold)||
     phaseLights(node,frame.from,orders,events)[p.axis]!==2||phaseLights(node,frame.to,orders,events)[p.axis]!==2||
     !frame.occupants.every(o=>outsideSlot(o,q.vehicle))||
     conflicts(p.protectedPoses,frame.occupants,q.vehicle))continue;
  next.waiting=waiting.filter((_,i)=>i!==index);
  next.owner={...q,phase:p.ingress};
  return out(next,[{kind:'enter',vehicle:q.vehicle,passage:p.id,phase:p.ingress}]);
 }
 return out(next);
}
// Body broad phase with conservative yaw padding; then translational
// overlap at relative velocity. Also test swept footprints across different
// times: the reserved bus and another actor need not arrive simultaneously.
function stableHull(a,b){
 const turn=Math.abs(Math.atan2(a.c*b.s-a.s*b.c,a.c*b.c+a.s*b.s));
 const pad=Math.hypot(a.halfLength,a.halfWidth)*Math.min(2,turn);
 return {...a,halfLength:a.halfLength+pad,halfWidth:a.halfWidth+pad}
}
function mayMeet(a0,a1,b0,b1){
 if(a0.level!==b0.level)return false;
 const a=stableHull(a0,a1),b=stableHull(b0,b1);
 const target={...a,x:a1.x-(b1.x-b0.x),y:a1.y-(b1.y-b0.y)};
 return stationaryRoadOverlap(a,b)||stationaryRoadOverlap(target,b)||
  !!roadVehicleContact([b],a,target);
}
function sweptBounds(a0,a1){
 const q=stableHull(a0,a1),dx=Math.abs(a0.x-a1.x)/2,dy=Math.abs(a0.y-a1.y)/2;
 return {x:(a0.x+a1.x)/2,y:(a0.y+a1.y)/2,c:1,s:0,level:a0.level,
  halfLength:support(q,0)+dx,halfWidth:support(q,1)+dy}
}
function conflicts(poses,occupants,except){
 const others=occupants.filter(q=>q.id!==except&&q.to.level==='surface');
 for(let i=1;i<poses.length;i++){
  const envelope=sweptBounds(poses[i-1],poses[i]);
  if(others.some(q=>mayMeet(envelope,envelope,q.from,q.to)))return true;
 }
 return false
}
function matchesPose(occupants,id,passage,phase){
 const q=occupants.find(o=>o.id===id),expected=passage.body(phase);
 return !!q&&!!expected&&q.route===passage.route&&q.routePhase===phase&&[q.from,q.to].every(actual=>actual.level===expected.level&&
  Math.hypot(actual.x-expected.x,actual.y-expected.y)<=.02&&
  Math.hypot(actual.c-expected.c,actual.s-expected.s)<=.0001&&
  actual.halfLength===expected.halfLength&&actual.halfWidth===expected.halfWidth)
}

// Call on other actor moves/spawns by the same authority, before committing
// any motion in this area. This is additional to ordinary signal and
// collision rules: true means keep this proposal out of the owned slot.
export function scheduledJunctionBlocksOtherMotion({node,passages,state,from,to}={}){
 if(!state?.owner)return false;
 if(!sameBody(from,to))return true;
 if(to.level==='underpass')return false;
 const junction=junctionKey(node);
 if(!junction||state.junction!==junction||!Array.isArray(passages))return true;
 const matches=passages.filter(p=>p?.id===state.owner.passage);
 const [p]=matches;
 if(matches.length!==1||!validCrossing(p,junction))return true;
 const zone=bounds(node);
 return mayMeet(zone,zone,from,to)||conflicts(p.protectedPoses,[{from,to}],null);
}
