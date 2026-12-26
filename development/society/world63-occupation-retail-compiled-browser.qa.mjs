// Workerd/native D1 + real Chromium CDP candidate browser test (local only).
import {readFileSync,mkdtempSync,rmSync,existsSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {spawn} from 'node:child_process';
import assert from 'node:assert/strict';
import {retailHostHook} from '../../tools/world63-retail-host-hook.mjs';
const [miniflareModule,bundlePath]=process.argv.slice(2),{Miniflare}=await import(miniflareModule);
const bundle=readFileSync(bundlePath,'utf8'),ui=readFileSync(new URL('../../site/city2d-occupation-retail-pilot.js',import.meta.url),'utf8'),seed=JSON.parse(readFileSync(new URL('./world63-occupation-retail-initial.json',import.meta.url),'utf8'));
// Mount the exact shipped society hook in a real DOM. Renders detach and
// reattach the protected container while intentionally delayed native GET/POST
// requests are in flight (mirrors city-life ordinary synchronization).
const harness=`const world63OwnerPlay=true,popPilotQuery=new URLSearchParams(location.search),dialog={open:true};let sessionRejected=false;
const nativeFetch=globalThis.fetch.bind(globalThis);window.retailCalls={GET:0,POST:0};
globalThis.fetch=async(...args)=>{const method=args[1]?.method||'GET';window.retailCalls[method]++;await new Promise(r=>setTimeout(r,600));return nativeFetch(...args)};
${retailHostHook}
window.renderRetail=()=>{const host=document.createElement('div');document.querySelector('#root').replaceChildren(host);appendOccupationRetailPilot(host)};
window.renderRetail();let i=0;const burst=setInterval(()=>{window.renderRetail();if(++i===20)clearInterval(burst)},35);
`;
const entry=`import {createProtectedRetailPilot,retailPage} from './runtime.mjs';
const handler=createProtectedRetailPilot({authorize:r=>r.headers.get('cookie')==='retail-test=owner'?'owner':'ordinary'});
export default {async fetch(r,e){const u=new URL(r.url);if(u.pathname==='/city2d-occupation-retail-pilot.js')return new Response(${JSON.stringify(ui)},{headers:{'content-type':'text/javascript'}});
if(u.pathname==='/host.js')return new Response(${JSON.stringify(harness)},{headers:{'content-type':'text/javascript'}});
if(u.pathname==='/open-world'){const admitted=retailPage(u,e,r.headers.get('cookie')==='retail-test=owner'?'owner':'ordinary');return new Response('<!doctype html><html><meta name="viewport" content="width=device-width,initial-scale=1"><body'+(admitted?' data-world63-pop-retail-pilot="1"':'')+'><div id="root"></div><script type="module" src="/host.js"></script></body></html>',{headers:{'content-type':'text/html'}})}
return handler(r,e)}};`;
const mf=new Miniflare({host:'127.0.0.1',port:0,telemetry:{enabled:false},workers:[{config:{name:'retail-browser',compatibilityDate:'2025-04-01',manifest:{mainModule:'entry.mjs',modules:{'entry.mjs':{type:'esm',contents:entry},'runtime.mjs':{type:'esm',contents:bundle}}},env:{
 WORLD63_OWNER_ROLLOUT:{type:'text',value:'owner-approved-v1'},SOCIETY:{type:'text',value:'enabled'},WORLD63_POP_RETAIL_ACTIVE:{type:'text',value:'isolated-nonplayer-v1'},WORLD63_POP_RETAIL_ID:{type:'text',value:seed.pilotId},WORLD63_POP_RETAIL_EPOCH:{type:'text',value:seed.epoch},WORLD63_POP_RETAIL_UID:{type:'text',value:'owner'},POP_RETAIL_PILOT_DB:{type:'d1',id:'83838383-8383-4383-8383-838383838383',dev:{remote:false}},XILE_DB:{type:'d1',id:'84848484-8484-4484-8484-848484848484',dev:{remote:false}}}}}]});
const db=await mf.getD1Database('POP_RETAIL_PILOT_DB'),origin=String(await mf.ready).replace(/\/$/,'');await db.batch(seed.schema.map(s=>db.prepare(s)));
for(const name of ['pop_pilot_meta','pop_pilot_identity_proofs','pop_pilot_identity_records','pop_pilot_identity_receipts','pop_pilot_economy_head','pop_pilot_duty_head','pop_pilot_retail_unit','pop_pilot_retail_customer'])await db.batch(seed.rows[name].map(r=>{const row=name==='pop_pilot_duty_head'?{...r,world_version:r.world_version-1,scene_rev:r.scene_rev-1}:r;return db.prepare('INSERT INTO '+name+'('+Object.keys(row).join(',')+') VALUES('+Object.keys(row).map(()=>'?').join(',')+')').bind(...Object.values(row))}));
const dir=mkdtempSync(join(tmpdir(),'retail-chrome-')),chrome=spawn(process.env.XILE_RETAIL_CHROMIUM||'/usr/bin/chromium',['--headless','--disable-gpu','--remote-debugging-port=0','--user-data-dir='+dir,'about:blank'],{stdio:['ignore','ignore','pipe']});let stderr='';chrome.stderr.on('data',d=>stderr+=d);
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
 await c('Page.navigate',{url:origin+'/open-world?pop-retail-pilot=1'});await until('document.readyState==="complete"');await wait(300);assert.equal(await ev('document.querySelectorAll("section").length'),0);assert.equal(await ev('window.retailCalls.GET'),0);
 await c('Network.setCookie',{name:'retail-test',value:'owner',url:origin});
 await c('Page.navigate',{url:origin+'/open-world?pop-retail-pilot=1&pop-lifecycle-pilot=1'});await until('document.readyState==="complete"');await wait(300);assert.equal(await ev('document.querySelectorAll("section").length'),0);assert.equal(await ev('window.retailCalls.GET'),0);

 await c('Page.navigate',{url:origin+'/open-world?pop-retail-pilot=1'});await until('document.body.innerText.includes("待录用")');assert.equal(await ev('window.retailCalls.GET'),1);
 let actions=0,counts={};
 for(;actions<80;actions++){
  if(await ev('document.body.innerText.includes("两次销售完成")'))break;
  await until('!!document.querySelector("[data-retail-action]:not(:disabled)")');
  const op=await ev('document.querySelector("[data-retail-action]").dataset.retailAction');counts[op]=(counts[op]??0)+1;
  await ev('window.beforeRetailButton=document.querySelector("[data-retail-action]");window.beforeRetailButton.click();window.renderRetail();window.renderRetail();window.beforeRetailButton.click()');
  assert.equal(await ev('document.querySelector("[data-retail-action]")===window.beforeRetailButton&&window.beforeRetailButton.disabled'),true);
  await until('!document.querySelector("[data-retail-action]:disabled")');assert.equal(await ev('window.retailCalls.POST'),actions+1);assert.equal(await ev('window.retailCalls.GET'),1);
 }
 assert.equal(counts['seek-work'],1);assert.equal(counts['check-in'],1);assert.equal(counts.checkout,2);assert.equal(actions<80,true);
 for(const [width,height] of [[390,844],[844,390],[768,1024],[1440,900]]){await c('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:width<800});assert.ok(await ev('document.documentElement.scrollWidth<=innerWidth'));assert.ok((await ev('document.body.innerText')).includes('两次销售完成'))}
 await c('Page.reload');await until('document.body.innerText.includes("两次销售完成")');const text=await ev('document.body.innerText');assert.ok(text.includes('顾客余额 52 联邦币'));assert.ok(text.includes('门店收入 48 联邦币'));assert.ok(text.includes('已购营养餐 2'));assert.ok(text.includes('已发放工资 0 联邦币'));assert.equal(await ev('window.retailCalls.GET'),1);
 const receipts=(await db.prepare("SELECT count(*) n FROM pop_pilot_duty_receipt WHERE kind='service'").first()).n;assert.equal(receipts,2);
 console.log(JSON.stringify({actualChromium:true,nativeWorkerd:true,actions,counts,viewports:4,refreshPersistent:true,unauthorizedHidden:true,mixedPageFlagsRejected:true,stableDelayedGet:true,duplicateWrites:0,serviceReceipts:receipts,customerBalance:52,shopCash:48}));
}finally{ws?.close();chrome.kill();await mf.dispose();try{rmSync(dir,{recursive:true,force:true})}catch{}}
