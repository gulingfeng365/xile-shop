// Existing scene motion and workplace geometry only. In this isolated
// episode there are no outside vehicles. Movement consumes elapsed dual-
// clock time. A client cannot supply a position, room, route, speed or clock.
import {seat} from '../../site/city2d-lesson.js';
import {address} from '../../site/city2d-jobs.js';
import {width,originY} from '../../site/city2d-region.js';
import {civicWorksite} from './world63-occupation-duty-scene.mjs';
import {pilotScenePath,pilotSceneAdvance,stepMs} from './world63-occupation-pilot-scene.mjs';
import {requireHousehold as check,journeyBinding} from './world63-household-demand-family.mjs';
import {natural} from './world63-household-demand-plan.mjs';

const exit=[420,490],desk=[420,250],counter=[420,290];
// Same stair and landing as enterFloor and the academic pilot.
const stairs=[630,450],classEntrance=[161,490];
const same=(p,q)=>p?.length===2&&q?.length===2&&p.every((x,i)=>Number.isFinite(x)&&x===q[i]);
const moving=phase=>['commuting','shopping','to-counter','returning'].includes(phase);
const finished=phase=>['home','consumed'].includes(phase);
const binding=({epoch,h,me})=>journeyBinding(epoch,h,me.member);
function assignment(map,s,f,school){
 const city=f.h.city,i=school?f.me.member.school.schoolId:f.me.p.firm;
 const unit=s.firms[i],sector=unit?.sector;
 check(natural(sector,0,11)&&unit.city===city&&unit.open&&!unit.sealed&&i===city*12+sector&&
   (!school||sector===5),'unverified-destination');
 const a=address(city,sector),place=civicWorksite(map,{city,sector,plotId:a.id,floor:1});
 const door=map.at(a.i*width,originY(a.j)).stops?.[a.id]?.slice(0,2);
 check(place&&door,'unmapped-destination');
 if(school){
  const classroom=civicWorksite(map,{city,sector,plotId:a.id,floor:2});
  check(classroom,'unmapped-classroom');
  return {id:a.id,door,room:classroom.room,lobby:place.room};
 }
 return {room:place.room,id:a.id,door};
}
function target(map,s,f,reason){
 if(reason==='medical'){
  check(f.clinic,'unverified-clinic');return f.clinic;
 }
 if(reason==='shopping'){
  check(f.chosen,'nothing-affordable-in-stock');return f.chosen;
 }
 return assignment(map,s,f,reason==='school');
}
// Some actual storefronts have a 6-unit walkable strip: a 12-unit street
// grid cannot always snap directly to the final feet. Use a surveyed turn
// beside that facade. Both parts use the same original collision sweeps,
// city boundaries and crossing checks. The turn never counts as a doorway.
function streetRoute(map,city,from,to){
 const a=from.point??from.door,b=to.point??to.door;
 const path=(p,q)=>pilotScenePath(map,'street',city,p,q);
 const direct=path(a,b);
 if(direct)return direct;
 const store=from.point?from:to;
 if(!store.point)return null;
 const tile=map.at(...store.point),lot=tile?.lots?.find(l=>l.plotId===store.id);
 if(!lot||!['N','S','W','E'].includes(lot.facing))return null;
 const axis=['N','S'].includes(lot.facing)?0:1;
 const offset=(axis===0?lot.w:lot.footprint)/2+18;
 if(!Number.isFinite(offset)||offset<=18||offset>420)return null;
 const other=from.point?b:a,sign=other[axis]<store.point[axis]?-1:1;
 for(const side of [sign,-sign]){
  const corner=store.point.slice();corner[axis]+=side*offset;
  if(map.at(...corner)!==tile)continue;
  const edge=from.point?path(a,corner):path(corner,b);
  if(!edge||Math.abs(edge.distance-offset)>1e-6)continue;
  const road=from.point?path(corner,b):path(a,corner);
  if(!road||road.distance+edge.distance>12000||road.pts.length+edge.pts.length>769)continue;
  const [u,v]=from.point?[edge,road]:[road,edge];
  return {room:'street',pts:u.pts.concat(v.pts.slice(1)),len:u.len.concat(v.len.slice(1).map(x=>x+u.distance)),
   distance:u.distance+v.distance};
 }
 return null;
}
function route(map,city,from,at,to,end){
 const path=(room,a,b)=>pilotScenePath(map,room,city,a,b);
 // A school commuter only arrives at the actual seat. Grades, attendance,
 // lessons and qualifications stay with the education owner.
 const outbound=from.lobby?[path(from.room,at,classEntrance),path(from.lobby,exit,exit)]:
  [path(from.room,at,exit)];
 const inbound=to.lobby?[path(to.lobby,exit,stairs),path(to.room,classEntrance,seat)]:
  [path(to.room,exit,end)];
 return [...outbound,streetRoute(map,city,from,to),...inbound];
}
function begin(t,phase,city,segments,clock){
 // On returning downstairs the real lobby landing is also its exit.
 check(segments.every((x,i)=>x&&(x.distance>0||phase==='returning'&&t.reason==='school'&&
  i===1&&x.room===t.destination+':1'&&x.distance===0&&same(x.pts[0],exit))),'no-safe-route');
 const {room,pts}=segments[0],m=t.motion;
 check(!m||m.room===room&&same(m.position,pts[0]),'discontinuous-position');
 t.phase=phase;t.worldMs=clock.worldMs;t.motionMs=clock.motionMs;t.revision=clock.revision;
 t.motion={city,room,position:pts[0],segments,seq:m?.seq??0,segment:0,cursor:0,walked:m?.walked??0,
  waitMs:m?.waitMs??0,phase:'interior',visitedRooms:m?.visitedRooms??[room],crossedDoors:m?.crossedDoors??0};
}
const priceOf=o=>({price:o.price,revision:o.priceRevision??null});
export function currentJourney(s,f,clock){
 const t=s.householdTrips?.[f.me.member.actor];
 if(!t)return null;
 check(t.binding===binding(f)&&t.localId===f.me.member.localId&&t.motion?.city===f.h.city&&
  natural(t.worldMs,0,clock.worldMs)&&natural(t.motionMs,0,clock.motionMs)&&natural(t.revision,0,clock.revision)&&
  same(t.motion.position,t.motion.position),'stale-journey');
 if(!finished(t.phase)&&t.reason==='shopping'){
  const actual=f.offers.find(o=>o.id===t.destination);
  check(actual&&same(t.door,actual.door)&&same(t.point,actual.point??actual.door),'destination-changed');
 }
 return t;
}
function depart(map,s,f,clock,last){
 const {h,me,home}=f,{role}=me;
 check(!last||finished(last.phase)&&!last.pendingMeal&&last.day<f.today&&last.mealDay!==f.today&&
   last.motion.room===home.room&&same(last.motion.position,me.point),'already-travelling-or-finished');
 check(!me.p.work&&!me.p.incident&&!me.p.suspended&&role.activity!=='rest','not-available');
 const reason=['go-to-work','work'].includes(role.activity)?'work':
  ['go-to-school','class'].includes(role.activity)?'school':f.careApproved?'medical':'shopping';
 const to=target(map,s,f,reason),destination=['shopping','medical'].includes(reason)?counter:desk;
 const others=Object.values(s.householdTrips??{}).filter(t=>t!==last);
 check(others.length<16&&!others.some(q=>q.localId===me.member.localId||
  q.motion.room===home.room&&Math.hypot(q.motion.position[0]-me.point[0],q.motion.position[1]-me.point[1])<16.5),'occupied-start');
 const t={binding:binding(f),localId:me.member.localId,reason,day:f.today,destination:to.id,room:to.room,
  door:to.door,point:to.point??to.door,homeDoor:home.door,origin:me.point,mealDay:last?.mealDay??null};
 if(reason==='shopping')t.quote=priceOf(to);
 if(reason==='medical'){t.quote=priceOf(to);t.ticket=to.ticket}
 begin(t,reason==='shopping'?'shopping':'commuting',h.city,route(map,h.city,home,me.point,to,destination),clock);
 (s.householdTrips??={})[me.member.actor]=t;
 return t;
}
function walk(map,s,t,clock,version){
 check(moving(t.phase),'not-walking');
 const dt=clock.motionMs-t.motionMs;
 check(dt>=stepMs&&clock.revision===t.revision&&clock.worldMs-t.worldMs===dt*clock.rate,'motion-clock-gap');
 const others=Object.values(s.householdTrips).filter(q=>q!==t).map(q=>q.motion);
 const steps=Math.min(16,Math.floor(dt/stepMs));
 for(let i=0;i<steps;i++){
  t.motion=pilotSceneAdvance(map,t.motion,others,t);
  t.worldMs+=stepMs*clock.rate;t.motionMs+=stepMs;
  if(t.motion.phase==='arrived'){
   const stage=t.phase;
   t.phase=stage==='returning'?'home':stage==='commuting'?'at-'+t.reason:'at-counter';
   if(t.phase==='at-work'){t.arrivedVersion=version+1;t.arrivedAt=t.worldMs}
   // The actual return path is surveyed afresh. No old route is a permit.
   delete t.motion.segments;
   break;
  }
 }
}
export function atApprovedCounter(t,f){
 check(t?.phase==='at-counter'&&same(t.motion.position,counter)&&t.motion.room===t.room,'not-at-counter');
 const offer=f.offers.find(o=>o.id===t.destination);
 check(offer&&same(offer.door,t.door)&&same(offer.point??offer.door,t.point)&&offer.room===t.room,'destination-changed');
 check(offer.open&&offer.stock>0,'sold-out-or-closed');
 check(JSON.stringify(priceOf(offer))===JSON.stringify(t.quote),'quote-changed');
 check(f.chosen===offer&&!f.me.p.work,'spending-not-approved');
 return offer;
}
export function atApprovedClinic(t,f){
 const o=f.clinic;
 check(t?.phase==='at-medical'&&o&&t.destination===o.id&&same(t.door,o.door)&&t.motion.room===o.room&&
  same(t.motion.position,counter)&&t.ticket===o.ticket,'not-at-approved-clinic');
 check(o.open&&o.status==='ready'&&o.stock>0,'clinic-unavailable');
 check(f.careApproved&&t.quote?.price===o.price&&!f.me.p.work,'spending-not-approved');
 return o;
}
export function atApprovedHome(t,f){
 return t?.phase==='home'&&t.motion.room===f.home.room&&same(t.motion.position,f.me.point);
}
export function moveHousehold({map,s,f,clock,version},operation){
 const t=currentJourney(s,f,clock);
 if(operation==='depart')return depart(map,s,f,clock,t);
 check(t&&same(t.homeDoor,f.home.door)&&same(t.origin,f.me.point)&&!f.me.p.work,'journey-unavailable');
 if(operation==='walk'){
  const current=t.reason==='shopping'?f.offers.find(o=>o.id===t.destination):target(map,s,f,t.reason);
  check(current&&same(current.door,t.door)&&same(current.point??current.door,t.point),'destination-changed');
  walk(map,s,t,clock,version);
 }
 else if(operation==='counter'){
  check(t.phase==='at-work'&&same(t.motion.position,desk)&&t.motion.room===t.room&&
   f.me.role.activity!=='work'&&f.me.account.wages.some(w=>w.version>t.arrivedVersion&&
    w.at>=t.arrivedAt&&w.firm===f.me.p.firm&&w.role===f.me.p.role&&w.full),'confirmed-shift-needed');
  check(f.chosen?.id===t.destination&&same(t.door,f.chosen.door),'no-approved-food-at-work');
  t.quote=priceOf(f.chosen);
  begin(t,'to-counter',f.h.city,[pilotScenePath(map,t.room,f.h.city,desk,counter)],clock);
 }else if(operation==='review'){
  check(t.phase==='at-counter'&&f.chosen?.id===t.destination&&same(t.door,f.chosen.door),'no-approved-food');
  t.quote=priceOf(f.chosen);
 }else if(operation==='return'){
  check(['at-work','at-school','at-medical','at-counter','purchased','served','care-completed'].includes(t.phase)&&
   t.motion.room===t.room&&(!['at-work','at-school'].includes(t.phase)||
   !['work','class','go-to-work','go-to-school'].includes(f.me.role.activity)),'not-ready-to-return');
  const actual=t.reason==='shopping'?f.offers.find(o=>o.id===t.destination):target(map,s,f,t.reason);
  check(actual&&actual.room===t.room&&same(t.door,actual.door)&&same(actual.point??actual.door,t.point),'destination-changed');
  begin(t,'returning',f.h.city,route(map,f.h.city,actual,t.motion.position,f.home,f.me.point),clock);
 }else check(false,'invalid-operation');
 return t;
}

// Only a nearby, already-bound local resident may replace a map routine.
// Never append a second copy of an existing resident or materialize a POP row.
export function householdScene(t,nearby){
 if(!t||!nearby||finished(t.phase)&&!t.pendingMeal)return null;
 const {room,x,y,radius,visibleIds}=nearby,m=t.motion;
 if(room!==m.room||![x,y,radius].every(Number.isFinite)||radius<0||radius>960||
  Math.hypot(m.position[0]-x,m.position[1]-y)>radius||!(visibleIds instanceof Set)||visibleIds.has(t.localId))return null;
 return {id:t.localId,room,x:m.position[0],y:m.position[1],phase:t.phase,replaceRoutine:true,addedPopulation:0};
}
export function journeyView(t){
 if(!t)return null;
 const m=t.motion;
 return {phase:t.phase,reason:t.reason,room:m.room,x:m.position[0],y:m.position[1],price:t.quote?.price??null,
  walkedMetres:m.walked/24,steps:m.seq,waitMs:m.waitMs,crossedDoors:m.crossedDoors,rooms:m.visitedRooms.slice(),
  externalTrafficSimulated:false};
}
