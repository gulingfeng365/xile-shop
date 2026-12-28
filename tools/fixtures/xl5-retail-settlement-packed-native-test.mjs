import assert from 'node:assert/strict';import {DatabaseSync} from 'node:sqlite';import {readFileSync} from 'node:fs';import {createHash} from 'node:crypto';
import pageOwner from '../../site/_worker.js';import {create,quote} from '../../development/society/model.mjs';import {writeState} from '../../development/society/storage.mjs';import {processWorld} from '../../development/society/worker.mjs';
const sha=s=>createHash('sha256').update(s).digest('hex'),compose=(s,st)=>st.reduce((v,[a,b])=>{assert.equal(v.split(a).length,2);return v.replace(a,b)},s);
import {onlineRetailQuery as sourceOnline,buildOnlineRetailEvidence as sourceOnlineView,extendPeerMarketReceiptSQL as sourcePeer,buildPeerMarketEvidence as sourcePeerView} from '../../development/society/world63-economy-retail-settlement.mjs';
const base=readFileSync(process.argv[2]??'/tmp/xile-econ-r864-stat-public.mjs','utf8'),farmSteps=JSON.parse(readFileSync(new URL('./xl5-farm-harvest-packed-steps.json',import.meta.url),'utf8')),
 old=sha(base)==='983c78d669c4d21d4c4dec623b2e1d88dd1c5eaaff220e3769537f969f0ed72f'?compose(base,farmSteps):base,
 steps=JSON.parse(readFileSync(new URL('./xl5-retail-settlement-packed-steps.json',import.meta.url),'utf8')),candidate=compose(old,steps);
const targets={"0adf9583a272881fd0b1a5d6057c27c151e3eb37c271b532d981278ad34d69d9":"d14904eb66035e15ae792b059d47adbec7173390ad977ed54f16ef1c551a5d6c","8ce18d160d9a64ff0bf13ed17dc2a5b14980b5ddcbab3bb5e394d1ea842d1f19":"7fce7df255e693e706bc71dcca9a51900999efd1cd6bdf33afbcbab74da7f1db","7ce9cc41d7c4ec725cc5798ebd057c502961bf6b12530882ed402ae8609d3aeb":"da4cf53bbfa1ac95ff58b6d425e0a2ecb9abeaaa7ac5c60403b8bbe93e8d9806"};
assert.equal(sha(candidate),targets[sha(old)]);assert.equal(compose(candidate,[...steps].reverse().map(([a,b])=>[b,a])),old);
const compile=s=>new Function(s.replace(/export\{\$6 as fetchNationalStatistics,Oe as statisticsFeed\};\s*$/,"")+"\nreturn {fetch:$6,territories:i1,farmQuery:xl5FarmHarvestQuery,...(typeof xl5RetailCore==='undefined'?{}:{retail:xl5RetailCore,peerQuery:xl5RetailReceiptQuery})};")();
const baseline=compile(old),next=compile(candidate),n=new DatabaseSync(':memory:');
n.exec('PRAGMA foreign_keys=ON');for(const file of ['schema','migrations/youdan-bank','migrations/youdan-debit-checkout','migrations/youdan-credit','migrations/city2d-society'])n.exec(readFileSync(new URL('../../database/'+file+'.sql',import.meta.url),'utf8'));
n.exec(`CREATE TABLE assembly_proposals(id TEXT,stage TEXT,enacted_at TEXT,ends_at TEXT);
`);
const db={prepare(sql){const stmt=n.prepare(sql);function bound(...args){return{first:async()=>stmt.get(...args),all:async()=>({success:true,results:stmt.all(...args)}),run:async()=>({success:true,meta:{changes:stmt.run(...args).changes}}),batch(){const results=stmt.all(...args);return{success:true,results,meta:{changes:n.prepare('SELECT changes() n').get().n}}}}}return {...bound(),bind:bound}},async batch(stmts){n.exec('BEGIN IMMEDIATE');try{const r=stmts.map(x=>x.batch());n.exec('COMMIT');return r}catch(e){n.exec('ROLLBACK');throw e}}};
const epoch=14400000,now=epoch+86400000,epochId='national-initial-world.formal.v2',initial=create(now);
await db.batch(writeState(db,initial,1));
await db.batch([db.prepare("INSERT INTO society_receipts VALUES('',?,'initial-national-world',0,2,?)").bind(epochId,epoch),...writeState(db,initial,2)]);
const tokens=new Map();
for(const actor of ['wallet-user','debit-user','credit-user','market-seller','market-buyer']){
 const token=crypto.randomUUID();tokens.set(actor,token);
 n.prepare('INSERT INTO users VALUES(?,?,?,?,?,?)').run(actor,actor,'fixture','fixture',1000,new Date().toISOString());
 n.prepare('INSERT INTO sessions VALUES(?,?,?,?)').run(sha(token),actor,'2099-01-01T00:00:00.000Z','2026-01-01T00:00:00.000Z');
 n.prepare('INSERT INTO bank_accounts(user_id,deposit,card_token,frozen,created_at) VALUES(?,?,?,?,?)').run(actor,1000,actor+'-card',0,'2026-01-01T00:00:00.000Z');
}
const origin='https://xn--fjqs1p.shop',env={XILE_DB:db,SOCIETY:'sandbox',WORLD_CLOCK:{fetch:()=>Response.json({worldMs:now,rate:50,paused:false})},ASSETS:{fetch:()=>assert.fail('no external/asset path in fixture')}};
const call=(actor,path,body)=>pageOwner.fetch(new Request(origin+path,{method:'POST',headers:{origin,cookie:'__Host-xile_session='+tokens.get(actor),'content-type':'application/json'},body:JSON.stringify(body)}),env,{waitUntil(){},passThroughOnException(){}});
let r=await call('credit-user','/api/credit',{action:'apply',requestId:crypto.randomUUID()});assert.equal(r.status,200,await r.clone().text());
const checkout=async(actor,payment,items,requestId=crypto.randomUUID())=>{
 const q={payment,items,requestId},r=await call(actor,'/api/checkout',q);
 assert.equal(r.status,201,await r.clone().text());return{q,body:await r.json()};
};
const wallet=await checkout('wallet-user','wallet',[{id:'tea',quantity:2},{id:'bookmark',quantity:1}]);
const debit=await checkout('debit-user','debit',[{id:'soda',quantity:1}]);
const credit=await checkout('credit-user','credit',[{id:'postcard',quantity:2}]);
assert.equal(wallet.body.order.total,28);assert.equal(debit.body.order.total,10);assert.equal(credit.body.order.total,24);
r=await call('wallet-user','/api/checkout',wallet.q);assert.equal(r.status,200);assert.equal((await r.json()).duplicate,true);
assert.equal(n.prepare("SELECT balance FROM users WHERE id='wallet-user'").get().balance,972);assert.equal(n.prepare("SELECT deposit FROM bank_accounts WHERE user_id='debit-user'").get().deposit,990);assert.equal(n.prepare("SELECT debt FROM bank_credit_cards WHERE user_id='credit-user'").get().debt,24);
assert.equal(n.prepare("SELECT count(*) n FROM orders").get().n,3);
const send=(actor,a)=>processWorld(env,actor,{request:crypto.randomUUID(),...a});
const sold=quote(initial.firms[6]);
await send('market-seller',{type:'shop',firm:6,price:sold});
const listing=await send('market-seller',{type:'sell',item:6,price:26});
const order={type:'purchase',sale:listing.me.offer.id,price:26,request:crypto.randomUUID()};
const result=await processWorld(env,'market-buyer',order);assert.equal(result.me.bag[6],1);assert.equal(result.account.deposit,974);
assert.equal((await processWorld(env,'market-buyer',order)).replay,true);
assert.equal(n.prepare("SELECT deposit FROM bank_accounts WHERE user_id='market-seller'").get().deposit,1000-sold+26);
n.exec(`CREATE TABLE society_npc_economic_principals(principal_key TEXT PRIMARY KEY,epoch_id TEXT,epoch_at INTEGER,actor_revision INTEGER,created_world_ms INTEGER);
CREATE TABLE society_npc_economic_authorizations(principal_key TEXT,request_id TEXT,kind TEXT,delta INTEGER,world_version INTEGER,world_ms INTEGER,actor_revision INTEGER,firm_old TEXT,firm_next TEXT,actor_next TEXT);
ALTER TABLE bank_accounts ADD COLUMN npc_principal_key TEXT;
CREATE TABLE world63_residential_unit_registration_v1(epoch_id TEXT,epoch_at INTEGER,world_version INTEGER,city INTEGER,district TEXT,home_id TEXT,verified_sleeping_places INTEGER);`);
const h=n.prepare("SELECT version worldVersion,json_extract(body,'$.now') worldMs,json_extract(body,'$.tick') tick FROM society_world").get(),head={...h,epochAt:epoch,epochId};
const onlineQ=next.retail.onlineRetailQuery(head),onlineRaw=n.prepare(onlineQ.sql).get(...onlineQ.params),online=next.retail.buildOnlineRetailEvidence(head,onlineRaw);
assert.deepEqual(sourceOnline(head),onlineQ);assert.deepEqual(sourceOnlineView(head,onlineRaw),online);assert.equal(online.verifiedOrders,3);assert.equal(online.purchasedLineEntitlements,4);assert.equal(online.purchasedUnitEntitlements,6);assert.equal(online.paidCents,6200);
assert.deepEqual(online.channels.map(g=>[g.channel,g.paidCents]).sort(),[['credit',2400],['debit',1000],['wallet',2800]]);
assert.equal(online.sellerRevenueCents,null);assert.equal(online.merchantProfitCents,null);assert.equal(online.geography,null);
const q=next.peerQuery(head),raw=n.prepare(q.sql).get(...q.params),peer=next.retail.buildPeerMarketEvidence(head,raw);
assert.equal(sourcePeer(baseline.farmQuery(head).sql),q.sql);assert.deepEqual(sourcePeerView(head,raw),peer);assert.equal(peer.matchedSales,1);assert.equal(peer.windows[0].turnoverCents,2600);assert.equal(peer.windows[0].buyerDebitsCents,2600);assert.equal(peer.windows[0].sellerCreditsCents,2600);assert.equal(peer.sellerProfitCents,null);
const oq=baseline.farmQuery(head),prior=n.prepare(oq.sql).get(...oq.params);const {peerObservedBuys,peerObservedCredits,peerVerified,peerGroups,...before}=raw;assert.deepEqual(before,{...prior});
// Negative only in memory: tampered subtotal, missing payment, duplicate different-channel payment, wrong payer.
let w=wallet.body.order.id,d=debit.body.order.id,cc=credit.body.order.id;
const getOnline=()=>next.retail.buildOnlineRetailEvidence(head,n.prepare(onlineQ.sql).get(...onlineQ.params));
n.prepare("UPDATE order_items SET subtotal=subtotal+1 WHERE order_id=?").run(w);assert.equal(getOnline().verifiedOrders,2);
n.prepare("UPDATE order_items SET subtotal=unit_price*quantity WHERE order_id=?").run(w);
n.prepare("UPDATE wallet_ledger SET amount=amount+1 WHERE reference_id=?").run(w);assert.equal(getOnline().verifiedOrders,2);
n.prepare("UPDATE wallet_ledger SET amount=-28 WHERE reference_id=?").run(w);
const ts=n.prepare('SELECT created_at FROM orders WHERE id=?').get(w).created_at;
n.prepare('INSERT INTO bank_debit_purchases VALUES(?,?,?,?)').run(w,'wallet-user',28,ts);assert.equal(getOnline().verifiedOrders,2);
n.prepare('DELETE FROM bank_debit_purchases WHERE order_id=?').run(w);
n.prepare('UPDATE bank_debit_purchases SET user_id=? WHERE order_id=?').run('wallet-user',d);assert.equal(getOnline().verifiedOrders,2);
n.prepare('UPDATE bank_debit_purchases SET user_id=? WHERE order_id=?').run('debit-user',d);assert.equal(getOnline().verifiedOrders,3);
assert.equal(n.prepare(onlineQ.sql).get(...onlineQ.params.map((x,i)=>i===2?head.worldVersion-1:x)).ready,0);
// Native original society receipt pair negative variants in isolated fixture.
// The original guard only constrains INSERT; fixture UPDATE simulates corrupted storage.
const sale=n.prepare("SELECT actor,request_id,version,delta,world_ms FROM society_receipts WHERE command='sale'").get(),getPeer=()=>next.retail.buildPeerMarketEvidence(head,n.prepare(q.sql).get(...q.params));
n.prepare("UPDATE society_receipts SET delta=delta+1 WHERE actor=? AND request_id=?").run(sale.actor,sale.request_id);assert.equal(getPeer().matchedSales,0);
n.prepare("UPDATE society_receipts SET delta=? WHERE actor=? AND request_id=?").run(sale.delta,sale.actor,sale.request_id);
n.prepare("UPDATE society_receipts SET world_ms=world_ms+1 WHERE actor=? AND request_id=?").run(sale.actor,sale.request_id);assert.equal(getPeer().matchedSales,0);
n.prepare("UPDATE society_receipts SET world_ms=? WHERE actor=? AND request_id=?").run(sale.world_ms,sale.actor,sale.request_id);
n.prepare("UPDATE society_receipts SET actor='market-buyer' WHERE actor=? AND request_id=?").run(sale.actor,sale.request_id);assert.equal(getPeer().matchedSales,0);
n.prepare("UPDATE society_receipts SET actor=? WHERE actor='market-buyer' AND request_id=?").run(sale.actor,sale.request_id);
assert.equal(getPeer().matchedSales,1);
// Original stats owner HTTP source and existing formal observations remain unchanged.
const e={...env,SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',XILE_OWNER_UID:'owner'};
const opts=uid=>({authorize:async()=>uid,readClock:async()=>({worldMs:head.worldMs,paused:false,calendar:{displayInstantMs:head.worldMs}})});
const req=new Request(origin+'/api/world/world63/society?feed=national-statistics&section=economy',{headers:{Accept:'application/json','X-Xile-Map-Mode':'national-63'}});
const oldHttp=await baseline.fetch(req,e,opts('owner')),newHttp=await next.fetch(req,e,opts('owner'));assert.equal(oldHttp.status,200);assert.equal(newHttp.status,200);
const oldJson=await oldHttp.json(),json=await newHttp.json();assert.equal(json.economy.retailSettlement.online.verifiedOrders,3);assert.equal(json.economy.retailSettlement.peer.matchedSales,1);
const copy=structuredClone(json);delete copy.economy.retailSettlement;assert.deepEqual(copy,oldJson);assert.equal((await next.fetch(req,e,opts('other'))).status,403);
class Elem{constructor(){this.children=[];this.textContent=''}append(...x){this.children.push(...x)}text(){return this.textContent+' '+this.children.map(x=>typeof x==='string'?x:x.text()).join(' ')}}
const tag=(...ch)=>{const e=new Elem();e.append(...ch);return e};const i=candidate.indexOf("function xl5RetailSettlementPanel(s)"),j=candidate.indexOf("function xl5RegionalPanel(data)",i);
const pane=new Function("F","L","I","_","$","p",candidate.slice(i,j)+"\nreturn xl5RetailSettlementPanel;")((...c)=>tag(...c),x=>tag(x),x=>tag(x),(t,c,...a)=>tag(...a),(n,v)=>tag(n,v),v=>String(v))(json);
assert.ok(pane.text().includes("62 联邦币"));assert.ok(pane.text().includes("26 联邦币"));assert.ok(pane.text().includes("商户营收、净利润、增加值和GDP均保持未知"));
console.log('PASS original native Pages checkout wallet/debit/credit, real original society buyer+seller ledger transaction, duplicate replay, malformed order/payment/peer receipts denied; exact packed owner HTTP/DOM, old JSON unchanged, nonowner403');
