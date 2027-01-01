// Server only. Quotes are disposable. The original society receipt, bank
// trigger, fleet and the optional purchase audit commit as one D1 batch.
import {fleet,quoteCar,secondHand} from '../../site/city2d-fleet.js';
import {registeredOwner} from '../../site/city2d-registered-owner.js';
import {chooseRegisteredDepotBay} from '../../site/city2d-depot-bays.js';
import {vehicleInstanceId} from './world63-registered-vehicle-key.mjs';
import {legalRegisteredPark} from './world63-vehicle-parking.mjs';
import {actualIncomeReadAuthority,equivalenceScale,observedHouseholdIncome} from './world63-c38-income-distribution.mjs';
import {planHouseholdMobility} from './world63-household-mobility.mjs';
import {readFamily,privatePassenger,prepareFamilyTrade} from './world63-family-mobility.mjs';
import {deliverySpace,familyOfferLimit} from './world63-family-mobility-lookup.mjs';
import {familyFleetSnapshot} from './world63-family-mobility-state.mjs';

export const familyCheckoutAuthority=Symbol('verified household vehicle checkout');
const audit='world63_family_vehicle_checkout_v1';
// Separate point reads can use all columns of each distinct constraint,
// even when millions of receipts share the same initial epoch.
const spent=(field)=>[
 ['epoch_id','epoch_at','household_id','budget_revision'],
 ['epoch_id','epoch_at','household_id','need_slot'],
 ['epoch_id','epoch_at','parking_ref']
].map(keys=>'SELECT 1 used FROM '+audit+' WHERE '+keys.map(k=>k+'='+field(k)).join(' AND ')).join(' UNION ALL ');
export const familyCheckoutSchema=Object.freeze([
 `CREATE TABLE ${audit}(
  actor TEXT NOT NULL,request_id TEXT NOT NULL,epoch_id TEXT NOT NULL,epoch_at INTEGER NOT NULL,
  household_id TEXT NOT NULL,cid TEXT NOT NULL,generation INTEGER NOT NULL,
  quote_ref TEXT NOT NULL CHECK(length(quote_ref)=64),
  basis_ref TEXT NOT NULL,budget_revision INTEGER NOT NULL CHECK(budget_revision>=0),
  service_ref TEXT NOT NULL,need_slot TEXT NOT NULL,parking_ref TEXT NOT NULL,operating_ref TEXT NOT NULL,
  model INTEGER NOT NULL,price INTEGER NOT NULL CHECK(price>0),vehicle_id TEXT NOT NULL,
  PRIMARY KEY(actor,request_id),FOREIGN KEY(actor,request_id) REFERENCES society_receipts(actor,request_id),
  UNIQUE(epoch_id,epoch_at,household_id,budget_revision),
  UNIQUE(epoch_id,epoch_at,household_id,need_slot),
  UNIQUE(epoch_id,epoch_at,parking_ref),UNIQUE(quote_ref))`,
 // REPLACE must not be able to erase a prior receipt when SQLite
 // recursive triggers are disabled.
 `CREATE TRIGGER world63_family_vehicle_checkout_no_replace_v1 BEFORE INSERT ON ${audit}
  WHEN EXISTS(${spent(k=>'NEW.'+k)}
   UNION ALL SELECT 1 FROM ${audit} WHERE actor=NEW.actor AND request_id=NEW.request_id
   UNION ALL SELECT 1 FROM ${audit} WHERE quote_ref=NEW.quote_ref)
  BEGIN SELECT RAISE(ABORT,'family checkout history'); END`,
 ...['UPDATE','DELETE'].map(op=>`CREATE TRIGGER world63_family_vehicle_checkout_no_${op.toLowerCase()}_v1
  BEFORE ${op} ON ${audit} BEGIN SELECT RAISE(ABORT,'family checkout history'); END`)
]);

const ok=(v,msg='家庭购车凭证未通过核验')=>{if(!v)throw Error(msg)};
const money=n=>Number.isSafeInteger(n)&&n>=0;
const ref=v=>typeof v==='string'&&/^[A-Za-z0-9][A-Za-z0-9:_-]{0,127}$/.test(v);
const text=v=>typeof v==='string'&&v.length>0&&v.length<=128&&v.trim()===v;
const hold=reason=>({type:'no-purchase',reason,quote:null});
const hash=async v=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',
 new TextEncoder().encode(JSON.stringify(v)))),x=>x.toString(16).padStart(2,'0')).join('');
const same=(a,b)=>a?.cid===b?.cid&&a?.generation===b?.generation;
const roster=family=>JSON.stringify(family.members.map(m=>[m.ordinal,m.cid,m.generation,m.revision,m.stateHash]));
const read=(db,sql,...args)=>db.prepare(sql).bind(...args).first();

function market(state,q,offer){
 const {city,world}=q,{model,listing}=offer??{};
 if(!privatePassenger(model)||!ref(offer.stockRef)||offer.stockVerified!==true)return null;
 const dealer=state.firms[city*12+8],district=state.districts[city];
 if(!dealer?.open||dealer.sealed||!district)return null;
 if(listing===undefined)return {condition:'new',total:quoteCar(model).total,unitId:'catalog:'+city+':'+model};
 const lots=district.preowned?.filter(v=>v.listing===listing)??[];
 const [row]=lots;
 if(lots.length!==1||row.model!==model||!vehicleInstanceId(row.vehicleInstanceId)||
  registeredOwner(row,city)?.role!=='stock'||row.condition<=0||row.loan||row.lease||row.lien||row.impounded||row.stolen||
  row.vehicleParking?.status!=='parked'||!row.vehicleParking.key||
  legalRegisteredPark(world,{...row,city},row.vehicleParking.pose)?.key!==row.vehicleParking.key)return null;
 return {condition:'used',total:secondHand(row,state.now).total,unitId:row.vehicleInstanceId,
  listing,used:row};
}

// Select both places independently. A dealer's free delivery apron
// does not prove a reserved residential or street bay is still free.
function marketWindow(state,q,basis){
 const spaces=[],titles=[];
 if(!Array.isArray(basis?.offers)||basis.offers.length>familyOfferLimit)return {};
 for(const offer of basis.offers){
  const lot=market(state,q,offer);
  if(!lot)continue;
  const {model,right}=offer;
  const delivery=deliverySpace(q.world,q.city,model,lot.used);
  if(!delivery||!Number.isSafeInteger(right?.pose?.x)||!Number.isSafeInteger(right.pose.y))continue;
  spaces.push(delivery,{key:right.key,pose:right.pose,radius:delivery.radius});
  if(lot.used)titles.push(lot.used);
 }
 return {spaces,titles,deliveryCity:q.city};
}

function parking(state,q,{model,right},used){
 if(right?.verified!==true||!ref(right.ref)||right.householdId!==q.householdId||
  !money(right.until)||right.until<=q.worldMs||!money(right.monthlyCost)||
  !Number.isSafeInteger(right.pose?.x)||!Number.isSafeInteger(right.pose?.y)||!Number.isFinite(right.pose?.angle))return null;
 const car={model,city:q.city};
 const spot=legalRegisteredPark(q.world,car,right.pose);
 const bay=chooseRegisteredDepotBay(q.world,car).pickup;
 if(!spot||spot.kind==='depot'||spot.key!==right.key||!bay)return null;
 // The right concerns later parking. Physical delivery remains at the
 // dealer's original bay, never remotely at the household destination.
 const pose=used?.vehicleParking.pose??{x:Math.round(bay.x),y:Math.round(bay.y),angle:bay.heading};
 if(legalRegisteredPark(q.world,car,pose)?.key!==bay.key)return null;
 const occupied=Object.values(state.people).map(p=>p.caravan).filter(Boolean);
 for(const c of occupied)if(c.city===q.city&&!c.vehicleParking||
   used&&(c.vehicleInstanceId===used.vehicleInstanceId||c.plate===used.plate))return null;
 const stock=(state.districts[q.city].preowned??[]).filter(c=>c!==used);
 for(const item of [...occupied.map(c=>c.vehicleParking).filter(Boolean),...stock.map(c=>c.vehicleParking),...q.peers]){
  const p=item?.pose??item;
  if(!Number.isFinite(p?.x)||!Number.isFinite(p?.y)||item.key===spot.key||item.key===bay.key||
   [pose,right.pose].some(v=>Math.hypot(p.x-v.x,p.y-v.y)<=bay.length))return null;
 }
 return {rightKey:spot.key,deliveryKey:bay.key};
}

function cost(offer){
 const {monthlyFuel,serviceVisitsPerYear,operatingEstimateRef}=offer;
 if(!ref(operatingEstimateRef)||!money(monthlyFuel)||!money(serviceVisitsPerYear))return null;
 const {service,insurance}=quoteCar(offer.model);
 const annual=service*serviceVisitsPerYear+insurance;
 if(!money(annual))return null;
 const monthly=monthlyFuel+offer.right.monthlyCost+Math.ceil(annual/12);
 return money(monthly)?monthly:null;
}

function periodIncome(family,period){
 const {members,worldMs}=family;
 if(period?.unit!=='game-month'||!money(period.closedAt)||period.closedAt>worldMs||
   !Array.isArray(period.receipts)||!period.receipts.every(r=>text(r?.id)&&members.some(m=>same(r,m))))return null;
 let gross=0;
 for(const r of period.receipts){
  if(!Number.isSafeInteger(r.amount))return null;
  gross+=Math.abs(r.amount);
  if(!money(gross))return null;
 }
 const size=members.length,older=members.filter(m=>m.age>=14).length;
 const income=observedHouseholdIncome({...period,size,scale:equivalenceScale(older,size-older)},actualIncomeReadAuthority);
 return money(income?.disposableIncome)?income.disposableIncome:null;
}

// Private integration only. Selection cannot post money or issue a title.
export async function selectFamilyOffer(db,q,readBasis,options,authority){
 if(authority!==familyCheckoutAuthority)return null;
 return select(db,q,readBasis,options);
}
async function select(db,q,readBasis,{npc,vacancy,finance}={}){
 const {uid,owner,city,world,peers,epochId,epochAt,householdId,worldVersion,worldMs}=q;
 if(!money(city)||city>=63||!world?.at||!Array.isArray(peers)||q.kind!=='private'||q.clockRunning!==true||
  q.processedMs!==worldMs)return hold('unverified-context');
 const family=await readFamily(db,q);
 const member=family?.members.find(m=>(npc?m.sourceKind==='generated-npc'&&m.ordinal===npc.ordinal&&npc.principalKey===uid&&
  same(m,npc)&&npc.memberRevision===m.revision&&npc.memberHash===m.stateHash:m.sourceKind==='player'&&m.sourceKey===uid)&&same(m,owner)&&
  m.lifeState==='active'&&m.age>=18);
 if(!member||family.members.some(m=>!money(m.age)))return hold('unverified-payer');
 const context={uid,city,epochId,epochAt,householdId,worldVersion,worldMs};
 const evidence=readBasis(db,{...context,members:structuredClone(family.members)});
 const [account,snapshot,basis]=await Promise.all([
  npc?read(db,'SELECT deposit,frozen FROM bank_accounts WHERE user_id IS NULL AND npc_principal_key=?',uid):
   read(db,'SELECT deposit,frozen FROM bank_accounts WHERE user_id=?',uid),
  familyFleetSnapshot(db,[uid],[city*12+8],async state=>({...marketWindow(state,q,await evidence),issueCity:npc?city:undefined})),evidence
 ]);
 if(account?.frozen!==0||!money(account.deposit))return hold('unavailable-payer-balance');
 const {state,version}=snapshot;
 if(npc){
  if(state.people[uid]||!npc.nativeMarketAccount||npc.deposit!==account.deposit||!npc.actor||
   npc.worldVersion!==worldVersion||npc.worldMs!==worldMs)return hold('unverified-principal');
  state.people[uid]={...npc.actor,cid:npc.cid,generation:npc.generation};
 }
 const payer=state.people[uid];
 if(vacancy&&payer&&!Object.hasOwn(payer,'caravan'))payer.caravan=null;
 if(version!==worldVersion||state.now!==worldMs||!same(payer,member)||payer.caravan!==null||payer.ride||
  payer.incident||payer.suspended||payer.deceased)return hold('ineligible-payer');
 // Only a provider whose evidence is invalidated on a world version change
 // may use this route. Never read facts, consent or a ledger from a client.
 if(basis?.verified!==true||basis.fence!=='world-head'||!Object.keys(context).every(k=>basis[k]===context[k])||
  !same(basis.payer,member)||!Array.isArray(basis.members)||basis.members.length!==family.members.length||
  !family.members.every(m=>basis.members.some(n=>same(n,m)&&n.revision===m.revision&&n.ordinal===m.ordinal))||
  !money(basis.until)||basis.until<=worldMs)return hold('stale-basis');
 const {period,budget,need,offers,driver}=basis;
 if(driver?.licensed!==true||!money(driver.until)||driver.until<=worldMs||
  !family.members.some(m=>same(m,driver)&&m.lifeState==='active'&&m.age>=18))return hold('no-verified-driver');
 const income=periodIncome(family,period);
 if(income===null||period.model===true||!money(budget?.cashLimit))return hold('unverified-household-ledger');
 const {basisRef,revision,cashLimit,protectedReserve,monthlyEssential,monthlyFleetCost}=budget;
 const household={id:householdId,basisRef,revision,cash:Math.min(account.deposit,cashLimit),protectedReserve,
  monthlyEssential,monthlyFleetCost,settledMonthlyIncome:income};
 if(!Array.isArray(offers)||offers.length>familyOfferLimit)return hold('no-verified-market');
 const choices=[];
 for(const offer of offers){
  const lot=market(state,q,offer);
  if(!lot)continue;
  const space=parking(state,q,offer,lot.used);
  if(!space)continue;
  const monthlyOwnershipCost=cost(offer);
  if(!money(monthlyOwnershipCost))continue;
  const {condition,total,unitId,listing,used}=lot;
  const {model,right,stockRef,operatingEstimateRef}=offer;
  const order=condition==='new'?{type:'registerCar',city,model,price:total}:{type:'buyUsed',city,listing,price:total};
  const quoteRef=await hash(['household-checkout-v1',epochId,epochAt,uid,member.cid,member.generation,driver.cid,driver.generation,roster(family),
   household,period.closedAt,need?.serviceRef,need?.slot,need?.requiredTrips,need?.tripsCoveredByCurrentFleet,
   need?.tripsCoveredByAlternatives,need?.monthlyAlternativeCost,order,unitId,used?.condition,used?.vehicleParking?.revision,
   stockRef,operatingEstimateRef,monthlyOwnershipCost,right.ref,right.until,space]);
  choices.push({quoteRef,unitId,condition,total,model,order,stockVerified:true,rightVerified:true,
   bayRightRef:right.ref,operatingEstimateRef,monthlyOwnershipCost,delivery:space.deliveryKey});
 }
 let payment=null;
 if(finance){
  // Only a single authorized stock unit can be financed. The debt is
  // not savings, and its worst month reduces actual running headroom.
  if(choices.length!==1)return hold('unverified-credit');
  const offer=choices[0];
  payment=await finance({household,offer,deposit:account.deposit});
  if(!payment||!money(payment.principal)||payment.principal<=0||payment.principal>=offer.total||
    !money(payment.totalDue)||payment.totalDue<payment.principal||!money(payment.peak)||!payment.peak||
    payment.peak>Math.floor(income/5)||household.cash<=protectedReserve||
    household.cash-protectedReserve>=offer.total)return hold('credit-not-affordable');
  const financingCost=payment.totalDue-payment.principal;
  if(need?.tripsCoveredByAlternatives>=need?.requiredTrips-need?.tripsCoveredByCurrentFleet&&
    offer.total+financingCost+12*offer.monthlyOwnershipCost>=12*need.monthlyAlternativeCost)return hold('existing-travel-alternatives');
  household.cash+=payment.principal;
  household.monthlyFleetCost+=payment.peak;
  offer.quoteRef=await hash([offer.quoteRef,payment]);
 }
 const plan=planHouseholdMobility({household,need,offers:choices});
 if(plan.type!=='purchase-candidate')return hold(plan.reason);
 const chosen=choices.find(c=>c.quoteRef===plan.quoteRef);
 const consumed=await read(db,spent(()=>'?')+' LIMIT 1',epochId,epochAt,householdId,revision,
  epochId,epochAt,householdId,plan.necessitySlot,epochId,epochAt,chosen.bayRightRef);
 if(consumed)return hold('already-settled');
 const quote={ref:chosen.quoteRef,condition:chosen.condition,total:chosen.total,monthlyCost:plan.monthlyCost,
  name:(chosen.condition==='new'?'新车 · ':'二手车 · ')+fleet[chosen.model][0]};
 return {type:plan.type,quote,chosen,plan,payment,service:need.serviceRef,deposit:account.deposit,family,state,basis};
}

// A zero-row INSERT SELECT would silently commit the debit. Force a NOT
// NULL violation on any mismatch after the original bank and title writes.
export function familyCheckoutEvidence(db,q,result){
 const {chosen:c,plan,deposit,service}=result;
 const {uid,request,epochId,epochAt,householdId,owner,worldVersion,worldMs}=q;
 const command=JSON.stringify({type:'familyTrade',epochId,epochAt,owner:{cid:owner.cid,generation:owner.generation},order:c.order});
 return db.prepare(`INSERT INTO ${audit}(actor,request_id,epoch_id,epoch_at,household_id,cid,generation,quote_ref,
  basis_ref,budget_revision,service_ref,need_slot,parking_ref,operating_ref,model,price,vehicle_id)
 VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,(
  SELECT json_extract(p.body,'$.caravan.vehicleInstanceId') FROM society_receipts r
   JOIN society_world w ON w.singleton=1 AND w.version=r.version
   JOIN society_entities p ON p.kind='people' AND p.entity_id=r.actor AND p.revision=r.version
   JOIN bank_accounts b ON b.user_id=r.actor AND b.frozen=0
   WHERE r.actor=? AND r.request_id=? AND r.command=? AND r.version=? AND r.world_ms=? AND r.delta=?
    AND b.deposit=? AND json_extract(p.body,'$.cid')=? AND json_extract(p.body,'$.generation')=?
    AND json_extract(p.body,'$.caravan.model')=? AND json_extract(p.body,'$.caravan.vehicleParking.status')='parked'
    AND json_extract(p.body,'$.caravan.vehicleParking.key')=?
    AND (? IS NULL OR json_extract(p.body,'$.caravan.vehicleInstanceId')=?)
 ))`).bind(uid,request,epochId,epochAt,householdId,owner.cid,owner.generation,c.quoteRef,
   plan.basisRef,plan.householdRevision,service,plan.necessitySlot,c.bayRightRef,c.operatingEstimateRef,c.model,c.total,
   uid,request,command,worldVersion+1,worldMs,-c.total,deposit-c.total,owner.cid,owner.generation,c.model,c.delivery,
   c.condition==='used'?c.unitId:null,c.unitId);
}

export function createFamilyCheckout({readBasis}={},authority){
 if(authority!==familyCheckoutAuthority||typeof readBasis!=='function')return null;
 async function quote(db,q){
  const {type,reason,quote}=await select(db,q,readBasis);
  return quote?{type,quote}:hold(reason);
 }
 // Collapse only simultaneous identical confirmations on this D1 binding.
 // Another worker or a later retry always goes through the durable guard.
 const ongoing=new WeakMap();
 async function confirm(db,q,input){
  const {uid,request,owner,householdId,epochId,epochAt}=q;
  ok(text(uid)&&text(request)&&text(owner?.cid)&&money(owner.generation)&&owner.generation>0&&q.consent===true);
  ok(input&&Object.getPrototypeOf(input)===Object.prototype&&Object.keys(input).length===1&&
    Object.hasOwn(input,'quoteRef')&&typeof input.quoteRef==='string'&&/^[0-9a-f]{64}$/.test(input.quoteRef),'报价字段不符');
  const {quoteRef}=input;
  const key=JSON.stringify([epochId,epochAt,uid,owner.cid,owner.generation,householdId,
   q.worldVersion,q.worldMs,request,quoteRef]);
  if(!ongoing.has(db))ongoing.set(db,new Map());
  const pending=ongoing.get(db);
  if(pending.has(key))return {...await pending.get(key),replayed:true};
  const result=settle(db,q,quoteRef);
  pending.set(key,result);
  try{return await result}finally{pending.delete(key)}
 }
 async function settle(db,q,quoteRef){
  const {uid,request,owner,householdId,epochId,epochAt}=q;
  const posted=async()=>{
   const row=await read(db,`SELECT a.*,r.version,r.delta FROM ${audit} a
    JOIN society_receipts r USING(actor,request_id) WHERE actor=? AND request_id=?`,uid,request);
   if(!row)return null;
   ok(row.cid===owner.cid&&row.generation===owner.generation&&row.quote_ref===quoteRef&&row.household_id===householdId&&
    row.epoch_id===epochId&&row.epoch_at===epochAt&&row.delta===-row.price,'订单号已使用');
   return {ok:true,replayed:true,version:row.version,delta:row.delta};
  };
  const prior=await posted();
  if(prior)return prior;
  try{
   const result=await select(db,q,readBasis);
   ok(result.quote?.ref===quoteRef,'家庭预算、行程或报价已变化');
   const batch=await prepareFamilyTrade(db,q,result.chosen.order,result.family);
   await db.batch([...batch,familyCheckoutEvidence(db,q,result)]);
   return {ok:true,replayed:false,version:q.worldVersion+1,delta:-result.chosen.total};
  }catch(error){
   const saved=await posted();
   if(saved)return saved;
   throw error;
  }
 }
 return Object.freeze({quote,confirm});
}
