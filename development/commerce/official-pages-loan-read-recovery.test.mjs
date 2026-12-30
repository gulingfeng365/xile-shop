import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const {chromium}=require(process.env.XILE_PLAYWRIGHT_MODULE||'playwright');
const script=readFileSync(process.env.XILE_PAGES_LOAN_CANDIDATE||new URL('../../site/loan.js',import.meta.url),'utf8');
const html=readFileSync(process.env.XILE_PAGES_LOAN_CANDIDATE_HTML||new URL('../../site/loan.html',import.meta.url),'utf8');
const oldScript=process.env.XILE_PAGES_LOAN_ORIGINAL?readFileSync(process.env.XILE_PAGES_LOAN_ORIGINAL,'utf8'):null;
const oldHtml=process.env.XILE_PAGES_LOAN_ORIGINAL_HTML?readFileSync(process.env.XILE_PAGES_LOAN_ORIGINAL_HTML,'utf8'):null;
const actualMain=process.env.XILE_PRIMARY_LOAN_PUBLIC_HTML?readFileSync(process.env.XILE_PRIMARY_LOAN_PUBLIC_HTML,'utf8'):null;
if(actualMain)assert.equal(createHash('sha256').update(actualMain).digest('hex'),'c102f4528309ec7829d7325ddd312fb3ad4efdaf8a9df38b4f941c9210c5e764');
if(oldScript)assert.equal(createHash('sha256').update(oldScript).digest('hex'),'beb3625d9bdfe00bd998522cb4bb7e770cb971f2fc6a4e522c757f90acbcc6d0');
let browser;
test.before(async()=>{browser=await chromium.launch({...(process.env.XILE_CHROMIUM_EXECUTABLE?{executablePath:process.env.XILE_CHROMIUM_EXECUTABLE}:{}),headless:true,args:['--no-sandbox','--disable-dev-shm-usage']})});
test.after(async()=>{await browser?.close()});
const host='https://pages-loan.review.invalid',A='isolated-pages-owner-A',B='isolated-pages-owner-B';
const model=(wallet=500,active=null)=>({wallet,deposit:300,maxPrincipal:450,history:[],active});
const quote=(principal=20,weeks=4)=>({principal,termWeeks:weeks,apr:.12,installment:6,totalDue:principal+1,interest:1,maxPrincipal:450,firstDueAt:'2026-01-10T00:00:00.000Z',periods:4,lastInstallment:3});
const active=amount=>({principal:100,termWeeks:4,apr:.12,installment:26,totalDue:101,paid:101-amount,outstanding:amount,dueNow:0,status:'active',overdue:false,startAt:'2026-01-01T00:00:00.000Z',nextDueAt:'2026-01-10T00:00:00.000Z'});
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function until(check){for(let i=0;i<200;i++){if(await check())return;await sleep(15)}assert.fail('isolated Pages UI expected state not reached')}
async function fixture(t,{original=false,ignoreAbort=false,quoteBodyHang=false}={}){
 const context=await browser.newContext();t.after(()=>context.close());const page=await context.newPage();await page.clock.install();
 const state={owner:A,sessionQueue:[],loadQueue:[],quoteQueue:[],postQueue:[],sessions:[],loads:[],quotes:[],posts:[]};
 await page.addInitScript(({ignoreAbort,quoteBodyHang})=>{
  const original=window.fetch.bind(window);window.__postSignals=[];window.__quoteHeldBody=null;window.__quoteBodyReads=0;
  window.fetch=(url,options)=>{
   const u=new URL(url,location.origin),post=options?.method==='POST';
   if(u.pathname==='/api/loan'&&post)window.__postSignals.push(!!options?.signal);
   if(quoteBodyHang&&!post&&u.pathname==='/api/loan'&&u.searchParams.has('principal')&&window.__quoteBodyReads++===0){
    const body=new ReadableStream({start(c){window.__quoteHeldBody=data=>{c.enqueue(new TextEncoder().encode(JSON.stringify(data)));c.close()}}});
    return Promise.resolve(new Response(body,{status:200,headers:{'content-type':'application/json'}}));
   }
   if(ignoreAbort&&!post&&options?.signal){const o={...options};delete o.signal;return original(url,o)}
   return original(url,options)
  };
 },{ignoreAbort,quoteBodyHang});
 const fulfill=(route,body,status=200)=>route.fulfill({status,contentType:'application/json',body:JSON.stringify(body)});
 const pick=(q,f)=>q.length?q.shift():f;
 const documentBody=actualMain?(original?actualMain:actualMain.replace('/loan.js?v=1','/loan.js?v=2')):(original?oldHtml:html);
 await page.route('**/*',async route=>{
  const req=route.request(),u=new URL(req.url());assert.equal(u.origin,host,'no production request');
  if(u.pathname==='/loan')return route.fulfill({contentType:'text/html',body:documentBody});
  if(u.pathname==='/loan.js')return route.fulfill({contentType:'application/javascript',body:original?oldScript:script});
  if(u.pathname==='/api/session'){assert.equal(req.method(),'GET');state.sessions.push(route);const q=pick(state.sessionQueue,{user:{id:state.owner}});if(q==='hold')return;return fulfill(route,q?.body??q,q?.status??200)}
  if(u.pathname==='/api/loan'&&req.method()==='POST'){
   state.posts.push({route,body:JSON.parse(req.postData())});const q=pick(state.postQueue,'hold');if(q==='hold')return;return fulfill(route,q?.body??q,q?.status??200)
  }
  if(u.pathname==='/api/loan'){
   assert.equal(req.method(),'GET');if(u.searchParams.has('principal')){state.quotes.push({route,principal:u.searchParams.get('principal'),weeks:u.searchParams.get('weeks')});const q=pick(state.quoteQueue,'hold');if(q==='hold')return;return fulfill(route,q?.body??q,q?.status??200)}
   state.loads.push(route);const q=pick(state.loadQueue,'hold');if(q==='hold')return;return fulfill(route,q?.body??q,q?.status??200)
  }
  // The partner script is intentionally omitted in this separate original
  // Pages-panel acceptance. Its actual primary route has its own tests.
  return route.fulfill({status:204,body:''});
 });
 const loc=id=>page.locator('#loan-'+id),status=()=>loc('status').textContent();
 const open=async()=>{await page.goto(host+'/loan',{waitUntil:'domcontentloaded'});await loc('status').waitFor({state:'attached'})};
 const ready=async()=>until(async()=>String(await status()).includes('已同步账户与分期记录。'));
 const preview=async(principal=20,weeks=4)=>{await loc('principal').fill(String(principal));await loc('weeks').selectOption(String(weeks));await loc('preview').click()};
 const readyQuote=async()=>until(async()=>String(await status()).includes('试算完成'));
 const borrow=async()=>{await loc('borrow').click();await loc('confirm').click()};
 const lifecycle=async(hidden)=>page.evaluate(v=>{Object.defineProperty(document,'hidden',{configurable:true,get:()=>v});document.dispatchEvent(new Event('visibilitychange'));window.dispatchEvent(new PageTransitionEvent(v?'pagehide':'pageshow',{persisted:true}));},hidden);
 return {page,state,loc,status,open,ready,preview,readyQuote,borrow,lifecycle,fulfill,
  async init(m=model()){state.loadQueue.push(m);await open();await ready()},
  async quoted(){state.quoteQueue.push({...model(),quote:quote()});await preview();await readyQuote()}};
}
if(oldScript)test('actual primary upstream legacy panel original initial GET hangs for 240s with both refresh buttons disabled and no POST',async t=>{
 const h=await fixture(t,{original:true});await h.open();await until(()=>h.state.loads.length===1);
 await h.page.clock.fastForward(240000);assert.equal(h.state.loads.length,1);assert.equal(h.state.posts.length,0);
 assert.equal(await h.loc('reload').isDisabled(),true);assert.equal(await h.loc('refresh').isDisabled(),true);assert.match(await h.status(),/正在读取借款账户/);
});
test('actual original Pages panel permits a legitimate slow 110s account read, then same-owner private wallet/records appear and controls unlock',async t=>{
 const h=await fixture(t);await h.open();await until(()=>h.state.loads.length===1);
 await h.page.clock.fastForward(110000);assert.equal(await h.loc('reload').isDisabled(),true);
 await h.fulfill(h.state.loads[0],model(321));await h.ready();
 assert.equal(await h.loc('wallet').textContent(),'321 联邦币');assert.equal(await h.loc('refresh').isDisabled(),false);assert.equal(h.state.sessions.length,2);assert.equal(h.state.posts.length,0);
});
test('initial header hang recovers after the total 120s, no late old wallet overwrites a freshly confirmed same-owner read even if abort is ignored',async t=>{
 const h=await fixture(t,{ignoreAbort:true});await h.open();await until(()=>h.state.loads.length===1);
 await h.page.clock.fastForward(120000);await until(async()=>String(await h.status()).includes('超时'));
 assert.equal(await h.loc('reload').isDisabled(),false);assert.equal(await h.loc('wallet').textContent(),'—');
 h.state.loadQueue.push(model(321));await h.loc('reload').click();await h.ready();
 await h.fulfill(h.state.loads[0],model(666));await sleep(40);
 assert.equal(await h.loc('wallet').textContent(),'321 联邦币');assert.equal(h.state.loads.length,2);assert.equal(h.state.posts.length,0);
});
test('existing quote GET may finish slowly within the total budget; server returned original terms and numeric values display without any loan POST',async t=>{
 const h=await fixture(t);await h.init();await h.preview();await until(()=>h.state.quotes.length===1);
 assert.equal(h.state.quotes[0].principal,'20');assert.equal(h.state.quotes[0].weeks,'4');
 await h.page.clock.fastForward(110000);assert.equal(await h.loc('preview').isDisabled(),true);
 await h.fulfill(h.state.quotes[0].route,{...model(),quote:quote()});await h.readyQuote();
 assert.match(await h.loc('quote-data').textContent(),/20 联邦币/);assert.match(await h.loc('quote-data').textContent(),/21 联邦币/);assert.equal(h.state.posts.length,0);
});
test('a hung quote JSON body is bounded, manually re-reading same-account state permits another explicit estimate and late prior quote is ignored',async t=>{
 const h=await fixture(t,{quoteBodyHang:true});await h.init();await h.preview();await until(async()=>await h.page.evaluate(()=>window.__quoteBodyReads===1));
 await h.page.clock.fastForward(120000);await until(async()=>String(await h.status()).includes('超时'));
 assert.equal(await h.loc('borrow').isDisabled(),true);assert.equal(await h.loc('reload').isDisabled(),false);
 h.state.loadQueue.push(model());await h.loc('reload').click();await h.ready();
 assert.equal(await h.loc('principal').inputValue(),'20');
 h.state.quoteQueue.push({...model(),quote:quote()});await h.preview();await h.readyQuote();
 await h.page.evaluate(q=>window.__quoteHeldBody(q),{...model(999),quote:quote()});await sleep(40);
 assert.equal(await h.loc('wallet').textContent(),'500 联邦币');assert.equal(h.state.posts.length,0);
});
test('the actual same-owner explicit quote validation error permits correcting and retrying the original form without inventing finance rules',async t=>{
 const h=await fixture(t);await h.init();h.state.quoteQueue.push({status:400,body:{error:'隔离原额度变更'}});await h.preview();
 await until(async()=>String(await h.status()).includes('没有生成有效试算'));
 assert.match(await h.loc('quote-error').textContent(),/原额度变更/);assert.equal(await h.loc('preview').isDisabled(),false);assert.equal(await h.loc('borrow').isDisabled(),true);
 await h.quoted();assert.equal(h.state.posts.length,0);
});
test('an observed different identity before an estimate discards an old quote and does not even send the old source estimate; only explicit current-account reload restores controls',async t=>{
 const h=await fixture(t);await h.init();h.state.owner=B;await h.preview();
 await until(async()=>String(await h.status()).includes('账户已变化'));
 assert.equal(h.state.quotes.length,0);assert.equal(await h.loc('wallet').textContent(),'—');assert.equal(await h.loc('principal').inputValue(),'');
 h.state.loadQueue.push(model(123));await h.loc('reload').click();await h.ready();assert.equal(await h.loc('wallet').textContent(),'123 联邦币');assert.equal(h.state.posts.length,0);
});
test('a changed session after the old account response or an unconfirmed final session read cannot show another account data',async t=>{
 const h=await fixture(t);h.state.sessionQueue.push({user:{id:A}},{user:{id:B}});h.state.loadQueue.push(model(666));await h.open();
 await until(async()=>String(await h.status()).includes('账户已变化'));assert.equal(await h.loc('wallet').textContent(),'—');assert.equal(await h.loc('dashboard').isVisible(),false);
 h.state.owner=B;h.state.sessionQueue.push({user:{id:B}},'hold');h.state.loadQueue.push(model(999));await h.loc('reload').click();await until(()=>h.state.sessions.length===4);
 assert.equal(await h.loc('wallet').textContent(),'—');await h.page.clock.fastForward(120000);await until(async()=>String(await h.status()).includes('超时'));
 h.state.loadQueue.push(model(321));await h.loc('reload').click();await h.ready();assert.equal(await h.loc('wallet').textContent(),'321 联邦币');
});
test('background/foreground cancels only the old read, clears old markup, and late ignored old wallet cannot replace a currently confirmed new account view',async t=>{
 const h=await fixture(t,{ignoreAbort:true});await h.open();await until(()=>h.state.loads.length===1);
 await h.lifecycle(true);h.state.owner=B;await h.page.clock.fastForward(30000);assert.equal(h.state.loads.length,1);
 h.state.loadQueue.push(model(321));await h.lifecycle(false);await h.ready();
 await h.fulfill(h.state.loads[0],model(666));await sleep(40);assert.equal(await h.loc('wallet').textContent(),'321 联邦币');assert.equal(h.state.loads.length,2);assert.equal(h.state.posts.length,0);
});
for(const code of [401,403])test('definite old '+code+' read does not automatically retry after visibility changes; legal explicit fresh-account read remains possible',async t=>{
 const h=await fixture(t);await h.open();await until(()=>h.state.loads.length===1);
 await h.fulfill(h.state.loads[0],{error:'fixture auth denied'},code);await until(async()=>String(await h.status()).includes('登录后'));
 assert.equal(await h.loc('reload').isDisabled(),false);
 await h.lifecycle(true);await h.lifecycle(false);await h.page.clock.fastForward(240000);assert.equal(h.state.loads.length,1);
 h.state.loadQueue.push(model(321));await h.loc('reload').click();await h.ready();assert.equal(await h.loc('wallet').textContent(),'321 联邦币');
});
test('original manual borrow POST remains unbounded and never automatically replays; same-owner verify+manual original ID retry is unchanged',async t=>{
 const h=await fixture(t);await h.init();await h.quoted();await h.borrow();await until(()=>h.state.posts.length===1);
 const sent=h.state.posts[0].body;assert.equal(sent.action,'borrow');assert.equal(sent.principal,20);assert.equal(sent.weeks,4);assert.ok(sent.requestId);
 await h.page.clock.fastForward(240000);assert.equal(h.state.posts.length,1);assert.equal(await h.loc('confirm').isDisabled(),true);
 assert.deepEqual(await h.page.evaluate(()=>window.__postSignals),[false]);await h.state.posts[0].route.abort('failed');
 await until(async()=>String(await h.status()).includes('尚未确认'));await h.loc('cancel').click();
 h.state.loadQueue.push(model());await h.loc('refresh').click();await until(async()=>String(await h.status()).includes('上次操作的结果尚未确认'));
 assert.equal(h.state.posts.length,1);await h.loc('resume').click();
 h.state.postQueue.push({ok:true,...model(520,active(21))});await h.loc('confirm').click();
 await until(async()=>String(await h.status()).includes('借款已入站内钱包'));
 assert.equal(h.state.posts.length,2);assert.deepEqual(h.state.posts[1].body,sent);
 assert.deepEqual(await h.page.evaluate(()=>window.__postSignals),[false,false]);
});
test('unresolved old account write IDs stay separate across observed account switches and only same owner may explicitly resume',async t=>{
 const h=await fixture(t);await h.init();await h.quoted();await h.borrow();await until(()=>h.state.posts.length===1);const a=h.state.posts[0].body;
 await h.state.posts[0].route.abort('failed');await until(async()=>String(await h.status()).includes('尚未确认'));await h.lifecycle(true);
 h.state.owner=B;h.state.loadQueue.push(model(123));await h.lifecycle(false);await h.ready();
 assert.equal(await h.loc('wallet').textContent(),'123 联邦币');assert.equal(await h.loc('resume').isVisible(),false);assert.equal(h.state.posts.length,1);
 await h.quoted();await h.borrow();await until(()=>h.state.posts.length===2);assert.notEqual(h.state.posts[1].body.requestId,a.requestId);
 await h.state.posts[1].route.abort('failed');await until(async()=>String(await h.status()).includes('尚未确认'));await h.lifecycle(true);
 h.state.owner=A;h.state.loadQueue.push(model(500));await h.lifecycle(false);await until(async()=>String(await h.status()).includes('上次操作的结果尚未确认'));assert.equal(h.state.posts.length,2);
 await h.loc('resume').click();await h.loc('confirm').click();await until(()=>h.state.posts.length===3);assert.deepEqual(h.state.posts[2].body,a);
});
test('original late successful loan response after observed lifecycle/account switch is not displayed in new account and no automatic POST occurs',async t=>{
 const h=await fixture(t);await h.init();await h.quoted();await h.borrow();await until(()=>h.state.posts.length===1);
 await h.lifecycle(true);h.state.owner=B;h.state.loadQueue.push(model(123));await h.lifecycle(false);
 assert.equal(h.state.posts.length,1);await h.fulfill(h.state.posts[0].route,{ok:true,...model(999,active(21))});await h.ready();
 assert.equal(await h.loc('wallet').textContent(),'123 联邦币');assert.equal(h.state.posts.length,1);
});
test('original manual repayment sends only the exact existing body and no read deadline or automatic repeat',async t=>{
 const h=await fixture(t);await h.init(model(500,active(80)));
 await h.loc('amount').fill('10');await h.loc('repay').click();await h.loc('confirm').click();await until(()=>h.state.posts.length===1);
 const body=h.state.posts[0].body;assert.equal(body.action,'repay');assert.equal(body.amount,10);assert.ok(body.requestId);assert.deepEqual(Object.keys(body).sort(),['action','amount','requestId']);
 await h.page.clock.fastForward(240000);assert.equal(h.state.posts.length,1);assert.deepEqual(await h.page.evaluate(()=>window.__postSignals),[false]);
 await h.fulfill(h.state.posts[0].route,{ok:true,...model(490,active(70))});await until(async()=>String(await h.status()).includes('本次还款已到账'));
 assert.equal(h.state.posts.length,1);
});
if(oldScript&&oldHtml)test('the original actual Pages POST transport is unchanged and its original HTML only updates the public script URL version',()=>{
 const fn=s=>s.match(/  async function request\(query = '', body\) \{[\s\S]*?\n  \}/)?.[0];
 assert.ok(fn(oldScript));assert.equal(fn(script),fn(oldScript));
 assert.equal(html,oldHtml.replace('/loan.js?v=1','/loan.js?v=2'));
});
