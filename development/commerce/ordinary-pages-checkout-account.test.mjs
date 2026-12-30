import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
const root=new URL('../../',import.meta.url);
const workerFile=process.env.XILE_PAGES_CHECKOUT_WORKER;
const worker=(await import(workerFile?pathToFileURL(resolve(workerFile)):new URL('site/_worker.js',root))).default;
const appSrc=readFileSync(process.env.XILE_PAGES_CHECKOUT_APP||new URL('site/app.js',root),'utf8');
const originalWorker=process.env.XILE_PAGES_CHECKOUT_ORIGINAL_WORKER? (await import(pathToFileURL(resolve(process.env.XILE_PAGES_CHECKOUT_ORIGINAL_WORKER)))).default:null;
const originalApp=process.env.XILE_PAGES_CHECKOUT_ORIGINAL_APP?readFileSync(process.env.XILE_PAGES_CHECKOUT_ORIGINAL_APP,'utf8'):null;
const host='https://ordinary-shop-fixture.invalid';
const body=(requestId,expectedUserId)=>({requestId,items:[{id:'dog',quantity:1}],payment:'wallet',zone:'residential',shownTotal:18,...(expectedUserId===undefined?{}:{expectedUserId})});
function d1(db){
 const execute=(sql,args)=>{const statement=db.prepare(sql),results=statement.all(...args);return {success:true,results,meta:{changes:db.prepare('SELECT changes() AS n').get().n}};};
 const prepared=(sql,args=[])=>({bind:(...a)=>prepared(sql,a),first:()=>db.prepare(sql).get(...args)??null,all:()=>execute(sql,args),run:()=>execute(sql,args),execute:()=>execute(sql,args)});
 return {prepare:sql=>prepared(sql),batch:async statements=>{
  db.exec('BEGIN IMMEDIATE');try{const rs=statements.map(s=>s.execute());db.exec('COMMIT');return rs;}catch(e){db.exec('ROLLBACK');throw e;}
 }};
}
async function fixture(t,w=worker){
 const db=new DatabaseSync(':memory:');t.after(()=>db.close());
 for(const name of ['schema','migrations/youdan-bank','migrations/youdan-credit','migrations/youdan-debit-checkout','migrations/federal-assembly'])db.exec(readFileSync(new URL('database/'+name+'.sql',root),'utf8'));
 const users={};for(const key of ['A','B']){
  const id=crypto.randomUUID(),token=crypto.randomUUID(),hash=Buffer.from(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(token))).toString('hex');
  db.prepare('INSERT INTO users(id,username,password_salt,password_hash,balance,created_at) VALUES(?,?,?,?,?,?)').run(id,'fixture_'+key.toLowerCase(),'','',100,'2025-01-01T00:00:00Z');
  db.prepare('INSERT INTO sessions(token_hash,user_id,expires_at,created_at) VALUES(?,?,?,?)').run(hash,id,'2099-01-01T00:00:00Z','2025-01-01T00:00:00Z');
  users[key]={id,token,username:'fixture_'+key.toLowerCase(),balance:100};
 }
 const env={XILE_DB:d1(db),ASSETS:{fetch:async()=>new Response('not found',{status:404})}};
 async function request(key,path='/api/checkout',payload,origin=host){
  const headers=new Headers({'Origin':origin,'Content-Type':'application/json'});if(users[key])headers.set('Cookie','__Host-xile_session='+users[key].token);
  const response=await w.fetch(new Request(host+path,{method:payload===undefined?'GET':'POST',headers,...(payload===undefined?{}:{body:JSON.stringify(payload)})}),env,{waitUntil(){},passThroughOnException(){}});
  return {status:response.status,data:await response.json()};
 }
 const state=key=>({balance:db.prepare('SELECT balance FROM users WHERE id=?').get(users[key].id).balance,orders:db.prepare('SELECT request_id,total FROM orders WHERE user_id=? ORDER BY rowid').all(users[key].id).map(row=>[row.request_id,row.total]),ledger:db.prepare('SELECT amount FROM wallet_ledger WHERE user_id=? ORDER BY rowid').all(users[key].id).map(row=>row.amount),items:db.prepare('SELECT i.product_id,i.quantity FROM order_items i JOIN orders o ON o.id=i.order_id WHERE o.user_id=?').all(users[key].id).map(row=>[row.product_id,row.quantity])});
 const noCharge=()=>{assert.deepEqual(state('A'),{balance:100,orders:[],ledger:[],items:[]});assert.deepEqual(state('B'),{balance:100,orders:[],ledger:[],items:[]});};
 return {request,state,users,noCharge};
}
function client(f,{source=appSrc,key='B',opening='A',hook,changedCart=false}={}){
 const anchor=source.includes('async function checkoutSession(){')?'// Read the authoritative same-origin session;':'async function checkout(){';
 const begin=source.indexOf(anchor),end=source.indexOf('\nconst cartDialog=',begin);assert.ok(begin>=0&&end>begin);
 const i=source.indexOf('let privateReadEpoch='),j=source.indexOf('\nfunction paintMailbox(',i),scopeHelper=i>=0&&j>i?source.slice(i,j):'';
 const payControl={value:'wallet'},calls=[],renders=[];let active=key,outerHook=hook,cartChanged=changedCart;
 const api=async(path,options={})=>{
  const data=options.body?JSON.parse(options.body):undefined,call={path,method:options.method||'GET',payload:data};calls.push(call);
  await outerHook?.('before',call,{setCookie:k=>active=k,editCart:()=>cartChanged=true});
  const reply=await f.request(active,path,data);
  await outerHook?.('after',call,{setCookie:k=>active=k,editCart:()=>cartChanged=true,reply});
  if(reply.status>=400)throw Object.assign(new Error(reply.data.error||'failed'),{status:reply.status,data:reply.data});
  return reply.data;
 };
 return Function('f','api','opening','payControl','renders','calls','cartChanged','changeCookie','changeHook',`
 let account={id:f.users[opening].id,balance:100,username:f.users[opening].username},accountState='online',walletLedger=['old-private-ledger'],purchaseOrders=['old-private-order'],inventoryItems=['old-private-item'],historyError='old-error',arenaCheckout=true;
 let mailboxData=null;
 let checkoutPending=null,checkoutUnresolved=null,cart=[{id:'dog',quantity:1}],cartRequestId=crypto.randomUUID(),cartMessage='',storeCatalog=new Map([['dog',{price:18}]]),branch='residential',storeVisit=null,checkoutLabel={wallet:1};
 const document={querySelector:()=>payControl},renderCart=()=>{},renderWallet=()=>renders.push({id:account?.id||null,ledger:[...walletLedger],orders:[...purchaseOrders],inventory:[...inventoryItems]}),persistCart=()=>{},saveCartRequest=()=>{},showAccount=()=>{},cartCannotCheckout=()=>!cart.length,loadWalletHistory=()=>{},refreshArenaStore=()=>{},renderProducts=()=>{},storePath='/api/products';
 const syncSharedCart=(mode='normal')=>{if(mode==='settled'&&cartChanged()){cart=[{id:'dog',quantity:2}];cartRequestId=crypto.randomUUID();return true;}return false;};
 ${scopeHelper}
 ${source.slice(begin,end)}
 return {checkout,view:()=>({account,cart:[...cart],requestId:cartRequestId,message:cartMessage,pending:checkoutPending,unresolved:checkoutUnresolved}),calls,renders,changeCookie,changeHook,selectOpening:(k)=>{account={id:f.users[k].id,balance:f.state(k).balance,username:f.users[k].username};}};
 `)(f,api,opening,payControl,renders,calls,()=>{if(!cartChanged)return false;cartChanged=false;return true;},k=>active=k,h=>outerHook=h);
}
test('account change is rejected by the original routed backend before any original wallet or order writes',async t=>{
 const f=await fixture(t),id=crypto.randomUUID(),r=await f.request('B','/api/checkout',body(id,f.users.A.id));assert.equal(r.status,409);assert.equal(r.data.accountChanged,true);assert.equal('user' in r.data,false);assert.equal('balance' in r.data,false);f.noCharge();
});
test('matching account posts the original virtual wallet charge and duplicate is exactly once',async t=>{
 const f=await fixture(t),id=crypto.randomUUID(),p=body(id,f.users.A.id),r=await f.request('A','/api/checkout',p);assert.equal(r.status,201);assert.equal(r.data.user.id,f.users.A.id);assert.equal(r.data.order.total,18);const duplicate=await f.request('A','/api/checkout',p);assert.equal(duplicate.status,200);assert.equal(duplicate.data.duplicate,true);assert.equal(duplicate.data.order.id,r.data.order.id);assert.deepEqual(f.state('A'),{balance:82,orders:[[id,18]],ledger:[-18],items:[['dog',1]]});assert.equal(f.state('B').balance,100);
});
test('expected account field absent stays compatible; malformed or foreign values fail, original origin/auth/quote checks remain',async t=>{
 const f=await fixture(t);for(const value of [null,'',{},f.users.B.id]){const r=await f.request('A','/api/checkout',body(crypto.randomUUID(),value));assert.equal(r.status,409);assert.equal(r.data.accountChanged,true);}const p=body(crypto.randomUUID(),f.users.A.id);assert.equal((await f.request('','/api/checkout',p)).status,401);assert.equal((await f.request('A','/api/checkout',p,'https://foreign.invalid')).status,403);assert.equal((await f.request('A','/api/checkout',{...p,shownTotal:1})).status,409);assert.equal((await f.request('A','/api/checkout',{...p,items:[{id:'dog',quantity:0}]})).status,400);f.noCharge();const old=await f.request('B','/api/checkout',body(crypto.randomUUID(),undefined));assert.equal(old.status,201);assert.equal(f.state('B').balance,82);assert.equal(f.state('A').balance,100);
});
test('cached A UI with B cookie stops before POST and immediately clears the old account-private UI',async t=>{
 const f=await fixture(t),c=client(f);await c.checkout();assert.deepEqual(c.calls.map(r=>r.path),['/api/session']);assert.equal(c.view().account.id,f.users.B.id);assert.deepEqual(c.renders[0],{id:null,ledger:[],orders:[],inventory:[]});assert.match(c.view().message,/未提交/);assert.equal(c.view().cart.length,1);f.noCharge();
});
test('session changes between authoritative preflight and POST: real backend rejects even with valid cookie',async t=>{
 const f=await fixture(t),c=client(f,{key:'A',hook:(phase,call,ctx)=>{if(phase==='before'&&call.path==='/api/checkout')ctx.setCookie('B');}});const id=c.view().requestId;await c.checkout();assert.equal(c.calls.filter(r=>r.method==='POST').length,1);assert.equal(c.calls.find(r=>r.method==='POST').payload.expectedUserId,f.users.A.id);assert.equal(c.view().account.id,f.users.B.id);assert.equal(c.view().requestId,id);assert.match(c.view().message,/账号已变化/);f.noCharge();
});
test('same account successful checkout retains verified original receipt and clears only its original cart',async t=>{
 const f=await fixture(t),c=client(f,{key:'A'}),id=c.view().requestId;await c.checkout();assert.deepEqual(c.calls.map(r=>r.path),['/api/session','/api/checkout','/api/session']);assert.equal(c.view().account.id,f.users.A.id);assert.equal(c.view().account.balance,82);assert.equal(c.view().cart.length,0);assert.notEqual(c.view().requestId,id);assert.match(c.view().message,/下单成功/);assert.deepEqual(f.state('A').ledger,[-18]);assert.equal(f.state('B').balance,100);
});
test('current identity changed after original A successfully paid: no old order detail exposed, no retry',async t=>{
 const f=await fixture(t),c=client(f,{key:'A',hook:(phase,call,ctx)=>{if(phase==='after'&&call.path==='/api/checkout')ctx.setCookie('B');}});await c.checkout();assert.equal(c.view().account.id,f.users.B.id);assert.equal(c.view().account.balance,100);assert.match(c.view().message,/原账号结账已确认/);assert.doesNotMatch(c.view().message,/订单号：|18 联邦币/);assert.equal(c.view().cart.length,0);assert.deepEqual(f.state('A').ledger,[-18]);assert.equal(f.state('B').balance,100);
});
test('new shared cart changes during preflight abort without POST',async t=>{
 const f=await fixture(t),c=client(f,{key:'A',changedCart:true});await c.checkout();assert.deepEqual(c.calls.map(r=>r.path),['/api/session']);assert.equal(c.view().cart[0].quantity,2);assert.match(c.view().message,/未提交/);f.noCharge();
});
test('another tab edits the shared cart after the original POST: receipt remains single and new rows survive',async t=>{
 const f=await fixture(t),c=client(f,{key:'A',hook:(phase,call,ctx)=>{if(phase==='after'&&call.path==='/api/checkout')ctx.editCart();}}),id=c.view().requestId;await c.checkout();assert.deepEqual(f.state('A').orders,[[id,18]]);assert.deepEqual(f.state('A').ledger,[-18]);assert.equal(c.view().cart[0].quantity,2);assert.notEqual(c.view().requestId,id);assert.match(c.view().message,/保留新清单/);
});
test('a foreign existing request id cannot reveal another account receipt; original owner receipt stays intact',async t=>{
 const f=await fixture(t),id=crypto.randomUUID(),p=body(id,f.users.B.id);assert.equal((await f.request('B','/api/checkout',p)).status,201);const mismatch=await f.request('B','/api/checkout',body(id,f.users.A.id));assert.equal(mismatch.status,409);assert.equal(mismatch.data.accountChanged,true);assert.equal('order' in mismatch.data,false);assert.equal('user' in mismatch.data,false);assert.deepEqual(f.state('B').ledger,[-18]);
});
test('unknown GET does not reach checkout and keeps the cart',async t=>{
 const f=await fixture(t),c=client(f,{key:'A',hook:(phase,call)=>{if(phase==='before'&&call.path==='/api/session')throw Object.assign(Error('offline'),{status:0});}});await c.checkout();assert.equal(c.calls.filter(r=>r.method==='POST').length,0);assert.equal(c.view().account,null);assert.equal(c.view().cart.length,1);assert.match(c.view().message,/未提交/);f.noCharge();
});
test('lost response after real A payment blocks B retry; original A retry preserves request id and ledger exactly once',async t=>{
 const f=await fixture(t),c=client(f,{key:'A',hook:(phase,call,ctx)=>{if(phase==='after'&&call.path==='/api/checkout'){ctx.setCookie('B');throw Object.assign(Error('lost response'),{status:0});}}}),id=c.view().requestId;await c.checkout();assert.equal(c.view().account.id,f.users.B.id);assert.equal(c.view().requestId,id);assert.match(c.view().message,/尚未确认/);assert.deepEqual(f.state('A').ledger,[-18]);const count=c.calls.length;await c.checkout();assert.equal(c.calls.length,count);assert.match(c.view().message,/不要用其他账号/);assert.equal(f.state('B').balance,100);c.changeHook(null);c.changeCookie('A');c.selectOpening('A');await c.checkout();assert.equal(c.view().cart.length,0);assert.deepEqual(f.state('A').ledger,[-18]);assert.deepEqual(f.state('A').orders,[[id,18]]);assert.equal(f.state('B').balance,100);
});
if(originalWorker&&originalApp)test('actual unmodified deployed-source checkout sends cached A cart via B cookie and charges B in isolated old wallet only',async t=>{const f=await fixture(t,originalWorker),c=client(f,{source:originalApp});await c.checkout();assert.equal(c.calls.filter(r=>r.method==='POST').length,1);assert.equal(c.calls.find(r=>r.method==='POST').payload.expectedUserId,undefined);assert.equal(f.state('A').balance,100);assert.deepEqual(f.state('B').ledger,[-18]);assert.equal(f.state('B').balance,82);});
