// Use the native Youdan Bank quote and collection schedule. No loan
// formula, alternate wallet or cash advance endpoint in this module.
import {readVehicleLoanQuote} from './world63-family-mobility-demand.mjs';
import {readMarketSelection,familyMarketOffice,takeStock,playerBankTerms,withdrawFamilyOrder} from './world63-family-mobility-market.mjs';
import {readPostedDealerSale} from './world63-family-dealer-formal-bridge-core.mjs';
import {fleet} from '../../site/city2d-fleet.js';
import {prepareFamilyTrade} from './world63-family-mobility.mjs';
import {confirmFooting} from './world63-family-mobility-footing.mjs';
import {playerParkingQuotes,parkingReplay} from './world63-family-mobility-parking.mjs';
import {FamilyOfferDeclined} from './world63-family-mobility-declined.mjs';
import {familyCheckoutEvidence} from './world63-family-mobility-checkout.mjs';
import {createFamilySessionHandler,familyGatewayAuthority,familyVehiclePath} from './world63-family-mobility-gateway.mjs';

export const familyFinanceAuthority=Symbol('original bank and personal vehicle session');
export const familyFinancePath=familyVehiclePath+'/finance';
const links='world63_family_bank_cars_v1',payments='world63_family_bank_payments_v1';
const read=(db,sql,...args)=>db.prepare(sql).bind(...args).first();
const ok=test=>{if(!test)throw Error('原银行、授权或车价已变更')};
const money=n=>Number.isSafeInteger(n)&&n>=0;
const digest=async values=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',
 new TextEncoder().encode(JSON.stringify(values)))),v=>v.toString(16).padStart(2,'0')).join('');
const reply=(data,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'private, no-store',
 'Vary':'Cookie, X-Xile-Map-Mode','Cross-Origin-Resource-Policy':'same-origin','X-Content-Type-Options':'nosniff'}});
const active=(id,extra)=>`EXISTS(SELECT 1 FROM ${links} c JOIN bank_loans l ON l.id=c.loan_id
 WHERE c.actor=${id} AND l.closed_at IS NULL ${extra})`;
function lock(op){
 const drop=op==='DELETE';
 const actor=drop?'OLD':'NEW';
 const extra=drop?'':"AND (c.vehicle_id IS NOT json_extract(NEW.body,'$.caravan.vehicleInstanceId') OR c.cid IS NOT json_extract(NEW.body,'$.cid') OR c.generation IS NOT json_extract(NEW.body,'$.generation'))";
 return `CREATE TRIGGER world63_family_bank_lock_${op}_v1 BEFORE ${op} ON society_entities
  WHEN ${actor}.kind='people' AND ${active(actor+'.entity_id',extra)}
  BEGIN SELECT RAISE(ABORT,'family_bank_vehicle_outstanding'); END`;
}
export const familyBankCarSchema=Object.freeze([
 `CREATE TABLE ${links}(
  actor TEXT NOT NULL,request_id TEXT NOT NULL,loan_id TEXT NOT NULL UNIQUE REFERENCES bank_loans(id),
  vehicle_id TEXT NOT NULL,cid TEXT NOT NULL,generation INTEGER NOT NULL,
  PRIMARY KEY(actor,request_id),FOREIGN KEY(actor,request_id) REFERENCES world63_family_vehicle_checkout_v1(actor,request_id))`,
 `CREATE TABLE ${payments}(
  actor TEXT NOT NULL,action_ref TEXT NOT NULL,loan_id TEXT NOT NULL REFERENCES ${links}(loan_id),
  payment_id TEXT NOT NULL,PRIMARY KEY(actor,action_ref),UNIQUE(actor,payment_id),
  FOREIGN KEY(actor,payment_id) REFERENCES bank_loan_payments(user_id,request_id),
  FOREIGN KEY(actor,payment_id) REFERENCES bank_events(user_id,request_id))`,
 ...[links,payments].flatMap(table=>['UPDATE','DELETE'].map(op=>
  `CREATE TRIGGER ${table}_keep_${op} BEFORE ${op} ON ${table} BEGIN SELECT RAISE(ABORT,'family_bank_history'); END`)),
 `CREATE TRIGGER world63_family_bank_new_link_v1 BEFORE INSERT ON ${links} WHEN EXISTS(
  SELECT 1 FROM ${links} WHERE (actor=NEW.actor AND request_id=NEW.request_id) OR loan_id=NEW.loan_id)
  BEGIN SELECT RAISE(ABORT,'family_bank_history'); END`,
 `CREATE TRIGGER world63_family_bank_new_payment_v1 BEFORE INSERT ON ${payments} WHEN EXISTS(
  SELECT 1 FROM ${payments} WHERE actor=NEW.actor AND (action_ref=NEW.action_ref OR payment_id=NEW.payment_id))
  BEGIN SELECT RAISE(ABORT,'family_bank_history'); END`,
 lock('INSERT'),lock('UPDATE'),lock('DELETE'),
 `CREATE TRIGGER world63_family_bank_owner_v1 BEFORE UPDATE OF kind,entity_id ON society_entities
  WHEN OLD.kind='people' AND (OLD.kind<>NEW.kind OR OLD.entity_id<>NEW.entity_id) AND ${active('OLD.entity_id','')}
  BEGIN SELECT RAISE(ABORT,'family_bank_vehicle_outstanding'); END`
]);

// Invoke the existing application handler in process. Only the current
// session cookie crosses into the fixed same-origin GET. No network.
export function originalBankReader(bank,request,env){
 return async ({principal,weeks}={})=>{
  const url=new URL('/api/loan',request.url);
  if(principal!==undefined){
   url.searchParams.set('principal',String(principal));url.searchParams.set('weeks',String(weeks));
  }
  // Workerd supports manual or follow. Never forward the login cookie
  // across a redirect, even when the bank is an internal Worker binding.
  const response=await bank.fetch(new Request(url,{headers:{cookie:request.headers.get('cookie')??''},
   redirect:'manual'}),env,{waitUntil(){},passThroughOnException(){}});
  ok(response.status===200&&!response.redirected&&!response.headers.has('Location'));
  return response.json();
 };
}

function lender(q,readLoan){
 return async({household:h,offer,terms,deposit})=>{
  ok(playerBankTerms(terms));
  let source;
  const quote=await readVehicleLoanQuote({householdId:q.householdId,now:q.worldMs,
   price:offer.total,savings:h.cash,cashReserve:h.protectedReserve,weeks:terms.weeks,
   readLoan:async input=>(source=await readLoan(input))});
  if(!quote||quote.principal!==terms.principal||source.deposit!==deposit||
     quote.totalDue-quote.principal>terms.maximumInterest)throw new FamilyOfferDeclined('银行报价超出原申请范围');
  const {principal,down,peak,termWeeks,totalDue}=quote;
  const {installment,lastInstallment,periods}=source.quote;
  return {kind:'bank',principal,down,peak,termWeeks,totalDue,installment,lastInstallment,periods,aprBps:1200};
 };
}
const withdrawalRef=(q,approval)=>digest(['family-voluntary-withdrawal-v1',q.epochId,q.epochAt,q.manifestId,q.householdId,
 q.ordinal,q.uid,q.cid,q.generation,approval]);
async function latestApproval(db,q){
 const row=await read(db,`SELECT approval,json_extract(terms,'$.finance.kind') funding,json_type(terms,'$.finance') financeType,
   json_extract(terms,'$.model') model,json_extract(terms,'$.listing') listing FROM world63_family_market_v1 a
  WHERE a.epoch_id=? AND a.epoch_at=? AND a.ordinal=? AND a.cid=? AND a.generation=? AND a.manifest_id=?
   AND a.household_id=? AND a.source_kind='player' AND issued_version<=? AND a.issued_ms<=? AND a.until_ms>?
   AND NOT EXISTS(SELECT 1 FROM world63_family_market_cancel_v1 c WHERE c.approval=a.approval)
   AND NOT EXISTS(SELECT 1 FROM world63_family_stock_sales_v1 s WHERE s.approval=a.approval)
  ORDER BY seq DESC LIMIT 1`,q.epochId,q.epochAt,q.ordinal,q.cid,q.generation,q.manifestId,q.householdId,q.worldVersion,q.worldMs,q.worldMs);
 if(!row)return null;
 const actionRef=await withdrawalRef(q,row.approval);
 const name=(row.listing===null?'新车 · ':'二手车 · ')+fleet[row.model][0];
 return {...row,withdrawal:{name,actionRef}};
}
async function purchase(db,q,readLoan,row){
 if(!row)return null;
 ok(!row.funding||row.funding==='bank');
 const s=await readMarketSelection(db,q,row.approval,familyMarketOffice,row.funding?lender(q,readLoan):null);
 ok(!s.npc&&s.context.uid===q.uid);
 const actionRef=await digest(['family-market-v1',q.epochId,q.epochAt,q.uid,q.cid,q.generation,
  s.approval,s.quote.ref,s.rights]);
 const {name,condition,total,monthlyCost}=s.quote;
 return {s,offer:{actionRef,name,condition,total,monthlyCost,loan:s.payment}};
}
async function buy(db,q,{s,offer},authorizeCommit){
 const {uid}=q,request='family-order-'+offer.actionRef;
 const context={...s.context,request,consent:true,vacancy:s.vacancy};
 const trade=await prepareFamilyTrade(db,context,s.chosen.order,s.family);
 const funding=[],pledge=[];
 let deposit=s.deposit;
 if(s.payment){
  const loan=crypto.randomUUID(),key=crypto.randomUUID(),ts=new Date().toISOString();
  const {principal,termWeeks}=s.payment;
  // The original loan credits the wallet. A regular bank event transfers
  // exactly that new credit to deposit in this same batch. Any later
  // rejection rolls both back, including the bank's own triggers.
  funding.push(db.prepare(`INSERT INTO bank_loans(id,user_id,request_id,principal,weeks,apr_bps,start_at)
   VALUES(?,(SELECT a.user_id FROM bank_accounts a JOIN users u ON u.id=a.user_id
    WHERE a.user_id=? AND a.frozen=0 AND a.deposit=? AND MIN(1000,CAST(a.deposit*1.5 AS INTEGER))>=?
     AND u.balance BETWEEN 0 AND 9007199254740991-?
     AND NOT EXISTS(SELECT 1 FROM bank_loans WHERE user_id=a.user_id AND closed_at IS NULL)),?,?,?,1200,?)`)
   .bind(loan,uid,deposit,principal,principal,key,principal,termWeeks,ts),
   db.prepare("INSERT INTO bank_events(user_id,request_id,kind,amount,created_at) VALUES(?,?,'deposit',?,?)")
    .bind(uid,key,principal,ts));
  deposit+=principal;
  pledge.push(db.prepare(`INSERT INTO ${links} VALUES(?,?,?,(SELECT vehicle_id FROM world63_family_vehicle_checkout_v1
   WHERE actor=? AND request_id=? AND price=?),?,?)`)
   .bind(uid,request,loan,uid,request,s.chosen.total,q.cid,q.generation));
 }
 if(authorizeCommit)ok(await authorizeCommit()===true);
 await db.batch([...funding,...trade,familyCheckoutEvidence(db,context,{...s,deposit}),takeStock(db,s,uid,request,true),...pledge]);
}

async function debt(db,q,readLoan){
 const l=await read(db,`SELECT l.* FROM bank_loans l JOIN ${links} c ON c.loan_id=l.id AND c.actor=l.user_id
  WHERE l.user_id=? AND l.closed_at IS NULL AND c.cid=? AND c.generation=?`,q.uid,q.cid,q.generation);
 if(!l)return null;
 const {active:a,deposit}=await readLoan();
 ok(a?.id===l.id&&a.paid===l.paid&&a.principal===l.principal&&a.termWeeks===l.weeks&&
  money(a.outstanding)&&a.outstanding>0&&money(a.dueNow)&&money(a.installment)&&a.installment>0);
 const options=[];
 const add=async(kind,amount)=>{
  if(!amount||options.some(v=>v.amount===amount))return;
  const actionRef=await digest(['bank-car-payment-v1',q.uid,q.cid,q.generation,l.id,l.paid,kind,amount]);
  options.push({kind,amount,actionRef});
 };
 await add('payoff',a.outstanding);
 await add(a.dueNow?'due':'advance',Math.min(a.outstanding,a.dueNow||a.installment));
 return {l,deposit,bill:{principal:a.principal,totalDue:a.totalDue,paid:a.paid,dueNow:a.dueNow,nextDueAt:a.nextDueAt,
  outstanding:a.outstanding,options}};
}

async function pay(db,q,debt,option){
 const {uid}=q,{l,deposit,bill}=debt,{amount,actionRef}=option;
 const key=crypto.randomUUID(),ts=new Date().toISOString(),full=amount===bill.outstanding?1:0;
 ok(deposit>=amount);
 // The original collector uses the wallet. Move only the approved
 // instalment from deposit and prove that the wallet finishes unchanged.
 const wallet=await read(db,'SELECT balance FROM users WHERE id=?',uid);
 ok(money(wallet?.balance)&&wallet.balance<=Number.MAX_SAFE_INTEGER-amount);
 await db.batch([
  db.prepare(`INSERT INTO bank_events(user_id,request_id,kind,amount,created_at)
   VALUES((SELECT user_id FROM bank_accounts WHERE user_id=? AND deposit=? AND frozen=0 AND deposit>=?),?,'withdraw',?,?)`)
   .bind(uid,deposit,amount,key,amount,ts),
  db.prepare(`INSERT INTO bank_loan_payments(user_id,request_id,loan_id,amount,payoff,created_at)
   VALUES((SELECT user_id FROM bank_loans WHERE user_id=? AND id=? AND paid=? AND closed_at IS NULL),?,?,?,?,?)`)
   .bind(uid,l.id,l.paid,key,l.id,amount,full,ts),
  db.prepare(`INSERT INTO ${payments} VALUES(?,?,?,(SELECT p.request_id FROM bank_loan_payments p
    JOIN users u ON u.id=p.user_id JOIN bank_accounts b ON b.user_id=p.user_id
    JOIN bank_loans l ON l.id=p.loan_id AND l.user_id=p.user_id
    JOIN society_entities e ON e.kind='people' AND e.entity_id=p.user_id
    WHERE p.user_id=? AND p.request_id=? AND p.loan_id=? AND p.amount=? AND p.payoff=?
     AND l.paid=? AND (l.closed_at IS NOT NULL)=? AND b.deposit=? AND b.frozen=0 AND u.balance=?
     AND json_extract(e.body,'$.cid')=? AND json_extract(e.body,'$.generation')=?))`)
   .bind(uid,actionRef,l.id,uid,key,l.id,amount,full,l.paid+amount,full,deposit-amount,wallet.balance,q.cid,q.generation)
 ]);
}

async function replay(db,q,ref){
 return !!await read(db,`SELECT 1 posted FROM world63_family_vehicle_checkout_v1
   WHERE actor=? AND request_id=? AND cid=? AND generation=? AND epoch_id=? AND epoch_at=?
   UNION ALL SELECT 1 FROM ${payments} p JOIN ${links} c USING(loan_id,actor)
   WHERE p.actor=? AND p.action_ref=? AND c.cid=? AND c.generation=?
   UNION ALL SELECT 1 FROM world63_family_market_cancel_v1 d JOIN world63_family_market_v1 a USING(approval)
   WHERE d.evidence=? AND a.epoch_id=? AND a.epoch_at=? AND a.manifest_id=? AND a.household_id=? AND a.ordinal=?
    AND a.cid=? AND a.generation=? AND a.source_kind='player' LIMIT 1`,
  q.uid,'family-order-'+ref,q.cid,q.generation,q.epochId,q.epochAt,q.uid,ref,q.cid,q.generation,
  'self-'+ref,q.epochId,q.epochAt,q.manifestId,q.householdId,q.ordinal,q.cid,q.generation);
}
// A cash-only mount reuses the original settlement, market and native
// receipt. It cannot replay a loan, parking payment or financed purchase.
async function cashReplay(db,q,ref){
 if(!ref)return false;
 // Detect ambiguous evidence before checking scope. A mismatched or
 // incomplete existing record must never fall through to a new purchase.
 const {results}=await db.prepare(`WITH matched(approval,kind) AS (
  SELECT approval,'sale' FROM world63_family_stock_sales_v1 WHERE actor=? AND request_id=?
  UNION ALL SELECT approval,'withdrawal' FROM world63_family_market_cancel_v1 WHERE evidence=?
 ) SELECT m.approval,m.kind,a.approval verified FROM matched m LEFT JOIN world63_family_market_v1 a
 ON a.approval=m.approval AND a.epoch_id=? AND a.epoch_at=? AND a.manifest_id=? AND a.household_id=?
 AND a.ordinal=? AND a.cid=? AND a.generation=? AND a.source_kind='player'
 AND a.issued_version<=? AND a.issued_ms<=? AND json_type(a.terms,'$.finance') IS NULL
 AND NOT EXISTS(SELECT 1 FROM world63_family_market_cancel_v1 d
  JOIN world63_family_stock_sales_v1 s USING(approval) WHERE d.approval=m.approval) LIMIT 2`)
 .bind(q.uid,'family-order-'+ref,'self-'+ref,q.epochId,q.epochAt,q.manifestId,q.householdId,q.ordinal,
  q.cid,q.generation,q.worldVersion,q.worldMs).all();
 if(results.length===0)return false;
 const [record]=results;
 ok(results.length===1&&record.verified===record.approval);
 if(record.kind==='withdrawal'){
  ok(await withdrawalRef(q,record.approval)===ref);
 }else{
  const sale=await readPostedDealerSale(db,{...q,sourceKind:'player'},record.approval);
  ok(sale?.paymentSource==='cash'&&sale.financed===0&&sale.paidAtSale===sale.price);
 }
 return true;
}
async function settleCashOnly(env,identity,q,ref,readLoan,readPeers,authorizeIdentity){
 const db=env.XILE_DB,done=replayed=>reply({ok:true,replayed});
 const authorizeCommit=()=>!authorizeIdentity||authorizeIdentity(env,identity);
 const posted=async()=>{
  if(!await cashReplay(db,q,ref))return false;
  ok(await authorizeCommit()===true);
  return true;
 };
 try{if(await posted())return done(true)}catch{return reply({error:'check-again'},409)}
 try{
  const approved=await latestApproval(db,q);
  if(!approved||approved.financeType!==null)return ref?reply({error:'check-again'},409):reply({bill:null,offer:null});
  if(ref&&approved.withdrawal.actionRef===ref){
   ok(!authorizeIdentity||await authorizeIdentity(env,identity)===true);
   const result=await withdrawFamilyOrder(db,{...q,sourceKind:'player'}, {approval:approved.approval,evidence:'self-'+ref},familyMarketOffice,authorizeCommit);
   if(result.replayed)ok(await posted());
   return done(result.replayed);
  }
  const extras={withdrawal:approved.withdrawal};
  // Existing vehicle-linked loan is handled only by its original finance
  // owner, not by this cash checkout. No bank quote/repayment is performed.
  if(await read(db,`SELECT 1 active FROM bank_loans l JOIN world63_family_bank_cars_v1 c ON c.loan_id=l.id AND c.actor=l.user_id
   WHERE l.user_id=? AND l.closed_at IS NULL`,q.uid))
   return ref?reply({error:'check-again'},409):reply({bill:null,offer:null,...extras});
  let order;
  try{order=await purchase(db,{...q,peers:await readPeers(env,identity.subject)},async()=>{throw Error('cash only')},approved)}
  catch(error){if(!ref&&error instanceof FamilyOfferDeclined)return reply({bill:null,offer:null,...extras});throw error}
  if(!order||order.s.payment!=null||order.offer.loan!=null)return ref?reply({error:'check-again'},409):reply({bill:null,offer:null,...extras});
  if(ref!==order.offer.actionRef){
   // The ordinary sale uses the original same-point dealer proof and then
   // the actual street and motion fence in prepareFamilyTrade. No substitute
   // point, direct entitlement, relocation or client coordinates.
   const {model,city}=order.s.terms;
   const confirmation=await confirmFooting(env,identity,{kind:'dealer',model,city},order.offer.actionRef,ref??null);
   if(ref)return confirmation?.stationary===true?reply(confirmation):reply({error:'check-again'},409);
   order.offer.footing=confirmation;
  }
  if(!ref)return reply({bill:null,offer:order.offer,...extras});
  ok(order.offer.actionRef===ref&&(!authorizeIdentity||await authorizeIdentity(env,identity)===true));
  await buy(db,q,order,authorizeCommit);
  return done(false);
 }catch{
  try{if(await posted())return done(true)}catch{/* No verified receipt. */}
  return reply({error:'check-again'},409);
 }
}
export function createFamilyFinance({bank,manifestId,readPeers,mapLink=false,cashOnly=false,authorizeIdentity}={},authority){
 if(authority!==familyFinanceAuthority||!bank?.fetch||!manifestId||typeof readPeers!=='function'||typeof cashOnly!=='boolean'||cashOnly&&mapLink!==true)return null;
 // Collapse simultaneous identical requests within this binding. Other
 // workers and late retries use the durable receipt, never this map.
 const inflight=new WeakMap();
 async function settle(env,identity,input,request){
  const {subject,clock,motion,confirmInPlace:confirmAtDealer}=identity;
  const db=env.XILE_DB,readLoan=originalBankReader(bank,request,env);
  const q={...subject,manifestId,world:motion.map,motion,processedClock:clock,confirmAtDealer,streetConfirmation:mapLink===true,
   processedMs:clock.processedWorldMs,clockRunning:true};
  const ref=input?.actionRef;
  if(cashOnly)return settleCashOnly(env,identity,q,ref,readLoan,readPeers,authorizeIdentity);
  const done=replayed=>reply({ok:true,replayed});
  const posted=async()=>ref&&(await replay(db,q,ref)||await parkingReplay(db,q,ref));
  if(await posted())return done(true);
  try{
   const approved=await latestApproval(db,q);
   // A signed viewer can withdraw without obtaining a new bank offer,
   // buying a parking permit, or moving back to the dealership.
   if(ref&&approved?.withdrawal.actionRef===ref){
    const result=await withdrawFamilyOrder(db,{...q,sourceKind:'player'},
     {approval:approved.approval,evidence:'self-'+ref},familyMarketOffice);
    return done(result.replayed);
   }
   const invoices=await playerParkingQuotes(db,q);
   const invoice=ref&&invoices.find(x=>x.view.actionRef===ref);
   if(invoice){
    await invoice.pay(ref);
    return done(false);
   }
   const extras=invoices.length?{parking:invoices.map(x=>x.view)}:{};
   if(approved)extras.withdrawal=approved.withdrawal;
   const current=await debt(db,q,readLoan);
   if(current){
    if(!ref)return reply({bill:current.bill,offer:null,...extras});
    const choice=current.bill.options.find(o=>o.actionRef===ref);ok(choice);
    await pay(db,q,current,choice);
   }else{
    let order;
    try{order=await purchase(db,{...q,peers:await readPeers(env,subject)},readLoan,approved)}
    catch(error){
     // An unavailable sale must not hide a separate invoice or force
     // the applicant to obtain a new quote just to withdraw.
     if(!ref&&approved&&error instanceof FamilyOfferDeclined)
      return reply({bill:null,offer:null,...extras},invoices.length?200:409);
     throw error;
    }
    if(mapLink===true&&order&&ref!==order.offer.actionRef){
     const {model,city}=order.s.terms;
     const confirmation=await confirmFooting(env,identity,{kind:'dealer',model,city},order.offer.actionRef,ref??null);
     if(ref)return confirmation?.stationary===true?reply(confirmation):reply({error:'check-again'},409);
     order.offer.footing=confirmation;
    }
    if(!ref)return reply({bill:null,offer:order?.offer??null,...extras});
    ok(order?.offer.actionRef===ref);
    await buy(db,q,order);
   }
   return done(false);
  }catch{
   if(await posted())return done(true);
   return reply({error:'check-again'},409);
  }
 }
 return createFamilySessionHandler('finance',async(env,identity,input,request)=>{
  if(!input)return settle(env,identity,input,request);
  const db=env.XILE_DB;
  if(!inflight.has(db))inflight.set(db,new Map());
  const pending=inflight.get(db),key=JSON.stringify([identity.subject,input.actionRef]);
  if(pending.has(key)){
   const first=await pending.get(key);
   if(cashOnly&&authorizeIdentity&&await authorizeIdentity(env,identity)!==true)return reply({error:'check-again'},409);
   return first.ok?reply({ok:true,replayed:true,...(first.stationary?{stationary:true}:{})}):reply({error:'check-again'},409);
  }
  const result=settle(env,identity,input,request);
  const receipt=result.then(async response=>{
   const value=await response.clone().json();
   return {ok:response.ok&&value.ok===true,stationary:value.stationary===true};
  }).catch(()=>({ok:false}));
  pending.set(key,receipt);
  try{return await result}finally{pending.delete(key)}
 },familyGatewayAuthority,{authorizeIdentity});
}
