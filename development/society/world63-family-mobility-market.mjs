// The market owner records an already approved household decision. This
// service neither signs a budget nor turns a C38 tendency into consent.
import {marketBays} from './world63-family-mobility-bay-fence.mjs';
import {readFamily,familyCivilFence} from './world63-family-mobility-roster.mjs';
import {privatePassenger} from './world63-family-mobility.mjs';
import {readFamilyLicence,readFamilyParking,verifiedVacancy} from './world63-family-mobility-rights.mjs';
import {readFormalNpcPrincipal,formalNpcEconomyPrincipalAuthority} from './world63-formal-npc-economy-principal.mjs';
import {createNationalVehicleRegister} from './world63-family-vehicle-feed-national.mjs';
import {familyVehicleReadAuthority} from './world63-family-vehicle-feed-core.mjs';
import {familyRightsFence} from './world63-family-mobility-fence.mjs';
import {selectFamilyOffer,familyCheckoutAuthority} from './world63-family-mobility-checkout.mjs';

export const familyMarketOffice=Symbol('approved household decisions and stock');
const orders='world63_family_market_v1',withdrawals='world63_family_market_cancel_v1';
const clean=(table,key)=>[
 `CREATE TRIGGER ${table}_insert BEFORE INSERT ON ${table}
  WHEN EXISTS(SELECT 1 FROM ${table} WHERE ${key}=NEW.${key})
  BEGIN SELECT RAISE(ABORT,'family_market_duplicate'); END`,
 ...['UPDATE','DELETE'].map(op=>`CREATE TRIGGER ${table}_no_${op} BEFORE ${op} ON ${table}
  BEGIN SELECT RAISE(ABORT,'family_market_history'); END`)
];
export const familyMarketSchema=Object.freeze([
 `CREATE TABLE ${orders}(
  seq INTEGER PRIMARY KEY AUTOINCREMENT,approval TEXT NOT NULL UNIQUE,
  epoch_id TEXT NOT NULL,epoch_at INTEGER NOT NULL,manifest_id TEXT NOT NULL,household_id TEXT NOT NULL,
  ordinal INTEGER NOT NULL,cid TEXT NOT NULL,generation INTEGER NOT NULL,source_kind TEXT NOT NULL,
  issued_version INTEGER NOT NULL,issued_ms INTEGER NOT NULL,until_ms INTEGER NOT NULL,
  terms TEXT NOT NULL CHECK(json_valid(terms)))`,
 `CREATE INDEX world63_family_market_by_member_v1 ON ${orders}(epoch_id,epoch_at,ordinal,seq)`,
 `CREATE INDEX world63_family_market_queue_v1 ON ${orders}(epoch_id,epoch_at,source_kind,seq)`,
 `CREATE TABLE ${withdrawals}(approval TEXT PRIMARY KEY NOT NULL REFERENCES ${orders}(approval),evidence TEXT NOT NULL)`,
 ...clean(orders,'approval'),...clean(withdrawals,'approval'),
 `CREATE TRIGGER world63_family_market_keep_seq_v1 BEFORE INSERT ON ${orders}
   WHEN NEW.seq>0 AND EXISTS(SELECT 1 FROM ${orders} WHERE seq=NEW.seq)
   BEGIN SELECT RAISE(ABORT,'family_market_history'); END`,
 `CREATE TABLE world63_family_stock_sales_v1(
  stock_ref TEXT PRIMARY KEY NOT NULL,approval TEXT NOT NULL UNIQUE REFERENCES ${orders}(approval),
  actor TEXT NOT NULL,request_id TEXT NOT NULL,FOREIGN KEY(actor,request_id)
   REFERENCES world63_family_vehicle_checkout_v1(actor,request_id))`,
 ...clean('world63_family_stock_sales_v1','stock_ref'),
 `CREATE TRIGGER world63_family_stock_keep_approval_v1 BEFORE INSERT ON world63_family_stock_sales_v1
  WHEN EXISTS(SELECT 1 FROM world63_family_stock_sales_v1 WHERE approval=NEW.approval)
  BEGIN SELECT RAISE(ABORT,'family_stock_history'); END`,
 `CREATE INDEX world63_family_monthly_receipts_v1 ON society_receipts(actor,world_ms,version) WHERE delta<>0`
]);
const ok=(value,msg='家庭购车授权不完整')=>{if(!value)throw Error(msg)};
const read=(db,sql,...a)=>db.prepare(sql).bind(...a).first();
const code=x=>typeof x==='string'&&/^[a-zA-Z0-9][a-zA-Z0-9:_-]{0,127}$/.test(x);
const nat=x=>Number.isSafeInteger(x)&&x>=0;
const memberRef=m=>[m.ordinal,m.cid,m.generation,m.revision,m.stateHash];
const day=86400000;
const key=(q,m)=>[q.epochId,q.epochAt,q.manifestId,q.householdId,m.ordinal,m.cid,m.generation,m.sourceKind];
const where='epoch_id=? AND epoch_at=? AND manifest_id=? AND household_id=? AND ordinal=? AND cid=? AND generation=? AND source_kind=?';
const unspent=`NOT EXISTS(SELECT 1 FROM ${withdrawals} c WHERE c.approval=a.approval)
 AND NOT EXISTS(SELECT 1 FROM world63_family_stock_sales_v1 s WHERE s.approval=a.approval)`;

export async function approveFamilyPurchase(db,q,proof,authority){
 ok(authority===familyMarketOffice&&proof?.verified===true&&proof.consent===true&&proof.completePeriod===true&&
  proof.stockVerified===true&&proof.budgetApproved===true&&proof.travelVerified===true&&
  ['epochId','epochAt','manifestId','householdId','worldVersion','worldMs'].every(k=>proof[k]===q[k]));
 const {approval,ordinal,cid,generation,driverOrdinal,city,model,listing,stockRef,bayKey,monthlyFuel,
  serviceVisitsPerYear,operatingEstimateRef,until,from,closedAt,budget,need,maxPrice,finance}=proof;
 ok(code(approval)&&code(stockRef)&&code(operatingEstimateRef)&&privatePassenger(model)&&nat(city)&&city<63&&
  (listing===undefined||nat(listing))&&nat(maxPrice)&&maxPrice>0&&typeof bayKey==='string'&&bayKey.startsWith('street:')&&
  nat(monthlyFuel)&&nat(serviceVisitsPerYear)&&nat(until)&&until>q.worldMs&&nat(from)&&nat(closedAt)&&
  from>=q.epochAt&&closedAt<=q.worldMs&&closedAt-from>=28*day&&closedAt-from<=31*day&&
  q.worldMs-closedAt<31*day&&until<=closedAt+31*day);
 const family=await readFamily(db,q),m=family?.members.find(x=>x.ordinal===ordinal);
 ok(m&&m.cid===cid&&m.generation===generation&&['generated-npc','player'].includes(m.sourceKind)&&
  m.lifeState==='active'&&m.age>=18&&family.members.some(x=>x.ordinal===driverOrdinal));
 ok(code(budget?.basisRef)&&code(need?.slot)&&code(need?.serviceRef)&&
  [budget.revision,budget.cashLimit,budget.protectedReserve,budget.monthlyEssential,budget.monthlyFleetCost,
   need.requiredTrips,need.tripsCoveredByCurrentFleet,need.tripsCoveredByAlternatives,need.monthlyAlternativeCost].every(nat));
 const terms=JSON.stringify({members:family.members.map(memberRef),driverOrdinal,city,model,listing,stockRef,bayKey,
  monthlyFuel,serviceVisitsPerYear,operatingEstimateRef,from,closedAt,budget,need,maxPrice,finance});
 const civil=familyCivilFence(db,family);
 const existing=()=>read(db,`SELECT seq FROM ${orders} WHERE approval=? AND ${where} AND terms=? AND until_ms=?`,
  approval,...key(q,m),terms,until);
 try{
  const row=await read(db,`INSERT INTO ${orders}(approval,epoch_id,epoch_at,manifest_id,household_id,ordinal,cid,
    generation,source_kind,issued_version,issued_ms,until_ms,terms)
   VALUES(CASE WHEN ${civil.sql} THEN ? END,?,?,?,?,?,?,?,?,?,?,?,?) RETURNING seq`,
   ...civil.bind,approval,...key(q,m),q.worldVersion,q.worldMs,until,terms);
  return {...row,replayed:false};
 }catch(error){
  const row=await existing();if(row)return {...row,replayed:true};
  throw error;
 }
}
export async function cancelFamilyPurchase(db,{approval,evidence},authority){
 ok(authority===familyMarketOffice&&code(approval)&&code(evidence));
 const row=await read(db,`INSERT INTO ${withdrawals} SELECT approval,? FROM ${orders} a
  WHERE approval=? AND ${unspent} RETURNING approval`,evidence,approval);
 return !!row||!!await read(db,`SELECT 1 ok FROM ${withdrawals} WHERE approval=? AND evidence=?`,approval,evidence);
}

// Only receipts in a complete approved interval count. Household savings,
// sale proceeds, trial budgets, transfers and loan principal are not wages.
async function income(db,q,family,terms){
 const receipts=[];
 for(const m of family.members){
  const npc=m.sourceKind==='generated-npc';
  const actor=npc?(await read(db,`SELECT principal_key k FROM society_npc_economic_principals
   WHERE epoch_id=? AND epoch_at=? AND ordinal=? AND cid=? AND generation=?`,
   q.epochId,q.epochAt,m.ordinal,m.cid,m.generation))?.k:m.sourceKey;
  ok(actor);
  const changes=await read(db,`SELECT 1 changed FROM society_pop_events WHERE epoch_id=? AND epoch_at=?
    AND ordinal=? AND event_type='household' AND world_ms>? LIMIT 1`,q.epochId,q.epochAt,m.ordinal,terms.from);
  ok(!changes,'家庭构成在结算期内已变更');
  const {results}=await db.prepare(`SELECT r.request_id,r.command,r.delta,r.version FROM society_receipts r
    INDEXED BY world63_family_monthly_receipts_v1 WHERE actor=? AND world_ms>=? AND world_ms<?
    AND version<=? AND delta<>0 ORDER BY world_ms,version LIMIT 2049`)
   .bind(actor,terms.from,terms.closedAt,q.worldVersion).all();
  ok(results.length<=2048);
  for(const r of results){
   if(r.delta<=0)continue;
   if(npc){
    if(r.command!=='npc-wage')continue;
    ok(await read(db,`SELECT 1 ok FROM society_npc_economic_authorizations WHERE principal_key=? AND request_id=?
      AND kind='npc-wage' AND delta=? AND world_version=?`,actor,r.request_id,r.delta,r.version-1));
   }else{
    let action;
    try{action=JSON.parse(r.command)}catch{continue}
    if(!['pay','handover','cancel'].includes(action?.type)&&!(action?.type==='quit'&&action.settle===true))continue;
   }
   receipts.push({id:JSON.stringify([m.ordinal,r.request_id]),cid:m.cid,generation:m.generation,
    kind:'payroll',amount:r.delta,verified:true,committed:true});
  }
 }
 return {unit:'game-month',periodComplete:true,closedAt:terms.closedAt,receipts};
}

export function marketFence(q,selection){
 const {approval,rights,terms,bays}=selection;
 const r=familyRightsFence(q,rights);
 return {sql:`(${r.sql}) AND (${bays.sql}) AND EXISTS(SELECT 1 FROM ${orders} a WHERE approval=? AND ${unspent}
  AND NOT EXISTS(SELECT 1 FROM world63_family_stock_sales_v1 WHERE stock_ref=?))`,
 bind:[...r.bind,...bays.bind,approval,terms.stockRef]};
}
export function takeStock(db,selection,actor,request,check=false){
 const fence=check?marketFence(selection.context,selection):{sql:'1',bind:[]};
 return db.prepare(`INSERT INTO world63_family_stock_sales_v1 VALUES(CASE WHEN ${fence.sql} THEN ? END,?,?,?)`)
  .bind(...fence.bind,selection.terms.stockRef,selection.approval,actor,request);
}
export async function readMarketSelection(db,q,approval,authority,finance){
 ok(authority===familyMarketOffice&&code(approval)&&q.world?.at&&q.manifestId&&q.clockRunning===true&&
  q.worldMs===q.processedMs&&Array.isArray(q.peers));
 const family=await readFamily(db,q),m=family?.members.find(v=>v.ordinal===q.ordinal);
 ok(m&&m.cid===q.cid&&m.generation===q.generation&&m.age>=18&&m.lifeState==='active');
 const row=await read(db,`SELECT * FROM ${orders} a WHERE approval=? AND ${where} AND issued_version<=?
  AND issued_ms<=? AND until_ms>? AND ${unspent}`,approval,...key(q,m),q.worldVersion,q.worldMs,q.worldMs);
 ok(row,'授权已失效或已成交');
 const t=JSON.parse(row.terms);
 ok(JSON.stringify(t.members)===JSON.stringify(family.members.map(memberRef))&&
  !await read(db,'SELECT 1 blocked FROM world63_family_stock_sales_v1 WHERE stock_ref=?',t.stockRef));
 const register=createNationalVehicleRegister({manifestId:q.manifestId,world:q.world},familyVehicleReadAuthority);
 const fleet=await register.readRegistry({XILE_DB:db},q);
 ok(fleet?.completeTitleRead,'本户车籍不全');
 const npc=m.sourceKind==='generated-npc'?await readFormalNpcPrincipal(db,q,formalNpcEconomyPrincipalAuthority):null;
 const uid=npc?npc.principalKey:m.sourceKey;
 ok(npc?npc.ok&&npc.nativeMarketAccount:uid===q.uid&&m.sourceKind==='player');
 const holder=npc?{revision:npc.actorRevision,missing:!Object.hasOwn(npc.actor,'caravan')}:
  await read(db,"SELECT revision,json_type(body,'$.caravan') IS NULL missing FROM society_entities WHERE kind='people' AND entity_id=?",uid);
 const vacancy=holder.missing?await verifiedVacancy(db,q,m,holder.revision):null;
 ok(!holder.missing||vacancy);
 const driver=await readFamilyLicence(db,q,family.members.find(x=>x.ordinal===t.driverOrdinal));
 const right=await readFamilyParking(db,{...q,map:q.world,city:t.city},t.bayKey,t.model);
 ok(driver&&right&&right.monthlyCost===0,'驾驶或免费停车许可无效');
 const period=await income(db,q,family,t);
 const readBasis=(_,scope)=>({...scope,payer:m,driver,period,verified:true,until:row.until_ms,fence:'world-head',
  budget:t.budget,need:t.need,offers:[{model:t.model,listing:t.listing,stockRef:t.stockRef,stockVerified:true,right,
   monthlyFuel:t.monthlyFuel,serviceVisitsPerYear:t.serviceVisitsPerYear,operatingEstimateRef:t.operatingEstimateRef}]});
 const context={...q,uid,owner:m,kind:'private',city:t.city};
 ok(!t.finance||typeof finance==='function','贷款须有明确批准和本人确认');
 const funding=t.finance?args=>finance({...args,terms:t.finance,approval}):null;
 const result=await selectFamilyOffer(db,context,readBasis,{npc,vacancy,finance:funding},familyCheckoutAuthority);
 ok(result?.quote&&result.quote.total<=t.maxPrice,result?.reason??'车价超出授权范围');
 const rights=[driver.evidence,right.ref,...(vacancy?[vacancy]:[])];
 const bays=await marketBays(db,context,result,right);
 return {context,approval,rights,terms:t,npc,vacancy,bays,...result};
}
