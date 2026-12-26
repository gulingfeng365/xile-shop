// Read-only household outlook. One synchronized, opted-in local week from
// original receipts, active leases and existing job/demand projections.
// No accounting state, search queue, hiring, supply allocation or payment.
import {jobAt} from '../../site/city2d-jobs.js';
import {requirements} from '../../site/city2d-schools.js';
import {localDay} from '../../site/city2d-leisure.js';
import {homeInventory,homeQuote} from './home-market.mjs';
import {readClock} from './worker.mjs';
import {readState} from './storage.mjs';
import {planCareerTransition} from './world63-career-mobility.mjs';
import {verifyHouseholdProof,requireHousehold as check} from './world63-household-demand-family.mjs';
import {openHouseholdDemand} from './world63-household-demand-owner.mjs';
import {currentHouseholdFood} from './world63-household-demand-continuity.mjs';
import {categories,householdDemandScope,natural} from './world63-household-demand-plan.mjs';

const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const start=day=>Math.max(0,day*86400000-28800000);
const row=day=>({day,paidWages:0,paid:Object.fromEntries(categories.map(c=>[c,0])),
 paidTotal:0,sharedActivities:0,jobStarts:0,covered:0,partial:0,unconfirmed:0});
function add(o,k,n){
 check(natural(n)&&natural(o[k]+n),'unsafe-week-total');o[k]+=n;
}
// Multiple applicants may see the same opening. The same physical base
// role can occur only once per firm, regardless of modeled POP capacity.
function opportunities(s,life,members){
 const slots=new Set(),firms=new Map(),career=life.career;
 let matched=0,looking=0;
 for(const {m,c,school} of members){
  if(m.consent.shareCareerOptions!==true||c.status!=='unemployed'||c.count!==1||
    school?.state==='enrolled'&&school.mode==='full-time')continue;
  looking++;
  const plan=planCareerTransition(career,{action:'seek',epoch:life.epoch,expectedRevision:life.revision,
   cohortId:c.id,cohortRevision:c.revision});
  if(!plan.ok||plan.receipt.reason!=='hire'||plan.receipt.paid!==0)continue;
  const offer=plan.receipt,e=career.employers.find(q=>q.id===offer.employerId),match=/^base:([0-4])$/.exec(offer.roleKey);
  if(!match||!natural(e?.firmId))continue;
  const firm=s.firms[e.firmId],role=Number(match[1]),person=s.people[m.actor];
  if(!firm?.open||firm.sealed||!firm.hiring||firm.city!==e.city||firm.sector!==e.sector||
    !Array.isArray(firm.staff)||firm.staff.some(id=>s.people[id]?.role===role)||person.incident||person.work||person.suspended)continue;
  const job=jobAt(firm,role);
  if(!job||job.requires||job.pay!==offer.wageOffer||requirements(firm,role,person).pass&&
    !person.certificates?.[e.firmId+'-'+role])continue;
  matched++;
  const id=e.firmId+'-'+role,seen=firms.get(e.firmId)??0;
  if(!slots.has(id)&&seen<e.availableVacancies){slots.add(id);firms.set(e.firmId,seen+1)}
 }
 return {looking,matched,distinctOpenings:slots.size,competing:Math.max(0,matched-slots.size),
  appointmentsCreated:0,anticipatedWagesIncluded:0};
}
function category(cmd,stamp){
 if(cmd.type==='shop'&&cmd.firm%12===6||cmd.type==='enterprise'&&cmd.op==='buy')return 'food';
 if(cmd.type==='clinic'&&cmd.firm%12===4)return 'medical';
 if(cmd.type==='homeMarket'&&cmd.op==='rent'&&stamp===cmd.householdTenancy)return 'housing';
 if(cmd.type==='study'&&cmd.firm%12===5&&stamp===cmd.householdStudy)return 'education';
 if(cmd.type==='buyUsed'&&stamp===cmd.householdTransport)return 'transport';
}
async function receipts(db,proof,s,version,records){
 const today=localDay(s.now),first=Math.max(0,today-6);
 const days=Array.from({length:today-first+1},(_,i)=>row(first+i));
 const included=records.filter(({m})=>m.consent.shareWeeklyReceipts===true&&
  m.consent.shareConsumptionHistory===true&&natural(m.consent.historyFromWorldMs,0,s.now));
 const ids=JSON.stringify(included.map(({m})=>[m.actor,Math.max(start(first),m.consent.historyFromWorldMs)]));
 const byId=new Map(included.map(({m})=>[m.actor,m]));
 for(const d of days)for(const {m} of included){
  const at=m.consent.historyFromWorldMs;
  if(at<=start(d.day))d.covered++;else if(at<start(d.day+1))d.partial++;
 }
 const {results}=await db.prepare(`SELECT r.actor,r.command,r.request_id,r.version,r.world_ms,r.delta
  FROM json_each(?) p JOIN society_receipts r ON r.actor=json_extract(p.value,'$[0]')
  WHERE r.version<=? AND r.world_ms BETWEEN json_extract(p.value,'$[1]') AND ?
   AND CASE WHEN json_valid(r.command) THEN
    json_extract(r.command,'$.type') IN ('apply','pay','quit','cancel') OR
    json_extract(r.command,'$.householdSharing.intent.operation')='accept' OR r.delta<0 ELSE 0 END
  ORDER BY r.version LIMIT 1025`).bind(ids,version,s.now).all();
 check(results.length<=1024,'weekly-evidence-limit');
 const events=new Map((s.worldEventRelay?.events??[]).map(e=>[e.source,e]));
 for(const r of results){
  const cmd=JSON.parse(r.command),m=byId.get(r.actor),d=days[localDay(r.world_ms)-first];
  check(d&&m&&cmd.request===r.request_id,'invalid-week-receipt');
  // The initial lease, hiring and wages predate household stamps. Only
  // the first synthetic life is unambiguous without a generation binding.
  if(m.generation!==1&&['apply','pay','quit','cancel'].includes(cmd.type)){d.unconfirmed++;continue}
  if(cmd.type==='homeMarket'&&cmd.op==='rent'&&!cmd.householdTenancy&&cmd.revision===0&&
    r.actor===proof.household.holder&&cmd.unit===proof.household.unit&&s.people[r.actor].lease?.home===proof.household.home){
   if(m.generation!==1){d.unconfirmed++;continue}
   check(natural(cmd.price,1)&&cmd.price===-r.delta,'unverified-initial-rent');
   add(d.paid,'housing',cmd.price);add(d,'paidTotal',cmd.price);continue;
  }
  if(cmd.type==='apply'||r.delta>0&&['pay','quit','cancel'].includes(cmd.type)){
   const e=events.get(JSON.stringify([r.actor,r.request_id])),data=e?.data;
   // A relay may have been rotated. Do not promote a missing employment
   // event, escrow, unrelated credit or nominal offer into household income.
   if(e?.actor!==r.actor||e.confidence!=='confirmed'||e.visibility!=='participant'||e.worldMs!==r.world_ms||
     !natural(data?.firm)||!natural(data.role)){d.unconfirmed++;continue}
   if(cmd.type==='apply'){
    if(e.kind==='job.started'&&cmd.firm===data.firm&&cmd.role===data.role&&r.delta===0)d.jobStarts++;
    else d.unconfirmed++;
   }else if(cmd.type==='quit'?e.kind==='job.left'&&data.finalWageMinor===r.delta:
    e.kind==='work.paid'&&data.amountMinor===r.delta)add(d,'paidWages',r.delta);
   else d.unconfirmed++;
   continue;
  }
  const stamp=cmd.householdDemand??cmd.householdSharing??cmd.householdTenancy??cmd.householdStudy??cmd.householdTransport;
  if(!stamp||stamp.epoch!==proof.epoch||stamp.householdId!==proof.household.id||
   stamp.cid!==m.cid||stamp.generation!==m.generation)continue;
  const intent=stamp.intent;
  check(intent?.requestId===r.request_id&&intent.expectedVersion===r.version-1&&
   natural(intent.expectedHouseholdRevision,1,proof.household.revision)&&
   natural(intent.expectedLifecycleRevision,0,proof.lifecycleRevision),'stale-week-receipt');
  if(cmd.type==='social'&&cmd.op==='accept'&&intent.operation==='accept'&&r.delta===0){d.sharedActivities++;continue}
  const purpose=category(cmd,stamp);
  if(!purpose)continue;
  check(r.delta<0&&(purpose==='medical'||(cmd.price??stamp.price)===-r.delta),'unverified-week-cost');
  add(d.paid,purpose,-r.delta);add(d,'paidTotal',-r.delta);
 }
 return days;
}
export async function readHouseholdWeek(context,authority){
 const base={scope:householdDemandScope,formal:false};
 try{
  let proof;
  const owner=openHouseholdDemand({...context,readProof:async input=>{
   proof=structuredClone(await context.readProof(input));return proof;
  }},authority);
  const {actor,env}=context,db=env.XILE_DB,v=await owner.view();
  if(!v.ok)return v;
  const {h,members}=verifyHouseholdProof(proof,actor,v.version,v.worldMs,authority);
  const {state:s,version}=await readState(db);
  check(version===v.version&&s.now===v.worldMs,'stale-household-week');
  const trip=s.householdTrips?.[actor],food=currentHouseholdFood(v,{day:trip?.day,pending:trip?.pendingMeal});
  const days=await receipts(db,proof,s,version,members);
  const work=opportunities(s,proof.lifecycle,members);
  const current=s.people[h.holder],rented=v.housing.kind==='rented',quote=rented?homeQuote(h.unit,homeInventory(s).demand):null;
  const openStock=v.offers.filter(o=>o.open&&['shop','enterprise'].includes(o.kind)).reduce((n,o)=>n+o.stock,0);
  check(natural(openStock),'unsafe-food-stock');
  const confirmed=await context.readProof({version,worldMs:s.now}),clocks=await readClock(env);
  openHouseholdDemand(context,authority);
  check(env.XILE_DB===db&&same(proof,confirmed)&&clocks.worldMs===s.now&&!clocks.paused&&
    (await db.prepare('SELECT version FROM society_world').first())?.version===version,'week-authority-changed');
  return {...base,ok:true,version,worldMs:s.now,householdRevision:h.revision,lifecycleRevision:proof.lifecycleRevision,
   currency:v.currency,days,work,housing:{...v.housing,termRemaining:rented?current.lease.until-s.tick:null,
    currentRentQuote:quote?.rent??null,autoPay:false},
   food:{needed:food.foodNeeded,source:food.supply,suggestedActivity:food.suggestedActivity,openStock},
   roles:v.roles.map(r=>r.status),employed:v.roles.filter(r=>r.employed).length};
 }catch(e){return {...base,ok:false,code:e.householdCode??'household-week-unavailable'}}
}
