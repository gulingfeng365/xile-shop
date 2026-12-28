// Workerd/native D1 + real Chromium CDP candidate browser test (local only).
import {readFileSync,mkdtempSync,rmSync,existsSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {spawn} from 'node:child_process';
import assert from 'node:assert/strict';
import {marketHostHook} from '../../tools/world63-named-market-host-hook.mjs';
const [miniflareModule,bundlePath]=process.argv.slice(2),{Miniflare}=await import(miniflareModule);
const bundle=readFileSync(bundlePath,'utf8'),ui=readFileSync(new URL('../../site/city2d-occupation-market-pilot.js',import.meta.url),'utf8'),seed=JSON.parse(readFileSync(new URL('./world63-occupation-named-market-initial.json',import.meta.url),'utf8'));
// Mount the exact shipped society hook in a real DOM. Renders detach and
// reattach the protected container while intentionally delayed native GET/POST
// requests are in flight (mirrors city-life ordinary synchronization).
const harness=`const world63OwnerPlay=true,popPilotQuery=new URLSearchParams(location.search),dialog={open:true};let sessionRejected=false;
const nativeFetch=globalThis.fetch.bind(globalThis);window.marketCalls={GET:0,POST:0};
globalThis.fetch=async(...args)=>{const method=args[1]?.method||'GET';window.marketCalls[method]++;await new Promise(r=>setTimeout(r,600));return nativeFetch(...args)};
${marketHostHook}
window.renderMarket=()=>{const host=document.createElement('div');document.querySelector('#root').replaceChildren(host);appendOccupationMarketPilot(host)};
window.renderMarket();let i=0;const burst=setInterval(()=>{window.renderMarket();if(++i===20)clearInterval(burst)},35);
`;
const entry=`import {createProtectedNamedMarket,namedMarketPage} from './runtime.mjs';
const handler=createProtectedNamedMarket({authorize:r=>r.headers.get('cookie')==='market-test=owner'?'owner':'ordinary'});
export default {async fetch(r,e){const u=new URL(r.url);if(u.pathname==='/city2d-occupation-market-pilot.js')return new Response(${JSON.stringify(ui)},{headers:{'content-type':'text/javascript'}});
if(u.pathname==='/host.js')return new Response(${JSON.stringify(harness)},{headers:{'content-type':'text/javascript'}});
if(u.pathname==='/open-world'){const admitted=namedMarketPage(u,e,r.headers.get('cookie')==='market-test=owner'?'owner':'ordinary');return new Response('<!doctype html><html><meta name="viewport" content="width=device-width,initial-scale=1"><body'+(admitted?' data-world63-pop-market-pilot="1"':'')+'><div id="root"></div><script type="module" src="/host.js"></script></body></html>',{headers:{'content-type':'text/html'}})}
return handler(r,e)}};`;
const mf=new Miniflare({host:'127.0.0.1',port:0,telemetry:{enabled:false},workers:[{config:{name:'market-browser',compatibilityDate:'2025-04-01',manifest:{mainModule:'entry.mjs',modules:{'entry.mjs':{type:'esm',contents:entry},'runtime.mjs':{type:'esm',contents:bundle}}},env:{
 WORLD63_OWNER_ROLLOUT:{type:'text',value:'owner-approved-v1'},SOCIETY:{type:'text',value:'enabled'},WORLD63_POP_MARKET_ACTIVE:{type:'text',value:'isolated-nonplayer-v1'},WORLD63_POP_MARKET_ID:{type:'text',value:seed.pilotId},WORLD63_POP_MARKET_EPOCH:{type:'text',value:seed.epoch},WORLD63_POP_MARKET_UID:{type:'text',value:'owner'},POP_MARKET_PILOT_DB:{type:'d1',id:'83838383-8383-4383-8383-838383838383',dev:{remote:false}},XILE_DB:{type:'d1',id:'84848484-8484-4484-8484-848484848484',dev:{remote:false}}}}}]});
const db=await mf.getD1Database('POP_MARKET_PILOT_DB'),origin=String(await mf.ready).replace(/\/$/,'');await db.batch(seed.schema.map(s=>db.prepare(s)));
for(const name of ['pop_pilot_meta','pop_pilot_identity_proofs','pop_pilot_identity_records','pop_pilot_identity_receipts','pop_pilot_economy_head'])await db.batch(seed.rows[name].map(row=>db.prepare('INSERT INTO '+name+'('+Object.keys(row).join(',')+') VALUES('+Object.keys(row).map(()=>'?').join(',')+')').bind(...Object.values(row))));
if(process.env.XILE_MARKET_HTTP_ONLY==='1'){
 try{
  const headers={'X-Xile-Map-Mode':'national-63',cookie:'market-test=owner'};
  const url=origin+'/api/world/world63/pop-named-market';
  const get=()=>fetch(url,{headers}).then(r=>r.json());
  assert.equal((await fetch(url,{headers:{...headers,cookie:'market-test=ordinary'}})).status,404);
  assert.equal((await get()).pilot.stage,0);
  for(const [i,action] of ['hire-a','hire-b','exit-a','transfer-b','rehire-a'].entries()){
   const response=await fetch(url,{method:'POST',headers:{...headers,'content-type':'application/json',origin},body:JSON.stringify({action,requestId:'qa-market-action-123456'})});
   assert.equal(response.status,200);const v=(await response.json()).pilot;assert.equal(v.ok,true,JSON.stringify(v));assert.equal(v.stage,i+1);
   assert.equal((await get()).pilot.stage,i+1);
  }
  assert.equal((await db.prepare('SELECT count(*) n FROM pop_pilot_economy_receipts').first()).n,5);
  assert.equal((await get()).pilot.wagesPaid,0);
  console.log(JSON.stringify({compiledNativeHTTP:true,stages:5,receipts:5,unauthorizedHidden:true,actualChromium:false}));
 }finally{await mf.dispose()}
 process.exit(0)
}
const dir=mkdtempSync(join(tmpdir(),'market-chrome-')),chrome=spawn(process.env.XILE_MARKET_CHROMIUM||'/usr/bin/chromium',['--headless','--disable-gpu','--remote-debugging-port=0','--user-data-dir='+dir,'about:blank'],{stdio:['ignore','ignore','pipe']});let stderr='';chrome.stderr.on('data',d=>stderr+=d);
const wait=ms=>new Promise(r=>setTimeout(r,ms));let ws;
try{
 for(let i=0;i<100&&!existsSync(join(dir,'DevToolsActivePort'));i++){if(chrome.exitCode!==null)throw Error(stderr);await wait(100)}
 const [port]=readFileSync(join(dir,'DevToolsActivePort'),'utf8').split('\n'),targets=await (await fetch('http://127.0.0.1:'+port+'/json/list')).json();
 ws=new WebSocket(targets.find(t=>t.type==='page').webSocketDebuggerUrl);await new Promise((r,j)=>{ws.onopen=r;ws.onerror=j});
 let n=0;const pending=new Map();ws.onmessage=e=>{const x=JSON.parse(e.data);if(x.id&&pending.has(x.id)){const [r,j]=pending.get(x.id);pending.delete(x.id);x.error?j(Error(JSON.stringify(x.error))):r(x.result)}};
 const c=(method,params={})=>new Promise((r,j)=>{const id=++n;pending.set(id,[r,j]);ws.send(JSON.stringify({id,method,params}))});
 const ev=async expression=>(await c('Runtime.evaluate',{expression,returnByValue:true})).result.value;
 const until=async expression=>{for(let i=0;i<300;i++){if(await ev(expression))return;await wait(100)}throw Error('UI timeout '+expression+' '+await ev('document.body.innerText'))};
 await c('Network.enable');await c('Page.enable');
 await c('Page.navigate',{url:origin+'/open-world?pop-market-pilot=1'});await until('document.readyState==="complete"');await wait(300);assert.equal(await ev('document.querySelectorAll("section").length'),0);assert.equal(await ev('window.marketCalls.GET'),0);
 await c('Network.setCookie',{name:'market-test',value:'owner',url:origin});
 await c('Page.navigate',{url:origin+'/open-world?pop-market-pilot=1&pop-lifecycle-pilot=1'});await until('document.readyState==="complete"');await wait(300);assert.equal(await ev('document.querySelectorAll("section").length'),0);assert.equal(await ev('window.marketCalls.GET'),0);
 await c('Page.navigate',{url:origin+'/open-world?pop-market-pilot=1'});await until('document.body.innerText.includes("进度 0/5")');assert.equal(await ev('window.marketCalls.GET'),1);assert.equal(await ev('document.querySelectorAll("[data-occupation-market-host]").length'),1);
 const labels=['居民甲求职','居民乙求职','居民甲自愿离职','居民乙转岗','居民甲重新求职'];
 for(let i=0;i<labels.length;i++){
  const label=labels[i];const selector='Array.from(document.querySelectorAll("button")).find(b=>b.textContent==='+JSON.stringify(label)+')';
  await ev('window.beforeMarketButton='+selector+';window.beforeMarketButton.click();window.renderMarket();window.renderMarket();window.beforeMarketButton.click();');
  assert.equal(await ev(selector+'===window.beforeMarketButton'),true);assert.equal(await ev('window.beforeMarketButton.disabled'),true);
  await until('document.body.innerText.includes("进度 '+(i+1)+'/5")');
  assert.equal(await ev('window.marketCalls.POST'),i+1);assert.equal(await ev('window.marketCalls.GET'),1);
 }
 for(const [width,height] of [[390,844],[844,390],[768,1024],[1440,900]]){await c('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:width<800});assert.ok(await ev('document.documentElement.scrollWidth<=innerWidth'));assert.ok((await ev('document.body.innerText')).includes('已完成录用'))}
 await c('Page.reload');await until('document.body.innerText.includes("进度 5/5")');assert.ok((await ev('document.body.innerText')).includes('已支付工资 0 联邦币'));assert.equal(await ev('window.marketCalls.GET'),1);
 const receipt=(await db.prepare('SELECT count(*) n FROM pop_pilot_economy_receipts').first()).n;assert.equal(receipt,5);
 console.log(JSON.stringify({actualChromium:true,nativeWorkerd:true,stages:5,viewports:4,refreshPersistent:true,unauthorizedHidden:true,mixedPageFlagsRejected:true,stableDelayedGet:true,stableDelayedPosts:5,duplicateWrites:0,receipts:receipt}));
}finally{ws?.close();chrome.kill();await mf.dispose();try{rmSync(dir,{recursive:true,force:true})}catch{}}
