// An optional home activity intent for the established leisure owner.
// Reuses its city identity, personal hobby, project and presence. The only
// permitted suggestion is a free, private activity after a real return.
// Does not post presence, invite a second person, move an actor or charge.
import {identity} from '../../site/city2d-routine.js';
import {favorite,hobbies,localDay,project} from '../../site/city2d-leisure.js';
import {isWeekendAt} from '../../site/city2d-settlement-population.js';
import {walkingPresenceSince} from './presence.mjs';
import {readClock} from './worker.mjs';
import {openHouseholdDemand} from './world63-household-demand-owner.mjs';
import {requireHousehold as check} from './world63-household-demand-family.mjs';
import {householdDemandScope} from './world63-household-demand-plan.mjs';

export async function planHomePastime(context,authority){
 const base={formal:false,scope:householdDemandScope};
 try{
  let proof;
  const owner=openHouseholdDemand({...context,readProof:async input=>{
   proof=structuredClone(await context.readProof(input));return proof;
  }},authority);
  const {actor,env}=context,db=env.XILE_DB,v=await owner.view();
  if(!v.ok)return v;
  const {version,worldMs,journey:j,scheduledActivity:activity}=v;
  const me=proof.household.members.find(m=>m.actor===actor);
  check(me.consent.allowSoloPastime===true,'pastime-not-approved');
  check(activity==='retired-at-home'||isWeekendAt(worldMs)&&['at-home','leave'].includes(activity),'outside-free-time');
  check(j&&['consumed','home'].includes(j.phase)&&j.crossedDoors>=4&&j.rooms[0]===j.room&&j.rooms.at(-1)===j.room&&
   v.mealConsumedToday&&!v.food.needed&&!v.medical.needed&&!v.meals&&!v.housing.renewalReserve,'home-needs-first');
  const person=identity(me.localId),day=localDay(worldMs);
  check(person?.id===me.localId&&Number.isSafeInteger(person.seed),'unknown-resident');
  const index=favorite(person.seed);
  const q=await db.prepare(`SELECT e.body,w.version,p.room,p.x,p.y,p.seen,p.vehicle FROM society_world w
    JOIN society_entities e ON e.kind='people' AND e.entity_id=?
    LEFT JOIN society_presence p ON p.actor=e.entity_id`).bind(actor).first();
  check(q?.version===version,'stale-world');
  const p=JSON.parse(q.body);
  check(p.cid===me.cid&&p.generation===me.generation&&!p.work&&!p.assignment&&!p.tram&&!p.incident&&!p.suspended,'not-available');
  const current=await context.readProof({version,worldMs}),clock=await readClock(env);
  openHouseholdDemand(context,authority);
  check(env.XILE_DB===db&&JSON.stringify(current)===JSON.stringify(proof)&&clock.worldMs===worldMs&&!clock.paused,
   'authority-changed');
  if(p.leisure?.skills?.[index]?.day===day)return {...base,ok:true,completed:true,version,day,command:null};
  check(q.room===j.room&&q.x===j.x&&q.y===j.y&&q.vehicle===0&&q.seen>walkingPresenceSince(),'walking-presence-required');
  const command={type:'leisure',op:'solo',index,theme:project(index,worldMs),
   request:'household.hobby.'+day+'.'+me.generation};
  return {...base,ok:true,completed:false,version,day,hobby:hobbies[index].name,command};
 }catch(e){return {...base,ok:false,code:e.householdCode??'pastime-unavailable'}}
}
