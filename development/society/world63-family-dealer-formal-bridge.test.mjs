import assert from 'node:assert/strict';
import {familyCheckoutEvidence,familyCheckoutSchema} from './world63-family-mobility-checkout.mjs';
import {familyBankCarSchema} from './world63-family-mobility-loans.mjs';
import {DatabaseSync} from 'node:sqlite';
import {readDealerFrame,readDealerStock,verifyDealerReserve,readPostedDealerSale,readPostedDealerInstalment} from './world63-family-dealer-formal-bridge-core.mjs';
const native=new DatabaseSync(':memory:');
const db={prepare(sql){return {bind(...args){return {first:async()=>native.prepare(sql).get(...args)}}}}};
native.exec(`CREATE TABLE society_world(singleton INTEGER PRIMARY KEY,version INTEGER,body TEXT);
CREATE TABLE society_entities(kind TEXT,entity_id TEXT,body TEXT,revision INTEGER,PRIMARY KEY(kind,entity_id));
CREATE TABLE society_receipts(actor TEXT,request_id TEXT,command TEXT,delta INTEGER,version INTEGER,world_ms INTEGER,PRIMARY KEY(actor,request_id));
CREATE TABLE world63_family_market_v1(approval TEXT PRIMARY KEY,epoch_id TEXT,epoch_at INTEGER,household_id TEXT,ordinal INTEGER,cid TEXT,generation INTEGER,source_kind TEXT,terms TEXT);
CREATE TABLE world63_family_vehicle_checkout_v1(actor TEXT,request_id TEXT,epoch_id TEXT,epoch_at INTEGER,household_id TEXT,cid TEXT,generation INTEGER,model INTEGER,price INTEGER,vehicle_id TEXT,PRIMARY KEY(actor,request_id));
CREATE TABLE world63_family_stock_sales_v1(stock_ref TEXT PRIMARY KEY,approval TEXT UNIQUE,actor TEXT,request_id TEXT);
CREATE TABLE world63_family_npc_orders_v1(principal_key TEXT,request_id TEXT,approval TEXT,world_version INTEGER,world_ms INTEGER,charge INTEGER,car_json TEXT,PRIMARY KEY(principal_key,request_id));
CREATE TABLE world63_family_dealer_grants_v1(contract TEXT PRIMARY KEY,approval TEXT,principal INTEGER);
CREATE TABLE world63_family_dealer_notes_v1(contract TEXT PRIMARY KEY,actor TEXT,request_id TEXT,schedule TEXT,opened_ms INTEGER,periods_paid INTEGER,vehicle_id TEXT,epoch_id TEXT,epoch_at INTEGER);`);
const start=1000,month=2592000000,now=start+month*4;
const q={epochId:'national-initial-world.formal.v2',epochAt:start,worldVersion:10,worldMs:now,householdId:'hh',ordinal:1,cid:'cid',generation:2};
native.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)').run('',q.epochId,'initial-national-world',0,2,start);
const world={format:2,now,districts:[{}]};
native.prepare('INSERT INTO society_world VALUES(1,?,?)').run(10,JSON.stringify(world));
native.prepare('INSERT INTO society_entities VALUES(?,?,?,?)').run('firms','8',JSON.stringify({city:0,sector:8,open:true,cash:999999}),10);
const helpers={privatePassenger:m=>m===1,quoteCar:()=>({total:70000}),secondHand:()=>({total:35000}),registeredOwner:()=>({role:'stock'}),vehicleInstanceId:id=>id==='physical-a',chooseRegisteredDepotBay:()=>({pickup:{x:10,y:20,key:'depot:1',heading:0}}),legalRegisteredPark:()=>({kind:'depot',key:'depot:1'})};
const request={approval:'application-a',city:0,model:1,world:{}};
const frame=await readDealerFrame(db,q,0);assert.equal(frame.dealerFunds,null);
assert.equal(await verifyDealerReserve(db,q,{city:0,principal:100,floor:10}),false,'firm cash is not lender reserve');
const stock=await readDealerStock(db,q,request,helpers);assert.equal(stock.kind,'catalog-order');assert.equal(stock.unitId,null);assert.equal(stock.price,70000);
assert.notEqual((await readDealerStock(db,{...q,cid:'other'},request,helpers)).stockRef,stock.stockRef);
assert.equal(await readDealerStock(db,{...q,worldVersion:9},request,helpers),null);
assert.equal(await readDealerStock(db,q,{...request,listing:1},helpers),null);
world.districts[0]={dealer:500,preowned:[{model:1,listing:1,vehicleInstanceId:'physical-a',condition:90,purchased:start,insuredUntil:now+1,invoice:{retail:60000,insurance:600},deliveries:0,vehicleParking:{status:'parked',key:'depot:1',pose:{x:1,y:1,angle:0}}}]};
native.prepare('UPDATE society_world SET body=?').run(JSON.stringify(world));
assert.equal(await verifyDealerReserve(db,q,{city:0,principal:450,floor:50}),true);
assert.equal(await verifyDealerReserve(db,q,{city:0,principal:451,floor:50}),false);
const used=await readDealerStock(db,q,{...request,listing:1},helpers);assert.equal(used.kind,'used-stock');assert.equal(used.unitId,'physical-a');
assert.equal((await readDealerStock(db,{...q,cid:'other'},{...request,approval:'other',listing:1},helpers)).stockRef,used.stockRef);
const street={...helpers,legalRegisteredPark:()=>({kind:'marked-street',key:'depot:1'})};
assert.equal(await readDealerStock(db,q,request,street),null);
assert.equal(await readDealerStock(db,q,{...request,listing:1},street),null);
const vehicle=world.districts[0].preowned[0];
for(const invalid of [[null,vehicle],[vehicle,{...vehicle,listing:2}],[{...vehicle,condition:'90'}],
 [{...vehicle,condition:101}],[{...vehicle,purchased:now+1}],[{...vehicle,invoice:null,insuredUntil:now}]]){
 native.prepare('UPDATE society_world SET body=?').run(JSON.stringify({...world,districts:[{preowned:invalid}]}));
 assert.equal(await readDealerStock(db,q,{...request,listing:1},helpers),null);
}
native.prepare('UPDATE society_world SET body=?').run(JSON.stringify(world));
native.prepare('UPDATE society_entities SET body=?').run(JSON.stringify({city:0,sector:8,open:'false'}));
assert.equal(await readDealerFrame(db,q,0),null);
native.prepare('UPDATE society_entities SET body=?').run(JSON.stringify({city:0,sector:8,open:true}));
const npcTerms={city:0,model:1,maxPrice:70000,stockRef:stock.stockRef,
 finance:{kind:'dealer',grantRef:'contract-a',autoDebit:true,holdTitle:true,consent:true,principal:10000,periodDays:30,periods:2,aprBps:0,maximumInterest:0}};
native.exec('BEGIN');
native.prepare('INSERT INTO world63_family_market_v1 VALUES(?,?,?,?,?,?,?,?,?)').run(request.approval,q.epochId,q.epochAt,q.householdId,q.ordinal,q.cid,q.generation,'generated-npc',JSON.stringify(npcTerms));
native.prepare('INSERT INTO world63_family_vehicle_checkout_v1 VALUES(?,?,?,?,?,?,?,?,?,?)').run('npc-economy:x','sale',q.epochId,q.epochAt,q.householdId,q.cid,q.generation,1,70000,'physical-a');
native.prepare('INSERT INTO world63_family_stock_sales_v1 VALUES(?,?,?,?)').run(stock.stockRef,request.approval,'npc-economy:x','sale');
native.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)').run('npc-economy:x','sale','npc-vehicle-buy',-60000,8,start);
native.prepare('INSERT INTO world63_family_npc_orders_v1 VALUES(?,?,?,?,?,?,?)').run('npc-economy:x','sale',request.approval,7,start,60000,JSON.stringify({vehicleInstanceId:'physical-a'}));
native.prepare('INSERT INTO world63_family_dealer_grants_v1 VALUES(?,?,?)').run('contract-a',request.approval,10000);
native.prepare('INSERT INTO world63_family_dealer_notes_v1 VALUES(?,?,?,?,?,?,?,?,?)').run('contract-a','npc-economy:x','sale','[5000,5000]',start,1,'physical-a',q.epochId,q.epochAt);
native.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)').run('npc-economy:x','vehicle-pay-contract-a-1','npc-vehicle-pay',-5000,9,start+month);
native.exec('COMMIT');
assert.equal(await readDealerStock(db,q,request,helpers),null);
const sale=await readPostedDealerSale(db,q,request.approval);assert.equal(sale.price,70000);assert.equal(sale.financed,10000);assert.equal(sale.paidAtSale,60000);
assert.equal(await readPostedDealerSale(db,{...q,generation:3},request.approval),null);
const p=await readPostedDealerInstalment(db,q,'contract-a',1);assert.equal(p.dueWorldMs,start+month);assert.equal(p.amount,5000);assert.equal(p.contractPeriodDays,30);
assert.equal(await readPostedDealerInstalment(db,q,'contract-a',2),null);
const marketTerms=value=>native.prepare('UPDATE world63_family_market_v1 SET terms=?').run(JSON.stringify(value));
for(const finance of [undefined,{...npcTerms.finance,grantRef:'wrong'},{...npcTerms.finance,autoDebit:false}]){
 marketTerms({...npcTerms,finance});
 assert.equal(await readPostedDealerSale(db,q,request.approval),null);
 assert.equal(await readPostedDealerInstalment(db,q,'contract-a',1),null);
}
marketTerms(npcTerms);
for(const scope of [{...q,ordinal:2},{...q,sourceKind:'player'}]){
 assert.equal(await readPostedDealerInstalment(db,scope,'contract-a',1),null);
 assert.equal(await readPostedDealerSale(db,scope,request.approval),null);
}
native.prepare('UPDATE world63_family_dealer_notes_v1 SET vehicle_id=?').run('different');
assert.equal(await readPostedDealerInstalment(db,q,'contract-a',1),null);
assert.equal(await readPostedDealerSale(db,q,request.approval),null);
native.prepare('UPDATE world63_family_dealer_notes_v1 SET vehicle_id=?').run('physical-a');
native.prepare('UPDATE society_receipts SET world_ms=? WHERE request_id=?').run(start+month-1,'vehicle-pay-contract-a-1');
assert.equal(await readPostedDealerInstalment(db,q,'contract-a',1),null);
native.prepare('UPDATE society_entities SET body=?').run(JSON.stringify({city:0,sector:8,open:false}));
assert.equal(await readDealerFrame(db,q,0),null);
console.log('PASS: original dealer frame, reserve vs firm cash, made-to-order identity, used stock, duplicate consumption, same-generation posted sale, elapsed instalment and failure paths');

/* Native original checkout evidence predicate, not a fabricated formal transaction.
 * Only fixture receipts/world/bank are seeded. The original checkout audit writer
 * must independently verify command, owned car, exact debit and bank deposit. */
const pNative=new DatabaseSync(':memory:');
const pDb={prepare(sql){return{bind(...args){return{first:async()=>pNative.prepare(sql).get(...args),run:async()=>pNative.prepare(sql).run(...args)}}}}};
pNative.exec(`CREATE TABLE society_world(singleton INTEGER PRIMARY KEY,version INTEGER,body TEXT);
CREATE TABLE society_entities(kind TEXT,entity_id TEXT,body TEXT,revision INTEGER, PRIMARY KEY(kind,entity_id));
CREATE TABLE society_receipts(actor TEXT,request_id TEXT,command TEXT,delta INTEGER,version INTEGER,world_ms INTEGER,PRIMARY KEY(actor,request_id));
CREATE TABLE bank_accounts(user_id TEXT PRIMARY KEY,frozen INTEGER,deposit INTEGER);
CREATE TABLE bank_loans(id TEXT PRIMARY KEY,user_id TEXT,request_id TEXT,principal INTEGER,weeks INTEGER,apr_bps INTEGER,start_at TEXT);
CREATE TABLE bank_events(user_id TEXT,request_id TEXT,kind TEXT,amount INTEGER,created_at TEXT,PRIMARY KEY(user_id,request_id));
CREATE TABLE world63_family_market_v1(approval TEXT PRIMARY KEY,epoch_id TEXT,epoch_at INTEGER,household_id TEXT,ordinal INTEGER,cid TEXT,generation INTEGER,source_kind TEXT,terms TEXT);
CREATE TABLE world63_family_stock_sales_v1(stock_ref TEXT PRIMARY KEY,approval TEXT UNIQUE,actor TEXT,request_id TEXT);
CREATE TABLE world63_family_dealer_grants_v1(contract TEXT PRIMARY KEY,approval TEXT,principal INTEGER);
CREATE TABLE world63_family_dealer_notes_v1(contract TEXT PRIMARY KEY,actor TEXT,request_id TEXT,schedule TEXT,opened_ms INTEGER,periods_paid INTEGER,vehicle_id TEXT,epoch_id TEXT,epoch_at INTEGER);`);
for(const sql of familyCheckoutSchema)pNative.exec(sql);
pNative.exec(familyBankCarSchema[0]);
pNative.prepare('INSERT INTO society_world VALUES(1,8,?)').run('{}');
for(const [used,funded] of [[false,false],[true,false],[false,true],[true,true]]){
 const id=(used?'used':'new')+(funded?'-bank':'-cash'),principal=funded?400:0,uid='player-'+id,cid='cid-'+id,householdId='household-'+id,approval='approved-'+id,
 generation=2,price=used?35000:70000,vehicleId='vehicle-'+id,worldVersion=8,worldMs=start+month,city=0,model=1,
 order=used?{type:'buyUsed',city,listing:7,price}:{type:'registerCar',city,model,price},
 command={type:'familyTrade',epochId:q.epochId,epochAt:q.epochAt,owner:{cid,generation},order},
 checkout={uid,request:'sale-'+id,epochId:q.epochId,epochAt:q.epochAt,householdId,owner:{cid,generation},worldVersion,worldMs},
 chosen={order,model,total:price,quoteRef:(funded?(used?'d':'c'):(used?'b':'a')).repeat(64),bayRightRef:'parking-'+id,operatingEstimateRef:'operating-'+id,delivery:'depot:'+id,condition:used?'used':'new',unitId:vehicleId},
 result={chosen,plan:{basisRef:'basis-'+id,householdRevision:1,necessitySlot:'need-'+id},deposit:100000+principal,service:'travel-'+id};
 pNative.prepare('UPDATE society_world SET version=?').run(worldVersion+1);
 pNative.prepare('INSERT INTO society_entities VALUES(?,?,?,?)').run('people',uid,JSON.stringify({cid,generation,caravan:{vehicleInstanceId:vehicleId,model,vehicleParking:{status:'parked',key:chosen.delivery}}}),worldVersion+1);
 pNative.prepare('INSERT INTO bank_accounts VALUES(?,?,?)').run(uid,0,result.deposit-price);
 pNative.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)').run(uid,checkout.request,JSON.stringify(command),-price,worldVersion+1,worldMs);
 await familyCheckoutEvidence(pDb,checkout,result).run();
 const finance=funded?{kind:'bank',consent:true,holdTitle:true,maximumInterest:100,principal,weeks:4}:undefined;
 const terms={city,model,stockRef:'stock-'+id,maxPrice:price,...(used?{listing:7}:{}),...finance&&{finance}};
 pNative.prepare('INSERT INTO world63_family_market_v1 VALUES(?,?,?,?,?,?,?,?,?)').run(approval,q.epochId,q.epochAt,householdId,1,cid,generation,'player',JSON.stringify(terms));
 pNative.prepare('INSERT INTO world63_family_stock_sales_v1 VALUES(?,?,?,?)').run(terms.stockRef,approval,uid,checkout.request);
 const bankLoan='loan-'+id,fundingRef='funding-'+id,ts='2026-01-01T00:00:00.000Z';
 if(funded){
  pNative.prepare('INSERT INTO bank_loans VALUES(?,?,?,?,?,?,?)').run(bankLoan,uid,fundingRef,principal,4,1200,ts);
  pNative.prepare('INSERT INTO bank_events VALUES(?,?,?,?,?)').run(uid,fundingRef,'deposit',principal,ts);
  pNative.prepare('INSERT INTO world63_family_bank_cars_v1 VALUES(?,?,?,?,?,?)').run(uid,checkout.request,bankLoan,vehicleId,cid,generation);
 }
 const readScope={...q,uid,cid,generation,householdId,sourceKind:'player'};
 const sale=await readPostedDealerSale(pDb,readScope,approval);
 assert.equal(sale.vehicleId,vehicleId);assert.equal(sale.price,price);assert.equal(sale.checkoutDebit,price);assert.equal(sale.paidAtSale,price-principal);assert.equal(sale.financed,principal);assert.equal(sale.paymentSource,funded?'bank':'cash');
 assert.equal(await readPostedDealerSale(pDb,{...readScope,uid:'other'},approval),null);
 assert.equal(await readPostedDealerSale(pDb,{...readScope,uid:undefined},approval),null);
 const update=val=>pNative.prepare('UPDATE society_receipts SET command=? WHERE actor=? AND request_id=?').run(JSON.stringify(val),uid,checkout.request);
 for(const value of [order,{...command,epochAt:command.epochAt+1},{...command,owner:{cid:'another',generation}},
  {...command,owner:{cid,generation:3}},{...command,order:{...order,city:1}},{...command,order:{...order,price:price+1}},
  {...command,order:{...order,...(used?{listing:8}:{model:2})}},{...command,extra:true}]){
  update(value);assert.equal(await readPostedDealerSale(pDb,readScope,approval),null);
 }
 update(command);
 pNative.prepare('UPDATE world63_family_market_v1 SET terms=? WHERE approval=?').run(JSON.stringify({...terms,maxPrice:price-1}),approval);
 assert.equal(await readPostedDealerSale(pDb,readScope,approval),null);
 pNative.prepare('UPDATE world63_family_market_v1 SET terms=? WHERE approval=?').run(JSON.stringify(terms),approval);
 assert.equal((await readPostedDealerSale(pDb,readScope,approval)).vehicleId,vehicleId);
 if(funded){
  pNative.prepare('UPDATE bank_events SET amount=? WHERE user_id=?').run(principal-1,uid);
  assert.equal(await readPostedDealerSale(pDb,readScope,approval),null);
  pNative.prepare('UPDATE bank_events SET amount=? WHERE user_id=?').run(principal,uid);
  pNative.prepare('UPDATE bank_loans SET user_id=? WHERE id=?').run('unrelated-uid',bankLoan);
  assert.equal(await readPostedDealerSale(pDb,readScope,approval),null);
  pNative.prepare('UPDATE bank_loans SET user_id=? WHERE id=?').run(uid,bankLoan);
  pNative.prepare('UPDATE world63_family_market_v1 SET terms=? WHERE approval=?').run(JSON.stringify({...terms,finance:undefined}),approval);
  assert.equal(await readPostedDealerSale(pDb,readScope,approval),null);
  pNative.prepare('UPDATE world63_family_market_v1 SET terms=? WHERE approval=?').run(JSON.stringify(terms),approval);
 }
 assert.equal((await readPostedDealerSale(pDb,readScope,approval)).financed,principal);
 console.log('PASS original checkout audit verified '+id+' familyTrade receipt and rejects wrong UID/owner/epoch/order/price/budget/funding');
}
