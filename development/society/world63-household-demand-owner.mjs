// Isolated, server-only integration. No endpoint, schema, initial world,
// balance write, population edit, map patch or new account is installed.
// The canonical shop/eat rules, wage relay, bank trigger, CAS and snapshot
// remain the sole writers of the corresponding assets.
import {existingWorld63,validWorld63} from './world63-boundary.mjs';
import {readState,writeState} from './storage.mjs';
import {readClock} from './worker.mjs';
import {dualPhaseV1} from './world-clock-contract.mjs';
import {act,advance} from './model.mjs';
import {clinicEvent} from './world63-occupation-service-event.mjs';
import {assertPnlBalanced} from './enterprise.mjs';
import {recordSocietyReceipt} from '../freedom/shark/world-events.mjs';
import {region,simulate} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {national} from '../../site/city2d-grid.js';
import {localDay} from '../../site/city2d-leisure.js';
import {householdDemandScope,natural,key} from './world63-household-demand-plan.mjs';
import {approvedHouseholdOwner,verifyHouseholdProof,familyFrame,requireHousehold as check} from './world63-household-demand-family.mjs';
import {moveHousehold,currentJourney,householdScene,journeyView,atApprovedCounter,atApprovedHome,atApprovedClinic} from './world63-household-demand-journey.mjs';

const owners=new WeakSet(),ownScene=Symbol('own-scene-only');
export const isHouseholdTrial=owner=>owners.has(owner);
const isolated=env=>national&&env?.SOCIETY==='sandbox'&&!env[existingWorld63]&&env.SOCIETY_HOME_MARKET==='isolated'&&
 env.SOCIETY_WORLD_EVENTS==='isolated'&&env.WORLD63_DUAL_PHASE==='isolated-v1'&&
 env.WORLD63_HOUSEHOLD_DEMAND==='isolated-v1';
const success=data=>({ok:true,formal:false,scope:householdDemandScope,...data});
const failure=code=>({ok:false,formal:false,scope:householdDemandScope,code});
const onlyFixture=`(SELECT count(*) FROM anchor)=1
 AND EXISTS(SELECT 1 FROM society_receipts WHERE actor='' AND request_id=? AND version=1
   AND command='synthetic-household-fixture' AND delta=0)
 AND NOT EXISTS(SELECT 1 FROM society_receipts WHERE version=1 AND command!='synthetic-household-fixture')
 AND NOT EXISTS(SELECT 1 FROM users WHERE id!=username OR password_hash!='' OR password_salt!='' OR created_at!='')
 AND (SELECT count(*) FROM sqlite_master WHERE type='trigger' AND name IN ('society_guard','society_post'))=2`;
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const commandOf=text=>{try{return JSON.parse(text)}catch{return null}};
const operations=['depart','walk','counter','review','checkout','return','consume','care','rest'];
function intent(r){
 check(r&&Object.keys(r).length===5&&operations.includes(r.operation)&&key(r.requestId)&&
  /^[a-zA-Z0-9_.:-]+$/.test(r.requestId)&&natural(r.expectedVersion,1)&&natural(r.expectedHouseholdRevision,1)&&
  natural(r.expectedLifecycleRevision),'invalid-intent');
 return {operation:r.operation,requestId:r.requestId,expectedVersion:r.expectedVersion,
  expectedHouseholdRevision:r.expectedHouseholdRevision,expectedLifecycleRevision:r.expectedLifecycleRevision};
}
// Income is evidence about existing postings. A projection, escrow, sale,
// anonymous positive bank change or unsigned event never becomes a wage.
async function readAccounts(db,s,h,version,worldMs){
 const ids=JSON.stringify(h.members.map(m=>m.actor)),day=localDay(worldMs);
 const rows=await db.prepare(`SELECT b.user_id AS actor,b.deposit,b.frozen,r.request_id,r.command,r.delta,r.version,r.world_ms
  FROM bank_accounts b JOIN users u ON b.user_id=u.id LEFT JOIN society_receipts r
   ON r.actor=b.user_id AND r.delta!=0 AND r.version<=? AND r.world_ms BETWEEN ? AND ?
  WHERE b.user_id IN(SELECT value FROM json_each(?)) ORDER BY r.version LIMIT 1025`)
  .bind(version,Math.max(0,day*86400000-28800000),worldMs,ids).all();
 check(rows.results.length<=1024,'daily-evidence-limit');
 const events=new Map((s.worldEventRelay?.events??[]).map(e=>[e.source,e])),accounts=new Map();
 for(const r of rows.results){
  if(!accounts.has(r.actor))accounts.set(r.actor,{deposit:r.deposit,frozen:r.frozen,paidIncome:0,spentToday:0,purchasedToday:false,wages:[]});
  if(!r.delta)continue;
  const a=accounts.get(r.actor),command=commandOf(r.command);
  if(command?.request!==r.request_id)continue;
  if(r.delta>0&&['pay','cancel','quit'].includes(command.type)){
   const event=events.get(JSON.stringify([r.actor,r.request_id])),d=event?.data;
   const accepted=command.type==='quit'?event?.kind==='job.left'&&d?.finalWageMinor===r.delta:
    event?.kind==='work.paid'&&d?.amountMinor===r.delta;
   check(accepted&&event.actor===r.actor&&event.worldMs===r.world_ms&&event.confidence==='confirmed'&&
    event.visibility==='participant'&&natural(d.firm)&&natural(d.role),'unconfirmed-income');
   a.paidIncome+=r.delta;
   a.wages.push({version:r.version,at:r.world_ms,firm:d.firm,role:d.role,full:command.type==='pay'&&!d.settlement});
  }
  if(r.delta<0&&command.type==='clinic')a.clinicPaid=true;
  if(r.delta<0&&(command.type==='shop'&&s.firms[command.firm]?.sector===6||
   command.type==='enterprise'&&command.op==='buy'&&s.enterprises?.[command.id]?.kind===1)){
   a.spentToday-=r.delta;a.purchasedToday=true;
  }
 }
 return accounts;
}
function checkout({f,s,clock,actor},trip,request){
 const o=atApprovedCounter(trip,f),p=f.me.p,energy=p.energy;
 const standard=o.kind==='shop',q=standard?s.firms[o.firmIndex]:s.enterprises[o.id];
 const {stock,cash,sales}=q,treasury=s.treasury;
 const command=standard?{type:'shop',firm:o.firmIndex,price:o.price,request}:
  {type:'enterprise',op:'buy',id:o.id,price:o.price,request};
 const delta=act(s,actor,command,null,{room:trip.motion.room,x:trip.motion.position[0],y:trip.motion.position[1]});
 check(delta===-o.price&&q.stock===stock-1&&natural(q.cash)&&natural(s.treasury)&&
  (q.cash-cash)+(s.treasury-treasury)===-delta,'unbalanced-sale');
 if(standard){
  check(p.bag[6]===f.me.meals+1&&p.energy===energy&&s.treasury===treasury,'unverified-goods');
  const event=recordSocietyReceipt(s,{actor,command,delta,worldMs:clock.worldMs});
  check(event?.kind==='item.purchased'&&event.data.amountMinor===-delta,'purchase-event-failed');
  trip.phase='purchased';trip.pendingMeal=true;
 }else{
  assertPnlBalanced(q);
  check(q.sales===sales+1&&p.energy===Math.min(100,energy+12)&&s.treasury-treasury===Math.floor(o.price/10),'unverified-service');
  trip.phase='served';trip.mealDay=f.today;
 }
 trip.purchase=request;
 return {command,delta};
}
function consume({f,s,actor},trip,request){
 check(atApprovedHome(trip,f)&&trip.purchase&&trip.pendingMeal===true&&trip.mealDay!==f.today&&f.me.meals>0,'no-returned-purchase');
 const command={type:'eat',request},p=f.me.p,energy=p.energy;
 const delta=act(s,actor,command);
 check(delta===0&&p.bag[6]===f.me.meals-1&&p.energy===Math.min(100,energy+35),'unbalanced-consumption');
 trip.mealDay=f.today;trip.pendingMeal=false;trip.phase='consumed';return {command,delta};
}
function care({f,s,actor,clock,version},trip,request){
 const o=atApprovedClinic(trip,f),firm=s.firms[o.firmIndex],{cash,stock}=firm;
 const command={type:'clinic',firm:o.firmIndex,request};
 // Recovery, resource use and fee are exclusively the existing game rule.
 const delta=act(s,actor,command,null,{room:trip.motion.room,x:trip.motion.position[0],y:trip.motion.position[1]});
 check(delta===-o.price&&firm.stock===stock-1&&natural(firm.cash)&&firm.cash-cash===-delta,'unbalanced-care');
 const event=clinicEvent({command:JSON.stringify(command),request_id:request,world_ms:clock.worldMs,
  version:version+1,delta,actor},{id:o.id,room:o.room,firmIndex:o.firmIndex,sector:4,city:f.h.city,
   receiptId:request,confirmed:true});
 check(event?.phase==='completed','missing-clinic-evidence');
 trip.phase='care-completed';trip.service=request;
 return {command,delta};
}
function rest({f,s,actor},trip,request){
 const p=f.me.p;
 check(f.me.role.activity==='rest'&&!p.work&&!p.assignment&&p.energy<100&&p.rested!==s.tick&&
  (!trip||!trip.pendingMeal&&['home','consumed'].includes(trip.phase)&&trip.motion.room===f.home.room&&
    same(trip.motion.position,f.me.point)),'not-ready-to-rest');
 const command={type:'rest',city:f.h.city,request};
 const delta=act(s,actor,command);
 check(delta===0&&p.rested===s.tick,'rest-unconfirmed');
 return {command,delta};
}
function snapshot({f,s,clock,version},nearby){
 const trip=currentJourney(s,f,clock);
 if(nearby===ownScene&&trip)nearby={room:trip.motion.room,x:trip.motion.position[0],y:trip.motion.position[1],
  radius:0,visibleIds:new Set()};
 return success({version,householdRevision:f.h.revision,lifecycleRevision:f.lifecycleRevision,worldMs:clock.worldMs,
  housing:{kind:f.home.kind,people:f.home.people,capacity:f.home.capacity,renewalReserve:f.home.renewalReserve},
  currency:f.projection.currency,paidIncomeToday:f.income,paidForFoodToday:f.me.account.spentToday,needs:f.projection.totals,food:f.mine.byNeed.food,
  offers:f.offers.map(({kind,price,stock,open})=>({kind,price,stock,open})),
  roles:f.roles,scheduledActivity:f.me.role.activity,activity:trip?.phase??f.me.role.activity,energy:f.me.p.energy,meals:f.me.meals,
  mealConsumedToday:trip?.mealDay===f.today,rested:f.me.p.rested===s.tick,
  medical:{...f.mine.byNeed.medical,status:f.clinic?.status??'unverified',paidToday:!!f.me.account.clinicPaid},
  journey:journeyView(trip),scene:householdScene(trip,nearby)});
}

export function openHouseholdDemand({env,actor,readProof,workplaceDoorApproach}={},authority){
 check(authority===approvedHouseholdOwner&&isolated(env)&&key(actor)&&typeof readProof==='function','isolated-owner-required');
 const db=env.XILE_DB;
 let map;
 const first=(sql,...args)=>db.prepare(sql).bind(...args).first();
 async function read(){
  check(isolated(env)&&env.XILE_DB===db,'isolated-owner-required');
  const {state:s,version,previous}=await readState(db),clock=await readClock(env);
  check(validWorld63(s)&&Object.hasOwn(s.people,actor)&&natural(version,1)&&
   clock.protocol===dualPhaseV1&&clock.rate===1.5&&!clock.paused&&clock.worldMs>=s.now,'clock-or-world-unavailable');
  const input={version,worldMs:clock.worldMs},proof=structuredClone(await readProof(input));
  const {h,epoch}=verifyHouseholdProof(proof,actor,version,clock.worldMs,authority);
  check(await first('SELECT 1 WHERE '+onlyFixture,epoch),'isolated-fixture-required');
  const accounts=await readAccounts(db,s,h,version,clock.worldMs);
  if(s.now!==clock.worldMs)advance(s,clock.worldMs);
  map??=expand(region(simulate(0)),0,()=>{});
  map.syncFronts(s.firms);map.syncSites(s.development??{});map.syncWorks(s.works??{});
  const f=familyFrame({map,s,actor,proof,version,clock,accounts,workplaceDoorApproach},authority);
  return {map,s,f,actor,clock,version,previous,accounts,input,proof};
 }
 async function confirm(ctx){
  check(same(ctx.proof,await readProof(ctx.input))&&same(ctx.clock,await readClock(env))&&
   isolated(env)&&env.XILE_DB===db,'authority-changed');
 }
 async function view(nearby){
  try{
   const ctx=await read();await confirm(ctx);
   check((await first('SELECT version FROM society_world')).version===ctx.version,'stale-world');
   return snapshot(ctx,nearby);
  }catch(e){return failure(e.householdCode??'source-unavailable')}
 }
 async function replay(ctx,r){
  const row=await first('SELECT command,version FROM society_receipts WHERE actor=? AND request_id=?',actor,r.requestId);
  if(!row)return null;
  const receipt=commandOf(row.command)?.householdDemand;
  check(receipt?.scope===householdDemandScope&&receipt.cid===ctx.f.me.member.cid&&
   receipt.generation===ctx.f.me.member.generation&&receipt.epoch===ctx.f.epoch&&
   receipt.householdId===ctx.f.h.id&&same(receipt.intent,r),'request-conflict');
  return success({replayed:true,version:row.version,operation:r.operation});
 }
 async function apply(request){
  try{
   const r=intent(request),ctx=await read(),{f,s,clock,version,accounts}=ctx;
   const past=await replay(ctx,r);if(past)return past;
   check(version===r.expectedVersion&&f.h.revision===r.expectedHouseholdRevision&&
    f.lifecycleRevision===r.expectedLifecycleRevision,'stale-world');
   const trip=currentJourney(s,f,clock),requestId=r.requestId;
   let change;
   if(r.operation==='checkout')change=checkout(ctx,trip,requestId);
   else if(r.operation==='care')change=care(ctx,trip,requestId);
   else if(r.operation==='rest')change=rest(ctx,trip,requestId);
   else if(r.operation==='consume')change=consume(ctx,trip,requestId);
   else{
    moveHousehold(ctx,r.operation);
    change={delta:0,command:{type:'household-journey',request:requestId}};
   }
   const {delta,command}=change;
   command.householdDemand={scope:householdDemandScope,epoch:f.epoch,householdId:f.h.id,cid:f.me.member.cid,
    generation:f.me.member.generation,intent:r};
   const bank=JSON.stringify([...accounts].map(([id,a])=>[id,a.deposit,a.frozen]));
   // NOT NULL + the original society_guard reject the entire batch if a
   // bank changed independently of the world or another command won the CAS.
   const insert=db.prepare(`INSERT INTO society_receipts VALUES(?,?,?,?,CASE WHEN ${onlyFixture}
    AND NOT EXISTS(SELECT 1 FROM json_each(?) j LEFT JOIN bank_accounts b ON b.user_id=json_extract(j.value,'$[0]')
     WHERE b.user_id IS NULL OR b.deposit!=json_extract(j.value,'$[1]') OR b.frozen!=json_extract(j.value,'$[2]'))
    THEN ? ELSE NULL END,?)`).bind(actor,requestId,JSON.stringify(command),delta,f.epoch,bank,version+1,clock.worldMs);
   const batch=[insert,...writeState(db,s,version+1,ctx.previous)];
   await confirm(ctx);
   try{await db.batch(batch)}
   catch{return await replay(ctx,r)??failure('atomic-conflict')}
   return success({replayed:false,version:version+1,operation:r.operation});
  }catch(e){return failure(e.householdCode??'source-or-rule-unavailable')}
 }
 const owner=Object.freeze({view,apply,viewOwnScene:()=>view(ownScene)});
 owners.add(owner);return owner;
}
