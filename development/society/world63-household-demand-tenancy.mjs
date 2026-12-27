// Explicit re-rental of the SAME surveyed unit after expiration. This does
// not extend the original term, reserve a vacancy, sign a roster or auto-pay.
// The household owner must provide separate signed current and next rosters.
// Both the home transfer and rent use the existing homeMarket action.
import {apartment} from '../../site/city2d-atlas.js';
import {shiftMs} from '../../site/city2d-jobs.js';
import {region,simulate,originY,width} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {residentialUnits} from '../../site/city2d-residential-units.js';
import {act} from './model.mjs';
import {occupationCurrency} from './world63-occupation-economy-contract.mjs';
import {readState,writeState} from './storage.mjs';
import {readClock} from './worker.mjs';
import {homeInventory,homeQuote,homeTerm} from './home-market.mjs';
import {recordSocietyReceipt} from '../freedom/shark/world-events.mjs';
import {openHouseholdDemand} from './world63-household-demand-owner.mjs';
import {verifyHouseholdProof,signedRoster,mappedHouseholdHome,journeyBinding,
 requireHousehold as check} from './world63-household-demand-family.mjs';
import {householdDemandScope,key,natural,planHouseholdBaskets} from './world63-household-demand-plan.mjs';

const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const success=q=>({scope:householdDemandScope,formal:false,ok:true,...q});
const failure=code=>({scope:householdDemandScope,formal:false,ok:false,code});
const parse=q=>{try{return JSON.parse(q)}catch{return null}};
function intent(q){
 const fields=['operation','requestId','expectedVersion','expectedWorldMs','expectedHouseholdRevision',
  'expectedLifecycleRevision','expectedLease'];
 check(q&&Object.keys(q).length===fields.length&&fields.every(k=>Object.hasOwn(q,k))&&
  q.operation==='rentAgain'&&key(q.requestId)&&/^[A-Za-z0-9_-]{16,96}$/.test(q.requestId)&&
  natural(q.expectedVersion,1)&&natural(q.expectedWorldMs)&&natural(q.expectedHouseholdRevision,1)&&
  natural(q.expectedLifecycleRevision)&&key(q.expectedLease),'invalid-rental-intent');
 return Object.fromEntries(fields.map(k=>[k,q[k]]));
}
function approved(proof,actor,authority){
 const {version,worldMs}=proof;
 const {h,members}=verifyHouseholdProof(proof,actor,version,worldMs,authority);
 const g=proof.tenancy,next=g?.next,me=h.members.find(m=>m.actor===actor),token=me.consent;
 check(h.holder===actor&&h.tenure!=='registered'&&natural(h.homeRevision,1)&&members.find(q=>q.m===me).c.age>=18&&
  g?.source==='approved-synthetic-same-unit-rent'&&g.approved===true&&key(g.id)&&/^[A-Za-z0-9_-]{16,96}$/.test(g.id)&&
  g.epoch===proof.epoch&&g.actor===actor&&g.cid===me.cid&&g.generation===me.generation&&
  g.roster===signedRoster(h)&&g.home===h.home&&g.unit===h.unit&&g.homeRevision===h.homeRevision&&
  g.city===h.city&&g.districtId===h.districtId&&g.currency===occupationCurrency&&natural(g.price,1)&&
  natural(g.from)&&natural(g.until,g.from+1)&&g.from<=worldMs&&g.until>worldMs&&
  natural(g.expiry,homeTerm)&&natural(token.maxSameUnitRent)&&next,'rental-not-approved');
 verifyHouseholdProof({...proof,household:next},actor,version,worldMs,authority);
 check(signedRoster(next)===signedRoster({...h,revision:h.revision+1,homeRevision:h.homeRevision+1})&&
  h.members.every(m=>m.consent.allowSameUnitRent===true&&next.members.some(n=>n.actor===m.actor&&
   n.consent.allowSameUnitRent===true&&n.consent.until>worldMs)),'next-roster-not-approved');
 return {h,members,g,me,token,next};
}
function homeEvidence(map,s,h,members,epoch,lease,done){
 const a=apartment(h.unit);
 map.syncFronts(s.firms);map.syncSites(s.development??{});map.syncWorks(s.works??{});
 const tile=map.at(a.i*width,originY(a.j)),lot=tile?.lots.find(x=>x.plotId===a.id);
 const unit=lot&&[...residentialUnits(lot)].find(q=>q.home===h.home&&q.floor===lease.floor&&q.room===lease.room);
 const door=tile?.stops?.[a.id]?.slice(0,2);
 check(a.city===h.city&&unit&&door&&lease.door===a.id&&lot.address?.area?.city===h.city,'rental-home-not-mapped');
 const home={id:a.id,room:a.id+':1',door};
 for(const member of members){
  const {m}=member,p=s.people[m.actor],trip=s.householdTrips?.[m.actor];
  check(p?.cid===m.cid&&p.generation===m.generation&&!p.deceased&&p.lifeStatus!=='deceased'&&p.incident?.stage!=='dead'&&
   !p.homeTitle&&!(m.actor!==h.holder&&p.lease?.until>s.tick),'rental-identity-changed');
  const point=mappedHouseholdHome(map,s,h,member,home);
  // A renewal may rebind a completed home visit to the new lease revision.
  // It must never relocate a traveller or lose a paid, unconsumed meal.
  if(trip&&!done)check(['home','consumed'].includes(trip.phase)&&!trip.pendingMeal&&
   trip.binding===journeyBinding(epoch,h,m)&&trip.motion?.room===home.room&&same(trip.motion.position,point)&&
   same(trip.origin,point)&&same(trip.homeDoor,door),'unfinished-household-trip');
 }
}
function receiptMatches(row,proof){
 const cmd=parse(row?.command),stamp=cmd?.householdTenancy,g=proof.tenancy,h=proof.household;
 return cmd?.type==='homeMarket'&&cmd.op==='rent'&&cmd.unit===h.unit&&cmd.revision===h.homeRevision&&
  cmd.price===g.price&&row.delta===-cmd.price&&cmd.request===row.request_id&&stamp?.epoch===proof.epoch&&
  stamp.householdId===h.id&&stamp.cid===g.cid&&stamp.generation===g.generation&&stamp.nextRevision===g.next.revision&&
  stamp.intent?.expectedLease===g.id&&stamp.intent.requestId===row.request_id&&stamp.intent.expectedVersion===row.version-1;
}
export function openHouseholdLease(context,authority){
 openHouseholdDemand(context,authority);
 const {actor,env}=context,db=env.XILE_DB,first=(sql,...params)=>db.prepare(sql).bind(...params).first();
 let map;
 const rentRow=(id,unit,revision,version)=>first(`SELECT command,request_id,delta,world_ms,version FROM society_receipts
  WHERE actor=? AND version<=? AND delta<0 AND CASE WHEN json_valid(command) THEN
   json_extract(command,'$.type')='homeMarket' AND json_extract(command,'$.op')='rent' AND
   json_extract(command,'$.unit')=? AND json_extract(command,'$.revision')=? ELSE 0 END ORDER BY version DESC LIMIT 1`,
  id,version,unit,revision);
 // Receipt selection is a server-only adapter. Never rewrite the upstream
 // proof. A holder who has already advanced it can remove this adapter.
 function resume(){
  return openHouseholdDemand({...context,readProof:async input=>{
   const proof=structuredClone(await context.readProof(input)),h=proof.household;
   if(!proof.tenancy||proof.tenancy.homeRevision!==h?.homeRevision)return proof;
   const row=await rentRow(h.holder,h.unit,h.homeRevision,input.version);
   if(!row)return proof;
   const g=proof.tenancy,next=g.next;
   // The purchase grant expires independently. Check it at the time of
   // posting and verify the signed next membership at the current head.
   check(g.source==='approved-synthetic-same-unit-rent'&&g.approved===true&&g.epoch===proof.epoch&&
    g.actor===h.holder&&g.home===h.home&&g.unit===h.unit&&g.roster===signedRoster(h)&&
    g.from<=row.world_ms&&g.until>row.world_ms&&row.world_ms<=input.worldMs&&receiptMatches(row,proof)&&
    signedRoster(next)===signedRoster({...h,revision:h.revision+1,homeRevision:h.homeRevision+1})&&
    next.members.every(m=>m.consent?.allowSameUnitRent===true),'rental-receipt-mismatch');
   const selected={...proof,household:next};
   verifyHouseholdProof(selected,actor,input.version,input.worldMs,authority);
   return selected;
  }},authority);
 }
 async function read(){
  let proof;
  const owner=openHouseholdDemand({...context,readProof:async input=>{
   proof=structuredClone(await context.readProof(input));return proof;
  }},authority);
  // The old lease ceases to confer access at expiry. Only the same-unit
  // transaction can continue from this specific refusal.
  const prior=await owner.view();check(prior.ok||prior.code==='home-changed-or-expired',prior.code);
  const {h,members,g,token,next}=approved(proof,actor,authority);
  const {state:s,version,previous}=await readState(db),clock=await readClock(env);
  check(version===proof.version&&s.now===proof.worldMs&&s.now===clock.worldMs&&!clock.paused&&env.XILE_DB===db&&
   s.tick===Math.floor(s.now/shiftMs),'stale-rental-source');
  const account=await first('SELECT deposit,frozen FROM bank_accounts WHERE user_id=?',actor);
  const p=s.people[actor],lease=p?.lease,firm=h.city*12+9,ownerFirm=s.firms[firm];
  const row=await rentRow(actor,h.unit,h.homeRevision-1,version),cmd=parse(row?.command);
  check(natural(account?.deposit)&&[0,1].includes(account.frozen)&&ownerFirm?.city===h.city&&ownerFirm.sector===9&&
   natural(ownerFirm.cash)&&cmd?.type==='homeMarket'&&cmd.request===row.request_id&&
   natural(cmd.price,1)&&row.delta===-cmd.price&&Math.floor(row.world_ms/shiftMs)+homeTerm===g.expiry&&
   lease?.unit===h.unit&&lease.city===h.city&&lease.home===h.home&&!(lease.sharedUntil>s.tick)&&!p.homeTitle,
   'unverified-old-lease');
  const posted=await rentRow(actor,h.unit,h.homeRevision,version),done=!!posted;
  check(done?receiptMatches(posted,proof)&&p.homeRevision===next.homeRevision&&
   lease.until===Math.floor(posted.world_ms/shiftMs)+homeTerm:
   p.homeRevision===h.homeRevision&&lease.until===g.expiry,'rental-receipt-mismatch');
  map??=expand(region(simulate(0)),0,()=>{});
  homeEvidence(map,s,done?next:h,members,proof.epoch,lease,done);
  const {occupied,demand}=homeInventory(s),quote=homeQuote(h.unit,demand),active=lease.until>s.tick;
  const blocked=Object.values(s.people).some(q=>q.birthHome?.home===lease.home||
   q.birthHome?.door===lease.door&&!q.birthHome.home);
  const open=!!ownerFirm.open&&!ownerFirm.sealed,available=!active&&!occupied.has(h.unit)&&!blocked;
  const wallet={currency:g.currency,available:account.deposit,protected:token.protect,paidIncome:0,
   limit:account.frozen?0:token.maxSameUnitRent};
  const housing=planHouseholdBaskets({claims:[{key:'tenant',count:1,wallet,needs:{housing:Number(!active&&!done)}}],
   offers:g.price===quote.rent?[{key:g.id,category:'housing',currency:g.currency,stock:Number(available),price:g.price,open}]:[]
  }).totals.housing;
  const status=done?'re-rented':active?'lease-active':!available?'unit-no-longer-vacant':!open?'landlord-closed':
   g.price!==quote.rent?'rent-changed':!housing.allocated?'preserve-household-budget':
   p.incident||p.assignment||p.work||p.tram||p.suspended?'tenant-busy':'ready';
  const result=success({status,version,worldMs:s.now,householdRevision:done?next.revision:h.revision,
   lifecycleRevision:proof.lifecycleRevision,currency:g.currency,lease:g.id,term:homeTerm,until:lease.until,
   price:done?g.price:quote.rent,housing,occupiedByFamily:active,autoPay:false});
  return {result,proof,h,next,g,account,clock,s,version,previous,firm,ownerFirm,p};
 }
 async function confirm(ctx){
  const proof=await context.readProof({version:ctx.version,worldMs:ctx.s.now}),clock=await readClock(env);
  openHouseholdDemand(context,authority);
  check(env.XILE_DB===db&&same(proof,ctx.proof)&&same(clock,ctx.clock),'rental-authority-changed');
 }
 async function view(){
  try{
   const ctx=await read();await confirm(ctx);
   check((await db.prepare('SELECT version FROM society_world').first())?.version===ctx.version,'stale-rental-source');
   return ctx.result;
  }catch(e){return failure(e.householdCode??'rental-unavailable')}
 }
 async function replay(ctx,r){
  const row=await first('SELECT request_id,command,delta,version FROM society_receipts WHERE actor=? AND request_id=?',actor,r.requestId);
  if(!row)return null;
  check(receiptMatches(row,ctx.proof)&&same(parse(row.command).householdTenancy.intent,r),'rental-request-conflict');
  return success({version:row.version,replayed:true,price:-row.delta,householdRevision:ctx.next.revision});
 }
 async function apply(q){
  try{
   const r=intent(q),ctx=await read(),prior=await replay(ctx,r);
   if(prior){await confirm(ctx);return prior}
   const {version,s,result,h,next,g,p,firm,ownerFirm,clock,previous,account,proof}=ctx;
   check(version===r.expectedVersion&&s.now===r.expectedWorldMs&&g.id===r.expectedLease&&
    result.householdRevision===r.expectedHouseholdRevision&&proof.lifecycleRevision===r.expectedLifecycleRevision,
    'stale-rental-source');
   check(result.status==='ready',result.status);
   const cash=ownerFirm.cash;
   const command={type:'homeMarket',op:'rent',unit:h.unit,revision:h.homeRevision,price:g.price,request:r.requestId,
    householdTenancy:{epoch:proof.epoch,householdId:h.id,cid:g.cid,generation:g.generation,nextRevision:next.revision,intent:r}};
   const delta=act(s,actor,command,null,null,[],null,clock,null,false,env.SOCIETY_HOME_MARKET==='isolated');
   check(delta===-g.price&&ownerFirm.cash-cash===g.price&&natural(ownerFirm.cash)&&p.homeRevision===next.homeRevision&&
    p.lease.home===h.home&&p.lease.unit===h.unit&&p.lease.until===s.tick+homeTerm&&homeInventory(s).occupied.has(h.unit),
    'rental-not-reconciled');
   for(const m of next.members){
    const t=s.householdTrips?.[m.actor];
    if(t)t.binding=journeyBinding(proof.epoch,next,m);
   }
   recordSocietyReceipt(s,{actor,command,delta,worldMs:s.now});
   // The same CAS as the society owner plus a last check for an intervening
   // deposit, identity, vacancy or landlord change outside the world head.
   const currentPeople=JSON.stringify(h.members.map(m=>[m.actor,previous.get('people/'+m.actor)]));
   await confirm(ctx);
   const insert=db.prepare(`INSERT INTO society_receipts VALUES(?,?,?,?,CASE WHEN
    (SELECT count(*) FROM anchor)=1 AND EXISTS(SELECT 1 FROM society_receipts WHERE actor='' AND version=1 AND request_id=?
     AND command='synthetic-household-fixture' AND delta=0)
    AND NOT EXISTS(SELECT 1 FROM sqlite_master WHERE name='household_trial_meta')
    AND (SELECT count(*) FROM sqlite_master WHERE type='trigger' AND name IN ('society_guard','society_post'))=2
    AND NOT EXISTS(SELECT 1 FROM users WHERE id!=username OR password_hash!='' OR password_salt!='' OR created_at!='')
    AND EXISTS(SELECT 1 FROM bank_accounts WHERE user_id=? AND frozen=0 AND deposit=?)
    AND NOT EXISTS(SELECT 1 FROM json_each(?) m LEFT JOIN society_entities p ON p.kind='people'
     AND p.entity_id=json_extract(m.value,'$[0]') WHERE p.body IS NULL OR p.body!=json_extract(m.value,'$[1]'))
    AND NOT EXISTS(SELECT 1 FROM society_entities WHERE kind='people' AND
     (json_extract(body,'$.homeTitle.unit')=? OR (json_extract(body,'$.lease.unit')=? AND json_extract(body,'$.lease.until')>?)
       OR json_extract(body,'$.birthHome.home')=? OR (json_extract(body,'$.birthHome.door')=? AND json_extract(body,'$.birthHome.home') IS NULL)))
    AND EXISTS(SELECT 1 FROM society_entities WHERE kind='firms' AND entity_id=? AND body=?)
    THEN ? ELSE NULL END,?)`).bind(actor,r.requestId,JSON.stringify(command),delta,proof.epoch,actor,account.deposit,
     currentPeople,h.unit,h.unit,s.tick,h.home,p.lease.door,String(firm),previous.get('firms/'+firm),version+1,s.now);
   try{await db.batch([insert,...writeState(db,s,version+1,previous)])}
   catch{return await replay(ctx,r)??failure('atomic-rental-conflict')}
   return success({version:version+1,price:-delta,replayed:false,householdRevision:next.revision});
  }catch(e){return failure(e.householdCode??'rental-unavailable')}
 }
 return Object.freeze({view,apply,resume});
}
