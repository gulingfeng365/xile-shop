// Real local Chromium + Workerd + native D1. No live site or QA account.
// See INTEGRATION.md for isolated bindings.
import {readFileSync,existsSync,mkdtempSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {spawn} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import test from 'node:test';
import assert from 'node:assert/strict';
const {Miniflare}=await import(process.env.XILE_POP_NATIVE_D1_MODULE);
const {build}=await import(process.env.XILE_POP_ESBUILD_MODULE);
const src=fileURLToPath(new URL('./world63-pop-catalog-staffing-gateway.mjs',import.meta.url));
const code=(await build({entryPoints:[src],bundle:true,write:false,format:'esm',platform:'neutral',define:{'globalThis.process':'{ "env": {"CITY_NATIONAL": "1"} }'}})).outputFiles[0].text;
const ui=readFileSync(new URL('../../site/world63-pop-catalog-staffing-ui.js',import.meta.url),'utf8');
const fixture=JSON.parse(readFileSync(new URL('./world63-pop-catalog-staffing-initial.json',import.meta.url),'utf8'));
const entry=`import {createProtectedCatalogStaffing,catalogStaffingPage} from './runtime.mjs';
const user=r=>r.headers.get('cookie')==='catalog-qa=owner'?'owner':'ordinary';
const handle=createProtectedCatalogStaffing({authorize:user});
export default {async fetch(r,e){let u=new URL(r.url);
if(u.pathname==='/open-world'){let flag=catalogStaffingPage(u,e,user(r));return new Response('<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><div id="root"></div>'+(flag?'<script type="module" src="/mount.js"></script>':''),{headers:{'content-type':'text/html'}});}
if(u.pathname==='/mount.js')return new Response('import{mountCatalogStaffing}from"/ui.js"; mountCatalogStaffing(document.querySelector("#root"),{admitted:true});',{headers:{'content-type':'text/javascript'}});
if(u.pathname==='/ui.js')return new Response(${JSON.stringify(ui)},{headers:{'content-type':'text/javascript'}});
return handle(r,e)}}`;
test('real Chromium recruitment controls, four viewports and page reload preserve one real D1 assignment',async t=>{
 const server=new Miniflare({host:'127.0.0.1',port:0,telemetry:{enabled:false},workers:[{name:'catalog-ui-check',compatibilityDate:'2025-04-01',
 modules:[{type:'ESModule',path:'entry.mjs',contents:entry},{type:'ESModule',path:'runtime.mjs',contents:code}],bindings:{
 WORLD63_OWNER_ROLLOUT:'owner-approved-v1',SOCIETY:'enabled',WORLD63_POP_CATALOG_ACTIVE:'isolated-nonplayer-v1',WORLD63_POP_CATALOG_ID:fixture.pilotId,WORLD63_POP_CATALOG_EPOCH:fixture.epoch,WORLD63_POP_CATALOG_UID:'owner'},
 d1Databases:{POP_CATALOG_STAFFING_DB:'65434343-6543-4654-8654-654365436543',XILE_DB:'54323232-5432-4543-8543-543254325432'}}]});
 t.after(()=>server.dispose());
 const db=await server.getD1Database('POP_CATALOG_STAFFING_DB'),origin=String(await server.ready).replace(/\/$/,'');
 await db.batch(fixture.schema.map(q=>db.prepare(q)));
 for(const [table,rows] of Object.entries(fixture.rows))await db.batch(rows.map(row=>db.prepare('INSERT INTO '+table+' ('+Object.keys(row).join(',')+') VALUES ('+Object.keys(row).map(()=>'?').join(',')+')').bind(...Object.values(row))));
 const dir=mkdtempSync(join(tmpdir(),'catalog-browser-')),chrome=spawn(process.env.XILE_POP_CHROMIUM||'/usr/bin/chromium',['--headless','--disable-gpu','--remote-debugging-port=0','--user-data-dir='+dir,'about:blank'],{stdio:['ignore','ignore','pipe']});
 t.after(()=>chrome.kill());let stderr='';chrome.stderr.on('data',d=>stderr+=d);
 const wait=ms=>new Promise(r=>setTimeout(r,ms));
 for(let i=0;i<150&&!existsSync(join(dir,'DevToolsActivePort'));i++){if(chrome.exitCode!==null)throw Error(stderr);await wait(100)}
 const [port]=readFileSync(join(dir,'DevToolsActivePort'),'utf8').split('\n'),targets=await (await fetch('http://127.0.0.1:'+port+'/json/list')).json(),ws=new WebSocket(targets.find(v=>v.type==='page').webSocketDebuggerUrl);
 t.after(()=>ws.close());await new Promise((resolve,reject)=>{ws.onopen=resolve;ws.onerror=reject});
 let seq=0;const pending=new Map();ws.onmessage=e=>{const x=JSON.parse(e.data);if(x.id&&pending.has(x.id)){const [r,j]=pending.get(x.id);pending.delete(x.id);x.error?j(Error(JSON.stringify(x.error))):r(x.result)}};
 const send=(method,params={})=>new Promise((r,j)=>{const id=++seq;pending.set(id,[r,j]);ws.send(JSON.stringify({id,method,params}))});
 const ev=async expression=>(await send('Runtime.evaluate',{expression,returnByValue:true})).result.value;
 const until=async expression=>{for(let i=0;i<200;i++){if(await ev(expression))return;await wait(100)}throw Error('UI timeout '+expression+' '+await ev('document.body.innerText'))};
 await send('Network.enable');await send('Page.enable');
 await send('Page.navigate',{url:origin+'/open-world?pop-catalog-staffing=1'});await until('document.readyState==="complete"');assert.equal(await ev('document.querySelectorAll("section").length'),0);
 await send('Network.setCookie',{name:'catalog-qa',value:'owner',url:origin});
 await send('Page.navigate',{url:origin+'/open-world?pop-catalog-staffing=1'});await until('document.body.innerText.includes("任职 0")');
 const btn='Array.from(document.querySelectorAll("p")).find(p=>p.textContent.startsWith("试点居民 1 ·")).querySelector("button")';
 await ev(btn+'.click()');await until('document.body.innerText.includes("录用成功")');assert.match(await ev('document.body.innerText'),/试点居民 1 ·.*已任职.*08:00/);
 for(const [width,height] of [[360,800],[800,360],[768,1024],[1440,960]]){await send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:width<800});assert.ok(await ev('document.documentElement.scrollWidth<=innerWidth'))}
 await send('Page.reload');await until('document.body.innerText.includes("任职 1")');assert.equal(await ev('document.body.innerText.includes("已付工资 0 联邦币")'),true);
 assert.equal((await db.prepare('SELECT count(*) n FROM pop_pilot_economy_receipts').first()).n,1);
});

