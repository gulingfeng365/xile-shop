// Actual original /api/store and /api/checkout Worker from canonical source,
// isolated native SQLite schema/migrations, virtual goods only (not physical
// stock, delivery or actual shop hours). No new checkout or ledger.
import test from 'node:test';import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {sandbox,guest} from '../society/preview.mjs';
import official from '../../site/_worker.js';
import {choiceBasketAuthority as A,basketQuery,officialPackageId,projectOfficialCatalogueBasket} from './xl-choice-01-basket.mjs';
import {createChoiceReader,choiceReadAuthority} from './xl-choice-01-core.mjs';
import {createChoiceInteraction} from './xl-choice-01-interaction.mjs';
function nativeD1(sql){
 const prepare=statement=>{
  const stmt=sql.prepare(statement),bind=arguments_=>({
   async first(){return stmt.get(...arguments_)??null},
   async all(){return {results:stmt.all(...arguments_)}},
   async run(){
    if(/\bRETURNING\b/i.test(statement)){const rows=stmt.all(...arguments_);return {results:rows,meta:{changes:sql.prepare('SELECT changes() n').get().n}}}
    return {meta:{changes:stmt.run(...arguments_).changes}}
   }
  });
  return {bind:(...args)=>bind(args),...bind([])}
 };
 return {prepare,async batch(stmts){sql.exec('BEGIN');try{const results=[];for(const s of stmts)results.push(await s.run());sql.exec('COMMIT');return results}catch(e){sql.exec('ROLLBACK');throw e}}};
}
async function fixture(t){
 const env=sandbox();t.after(()=>env.db.close());
 for(const m of ['federal-assembly','youdan-credit','youdan-debit-checkout'])env.db.exec(readFileSync(new URL('../../database/migrations/'+m+'.sql',import.meta.url),'utf8'));
 env.XILE_DB=nativeD1(env.db);
 const actor=await guest(env.db,1000),origin='https://isolated-virtual-store.invalid',context={waitUntil(){},passThroughOnException(){}};
 const http=(path,body,authenticated=true)=>official.fetch(new Request(origin+path,{method:body?'POST':'GET',headers:{...(authenticated?{cookie:'__Host-xile_session='+actor.token}:{}),...(body?{origin,'Content-Type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{})}),env,context);
 const get=async path=>{const r=await http(path);assert.equal(r.status,200);return r.json()};
 const catalogPath='/api/store?section=all&zone=residential',catalogue=await get(catalogPath);
 const lines=[];
 for(const [sku,quantity] of [['red-fuji-apples',2],['lemon-dish-soap',3]]){
  const product=catalogue.products.find(p=>p.id===sku);assert(product);lines.push({sku,specificationId:await officialPackageId(product),quantity});
 }
 const q=await basketQuery({fulfillment:'virtual-inventory',lines});
 // Website catalogue is independent of the game clock: this scope is an
 // explicitly isolated read pin; actual current policy/line price determines
 // option version. No claim of current gameplay epoch from this site response.
 const scope={epochId:'isolated-original-virtual-checkout',worldVersion:1,worldMs:100,regionId:'residential-virtual',actorScope:'isolated-role'};
 const cache=new Map();
 async function project(fulfillment='virtual-inventory'){
  const cat=await get(catalogPath),session=await get('/api/session');
  const proof={authorityVerified:session.user?.id===actor.id,scope,source:'original-virtual-checkout-session',zone:cat.zone,checkoutAllowed:session.user?.id===actor.id&&cat.zone==='residential'};
  return {...await projectOfficialCatalogueBasket({scope,query:{fulfillment,lines},catalogue:cat,ownerProof:proof,expiresAt:110},A),legacyAuthorized:proof.checkoutAllowed};
 }
 // Legacy original shownTotal checkout evidence only. Strip the general
 // basket contract from this test-only view so it cannot masquerade as the
 // new exact-line commit route. The production projector remains UNKNOWN
 // without an actual exact atomic owner.
 function legacyOption(p){
  const original=p.options[0];if(!original||!p.legacyAuthorized||!Number.isSafeInteger(original.metrics.totalCost))return original;
  const {orderLines,fulfillment,...rest}=original;
  return {...rest,source:'isolated-legacy-shownTotal-only',availability:'available',reason:'isolated-legacy-owner-evidence'};
 }
 const reader=createChoiceReader({readSnapshot:async({domain,query})=>{
  const p=await project(),legacy=legacyOption(p);if(legacy?.availability==='available')cache.set(legacy.id+'|'+legacy.version,p.options[0]);
  return {authorized:domain==='shopping'&&query===q.queryKey&&p.ok,scope,query,complete:p.legacyAuthorized,version:legacy?.version,options:legacy?[legacy]:[]};
 },readCurrentOption:async({domain,query,id})=>{
  const p=await project(),legacy=legacyOption(p),o=legacy?.id===id?legacy:null;if(o?.availability==='available')cache.set(o.id+'|'+o.version,p.options[0]);
  return {authorized:domain==='shopping'&&query===q.queryKey&&p.ok,option:o}
 }},choiceReadAuthority);
 const requests=new Map();let hook=null,attempted=[];
 const api={readScope:async()=>scope,searchOptions:q=>reader.search(q,choiceReadAuthority),getOptionDetails:q=>reader.getOptionDetails(q,choiceReadAuthority),validateSelection:q=>reader.validateSelection(q,choiceReadAuthority),
 confirmSelection:async({id,version})=>{
  const seen=cache.get(id+'|'+version);if(!seen)return {status:'owner-declined'};
  const k=id+'|'+version;
  if(!requests.has(k))requests.set(k,crypto.randomUUID());
  const body={requestId:requests.get(k),items:seen.orderLines.map(l=>({id:l.sku,quantity:l.quantity})),payment:'debit',zone:'residential',shownTotal:seen.metrics.totalCost};
  if(hook){const f=hook;hook=null;await f()}
  const response=await http('/api/checkout',body),result=await response.json();
  attempted.push({body,status:response.status,result});
  return response.ok&&result.order?.id?{status:'owner-confirmed',receipt:result.order.id}:{status:'owner-declined'}
 }};
 const c=createChoiceInteraction({api,storageKey:'virtual-checkout-fixture-role',initialQueries:{shopping:q.queryKey}});
 const debit=()=>env.db.prepare('SELECT deposit FROM bank_accounts WHERE user_id=?').get(actor.id).deposit;
 const count=table=>env.db.prepare('SELECT count(*) n FROM '+table).get().n;
 const totals=()=>[debit(),count('orders'),count('order_items'),count('bank_debit_purchases')];
 const activateDiscount=()=>{
  // Synthetic enacted policy in the original assembly source; not a real
  // vote/legislation or a fabricated new store pricing mechanism.
  env.db.prepare("UPDATE assembly_proposals SET stage='enacted',enacted_at='2000-01-01T00:00:00Z',ends_at='2099-01-01T00:00:00Z' WHERE id='essentials-relief'").run();
 };
 return {env,actor,c,project,api,http,totals,attempted,scope,lines,q,activateDiscount,setBeforeSubmit:f=>{hook=f}};
}
test('original official store virtual package quantities, policy change after final read rejected, explicit new quote one original order/debit and replay',async t=>{
 const f=await fixture(t),physical=await f.project('delivery');
 assert.equal(physical.options[0].metrics.goodsSubtotal,66);assert.equal(physical.options[0].metrics.totalCost,null);assert.equal(physical.options[0].availability,'unknown');
 await f.c.search();let r=f.c.getState().result;assert.equal(r.lowestTotalCost,66);const typed=await f.project();assert.equal(typed.options[0].availability,'unknown');assert(typed.options[0].orderLines.every(x=>x.availableStock===null));assert.deepEqual(typed.options[0].orderLines.map(x=>x.quantity),[3,2]);
 f.c.select(r.options[0].id);await f.c.validate();assert(f.c.getState().canConfirm);
 f.setBeforeSubmit(f.activateDiscount);await f.c.confirm();assert.equal(f.attempted[0].status,409);assert.equal(f.attempted[0].result.priceChanged,true);assert.deepEqual(f.totals(),[1000,0,0,0]);
 await f.c.search();r=f.c.getState().result;assert.equal(r.lowestTotalCost,60);f.c.select(r.options[0].id);await f.c.validate();await f.c.confirm();assert(f.c.getState().confirmed);
 assert.equal(f.attempted[1].status,201);assert.equal(f.attempted[1].result.order.total,60);assert.deepEqual(f.totals(),[940,1,2,1]);
 const lines=f.env.db.prepare('SELECT product_id,quantity,unit_price,subtotal FROM order_items ORDER BY product_id').all().map(x=>[x.product_id,x.quantity,x.unit_price,x.subtotal]);
 assert.deepEqual(lines,[['lemon-dish-soap',3,10,30],['red-fuji-apples',2,15,30]]);
 const res=await f.http('/api/checkout',f.attempted[1].body),replay=await res.json();assert.equal(replay.duplicate,true);assert.equal(replay.order.id,f.attempted[1].result.order.id);assert.deepEqual(f.totals(),[940,1,2,1]);
});
test('original virtual checkout rejects revoked session and insufficient bank funds after final read',async t=>{
 const f=await fixture(t);await f.c.search();f.c.select(f.c.getState().result.options[0].id);await f.c.validate();
 f.setBeforeSubmit(()=>f.env.db.prepare('UPDATE bank_accounts SET deposit=1 WHERE user_id=?').run(f.actor.id));await f.c.confirm();assert.equal(f.attempted[0].status,409);assert.deepEqual(f.totals(),[1,0,0,0]);
 f.env.db.prepare('UPDATE bank_accounts SET deposit=1000 WHERE user_id=?').run(f.actor.id);
 await f.c.search();f.c.select(f.c.getState().result.options[0].id);await f.c.validate();
 f.setBeforeSubmit(()=>f.env.db.prepare('DELETE FROM sessions WHERE user_id=?').run(f.actor.id));await f.c.confirm();assert.equal(f.attempted[1].status,401);assert.deepEqual(f.totals(),[1000,0,0,0]);
 await f.c.search();assert.equal(f.c.getState().result.options[0].availability,'unknown');assert.equal(f.c.getState().canConfirm,false);
});

test('actual legacy checkout accepts equal shownTotal although synthetic stale per-line prices differ; new projector forbids confirmation',async t=>{
 const f=await fixture(t),p=await f.project();
 assert.equal(p.options[0].availability,'unknown');assert.equal(p.options[0].reason,'virtual-owner-exact-lines-unavailable');
 // The original source's true current prices are 15/12. The following is
 // explicitly a stale synthetic displayed client cache (18/10), not a claim
 // an actual published price policy supports such a swap. Both totals = 66.
 const stale=[{sku:'red-fuji-apples',quantity:2,unitPrice:18},{sku:'lemon-dish-soap',quantity:3,unitPrice:10}];
 assert.equal(stale.reduce((n,l)=>n+l.quantity*l.unitPrice,0),p.options[0].metrics.totalCost);
 const body={requestId:crypto.randomUUID(),items:stale.map(x=>({id:x.sku,quantity:x.quantity})),payment:'debit',zone:'residential',shownTotal:66};
 const response=await f.http('/api/checkout',body),receipt=await response.json();assert.equal(response.status,201);assert.equal(receipt.order.total,66);
 const recorded=f.env.db.prepare('SELECT product_id,unit_price FROM order_items ORDER BY product_id').all().map(x=>[x.product_id,x.unit_price]);
 assert.deepEqual(recorded,[['lemon-dish-soap',12],['red-fuji-apples',15]]);assert.notDeepEqual(recorded,stale.map(x=>[x.sku,x.unitPrice]).sort());
 assert.deepEqual(f.totals(),[934,1,2,1]);
});

test('actual legacy Worker transport redelivery of identical POST after lost response preserves original one debit/order',async t=>{
 const f=await fixture(t),p=await f.project();
 assert.equal(p.options[0].availability,'unknown'); // exact-line G still shut
 const body={requestId:crypto.randomUUID(),items:p.options[0].orderLines.map(x=>({id:x.sku,quantity:x.quantity})),payment:'debit',zone:'residential',shownTotal:66};
 const first=await f.http('/api/checkout',body);
 assert.equal(first.status,201); // client result deliberately not read before redelivery
 assert.deepEqual(f.totals(),[934,1,2,1]);
 const second=await f.http('/api/checkout',body),replay=await second.json();
 assert.equal(replay.duplicate,true);assert.equal(replay.order.id,(await first.json()).order.id);
 assert.deepEqual(f.totals(),[934,1,2,1]);
 assert.equal((await f.project()).options[0].availability,'unknown');
});
