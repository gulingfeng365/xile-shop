// A short-lived order of departure for an explicitly requested set of
// local household errands. The last indoor leg can cross another resident's
// resting point even when the outward leg does not. Let that walker return
// first. Do not remove a body, unstick it by teleport, or move a person.
import {width,originY,region,simulate} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {apartment} from '../../site/city2d-atlas.js';
import {localDay} from '../../site/city2d-leisure.js';
import {readState} from './storage.mjs';
import {readClock} from './worker.mjs';
import {pilotSceneAdvance,pilotScenePath,stepMs,pace} from './world63-occupation-pilot-scene.mjs';
import {openHouseholdDemand} from './world63-household-demand-owner.mjs';
import {requireHousehold as check,mappedHouseholdHome,verifyHouseholdProof,journeyBinding} from './world63-household-demand-family.mjs';

const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const stationary=t=>['home','consumed'].includes(t.phase);
function canWalk(map,city,leg,bodies){
 if(!leg||!leg.distance||bodies.some(b=>Math.hypot(b.position[0]-leg.pts[0][0],b.position[1]-leg.pts[0][1])<16.5))
  return false;
 let s={phase:'interior',city,room:leg.room,position:leg.pts[0],segments:[leg],segment:0,cursor:0,seq:0,walked:0,waitMs:0};
 const limit=Math.ceil(leg.distance/(pace*stepMs/1000))+1;
 for(let n=0;n<limit;n++){
  // No clock or external traffic is sampled on this one indoor leg.
  const next=pilotSceneAdvance(map,s,bodies,{});
  if(next.phase==='arrived')return true;
  if(next.cursor===s.cursor)return false;
  s=next;
 }
 return false;
}
function schedule(map,h,home,trips,walkers){
 const bodies=Object.entries(trips).filter(([,t])=>t.motion.room===home.room);
 const exit=[420,490],waiting=[],candidates=[];
 for(const w of walkers){
  const legs=[[w.point,exit],[exit,w.point]].map(([a,b])=>pilotScenePath(map,home.room,h.city,a,b));
  const others=bodies.filter(([id])=>id!==w.actor).map(([,t])=>t.motion);
  const free=obstacles=>legs.every(leg=>canWalk(map,h.city,leg,obstacles));
  if(!free(others)){waiting.push(w.slot);continue}
  candidates.push({...w,free,after:new Set()});
 }
 // Refuse an order that would leave an earlier returner parked in the
 // next person's path. A cycle has to wait for the scene owner.
 for(const a of candidates)for(const b of candidates){
  if(a!==b&&!a.free([{room:home.room,position:b.point}]))b.after.add(a.slot);
 }
 const pending=new Set(candidates),slots=[];
 while(pending.size){
  const ready=[...pending].find(w=>!w.after.size);
  if(!ready)break;
  pending.delete(ready);slots.push(ready.slot);
  for(const w of pending)w.after.delete(ready.slot);
 }
 return {slots,waitForSpace:[...waiting,...Array.from(pending,x=>x.slot)]};
}

// Server-only. Return roster indices to the same owner, never coordinates or
// user identifiers. Every trip still requires its own live depart, checkout
// and return commands. Re-read on roster, schedule, route or version changes.
export async function planHouseholdErrands(context,authority){
 const owner=openHouseholdDemand(context,authority),db=context.env.XILE_DB;
 const v=await owner.view();check(v.ok,v.code);
 const {version,worldMs}=v,at={version,worldMs},proof=structuredClone(await context.readProof(at));
 const {h,members}=verifyHouseholdProof(proof,context.actor,version,worldMs,authority);
 const {state:s,version:current}=await readState(db),day=localDay(worldMs);
 check(current===version&&s.now===worldMs&&h.revision===v.householdRevision&&
  proof.lifecycleRevision===v.lifecycleRevision&&h.tenure!=='registered','stale-or-unsupported-home');
 const map=expand(region(simulate(0)),0,()=>{}),a=apartment(h.unit);
 map.syncFronts(s.firms);map.syncSites(s.development??{});map.syncWorks(s.works??{});
 const door=map.at(a.i*width,originY(a.j)).stops?.[a.id]?.slice(0,2);
 const home={id:a.id,room:a.id+':1',door},trips=s.householdTrips??{},walkers=[];
 check(door&&Object.keys(trips).length<=16,'invalid-household-scene');
 for(const [slot,r] of members.entries()){
  const {m,c}=r,t=trips[m.actor],p=s.people[m.actor];
  const eligible=m.consent.queueFoodDay===day&&m.consent.allowOwnFood&&c.age>=proof.lifecycle.career.workingAge&&
   ['at-home','retired-at-home','seek-work'].includes(v.roles[slot].activity)&&
   !p.work&&!p.incident&&!p.suspended&&p.energy<85&&!(p.bag?.[6]>0);
  if(!eligible)continue;
  const point=mappedHouseholdHome(map,s,h,r,home);
  if(t){
   check(t.binding===journeyBinding(proof.epoch,h,m)&&t.localId===m.localId,'stale-errand-occupant');
   if(!stationary(t)||t.pendingMeal||t.day>=day||t.mealDay===day)continue;
   check(t.motion.room===home.room&&same(t.motion.position,point),'errand-start-unconfirmed');
  }
  walkers.push({actor:m.actor,slot,point});
 }
 const order=schedule(map,h,home,trips,walkers);
 const shopping=members.some(({m})=>trips[m.actor]?.reason==='shopping'&&!stationary(trips[m.actor]));
 const waitForReturn=shopping?order.slots.splice(0):[];
 const stock=v.offers.filter(o=>o.open&&['shop','enterprise'].includes(o.kind)).reduce((n,o)=>n+o.stock,0);
 const waitForStock=order.slots.splice(stock);
 const clock=await readClock(context.env);
 openHouseholdDemand(context,authority);
 check(context.env.XILE_DB===db&&same(proof,await context.readProof(at))&&clock.worldMs===worldMs&&!clock.paused&&
  (await db.prepare('SELECT version FROM society_world').first())?.version===version,'errand-authority-changed');
 return {formal:false,projectionOnly:true,day,version,householdRevision:h.revision,waitForStock,waitForReturn,...order};
}
