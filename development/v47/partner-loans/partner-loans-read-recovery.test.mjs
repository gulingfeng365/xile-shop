import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {createRequire} from 'node:module';

const require=createRequire(import.meta.url);
const {chromium}=require(process.env.XILE_PLAYWRIGHT_MODULE||'playwright');
const worker=readFileSync(process.env.XILE_PARTNER_WORKER_CANDIDATE||new URL('./partner-loans.mjs',import.meta.url),'utf8');
const embedded=s=>JSON.parse(s.split('\n').find(q=>q.startsWith('const JS=')).slice('const JS='.length,-1));
const script=embedded(worker);
const priorWorker=process.env.XILE_PARTNER_WORKER_ORIGINAL?readFileSync(process.env.XILE_PARTNER_WORKER_ORIGINAL,'utf8'):null;
const priorScript=priorWorker?embedded(priorWorker):null;
const html=process.env.XILE_PARTNER_PUBLIC_HTML?readFileSync(process.env.XILE_PARTNER_PUBLIC_HTML,'utf8'):
 '<!doctype html><main><section id="xile-partner-loans"><script defer src="/loan/partner-loans-v1.js"></script></section></main>';
if(process.env.XILE_PARTNER_PUBLIC_HTML)assert.equal(createHash('sha256').update(html).digest('hex'),'c102f4528309ec7829d7325ddd312fb3ad4efdaf8a9df38b4f941c9210c5e764');
let browser;
test.before(async()=>{browser=await chromium.launch({...(process.env.XILE_CHROMIUM_EXECUTABLE?{executablePath:process.env.XILE_CHROMIUM_EXECUTABLE}:{}),headless:true,args:['--no-sandbox','--disable-dev-shm-usage']})});
test.after(async()=>{await browser?.close()});
const host='https://partner-loans.review.invalid',api='/api/world/partner-loans',session='/api/session';
const A='isolated-owner-A',B='isolated-owner-B';
const bank=(overrides={})=>({bank_id:'wangxian',opened:true,available:true,total_rate_bp:500,max_principal:100,revision:3,...overrides});
const result=(loans=[],overrides={})=>({banks:[bank(overrides)],loans});
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function until(check){for(let i=0;i<200;i++){if(await check())return;await sleep(15)}assert.fail('isolated UI did not reach expected state')}
async function fixture(t,{client=script,ignoreAbort=false,bodyHang=false}={}){
 const context=await browser.newContext();t.after(()=>context.close());const page=await context.newPage();await page.clock.install();
 const state={owner:A,sessionQueue:[],loanQueue:[],postQueue:[],sessions:[],gets:[],posts:[]};
 if(ignoreAbort||bodyHang)await page.addInitScript(({api,ignoreAbort,bodyHang})=>{
  const native=window.fetch.bind(window);window.__postSignals=[];window.__heldReadBody=null;window.__heldBodyCount=0;
  window.fetch=(url,options)=>{
   const path=new URL(url,location.origin).pathname,post=options?.method==='POST';
   if(post&&path===api)window.__postSignals.push(!!options?.signal);
   if(bodyHang&&!post&&path===api&&window.__heldBodyCount++===0){
    const body=new ReadableStream({start(controller){window.__heldReadBody=data=>{controller.enqueue(new TextEncoder().encode(JSON.stringify(data)));controller.close()}}});
    return Promise.resolve(new Response(body,{status:200,headers:{'content-type':'application/json'}}));
   }
   if(ignoreAbort&&!post&&options?.signal){const o={...options};delete o.signal;return native(url,o)}
   return native(url,options)
  };
 },{api,ignoreAbort,bodyHang});
 const fulfill=(route,body,status=200)=>route.fulfill({status,contentType:'application/json',body:JSON.stringify(body)});
 const pick=(queue,defaultValue)=>queue.length?queue.shift():defaultValue;
 await page.route('**/*',async route=>{
  const u=new URL(route.request().url());assert.equal(u.origin,host,'no production request');
  if(u.pathname==='/loan')return route.fulfill({contentType:'text/html',body:html});
  if(u.pathname==='/loan/partner-loans-v1.js')return route.fulfill({contentType:'text/javascript',body:client});
  if(u.pathname===session){
   assert.equal(route.request().method(),'GET');state.sessions.push(route);
   const q=pick(state.sessionQueue,{user:{id:state.owner}});
   if(q==='hold')return;
   return fulfill(route,q?.body??q,q?.status??200);
  }
  if(u.pathname===api&&route.request().method()==='POST'){
   const body=JSON.parse(route.request().postData()),old={route,body};state.posts.push(old);
   const q=pick(state.postQueue,'hold');if(q==='hold')return;return fulfill(route,q?.body??q,q?.status??200)
  }
  if(u.pathname===api){
   assert.equal(route.request().method(),'GET');state.gets.push(route);
   const q=pick(state.loanQueue,'hold');if(q==='hold')return;return fulfill(route,q?.body??q,q?.status??200)
  }
  return route.fulfill({status:204,body:''});
 });
 page.on('dialog',dialog=>dialog.accept());
 const tip=()=>page.locator('#xile-partner-loans [role=status]').textContent(),refresh=()=>page.getByRole('button',{name:'刷新贷款状态',exact:true}),
  forms=()=>page.locator('#xile-partner-loans form').count(),listing=()=>page.locator('#xile-partner-loans').textContent();
 const open=async()=>{await page.goto(host+'/loan',{waitUntil:'domcontentloaded'});await page.locator('#xile-partner-loans [role=status]').waitFor({state:'attached'})};
 const lifecycle=async(hidden,withPage=false)=>page.evaluate(({hidden,withPage})=>{
  Object.defineProperty(document,'hidden',{configurable:true,get:()=>hidden});document.dispatchEvent(new Event('visibilitychange'));
  if(withPage)window.dispatchEvent(new PageTransitionEvent(hidden?'pagehide':'pageshow',{persisted:true}));
 },{hidden,withPage});
 const fillAndSubmit=async(amount=20,which=0)=>{const f=page.locator('#xile-partner-loans form').nth(which);await f.locator('input').fill(String(amount));await f.locator('button').click()};
 return {page,state,tip,refresh,forms,listing,open,lifecycle,fillAndSubmit,fulfill,
  async ready(){await until(async()=>await tip()==='已核实当前贷款状态。')},
  async give(index,body=result(),status=200){await fulfill(state.gets[index],body,status)}};
}
if(priorWorker)test('actual original primary partner panel has no status/retry after 240 virtual seconds, GET one and POST zero',async t=>{
 const h=await fixture(t,{client:priorScript});await h.open();await until(()=>h.state.gets.length===1);
 await h.page.clock.fastForward(240000);
 assert.equal(await h.tip(),'');assert.equal(h.state.gets.length,1);assert.equal(h.state.posts.length,0);
 assert.equal(await h.page.locator('#xile-partner-loans button').count(),0);
});
test('bounded ordinary GET preserves a legitimate 110s slow response and same owner, no new payment or fee calculation',async t=>{
 const h=await fixture(t);await h.open();await until(()=>h.state.gets.length===1);
 assert.equal(h.state.sessions.length,1);assert.match(await h.tip(),/正在核实/);assert.equal(await h.refresh().isDisabled(),true);
 await h.page.clock.fastForward(110000);assert.equal(await h.forms(),0);
 await h.give(0);await h.ready();assert.equal(h.state.sessions.length,2);assert.equal(await h.forms(),1);
 assert.equal(await h.refresh().isDisabled(),false);assert.equal(h.state.posts.length,0);
});
test('header hang releases the shared slot at 120s and a new explicit GET recovers; non-cooperative late old response cannot replace the current view',async t=>{
 const h=await fixture(t,{ignoreAbort:true});await h.open();await until(()=>h.state.gets.length===1);
 await h.page.clock.fastForward(118000);assert.equal(await h.refresh().isDisabled(),true);
 await h.page.clock.fastForward(2000);await until(async()=>String(await h.tip()).includes('读取超时'));
 assert.equal(await h.refresh().isDisabled(),false);assert.equal(await h.forms(),0);
 h.state.loanQueue.push(result([], {max_principal:222}));await h.refresh().click();await h.ready();
 assert.match(await h.listing(),/最高本金 222 联邦币/);
 await h.give(0,result([], {max_principal:666}));await sleep(40);
 assert.doesNotMatch(await h.listing(),/666/);assert.equal(h.state.gets.length,2);assert.equal(h.state.posts.length,0);
});
test('a JSON body that never finishes also releases the same total deadline and its late body cannot override a verified later view',async t=>{
 const h=await fixture(t,{bodyHang:true});await h.open();await until(async()=>await h.page.evaluate(()=>window.__heldBodyCount===1));
 await h.page.clock.fastForward(120000);await until(async()=>String(await h.tip()).includes('读取超时'));
 assert.equal(await h.refresh().isDisabled(),false);
 h.state.loanQueue.push(result([], {max_principal:222}));await h.refresh().click();await h.ready();
 await h.page.evaluate(q=>window.__heldReadBody(q),result([], {max_principal:777}));await sleep(40);
 assert.match(await h.listing(),/222/);assert.doesNotMatch(await h.listing(),/777/);assert.equal(h.state.posts.length,0);
});
test('a stalled original identity preflight is also bounded; no old account or loan data is shown until the current owner is checked',async t=>{
 const h=await fixture(t);h.state.sessionQueue.push('hold');await h.open();await until(()=>h.state.sessions.length===1);
 await h.page.clock.fastForward(120000);await until(async()=>String(await h.tip()).includes('读取超时'));
 assert.equal(h.state.gets.length,0);assert.equal(await h.refresh().isDisabled(),false);
 h.state.loanQueue.push(result());await h.refresh().click();await h.ready();assert.equal(h.state.gets.length,1);assert.equal(h.state.posts.length,0);
});
test('a changed observed /api/session identity discards the old response; the same existing GET can be retried for the current owner only',async t=>{
 const h=await fixture(t);h.state.sessionQueue.push({user:{id:A}},{user:{id:B}});await h.open();await until(()=>h.state.gets.length===1);
 await h.give(0,result([], {max_principal:888}));await until(async()=>String(await h.tip()).includes('账户已变化'));
 assert.doesNotMatch(await h.listing(),/888/);assert.equal(await h.forms(),0);assert.equal(await h.refresh().isDisabled(),false);
 h.state.owner=B;h.state.loanQueue.push(result([{bank_id:'wangxian',id:'fixture-B-loan',principal:73,outstanding:11}]));
 await h.refresh().click();await h.ready();assert.match(await h.listing(),/贷款本金 73/);assert.equal(h.state.posts.length,0);
});
test('background/foreground page lifecycle invalidates old GET before the next account read and ignores late replies',async t=>{
 const h=await fixture(t,{ignoreAbort:true});await h.open();await until(()=>h.state.gets.length===1);
 await h.lifecycle(true,true);h.state.owner=B;await h.page.clock.fastForward(30000);assert.equal(h.state.gets.length,1);
 h.state.loanQueue.push(result([], {max_principal:233}));await h.lifecycle(false,true);await h.ready();
 await h.give(0,result([], {max_principal:999}));await sleep(40);
 assert.match(await h.listing(),/233/);assert.doesNotMatch(await h.listing(),/999/);assert.equal(h.state.gets.length,2);assert.equal(h.state.posts.length,0);
});
for(const status of [401,403])test('original definitive '+status+' read does not read its body forever or automatically retry on ordinary foreground events',async t=>{
 const h=await fixture(t);await h.open();await until(()=>h.state.gets.length===1);
 await h.give(0,{error:'fixture denied'},status);await until(async()=>String(await h.tip()).includes('授权已失效'));
 assert.equal(await h.forms(),0);assert.equal(await h.refresh().isDisabled(),false);
 await h.lifecycle(true,true);await h.lifecycle(false,true);await h.page.clock.fastForward(240000);
 assert.equal(h.state.gets.length,1);assert.equal(h.state.posts.length,0);
});
test('an already issued manual borrow POST is not deadline-limited or automatically replayed; original amount, total, revision and same-owner retry ID still work',async t=>{
 const h=await fixture(t,{ignoreAbort:true});h.state.loanQueue.push(result());await h.open();await h.ready();
 await h.fillAndSubmit(20);await until(()=>h.state.posts.length===1);
 const sent=h.state.posts[0].body;assert.equal(sent.action,'borrow');assert.equal(sent.bankId,'wangxian');assert.equal(sent.amount,20);assert.equal(sent.revision,3);assert.equal(sent.acceptTotal,21);assert.ok(sent.requestId);
 await h.page.clock.fastForward(240000);assert.equal(h.state.posts.length,1);assert.equal(await h.refresh().isDisabled(),true);assert.equal(h.state.gets.length,1);
 assert.deepEqual(await h.page.evaluate(()=>window.__postSignals),[false]);
 await h.state.posts[0].route.abort('failed');await until(async()=>String(await h.tip()).includes('状态未确认'));
 h.state.postQueue.push({ok:true,bankId:'wangxian',loans:[]});h.state.loanQueue.push(result());await h.fillAndSubmit(20);await h.ready();
 assert.equal(h.state.posts.length,2);assert.deepEqual(h.state.posts[1].body,sent);assert.equal(h.state.gets.length,2);
 assert.deepEqual(await h.page.evaluate(()=>window.__postSignals),[false,false]);
});
test('an old account pending operation is never reused by a newly observed account; a late successful original POST is not replayed or rendered into another view',async t=>{
 const h=await fixture(t);h.state.loanQueue.push(result());await h.open();await h.ready();
 await h.fillAndSubmit(20);await until(()=>h.state.posts.length===1);const a=h.state.posts[0].body;
 await h.lifecycle(true,true);h.state.owner=B;h.state.loanQueue.push(result());await h.lifecycle(false,true);
 assert.equal(h.state.posts.length,1);
 // The already-issued old POST remains in flight. It may resolve, but the
 // old page must not render its result into the new account or reissue it.
 await h.fulfill(h.state.posts[0].route,{ok:true,bankId:'wangxian',loans:[]});await h.ready();
 assert.equal(h.state.posts.length,1);assert.equal(h.state.gets.length,2);
 await h.fillAndSubmit(20);await until(()=>h.state.posts.length===2);
 assert.notEqual(h.state.posts[1].body.requestId,a.requestId);
 assert.deepEqual({...h.state.posts[1].body,requestId:a.requestId},a);
});

test('a hung final existing identity verification cannot show even a quick valid loan response or strand manual retry',async t=>{
 const h=await fixture(t);h.state.sessionQueue.push({user:{id:A}},'hold');h.state.loanQueue.push(result([], {max_principal:777}));
 await h.open();await until(()=>h.state.sessions.length===2);
 assert.equal(await h.forms(),0);assert.doesNotMatch(await h.listing(),/777/);
 await h.page.clock.fastForward(120000);await until(async()=>String(await h.tip()).includes('读取超时'));
 assert.equal(await h.refresh().isDisabled(),false);h.state.loanQueue.push(result([], {max_principal:222}));
 await h.refresh().click();await h.ready();assert.match(await h.listing(),/222/);assert.doesNotMatch(await h.listing(),/777/);
});
test('two unresolved old account IDs remain separate across observed account changes; explicit same original account retry reuses its own ID only',async t=>{
 const h=await fixture(t);h.state.loanQueue.push(result());await h.open();await h.ready();
 await h.fillAndSubmit(20);await until(()=>h.state.posts.length===1);const a=h.state.posts[0].body;
 await h.state.posts[0].route.abort('failed');await until(async()=>String(await h.tip()).includes('状态未确认'));
 await h.lifecycle(true,true);h.state.owner=B;h.state.loanQueue.push(result());await h.lifecycle(false,true);await h.ready();assert.equal(h.state.posts.length,1);
 await h.fillAndSubmit(20);await until(()=>h.state.posts.length===2);const b=h.state.posts[1].body;assert.notEqual(a.requestId,b.requestId);
 await h.state.posts[1].route.abort('failed');await until(async()=>String(await h.tip()).includes('状态未确认'));
 await h.lifecycle(true,true);h.state.owner=A;h.state.loanQueue.push(result());await h.lifecycle(false,true);await h.ready();assert.equal(h.state.posts.length,2);
 await h.fillAndSubmit(20);await until(()=>h.state.posts.length===3);assert.deepEqual(h.state.posts[2].body,a);
});
if(priorWorker)test('the candidate modifies only the public JS literal; all original Worker API/identity/loan transaction bytes remain unchanged',()=>{
 const oldLine=priorWorker.split('\n').find(q=>q.startsWith('const JS=')),newLine=worker.split('\n').find(q=>q.startsWith('const JS='));
 assert.equal(worker.replace(newLine,oldLine),priorWorker);assert.notEqual(newLine,oldLine);
 assert.ok(script.includes("fetch(api,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)})"));
});
