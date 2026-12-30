import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
const root=new URL('../../',import.meta.url),host='https://private-view-fixture.invalid';
const importWorker=async(path)=> (await import(path?pathToFileURL(resolve(path)):new URL('site/_worker.js',root))).default;
const worker=await importWorker(process.env.XILE_PRIVATE_WORKER),appSrc=readFileSync(process.env.XILE_PRIVATE_APP||new URL('site/app.js',root),'utf8');
const oldWorker=process.env.XILE_PRIVATE_OLD_WORKER?await importWorker(process.env.XILE_PRIVATE_OLD_WORKER):null,oldApp=process.env.XILE_PRIVATE_OLD_APP?readFileSync(process.env.XILE_PRIVATE_OLD_APP,'utf8'):null;
function d1(db,queries){
 const exec=(sql,args)=>{const results=db.prepare(sql).all(...args);return {results,success:true,meta:{changes:db.prepare('SELECT changes() AS n').get().n}};};
 const prepare=(sql,args=[])=>({bind:(...a)=>prepare(sql,a),first:()=>db.prepare(sql).get(...args)??null,all:()=>exec(sql,args),run:()=>exec(sql,args),exec:()=>exec(sql,args)});
 return {prepare:sql=>{queries.push(sql);return prepare(sql);},batch:async statements=>{db.exec('BEGIN IMMEDIATE');try{const out=statements.map(s=>s.exec());db.exec('COMMIT');return out;}catch(e){db.exec('ROLLBACK');throw e;}}};
}
async function fixture(t,w=worker){
 const db=new DatabaseSync(':memory:');t.after(()=>db.close());const queries=[];
 for(const p of ['schema','migrations/youdan-bank','migrations/youdan-credit','migrations/youdan-debit-checkout','migrations/federal-assembly','migrations/account-tools','migrations/mail-moderation','migrations/mailbox-personal-deletion','migrations/nutrition','migrations/practice-rounds','migrations/public-uid','migrations/wallet-deductions'])db.exec(readFileSync(new URL('database/'+p+'.sql',root),'utf8'));
 const users={};for(const key of ['A','B']){const id=crypto.randomUUID(),token=crypto.randomUUID(),username='fixture_'+key.toLowerCase(),hash=Buffer.from(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(token))).toString('hex');db.prepare('INSERT INTO users VALUES(?,?,?,?,?,?)').run(id,username,'','',100,'2025-01-01T00:00:00Z');db.prepare('INSERT INTO sessions VALUES(?,?,?,?)').run(hash,id,'2099-01-01T00:00:00Z','2025-01-01T00:00:00Z');users[key]={id,token,username,balance:100};}
 const env={XILE_DB:d1(db,queries),XILE_OWNER_UID:users.B.id,ASSETS:{fetch:async()=>new Response('missing',{status:404})}};
 async function request(key,path,{expected,body}={}){const headers=new Headers({'Origin':host,'Content-Type':'application/json'});if(users[key])headers.set('Cookie','__Host-xile_session='+users[key].token);if(expected!==undefined)headers.set('X-Xile-Expected-Account',expected);
  const response=await w.fetch(new Request(host+path,{method:body?'POST':'GET',headers,...(body?{body:JSON.stringify(body)}:{})}),env,{waitUntil(){},passThroughOnException(){}});return {status:response.status,data:await response.json()};}
 const id=crypto.randomUUID(),purchase=await request('B','/api/checkout',{body:{requestId:id,expectedUserId:users.B.id,items:[{id:'dog',quantity:1}],payment:'wallet',shownTotal:18}});assert.equal(purchase.status,201);users.B.balance=82;
 db.prepare('INSERT INTO shop_mail VALUES(?,?,?,?,?,?)').run('fixture-mail-b',users.B.id,users.A.id,'fixture B private subject','fixture B private body','2025-01-01T00:00:00Z');
 db.prepare('INSERT INTO shop_mail VALUES(?,?,?,?,?,?)').run('fixture-mail-a',users.A.id,users.B.id,'fixture A private subject','fixture A private body','2025-01-01T00:00:00Z');
 const state=()=>({orders:db.prepare('SELECT COUNT(*) AS n FROM orders').get().n,ledger:db.prepare('SELECT COUNT(*) AS n FROM wallet_ledger').get().n,mail:db.prepare('SELECT COUNT(*) AS n FROM shop_mail').get().n,balances:db.prepare('SELECT balance FROM users ORDER BY username').all().map(r=>r.balance)});
 return {users,request,state,queries};
}
function harness(f,{source=appSrc,key='B',opening='A',hook}={}){
 const scoped=source.includes('function privateReadScope()'),helperStart=source.indexOf('let privateReadEpoch='),helperEnd=source.indexOf('\nfunction paintMailbox(',helperStart);const from=source.indexOf('async function loadWalletHistory(){'),to=source.indexOf('\nasync function refreshArenaStore()',from);assert.ok(from>0&&to>from);const pickerFrom=source.indexOf('function recipientPicker('),pickerTo=source.indexOf('\nfunction renderAccountGuest()',pickerFrom);assert.ok(pickerFrom>0&&pickerTo>pickerFrom);
 let active=key,afterHook=hook;const calls=[],rendered=[],painted=[],nodes=new Map();
 const node=(tag='',value='',className='')=>({tag,className,children:[],value:'',hidden:false,textContent:value,isConnected:true,setAttribute(){},addEventListener(){},append(...v){this.children.push(...v);},replaceChildren(...v){this.children=v;},classList:{contains:()=>false},querySelector:()=>node(),close(){}});
 const document={querySelector:id=>{if(!nodes.has(id))nodes.set(id,node());return nodes.get(id);},body:{classList:{contains:()=>false}}};
 async function api(path,options={}){const expected=options.headers?.['X-Xile-Expected-Account'];calls.push({path,expected});const result=await f.request(active,path,{expected});await afterHook?.(path,result,{setCookie:k=>active=k});if(result.status>=400)throw Object.assign(Error(result.data.error),{status:result.status,data:result.data});return result.data;}
 return Function('f','api','opening','document','node','rendered','painted','calls','setCookie','setHook',`
 let account={...f.users[opening]},accountState='online',walletLedger=['old ledger'],purchaseOrders=['old orders'],inventoryItems=['old inventory'],historyError='',mailboxData={old:true},arenaCheckout=false;
 const el=(tag,value,cls)=>node(tag,value,cls),paintMailbox=(data,phase)=>painted.push({local:account?.id??null,data,phase}),renderWallet=()=>{rendered.push({id:account?.id??null,ledger:[...walletLedger],orders:[...purchaseOrders],inventory:[...inventoryItems]});if(!account)paintMailbox(null,'guest');};
 ${scoped?source.slice(helperStart,helperEnd):''}
 ${source.slice(pickerFrom,pickerTo)}
 ${source.slice(from,to)}
 return {loadWalletHistory,loadAccountTools,picker:role=>recipientPicker(role,${scoped?'privateReadScope()':'null'}),readPrivateAccount:${scoped?'readPrivateAccount':'null'},scope:${scoped?'privateReadScope':'null'},replace:${scoped?'replacePrivateAccount':'user=>{account=user;}'},view:()=>({account,ledger:walletLedger,orders:purchaseOrders,inventory:inventoryItems,mailbox:mailboxData}),rendered,painted,calls,setCookie,setHook};
 `)(f,api,opening,document,node,rendered,painted,calls,k=>active=k,h=>afterHook=h);
}
const expected=(f,key)=>f.users[key].id;
test('mismatched authenticated cookie is rejected before original private order/mail/recipient queries',async t=>{
 const f=await fixture(t),before=f.state();for(const path of ['/api/orders','/api/account-tools','/api/account-tools?view=recipients']){f.queries.length=0;const r=await f.request('B',path,{expected:expected(f,'A')});assert.equal(r.status,409);assert.deepEqual(Object.keys(r.data).sort(),['accountChanged','error']);assert.equal(r.data.accountChanged,true);assert.equal(f.queries.length,1);assert.match(f.queries[0],/FROM sessions s JOIN users/);}assert.deepEqual(f.state(),before);
});
test('same original authorized account sees only its own order, inventory, mail and recipient own binding',async t=>{
 const f=await fixture(t),before=f.state();const a=await f.request('A','/api/orders',{expected:expected(f,'A')}),b=await f.request('B','/api/orders',{expected:expected(f,'B')});assert.equal(a.data.user.id,expected(f,'A'));assert.equal(a.data.orders.length,0);assert.equal(b.data.user.id,expected(f,'B'));assert.equal(b.data.orders.length,1);assert.deepEqual(b.data.ledger.map(r=>r.amount),[-18]);assert.equal(b.data.inventory[0].id,'dog');const m=await f.request('A','/api/account-tools',{expected:expected(f,'A')});assert.equal(m.data.accountId,expected(f,'A'));assert.equal(m.data.role,'member');assert.equal(m.data.inbox[0].id,'fixture-mail-a');const q=await f.request('B','/api/account-tools?view=recipients',{expected:expected(f,'B')});assert.equal(q.data.accountId,expected(f,'B'));assert.equal(q.data.canSendAll,true);assert.equal(q.data.users.length,2);assert.deepEqual(f.state(),before);
});
test('legacy unscoped reads and public broadcast retain original access and unauthenticated private requests fail',async t=>{
 const f=await fixture(t);assert.equal((await f.request('B','/api/orders')).data.user.id,expected(f,'B'));assert.equal((await f.request('B','/api/account-tools')).data.accountId,expected(f,'B'));assert.deepEqual((await f.request('','/api/account-tools?view=broadcast')).data,{broadcast:null});for(const path of ['/api/orders','/api/account-tools','/api/account-tools?view=recipients'])assert.equal((await f.request('',path,{expected:expected(f,'A')})).status,401);
});
test('stale A private history under live B cookie clears old panel without mounting B balances or records',async t=>{
 const f=await fixture(t),c=harness(f);await c.loadWalletHistory();assert.equal(c.view().account,null);assert.deepEqual(c.view().orders,[]);assert.deepEqual(c.view().ledger,[]);assert.deepEqual(c.view().inventory,[]);assert.equal(c.view().mailbox,null);assert.ok(c.calls.every(v=>v.expected===expected(f,'A')));assert.ok(c.rendered.every(v=>v.id!==expected(f,'B')));assert.ok(c.painted.every(v=>!v.data?.inbox));
});
test('stale A mailbox modal under B owner cookie cannot paint foreign messages or owner controls',async t=>{
 const f=await fixture(t),c=harness(f);await c.loadAccountTools();assert.equal(c.view().account,null);assert.equal(c.view().mailbox,null);assert.ok(c.painted.every(v=>!v.data?.inbox));assert.equal(c.calls[0].expected,expected(f,'A'));
});
test('ordinary B same-account read paints its real balance, purchase and own mailbox only',async t=>{
 const f=await fixture(t),c=harness(f,{opening:'B',key:'B'});await c.loadWalletHistory();assert.equal(c.view().account.id,expected(f,'B'));assert.deepEqual(c.view().ledger.map(q=>q.amount),[-18]);assert.equal(c.view().orders.length,1);assert.equal(c.view().inventory[0].id,'dog');assert.equal(c.view().mailbox.accountId,expected(f,'B'));assert.equal(c.view().mailbox.inbox[0].id,'fixture-mail-b');
});
test('already authorized late A result cannot repaint a later local B scope or same-ID re-login epoch',async t=>{
 const f=await fixture(t);for(const replacement of ['A','B']){let resume;const wait=new Promise(r=>resume=r);let heard;const first=new Promise(r=>heard=r);const c=harness(f,{opening:'A',key:'A',hook:async path=>{if(path==='/api/account-tools'){heard();await wait;}}});const flight=c.loadAccountTools();await first;c.replace({...f.users[replacement]},'online');resume();await flight;assert.equal(c.view().account.id,expected(f,replacement));assert.equal(c.view().mailbox,null);assert.ok(c.painted.every(v=>!v.data?.inbox));}
});
test('actual recipient picker calls scoped owner read and never imports the other account role or recipient list',async t=>{
 const f=await fixture(t),a=harness(f,{opening:'A',key:'B'}),ap=a.picker('member');await ap.load();assert.equal(a.view().account,null);assert.equal(ap.root.children.find(n=>n.className==='recipient-list').children.length,0);assert.equal(a.calls[0].expected,expected(f,'A'));
 const b=harness(f,{opening:'B',key:'B'}),bp=b.picker('owner');await bp.load();assert.equal(bp.root.children.find(n=>n.className==='recipient-list').children.length,2);assert.equal(b.calls[0].expected,expected(f,'B'));
});
test('late actual A wallet result is discarded after switching the local scope to B',async t=>{
 const f=await fixture(t);let release,heard;const gate=new Promise(r=>release=r),arrival=new Promise(r=>heard=r);const c=harness(f,{opening:'A',key:'A',hook:async path=>{if(path==='/api/orders'){heard();await gate;}}});const flight=c.loadWalletHistory();await arrival;c.replace({...f.users.B},'online');release();await flight;assert.equal(c.view().account.id,expected(f,'B'));assert.deepEqual(c.view().orders,[]);assert.deepEqual(c.view().ledger,[]);assert.equal(c.view().mailbox,null);
});
if(oldWorker)test('new client refuses old unscoped mailbox DTO with no self binding (no covert fallback)',async t=>{
 const f=await fixture(t,oldWorker),c=harness(f,{opening:'A',key:'A'});await c.loadAccountTools();assert.equal(c.view().account,null);assert.equal(c.view().mailbox,null);assert.ok(c.painted.every(v=>!v.data?.inbox));
});
if(oldWorker&&oldApp)test('actual original cached A source consumes B private order and paints B mailbox under A scope (isolated only)',async t=>{
 const f=await fixture(t,oldWorker);const history=harness(f,{source:oldApp,key:'B',opening:'A'});await history.loadWalletHistory();assert.equal(history.view().account.id,expected(f,'B'));assert.equal(history.view().orders.length,1);assert.equal(history.view().ledger[0].amount,-18);const mail=harness(f,{source:oldApp,key:'B',opening:'A'});await mail.loadAccountTools();assert.equal(mail.view().account.id,expected(f,'A'));assert.equal(mail.view().mailbox.role,'owner');assert.equal(mail.view().mailbox.inbox[0].id,'fixture-mail-b');assert.ok(mail.painted.some(v=>v.local===expected(f,'A')&&v.data?.inbox?.[0]?.id==='fixture-mail-b'));
});
