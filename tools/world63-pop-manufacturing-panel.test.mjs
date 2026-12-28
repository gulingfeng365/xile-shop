import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

const path='/api/world/world63/pop-manufacturing-pilot',key='xile:private-mfg:request:v1';
const operator='local-10633-10690-0',inspector='local-10631-10691-0';
const shipment={action:'ship',selection:operator,requestId:'fixture_123456789'};
const tick=()=>new Promise(resolve=>setImmediate(resolve));
const source=readFileSync(new URL('../site/city2d-pop-manufacturing-pilot.js',import.meta.url),'utf8');
const ok=(rev=3)=>({ok:true,formal:false,currency:'联邦币',paidWages:0,shiftCompleted:false,
 unit:{rev,supplier_stock:1,supplier_cash:30,factory_cash:32,fees:2,buyer_cash:32,buyer_flour:0,order_remaining:1,raw:0,pending:0,flour:2,cost:32,revenue:0},
 workers:[operator,inspector].map(selection=>({selection,appointed:true,scene:{walkedMetres:150,crossedDoors:2,confirmedOnDuty:true,phase:'arrived'}}))});
const answer=pilot=>Response.json({pilot});
const denied=status=>new Response('private details must not render',{status});
function fixture({saved=null,hidden=false}={}){
 const doc=Object.assign(new EventTarget(),{defaultView:new EventTarget(),hidden,getElementById:()=>null});
 doc.createElement=tag=>({tag,ownerDocument:doc,dataset:{},children:[],textContent:'',setAttribute(){},
  append(...items){this.children.push(...items);for(const node of items)node.remove=()=>this.children=this.children.filter(x=>x!==node)},
  replaceChildren(...items){this.children=[];this.append(...items)}});
 const root=doc.createElement('main'),requests=[],steps=[];
 const storage=new Map(saved?[[key,JSON.stringify(saved)]]:[]);
 const context={document:doc,window:doc.defaultView,AbortController,crypto,
  sessionStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)},
  fetch:(url,options)=>{requests.push({url,...options});return steps.shift()?.()??answer(ok())}};
 const mount=runInNewContext(source.replace('export function mountManufacturingPanel','function mountManufacturingPanel')+'\nmountManufacturingPanel',context);
 const nodes=node=>[node,...node.children.flatMap(nodes)];
 const all=()=>nodes(root);
 return {context,root,requests,steps,mount:()=>mount(root),saved:()=>JSON.parse(storage.get(key)??'null'),
  button:action=>all().find(n=>n.dataset.action===action),revision:()=>all().find(n=>n.dataset.revision)?.dataset.revision,
  text:()=>all().map(n=>n.textContent).join(' '),posts:()=>requests.filter(r=>r.method==='POST').map(r=>JSON.parse(r.body)),
  visibility:hidden=>{doc.hidden=hidden;doc.dispatchEvent(new Event('visibilitychange'))},
  page:type=>doc.defaultView.dispatchEvent(Object.assign(new Event(type),{persisted:true}))};
}

test('saved requests are unavailable before a valid GET and forgotten on HTTP 401/403/404',async()=>{
 for(const status of [401,403,404]){
  const f=fixture({saved:shipment});f.steps.push(()=>denied(status));const api=f.mount();await tick();
  assert.equal(!!f.button('retry'),false);assert.equal(f.saved(),null);assert.equal(f.revision(),undefined);
  assert.doesNotMatch(f.text(),/private details/);await api.refresh();assert.equal(f.revision(),'3');
  assert.equal(f.posts().length,0);assert.equal(!!f.button('retry'),false);api.remove();
 }
});
test('only the three original fields can be replayed, after a validated GET and explicit retry',async()=>{
 for(const saved of [{...shipment,amount:99},{...shipment,action:['ship']},{...shipment,selection:inspector}]){
  const f=fixture({saved});f.mount();await tick();assert.equal(!!f.button('retry'),false);assert.equal(f.saved(),null);
 }
 const f=fixture({saved:shipment}),read=Promise.withResolvers();f.steps.push(()=>read.promise);
 f.mount();assert.equal(!!f.button('retry'),false);read.resolve(answer(ok()));await tick();
 assert.equal(f.posts().length,0);assert.equal(f.button('ship').disabled,true);
 f.steps.push(()=>answer({...ok(4),replayed:true}),()=>answer(ok(4)));
 await f.button('retry').onclick();assert.deepEqual(f.posts(),[shipment]);assert.equal(f.saved(),null);
 assert.match(f.text(),/不重复/);assert.equal(f.revision(),'4');
});
test('a network interruption preserves the exact request, a rejection clears it and hides the ledger',async()=>{
 const f=fixture();f.mount();await tick();f.steps.push(()=>{throw Error('private transport error')});
 await f.button('ship').onclick();const sent=f.posts()[0];assert.deepEqual(f.saved(),sent);
 assert.doesNotMatch(f.text(),/private transport error/);assert.equal(f.revision(),undefined);
 f.steps.push(()=>denied(503));await f.button('retry').onclick();assert.deepEqual(f.saved(),sent);
 f.steps.push(()=>denied(403));await f.button('retry').onclick();assert.deepEqual(f.posts(),[sent,sent,sent]);
 assert.equal(f.saved(),null);assert.equal(!!f.button('retry'),false);assert.equal(f.revision(),undefined);
 for(const r of f.requests){
  assert.equal(r.url,path);assert.equal(r.credentials,'same-origin');assert.equal(r.cache,'no-store');
  assert.equal(r.headers['X-Xile-Map-Mode'],'national-63');
 }
});
test('hidden startup and page cache require a fresh read, stale buttons cannot dispatch',async()=>{
 const f=fixture({hidden:true}),api=f.mount();await tick();assert.equal(f.requests.length,0);
 f.visibility(false);await tick();assert.equal(f.revision(),'3');
 const old=f.button('ship');await api.refresh();await old.onclick();assert.equal(f.posts().length,0);
 const btn=f.button('ship');f.page('pagehide');assert.equal(f.revision(),undefined);await btn.onclick();await api.refresh();
 assert.equal(f.requests.length,2);assert.equal(f.posts().length,0);
 f.page('pageshow');f.visibility(false);await tick();assert.equal(f.requests.length,3);assert.equal(f.revision(),'3');
 api.remove();await api.refresh();f.visibility(true);f.visibility(false);assert.equal(f.requests.length,3);
});
test('a late POST cannot clear a pending request after remount, nor trigger a stale read',async()=>{
 const f=fixture(),old=f.mount();await tick();const late=Promise.withResolvers();
 f.steps.push(()=>late.promise);const oldRun=f.button('ship').onclick(),sent=f.saved();
 const current=f.mount();await tick();assert.equal(f.root.children.length,1);assert.equal(f.requests[1].signal.aborted,true);
 old.remove();late.resolve(answer(ok(4)));await oldRun;assert.equal(f.requests.length,3);
 assert.deepEqual(f.saved(),sent);assert.ok(f.button('retry'));assert.equal(f.posts().length,1);
 current.remove();assert.equal(f.root.children.length,0);
});
test('hidden while parsing a reply clears the view, even when fetch ignores cancellation',async()=>{
 const f=fixture(),api=f.mount();await tick();const pendingBody=Promise.withResolvers();
 f.steps.push(()=>({ok:true,json:()=>pendingBody.promise}));const refresh=api.refresh();await tick();
 f.visibility(true);assert.equal(f.revision(),undefined);assert.equal(f.requests.at(-1).signal.aborted,true);
 f.steps.push(()=>denied(404));f.visibility(false);await tick();
 pendingBody.resolve({pilot:ok(99)});await refresh;assert.equal(f.revision(),undefined);
 assert.equal(f.requests.length,3);assert.equal(f.posts().length,0);
});
test('storage denied by the browser still permits an in-memory retry, never an automatic write',async()=>{
 const f=fixture();Object.defineProperty(f.context,'sessionStorage',{get(){throw Error('disabled')}});
 f.mount();await tick();f.steps.push(()=>denied(503));await f.button('ship').onclick();
 const [sent]=f.posts();f.visibility(true);assert.equal(!!f.button('retry'),false);f.visibility(false);await tick();
 assert.deepEqual(f.posts(),[sent]);await f.button('retry').onclick();assert.deepEqual(f.posts(),[sent,sent]);
});
test('a malformed receipt and a failed re-read cannot turn an uncertain write into a fresh action',async()=>{
 const f=fixture(),api=f.mount();await tick();
 f.steps.push(()=>answer({ok:true,formal:false}));await f.button('ship').onclick();
 const [sent]=f.posts();assert.deepEqual(f.saved(),sent);assert.equal(f.revision(),undefined);
 f.steps.push(()=>answer({ok:false,formal:false}));await api.refresh();assert.equal(!!f.button('retry'),false);
 assert.deepEqual(f.saved(),sent);assert.deepEqual(f.posts(),[sent]);
 await api.refresh();await f.button('retry').onclick();assert.deepEqual(f.posts(),[sent,sent]);assert.equal(f.saved(),null);
});
