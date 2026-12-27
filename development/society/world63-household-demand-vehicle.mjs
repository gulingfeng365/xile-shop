// Opt-in household transport asset for a private synthetic world. This is
// the existing dealer's remote title transfer, after a work trip and meal.
// No vehicle is spawned, moved, parked or licensed for driving. No trip,
// ticket, seat reservation or access to another person's funds is implied.
import {fleet,parseFleetPlate,permitted,secondHand,specialPermit} from '../../site/city2d-fleet.js';
import {activeDepotTitle} from '../../site/city2d-depot-title.js';
import {localDay} from '../../site/city2d-leisure.js';
import {address} from '../../site/city2d-jobs.js';
import {vehicleInstanceId} from './world63-registered-vehicle-key.mjs';
import {readState,writeState} from './storage.mjs';
import {readClock} from './worker.mjs';
import {act} from './model.mjs';
import {homeInventory,homeQuote} from './home-market.mjs';
import {walkingPresenceSince} from './presence.mjs';
import {recordSocietyReceipt} from '../freedom/shark/world-events.mjs';
import {openHouseholdDemand} from './world63-household-demand-owner.mjs';
import {requireHousehold as check} from './world63-household-demand-family.mjs';
import {householdDemandScope,key,natural,planHouseholdBaskets} from './world63-household-demand-plan.mjs';

const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const success=q=>({scope:householdDemandScope,formal:false,ok:true,...q});
const failure=code=>({scope:householdDemandScope,formal:false,ok:false,code});
const readCommand=s=>{try{return JSON.parse(s)}catch{return null}};
function intent(q){
 const fields=['operation','requestId','expectedVersion','expectedWorldMs','expectedHouseholdRevision',
  'expectedLifecycleRevision','expectedOffer'];
 check(q&&Object.keys(q).length===fields.length&&fields.every(k=>Object.hasOwn(q,k))&&
  q.operation==='buyUsed'&&key(q.requestId)&&/^[A-Za-z0-9_-]{16,96}$/.test(q.requestId)&&
  natural(q.expectedVersion,1)&&natural(q.expectedWorldMs)&&natural(q.expectedHouseholdRevision,1)&&
  natural(q.expectedLifecycleRevision)&&key(q.expectedOffer),'invalid-transport-intent');
 return Object.fromEntries(fields.map(k=>[k,q[k]]));
}
function commuteCompleted(s,actor,member,v,paid,location){
 const j=v.journey,t=s.householdTrips?.[actor],p=s.people[actor],cmd=readCommand(paid?.command);
 if(!j||j.reason!=='work'||j.phase!=='consumed'||!v.mealConsumedToday||v.food.needed||v.medical.needed||
  j.crossedDoors!==4||!(j.walkedMetres>0)||j.rooms.at(-1)!==j.room||j.rooms[0]!==j.room||
  !same(t.motion.position,t.origin)||t.localId!==member.localId||t.day!==localDay(s.now)||
  location?.room!==j.room||location.x!==j.x||location.y!==j.y||location.vehicle!==0||
  !(location.seen>walkingPresenceSince())||p.work||p.assignment||p.ride||p.tram||p.incident||p.suspended||
  !natural(p.firm)||!natural(p.role)||cmd?.type!=='pay'||cmd.request!==paid.request_id||
  paid.version<=t.arrivedVersion||paid.world_ms<t.arrivedAt||paid.world_ms>s.now||
  localDay(paid.world_ms)!==t.day)return false;
 const event=s.worldEventRelay?.events?.find(e=>e.source===JSON.stringify([actor,paid.request_id]));
 const unit=s.firms[p.firm];
 return unit?.open&&!unit.sealed&&t.destination===address(unit.city,unit.sector).id&&
  event?.kind==='work.paid'&&event.confidence==='confirmed'&&event.visibility==='participant'&&
  event.actor===actor&&event.worldMs===paid.world_ms&&event.data?.firm===p.firm&&event.data.role===p.role&&
  event.data.amountMinor===paid.delta&&!event.data.settlement;
}
function grantFor(proof,actor,v){
 const h=proof.household,m=h.members.find(q=>q.actor===actor),g=proof.transport,token=m.consent;
 const link=proof.lifecycle.metadata.find(q=>q.memberKeys?.includes(actor));
 const worker=proof.lifecycle.career.cohorts.find(q=>q.id===link?.cohortId);
 check(h.holder===actor&&worker?.age>=18&&worker.status.startsWith('employed:')&&
  token.allowOwnTransport===true&&natural(token.maxTransportPurchase)&&
  g?.source==='approved-synthetic-used-vehicle'&&g.approved===true&&g.epoch===proof.epoch&&key(g.id)&&/^[A-Za-z0-9_-]{16,96}$/.test(g.id)&&
  g.actor===actor&&g.cid===m.cid&&g.generation===m.generation&&g.roster===token.roster&&
  g.city===h.city&&g.districtId===h.districtId&&g.currency===v.currency&&
  natural(g.listing,1)&&natural(g.saleVersion,2,v.version)&&vehicleInstanceId(g.vehicleInstanceId)&&
  parseFleetPlate(g.plate)?.city===h.city&&natural(g.model,0,fleet.length-1)&&!specialPermit(g.model)&&
  natural(g.price,1)&&natural(g.from)&&natural(g.until,g.from+1)&&g.from<=v.worldMs&&g.until>v.worldMs,
  'transport-not-approved');
 return {h,m,g,token};
}
function verifiedListing(s,g,sale){
 const found=s.districts[g.city].preowned?.filter(q=>q.listing===g.listing)??[];
 if(!found.length)return null;
 const item=found[0],cmd=readCommand(sale?.command);
 check(found.length===1&&item.plate===g.plate&&item.vehicleInstanceId===g.vehicleInstanceId&&item.model===g.model&&
  !item.legacyPlateUnknown&&natural(item.condition,10,100)&&natural(item.purchased,0,s.now)&&
  natural(item.insuredUntil)&&natural(item.invoice?.retail,1)&&natural(item.invoice.insurance)&&
  natural(item.priorTrips)&&natural(item.deliveries)&&!item.rentedUntil&&
  cmd?.type==='sellCar'&&cmd.request===sale.request_id&&cmd.plate===g.plate&&sale.delta>0&&
  sale.world_ms>=item.purchased&&sale.world_ms<=s.now,'unverified-vehicle');
 // Refuse an ambiguous owner, plate or instance anywhere in the isolated
 // stock, including a stale cross-city copy. Never repair an old title here.
 const duplicate=q=>q&&q!==item&&(q.plate===item.plate||q.vehicleInstanceId===item.vehicleInstanceId);
 check(!s.districts.some(d=>d.preowned?.some(duplicate))&&
  !Object.values(s.people).some(p=>duplicate(p.caravan)),'ambiguous-vehicle');
 const quote=secondHand(item,s.now);
 check(natural(quote.total,1)&&natural(quote.asking,1)&&natural(quote.transfer)&&natural(quote.insurance)&&
  quote.asking+quote.transfer+quote.insurance===quote.total,'unverified-price');
 return quote;
}

export function openHouseholdVehicle(context,authority){
 openHouseholdDemand(context,authority);
 const {actor,env}=context,db=env.XILE_DB;
 const first=(sql,...params)=>db.prepare(sql).bind(...params).first();
 async function read(){
  let proof;
  const owner=openHouseholdDemand({...context,readProof:async input=>{
   proof=structuredClone(await context.readProof(input));return proof;
  }},authority);
  const v=await owner.view();check(v.ok,v.code??'household-unavailable');
  const {h,m,g,token}=grantFor(proof,actor,v);
  const {state:s,version,previous}=await readState(db),clock=await readClock(env);
  check(version===v.version&&s.now===v.worldMs&&clock.worldMs===s.now&&!clock.paused&&env.XILE_DB===db,
   'stale-transport-source');
  const account=await first('SELECT deposit,frozen FROM bank_accounts WHERE user_id=?',actor);
  const location=await first('SELECT room,x,y,vehicle,seen FROM society_presence WHERE actor=?',actor);
  const paid=await first(`SELECT command,request_id,delta,world_ms,version FROM society_receipts
   WHERE actor=? AND delta>0 AND CASE WHEN json_valid(command) THEN json_extract(command,'$.type')='pay' ELSE 0 END
   ORDER BY version DESC LIMIT 1`,actor);
  const sale=await first(`SELECT command,request_id,delta,world_ms FROM society_receipts WHERE version=?
   AND actor!='' AND actor NOT IN(SELECT value FROM json_each(?)) AND delta>0`,g.saleVersion,JSON.stringify(h.members.map(m=>m.actor)));
  const p=s.people[actor],d=s.districts[h.city],firm=h.city*12+8,shop=s.firms[firm];
  check(p?.cid===m.cid&&p.generation===m.generation&&shop?.sector===8&&shop.city===h.city&&
   natural(account?.deposit)&&[0,1].includes(account.frozen)&&natural(d?.dealer)&&natural(s.treasury),'unverified-dealer');
  const quote=verifiedListing(s,g,sale);
  let owned=false;
  if(p.caravan?.vehicleInstanceId===g.vehicleInstanceId){
   const posted=await first(`SELECT command,request_id,delta,version FROM society_receipts
    WHERE actor=? AND version>? AND version<=? AND delta<0 AND CASE WHEN json_valid(command)
     THEN json_extract(command,'$.type')='buyUsed' AND json_extract(command,'$.householdTransport.saleVersion')=? ELSE 0 END
    ORDER BY version DESC LIMIT 1`,actor,g.saleVersion,version,g.saleVersion);
   const cmd=readCommand(posted?.command),stamp=cmd?.householdTransport;
   owned=p.caravan.plate===g.plate&&p.caravan.model===g.model&&p.caravan.city===h.city&&
    p.caravan.paid===g.price&&cmd?.request===posted?.request_id&&cmd?.city===g.city&&cmd.listing===g.listing&&
    cmd.price===g.price&&posted.delta===-g.price&&stamp?.epoch===proof.epoch&&stamp.householdId===h.id&&
    stamp.cid===m.cid&&stamp.generation===m.generation&&stamp.intent?.expectedOffer===g.id&&
    stamp.intent.expectedVersion===posted.version-1;
  }
  const settled=commuteCompleted(s,actor,m,v,paid,location);
  // A durable purchase protects a full future rent even before it is due.
  // The salary was paid to the account already. Do not add it again.
  const rent=v.housing.kind==='rented'?homeQuote(h.unit,homeInventory(s).demand).rent:0;
  const reserve=token.protect+Math.max(rent,v.housing.renewalReserve)+v.food.priceTotal;
  check(natural(reserve),'unverified-transport-reserve');
  const seats=fleet[g.model][5],capacity=natural(seats,h.members.length);
  const wallet={currency:v.currency,available:account.deposit,paidIncome:settled?paid.delta:0,protected:reserve,
   limit:account.frozen||!settled||p.caravan?0:token.maxTransportPurchase};
  const open=!!shop.open&&!shop.sealed&&capacity&&permitted(g.model,p,s.firms[p.firm]);
  const transport=planHouseholdBaskets({claims:[{key:'commuter',count:1,wallet,needs:{transport:Number(!owned)}}],
   offers:quote&&quote.total!==g.price?[]:[{key:g.id,category:'transport',currency:v.currency,
    stock:Number(!!quote),price:g.price,open}]}).totals.transport;
  const status=owned?'transferred':p.caravan?'existing-vehicle':!capacity?'insufficient-seats':
   !open?'dealer-unavailable':!quote?'sold-out':quote.total!==g.price?'transport-price-changed':
   !settled?'completed-commute-and-meal-required':!transport.allocated?'preserve-household-budget':'ready';
  const result=success({status,version,worldMs:s.now,householdRevision:h.revision,lifecycleRevision:v.lifecycleRevision,
   offer:g.id,price:quote?.total??null,stock:Number(!!quote),currency:v.currency,seats,transport,
   titleTransferred:owned,transportServiceProvided:false});
  return {result,proof,clock,version,previous,s,h,m,g,account,location,sale,quote,firm,p,d};
 }
 async function confirm(ctx){
  const proof=await context.readProof({version:ctx.version,worldMs:ctx.clock.worldMs}),clock=await readClock(env);
  openHouseholdDemand(context,authority);
  check(env.XILE_DB===db&&same(ctx.proof,proof)&&same(ctx.clock,clock),'transport-authority-changed');
 }
 async function view(){
  try{
   const ctx=await read();await confirm(ctx);
   check((await db.prepare('SELECT version FROM society_world').first())?.version===ctx.version,'stale-transport-source');
   return ctx.result;
  }catch(e){return failure(e.householdCode??'transport-unavailable')}
 }
 async function replay(ctx,r){
  const row=await first('SELECT command,delta,version FROM society_receipts WHERE actor=? AND request_id=?',actor,r.requestId);
  if(!row)return null;
  const cmd=readCommand(row.command),stamp=cmd?.householdTransport;
  check(cmd?.type==='buyUsed'&&cmd.city===ctx.h.city&&cmd.listing===ctx.g.listing&&cmd.price===ctx.g.price&&
   cmd.request===r.requestId&&row.delta===-cmd.price&&row.version===r.expectedVersion+1&&
   stamp?.epoch===ctx.proof.epoch&&stamp.householdId===ctx.h.id&&stamp.cid===ctx.m.cid&&
   stamp.generation===ctx.m.generation&&stamp.saleVersion===ctx.g.saleVersion&&
   r.expectedOffer===ctx.g.id&&same(stamp.intent,r),'transport-request-conflict');
  return success({version:row.version,replayed:true,price:-row.delta,transportServiceProvided:false});
 }
 async function apply(input){
  try{
   const r=intent(input),ctx=await read(),prior=await replay(ctx,r);
   if(prior){await confirm(ctx);return prior}
   const {version,s,previous,h,m,g,account,location,sale,quote,firm,p,d,result}=ctx;
   check(version===r.expectedVersion&&s.now===r.expectedWorldMs&&r.expectedOffer===g.id&&
    h.revision===r.expectedHouseholdRevision&&result.lifecycleRevision===r.expectedLifecycleRevision,'stale-transport-source');
   check(result.status==='ready',result.status);
   const {dealer,preowned}=d,available=preowned.length,treasury=s.treasury,before=JSON.stringify(d);
   const command={type:'buyUsed',city:h.city,listing:g.listing,price:quote.total,request:r.requestId,
    householdTransport:{epoch:ctx.proof.epoch,householdId:h.id,cid:m.cid,generation:m.generation,saleVersion:g.saleVersion,intent:r}};
   const delta=act(s,actor,command,null,location);
   const title=activeDepotTitle({me:p,now:s.now},model=>permitted(model,p,s.firms[p.firm]),g.model);
   check(delta===-quote.total&&title?.plate===g.plate&&title.city===h.city&&
    p.caravan.vehicleInstanceId===g.vehicleInstanceId&&p.caravan.paid===-delta&&
    d.preowned.length===available-1&&!d.preowned.some(x=>x.listing===g.listing)&&
    natural(d.dealer)&&natural(s.treasury)&&d.dealer-dealer===quote.asking&&
    s.treasury-treasury===quote.transfer+quote.insurance,'transport-not-reconciled');
   recordSocietyReceipt(s,{actor,command,delta,worldMs:s.now});
   await confirm(ctx);
   const insert=db.prepare(`INSERT INTO society_receipts VALUES(?,?,?,?,CASE WHEN
    EXISTS(SELECT 1 FROM society_receipts WHERE actor='' AND version=1 AND request_id=? AND command='synthetic-household-fixture' AND delta=0)
    AND NOT EXISTS(SELECT 1 FROM sqlite_master WHERE name='household_trial_meta')
    AND (SELECT count(*) FROM sqlite_master WHERE type='trigger' AND name IN('society_guard','society_post'))=2
    AND NOT EXISTS(SELECT 1 FROM users WHERE id!=username OR password_hash!='' OR password_salt!='' OR created_at!='')
    AND EXISTS(SELECT 1 FROM bank_accounts WHERE user_id=? AND frozen=0 AND deposit=?)
    AND EXISTS(SELECT 1 FROM society_presence WHERE actor=? AND room=? AND x=? AND y=? AND vehicle=0 AND seen>?)
    AND EXISTS(SELECT 1 FROM society_world WHERE version=? AND json_extract(body,?)=?)
    AND (SELECT count(*) FROM society_world w,json_each(w.body,'$.districts') d,json_each(d.value,'$.preowned') c
      WHERE json_extract(c.value,'$.vehicleInstanceId')=? OR json_extract(c.value,'$.plate')=?)=1
    AND NOT EXISTS(SELECT 1 FROM society_entities WHERE kind='people'
      AND (json_extract(body,'$.caravan.vehicleInstanceId')=? OR json_extract(body,'$.caravan.plate')=?))
    AND EXISTS(SELECT 1 FROM society_receipts WHERE version=? AND command=? AND delta=?)
    AND EXISTS(SELECT 1 FROM society_entities WHERE kind='people' AND entity_id=? AND body=?)
    AND EXISTS(SELECT 1 FROM society_entities WHERE kind='firms' AND entity_id=? AND body=?)
    THEN ? ELSE NULL END,?)`).bind(actor,r.requestId,JSON.stringify(command),delta,ctx.proof.epoch,
    actor,account.deposit,actor,location.room,location.x,location.y,walkingPresenceSince(),
    version,'$.districts['+h.city+']',before,g.vehicleInstanceId,g.plate,g.vehicleInstanceId,g.plate,
    g.saleVersion,sale.command,sale.delta,actor,previous.get('people/'+actor),
    String(firm),previous.get('firms/'+firm),version+1,s.now);
   try{await db.batch([insert,...writeState(db,s,version+1,previous)])}
   catch{return await replay(ctx,r)??failure('atomic-transport-conflict')}
   return success({version:version+1,replayed:false,price:-delta,transportServiceProvided:false});
  }catch(e){return failure(e.householdCode??'transport-unavailable')}
 }
 return Object.freeze({view,apply});
}
