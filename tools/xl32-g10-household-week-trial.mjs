// Local rehearsal only. No HTTP handler, schema, importable player/clock,
// user credentials, or connection to the previously signed one-person pilot.
import assert from 'node:assert/strict';
import {localDay,project} from '../site/city2d-leisure.js';
import {address,jobAt,shiftMs} from '../site/city2d-jobs.js';
import {processWorld} from '../development/society/worker.mjs';
import {presence} from '../development/society/presence.mjs';
import {householdTrial,demandRequest} from '../development/society/world63-household-demand-fixture.mjs';
import {adoptWeekHire,approvePrivateMeal,approveSameHome,observeWeeks} from '../development/society/world63-household-demand-week.fixture.mjs';
import {approvedHouseholdOwner as owner} from '../development/society/world63-household-demand-family.mjs';
import {openHouseholdDemand} from '../development/society/world63-household-demand-owner.mjs';
import {readHouseholdWeek} from '../development/society/world63-household-demand-week.mjs';
import {openHouseholdSharing} from '../development/society/world63-household-demand-sharing.mjs';
import {openHouseholdLease} from '../development/society/world63-household-demand-tenancy.mjs';
import {confirmHouseholdShift} from '../development/society/world63-household-demand-training.mjs';

const day=86400000,slots=[0,2],moving=['commuting','shopping','returning'];
const reject=code=>({ok:false,formal:false,code});
const fields=['operation','requestId','expectedVersion','expectedWorldMs','expectedHouseholdRevision','expectedLifecycleRevision'];
function valid(r){
 return r&&Object.keys(r).length===fields.length&&fields.every(k=>Object.hasOwn(r,k))&&
  typeof r.operation==='string'&&typeof r.requestId==='string'&&/^[A-Za-z0-9-]{16,64}$/.test(r.requestId)&&
  fields.slice(2).every(k=>Number.isSafeInteger(r[k])&&r[k]>=0);
}
function head(v){
 const {version,worldMs,householdRevision,lifecycleRevision}=v;
 return {ok:true,formal:false,localOnly:true,version,worldMs,householdRevision,lifecycleRevision,day:localDay(worldMs)};
}
const confirmed=q=>{assert.ok(q.ok,q.code);return q};
function mealOptions(index,v,pair,otherAte){
 const phase=v.journey?.phase;
 if(moving.includes(phase))return ['walk'];
 if(pair.actions.includes('buyMeal'))return ['buyMeal','return'];
 if(pair.actions.length)return pair.actions;
 if(phase==='purchased')return ['return'];
 if(phase==='home'&&v.meals>0)return ['consume'];
 if(index===2){
  if(!phase&&v.food.allocated)return ['depart'];
  if(phase==='at-counter')return ['declinePurchase',...(v.food.allocated?['checkout']:[])];
 }else{
  if(!phase&&(otherAte||pair.state==='waiting-for-checkout')&&v.food.allocated)return ['depart'];
  if(phase==='at-counter'&&v.food.allocated)return ['checkout'];
  if(phase==='consumed'&&!pair.sharedMealPurchased)return ['nextMorning'];
  if(['practiced-together','meal-cancelled','activity-cancelled'].includes(pair.state))return ['nextMorning'];
 }
 return [];
}
function workOptions(index,frame,week){
 const {journey:j,approved,approvals}=frame;
 if(index===0){
  if(!frame.shift.employed)return week.work.distinctOpenings?['apply']:[];
  if(j?.reason!=='work')return ['depart'];
  if(moving.includes(j.phase))return ['walk'];
  if(j.phase==='at-work'){
   const shift=frame.shift;
   if(shift.paid)return ['return'];
   if(!shift.started)return ['clockIn'];
   if(!shift.done)return ['performDuty'];
   return [shift.elapsed<shift.duration?'attend':'collectPay'];
  }
  if(j.phase!=='home')return [];
 }
 return [...(index===0&&approvals===week.housing.people?['checkVacancy']:[]),
  approved?'revokeLease':'approveLease'];
}

// The two capabilities are bound in separate browser contexts. The browser
// supplies neither a role nor a peer. Returning to a closed page never counts
// as fresh presence in a shared action.
export async function createHouseholdWeekTrial({limitedFunds=false}={}){
 // Two fixed starting conditions for the same fixture. Never accept a
 // deposit, asset, spending limit or profile choice from the browser.
 assert.equal(typeof limitedFunds,'boolean');
 const t=await householdTrial({employed:false,deposit:limitedFunds?81:240});
 let parties,lease,gate=Promise.resolve(),disposed=false;
 const live=new Map(),snapshots=new Map();
 const serial=fn=>{
  const job=gate.then(()=>{assert.ok(!disposed);return fn()});
  gate=job.catch(()=>{});return job;
 };
 function bind(){
  snapshots.clear();
  parties=new Map(slots.map(i=>{
   const context={...t,actor:t.h.members[i].actor};
   return [i,{context,trial:openHouseholdDemand(context,owner),sharing:openHouseholdSharing(context,owner)}];
  }));
  lease=openHouseholdLease(t,owner);
 }
 try{
  const [b,,a]=t.h.members;
  b.consent.maxDailyFood=60;Object.assign(a.consent,{allowOwnFood:true,maxDailyFood:30});
  observeWeeks(t.h);approvePrivateMeal(t,b,a);
  // Two non-interactive members have explicit synthetic grants at setup.
  // A day change must not create any consent on another person's behalf.
  approveSameHome(t,slots);
  t.elapse(5*day);await processWorld(t.env);
  bind();
 }catch(error){t.close();throw error}

 async function frame(i){
  const {context,trial,sharing}=parties.get(i),who=i===0?'holder':'resident';
  const view=await trial.viewOwnScene();
  if(!view.ok){
   assert.equal(view.code,'home-changed-or-expired');
   // No admission, address, market details, or tour of an expired home.
   const q=confirmed(await lease.view());
   assert.equal(q.occupiedByFamily,false);
   return {data:{...head(q),who,phase:'expired',...(i===0?{price:q.price,housingStatus:q.status}:{}),
    actions:i===0&&q.status==='ready'?['rentAgain']:[]},rent:q};
  }
  const week=confirmed(await readHouseholdWeek(context,owner));
  assert.equal(week.version,view.version);assert.equal(week.worldMs,view.worldMs);
  const meal=view.offers.find(o=>o.kind==='shop'),{energy,meals,journey,scene,paidForFoodToday}=view;
  const q={...head(view),who,journey,scene,energy,meals,paidForFoodToday,
   phase:journey?.phase??'idle',stock:week.food.openStock,price:meal.price,
   foodNeeded:week.food.needed,needs:view.needs,housing:week.housing,days:week.days.filter(d=>d.day>=5),
   employed:week.employed,work:week.work,actions:[]};
  let pair;
  if(q.day===5){
   pair=confirmed(await sharing.view());
   assert.equal(pair.version,q.version);
   const other=t.h.members[2];
   const otherAte=i===0&&!journey&&other.consent.shareConsumptionHistory===true&&
    (await t.read()).state.householdTrips?.[other.actor]?.mealDay===q.day;
   q.visit=pair.state;q.chess=project(6,q.worldMs);q.actions=mealOptions(i,view,pair,otherAte);
  }else if(q.day===6){
   if(q.journey?.reason!=='work'){q.phase='idle';q.journey=null}
   if(i===0){
    const {state:s}=await t.read(),p=s.people[t.actor],job=jobAt(s.firms[t.firm],0);
    const schedule=t.proof.lifecycle.career.employers.find(e=>e.firmId===t.firm).shifts[0];
    const pay=t.env.db.prepare(`SELECT command,request_id,delta,version,world_ms FROM society_receipts
     WHERE actor=? AND version<=? AND delta>0 AND CASE WHEN json_valid(command)
     THEN json_extract(command,'$.type')='pay' ELSE 0 END ORDER BY version DESC LIMIT 1`).get(t.actor,q.version);
    const trip=s.householdTrips?.[t.actor];
    const paid=pay&&trip?.reason==='work'&&confirmHouseholdShift(s,t.actor,p,trip,pay)?pay.delta:0;
    assert.equal(schedule.durationMinutes*60000,shiftMs);
    if(p.work)assert.ok(p.firm===t.firm&&p.role===0&&journey?.phase==='at-work');
    q.shift={title:job.title,duty:job.duty,employed:view.roles[i].employed,paid,start:schedule.startMinute,duration:schedule.durationMinutes,
     elapsed:Math.floor((p.work?.elapsed??0)/60000),started:!!p.work,done:!!p.work?.done};
    q.wageOffer=job.pay;
   }
   q.approved=t.h.members[i].consent.allowSameUnitRent===true;
   q.approvals=t.h.members.filter(m=>m.consent.allowSameUnitRent===true).length;
   q.actions=workOptions(i,q,week);
   // Consent alone is not a financial transaction and cannot advance the
   // society head. Bind its id to a single view so a revoked approval
   // cannot be re-applied from a stale tab with the same world version.
   if(q.actions.some(op=>op==='approveLease'||op==='revokeLease'))q.approvalRequestId=crypto.randomUUID();
  }else{
   assert.equal(q.day,7);assert.equal(q.householdRevision,2);
   q.phase='renewed';
  }
  return {data:q,pair};
 }

 // A stop on the pavement is exposed between each departure and arrival.
 // Each intermediate move is a separate ordinary scene receipt.
 async function route(i,r){
  const {trial}=parties.get(i);
  if(r.operation!=='walk'){
   const op=r.operation==='declinePurchase'?'return':r.operation;
   if(r.operation==='declinePurchase')t.h.members[i].consent.maxDailyFood=0;
   const result=await trial.apply(demandRequest(await trial.view(),op,r.requestId));
   if(!result.ok)return result;
  }
  for(let step=0;step<24;step++){
   const v=confirmed(await trial.view());
   if(!moving.includes(v.journey.phase)||r.operation!=='walk'&&v.journey.room==='street')return {ok:true};
   t.elapse(192000);
   const result=await trial.apply(demandRequest(v,'walk',r.requestId+'.'+step));
   if(!result.ok)return result;
  }
  throw Error('blocked-footpath');
 }
 async function visit(i,pair,r){
  const active=['buyMeal','eatMeal'].includes(r.operation)?[i]:slots;
  const witnesses=[];
  for(const k of active){
   const {trial,context}=parties.get(k),v=confirmed(await trial.view());
   if(!v.journey||v.version!==r.expectedVersion||!await live.get(k)?.(v.journey.phase))return reject('presence-required');
   witnesses.push([context.actor,v.journey]);
  }
  for(const [actor,point] of witnesses)await presence(t.env.XILE_DB,actor,point,Date.now(),t.clock.worldMs);
  return parties.get(i).sharing.apply({...r,expectedVisit:pair.visit});
 }
 // These are separate, user-confirmed commands in the original society.
 // Nothing in the panel can mark a duty, set elapsed time or pay a wage.
 // A closed or hidden page stops sampling. Resume solely from p.work.
 async function atWork(trial,r){
  const v=confirmed(await trial.view()),j=v.journey,op=r.operation;
  assert.equal(v.version,r.expectedVersion);
  assert.equal(j.phase,'at-work');
  assert.equal(j.room,address(t.h.city,t.firm%12).id+':1');
  assert.deepEqual([j.x,j.y],[420,250]);
  const visible=async()=>await live.get(0)?.('at-work')===true;
  if(!await visible())return reject('personal-presence-required');
  const present=()=>presence(t.env.XILE_DB,t.actor,j,Date.now(),t.clock.worldMs);
  if(op==='clockIn'){
   const start=v.roles[0].shiftStart;
   assert.ok(Number.isSafeInteger(start)&&start>=t.clock.worldMs);
   t.elapse(start-t.clock.worldMs);
  }
  await present();
  if(op==='attend'){
   const {state:s}=await t.read(),w=s.people[t.actor].work,step=600000;
   assert.ok(w?.done&&w.elapsed>=0&&w.elapsed<shiftMs);
   const block=Math.min(shiftMs/2,shiftMs-w.elapsed);
   for(let elapsed=0;elapsed<block;elapsed+=step){
    if(!await visible())break;
    // Keep the real presence interval across a user pause or a reload.
    await present();t.elapse(Math.min(step,block-elapsed));await present();
    await t.run({type:'pulse',request:crypto.randomUUID()});
   }
  }else{
   const type={clockIn:'start',performDuty:'duty',collectPay:'pay'}[op];
   const response=await t.run({type,request:r.requestId});
   if(type==='pay'){
    assert.equal(response.me.work,null);await presence(t.env.XILE_DB,t.actor,{leave:true});
   }
  }
  return {ok:true};
 }
 async function execute(i,r,{data:q,pair,rent}){
  const {trial}=parties.get(i),op=r.operation;
  if(q.version!==r.expectedVersion||q.worldMs!==r.expectedWorldMs||q.householdRevision!==r.expectedHouseholdRevision||
    q.lifecycleRevision!==r.expectedLifecycleRevision)return reject('stale-world');
  if(!q.actions.includes(op))return reject('action-unavailable');
  if(pair?.actions.includes(op))return visit(i,pair,r);
  if(['depart','return','walk','declinePurchase'].includes(op))return route(i,r);
  if(['checkout','consume'].includes(op))return trial.apply(demandRequest(q,op,r.requestId));
  if(op==='nextMorning'||op==='checkVacancy'){
   t.elapse((q.day+1)*day-t.clock.worldMs);await processWorld(t.env);
  }else if(op==='apply'){
   await t.run({type:'apply',firm:t.firm,role:0,request:r.requestId});
   await adoptWeekHire(t,i,r.requestId);
  }else if(i===0&&['clockIn','performDuty','attend','collectPay'].includes(op)){
   return atWork(trial,r);
  }else if(op==='approveLease'||op==='revokeLease'){
   if(r.requestId!==q.approvalRequestId)return reject('stale-world');
   for(const h of [t.h,t.proof.tenancy.next])h.members[i].consent.allowSameUnitRent=op==='approveLease';
  }else if(op==='rentAgain'){
   const result=await lease.apply({...r,expectedLease:rent.lease});
   if(!result.ok)return result;
   t.h=t.proof.tenancy.next;t.proof.household=t.h;delete t.proof.tenancy;delete t.proof.homeVisit;
  }else return reject('action-unavailable');
  return {ok:true};
 }
 async function read(i){
  // Only cache the last immutable projection per participant, and only
  // through the following click. Even a consent-only edit clears both.
  const snapshot=await frame(i);snapshots.set(i,snapshot);
  return structuredClone(snapshot.data);
 }
 const connect=i=>Object.freeze({
  // In the Playwright fixture an attached page can attest only to its own
  // mounted view. The server obtains the actual position from the trip.
  attach(check){assert.equal(typeof check,'function');live.set(i,check);return ()=>{if(live.get(i)===check)live.delete(i)}},
  read:()=>serial(()=>read(i)),
  act:r=>{
   if(!valid(r))return Promise.resolve(reject('invalid-intent'));
   const input=structuredClone(r);
   return serial(async()=>{
    const previous=snapshots.get(i);
    if(!previous||previous.data.version!==t.env.db.prepare('SELECT version FROM society_world').get().version||
      previous.data.householdRevision!==t.h.revision||previous.data.lifecycleRevision!==t.proof.lifecycleRevision||
      previous.data.worldMs!==t.clock.worldMs)return reject('stale-world');
    const result=await execute(i,input,previous);
    if(!result.ok)return reject(result.code);
    snapshots.clear();
    return read(i);
   });
  }
 });
 return Object.freeze({holder:connect(0),resident:connect(2),
  reopen:()=>serial(()=>{t.reopen();bind()}),
  // Available only to the local QA driver, never exposed to the page.
  inspect:()=>serial(async()=>{
   const {state:s,version}=await t.read();
   const accounts=t.h.members.map(m=>t.env.db.prepare('SELECT deposit FROM bank_accounts WHERE user_id=?').get(m.actor).deposit);
   return {version,accounts,stock:s.firms[t.firm].stock,cash:s.firms[t.firm].cash,
    meals:t.h.members.map(m=>s.people[m.actor].bag?.[6]??0),
    energy:t.h.members.map(m=>s.people[m.actor].energy)};
  }),
  close:async()=>{await gate;disposed=true;live.clear();snapshots.clear();t.close()}
 });
}
