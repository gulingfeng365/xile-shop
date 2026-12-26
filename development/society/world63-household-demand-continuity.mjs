// Private read model only. Recompute from the owner's current consent,
// existing bank-backed receipts and actual carried stock after each reload.
// Never carry money, addresses or membership in a second save.
import {localDay} from '../../site/city2d-leisure.js';
import {readClock} from './worker.mjs';
import {openHouseholdDemand} from './world63-household-demand-owner.mjs';
import {verifyHouseholdProof,requireHousehold as check} from './world63-household-demand-family.mjs';
import {householdDemandScope,natural} from './world63-household-demand-plan.mjs';

const dayMs=86400000;
const firstMs=day=>Math.max(0,day*dayMs-28800000);
const failure=code=>({ok:false,scope:householdDemandScope,formal:false,code});
const status=(f,offers)=>{
 if(f.mealConsumedToday)return 'served';
 if(f.meals>0)return 'in-bag';
 if(!f.food.needed)return 'not-needed';
 if(f.food.allocated)return 'available';
 if(f.food.unverified)return 'unverified';
 if(f.food.stockGap)return offers.some(o=>o.open)?'empty-shelves':'closed';
 if(f.food.budgetGap)return 'over-budget-or-limit';
 return 'unverified';
};
function purpose(frame,supply,trip){
 const j=frame.journey;
 if(j&&['commuting','shopping','returning','to-counter'].includes(j.phase))return 'continue-route';
 if(j?.phase==='purchased')return 'bring-home';
 if(j?.phase==='home'&&frame.meals)return trip?.pending?'eat-at-home':'review-home-meal';
 if(j?.phase==='at-counter')return supply!=='available'?'return-without-purchase':
  frame.offers.some(o=>o.open&&o.stock&&o.price===j.price)?'confirm-meal':'review-price';
 if(j&&!['home','consumed'].includes(j.phase))return 'finish-visit';
 if(['rest','go-to-work','go-to-school','work','class'].includes(frame.scheduledActivity))return frame.scheduledActivity;
 if(trip?.day===localDay(frame.worldMs)&&!frame.mealConsumedToday)return 'wait-for-next-day';
 if(frame.medical?.allocated)return 'approved-visit';
 if(supply==='available')return 'shop';
 if(supply==='empty-shelves'||supply==='closed')return 'wait-for-stock';
 if(supply==='over-budget-or-limit')return 'preserve-funds';
 return frame.scheduledActivity;
}

// Reuse the same current snapshot for the opt-in weekly view. No second
// world reconstruction or history read is necessary for the food signal.
export function currentHouseholdFood(frame,trip){
 const supply=status(frame,frame.offers.filter(o=>o.kind==='shop'||o.kind==='enterprise'));
 return {supply,suggestedActivity:purpose(frame,supply,trip),foodNeeded:frame.needs.food.needed};
}

// Detailed history is a separate opt-in. A current family grant is never
// treated as permission to inspect a former household or earlier identity.
async function summarize(db,frame,proof,historyDays){
 const h=proof.household,today=localDay(frame.worldMs),start=Math.max(0,today-historyDays+1);
 const consent=new Map();
 for(const m of h.members){
  const c=m.consent;
  if(c.shareConsumptionHistory===true&&natural(c.historyFromWorldMs,0,frame.worldMs))consent.set(m.actor,m);
 }
 if(!consent.size)return {coveredMembers:0,days:[]};
 const days=Array.from({length:today-start+1},(_,i)=>({day:start+i,coveredMembers:0,partialMembers:0,bought:0,eatenAtHome:0,
  servedAtShop:0,clinicVisits:0}));
 for(const d of days)for(const m of consent.values()){
  if(m.consent.historyFromWorldMs<=firstMs(d.day))d.coveredMembers++;
  else if(m.consent.historyFromWorldMs<firstMs(d.day+1))d.partialMembers++;
 }
 const members=JSON.stringify([...consent.values()].map(m=>[m.actor,Math.max(firstMs(start),m.consent.historyFromWorldMs)]));
 const rows=await db.prepare(`SELECT r.actor,r.request_id,r.command,r.version,r.delta,r.world_ms
   FROM json_each(?) a JOIN society_receipts r ON r.actor=json_extract(a.value,'$[0]')
   WHERE r.version<=? AND r.world_ms BETWEEN json_extract(a.value,'$[1]') AND ?
    AND CASE WHEN json_valid(r.command) THEN json_extract(r.command,'$.householdDemand.intent.operation')
     IN ('checkout','consume','care') OR json_extract(r.command,'$.householdSharing.intent.operation')
     IN ('buyMeal','eatMeal') ELSE 0 END
   ORDER BY r.version LIMIT 1025`).bind(members,frame.version,frame.worldMs).all();
 check(rows.results.length<=1024,'daily-evidence-limit');
 const counted=new Set();
 for(const r of rows.results){
  const q=JSON.parse(r.command),receipt=q.householdDemand??q.householdSharing,m=consent.get(r.actor),intent=receipt.intent;
  const sharing=!!q.householdSharing;
  check(!sharing||!q.householdDemand&&['buyMeal','eatMeal'].includes(intent.operation)&&
   intent.expectedWorldMs===r.world_ms&&typeof intent.expectedVisit==='string','invalid-sharing-history');
  if(!m||receipt.scope!==householdDemandScope||receipt.epoch!==proof.epoch||receipt.householdId!==h.id||
   receipt.cid!==m.cid||receipt.generation!==m.generation)continue;
  const day=localDay(r.world_ms),d=days[day-start];
  check(d&&q.request===r.request_id&&intent.requestId===r.request_id&&intent.expectedVersion===r.version-1&&
   natural(intent.expectedHouseholdRevision,1,frame.householdRevision)&&
   natural(intent.expectedLifecycleRevision,0,frame.lifecycleRevision),'unverified-consumption');
  // The payer can legitimately buy a second meal for a co-resident.
  // The receiver still has only one home consumption per local day.
  const id=JSON.stringify([r.actor,day,intent.operation==='eatMeal'?'consume':intent.operation]);
  check(!counted.has(id),'conflicting-daily-receipts');counted.add(id);
  if(intent.operation==='consume'||intent.operation==='eatMeal'){
   check(q.type==='eat'&&r.delta===0,'invalid-meal-record');
   d.eatenAtHome++;
  }else if(intent.operation==='checkout'||intent.operation==='buyMeal'){
   check(natural(q.price,1)&&r.delta===-q.price&&
    (q.type==='shop'&&natural(q.firm)&&q.firm%12===6||!sharing&&q.type==='enterprise'&&q.op==='buy'),'invalid-sale-record');
   if(q.type==='shop')d.bought++;
   else d.servedAtShop++;
  }else{
   check(q.type==='clinic'&&natural(q.firm)&&q.firm%12===4&&r.delta<0,'invalid-service-record');
   d.clinicVisits++;
  }
 }
 return {coveredMembers:consent.size,days};
}

export async function readHouseholdContinuity(context,authority,{historyDays=7}={}){
 try{
  check(natural(historyDays,1,7)&&typeof context?.readProof==='function','invalid-history-request');
  const {actor,env}=context,db=env.XILE_DB;
  let proof;
  const owner=openHouseholdDemand({...context,readProof:async input=>{
   proof=structuredClone(await context.readProof(input));return proof;
  }},authority);
  const frame=await owner.view();if(!frame.ok)return frame;
  const {version,worldMs}=frame;
  verifyHouseholdProof(proof,actor,version,worldMs,authority);
  const history=await summarize(db,frame,proof,historyDays);
  const current=await context.readProof({version,worldMs}),clock=await readClock(env);
  const trip=await db.prepare(`SELECT version,json_extract(t.value,'$.day') AS day,json_extract(t.value,'$.pendingMeal') AS pending
    FROM society_world w LEFT JOIN json_each(w.body,'$.householdTrips') t ON t.key=?`).bind(actor).first();
  openHouseholdDemand(context,authority); // Recheck binding after all history reads.
  check(db===env.XILE_DB&&JSON.stringify(current)===JSON.stringify(proof)&&clock.worldMs===worldMs&&!clock.paused&&
   trip?.version===version,'authority-changed');
  return {ok:true,scope:householdDemandScope,formal:false,version,worldMs,day:localDay(worldMs),
   districtId:proof.household.districtId,people:frame.housing.people,history,...currentHouseholdFood(frame,trip),
   scheduledActivity:frame.scheduledActivity,mealConsumedToday:frame.mealConsumedToday,
   mealsInBag:frame.meals,energy:frame.energy,renewalReserve:frame.housing.renewalReserve};
 }catch(e){return failure(e.householdCode??'consumption-source-unavailable')}
}
