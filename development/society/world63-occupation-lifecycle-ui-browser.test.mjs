import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createServer} from 'node:http';
import {createRequire} from 'node:module';
import {resolve,posix} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
const {Miniflare}=process.env.MINIFLARE_PACKAGE?await import(pathToFileURL(process.env.MINIFLARE_PACKAGE).href):await import('miniflare');
const {chromium}=createRequire(import.meta.url)('playwright');
const root=fileURLToPath(new URL('../../',import.meta.url)),dir='development/society/',
 gateway=dir+'world63-occupation-lifecycle-clock-gateway.mjs',clockModule=dir+'world63-occupation-lifecycle-clock.mjs',lifeModule=dir+'world63-occupation-lifecycle-d1.mjs';
const schema=[dir+'world63-occupation-lifecycle-d1.sql',dir+'world63-occupation-lifecycle-clock.sql'].flatMap(p=>readFileSync(resolve(root,p),'utf8').split(/^-- statement\s*$/m).map(s=>s.trim()).filter(Boolean));
const moduleSource=readFileSync(resolve(root,'site/city2d-population-lifecycle-pilot.js'),'utf8');
const societySource=readFileSync(resolve(root,'site/city2d-society.js'),'utf8');
const hostSource=societySource.slice(societySource.indexOf('// Keep one admitted-only target'),societySource.indexOf('export function connect('));
assert.ok(hostSource.includes('export function createPopulationLifecycleHost'));
const hostHtml=admitted=>`<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><body data-world63-pop-lifecycle-pilot="${admitted?'1':'0'}"><button id="rerender">重新呈现城市详情</button><main id="host"></main><script type="module">
import {createPopulationLifecycleHost} from '/lifecycle-host.js';
const admitted=()=>document.body.dataset.world63PopLifecyclePilot==='1';
const loader=createPopulationLifecycleHost({doc:document,admitted,load:report=>import('/lifecycle.js').then(m=>m.createPopulationLifecyclePanel({admitted,onStatus:report}))});
function render(){const body=document.getElementById('host');body.replaceChildren();const card=document.createElement('article');body.append(card);loader.append(card)}
document.getElementById('rerender').onclick=render;render();</script></body>`;
const uid='approved-pop-qa',role='synthetic-population-clock-operator',endpoint='/api/world63/occupation-lifecycle-pilot';
function graph(){
 const modules=Object.create(null),seen=new Set();
 function walk(key){
  if(seen.has(key))return;seen.add(key);
  if(!key.startsWith('development/')&&!key.startsWith('site/'))throw Error('invalid dependency '+key);
  const source=readFileSync(resolve(root,key.split(/[?#]/,1)[0]),'utf8');modules[key]={type:'esm',contents:source};
  const staticImports=/(?:\bimport\s+(?:[^'";]*?\bfrom\s*)?|\bexport\s+[^'";]*?\bfrom\s*)['"]([^'"]+)['"]/g;
  for(const m of source.matchAll(staticImports)){
   if(!m[1].startsWith('.'))throw Error('unexpected non-Worker import '+m[1]+' in '+key);
   walk(posix.normalize(posix.join(posix.dirname(key),m[1])));
  }
 }
 [gateway,clockModule,lifeModule].forEach(walk);return modules;
}
// Only the local browser fixture may initialize the dedicated native D1.
// Auth uses a fixture session cookie, not the production auth system.
const main=`globalThis.process={env:{CITY_NATIONAL:'1'}};
let modules;
export default {async fetch(request,env){
 try{
 const [G,C,L]=modules??=await Promise.all([import('./${gateway}'),import('./${clockModule}'),import('./${lifeModule}')]);
 const base={pilotId:L.populationLifecycleD1PilotId,epoch:L.populationLifecycleD1Epoch};
 const clock={...base,enabled:C.populationLifecycleClockMode};
 if(new URL(request.url).pathname==='/fixture-init'){
  const l=await L.initializeD1PopulationBatchPilot(env.POP_LIFE,{...base,enabled:L.populationLifecycleD1Mode},L.approvedPopulationLifecycleD1Bootstrap);
  const c=l.ok?await C.initializePopulationLifecycleClock(env.POP_LIFE,clock,C.approvedPopulationLifecycleClockBootstrap):l;
  return Response.json({life:l,clock:c});
 }
 const gateway=G.createPopulationLifecycleClockGateway({authorize:r=>{
  const cookie=r.headers.get('cookie')??'';
  return cookie.includes('fixture-session=approved-lifecycle')?{uid:'${uid}',role:'${role}',authenticated:true}:
   cookie.includes('fixture-session=wrong-lifecycle')?{uid:'wrong-uid',role:'${role}',authenticated:true}:null;
 }});
 return gateway(request,{POP_LIFECYCLE_DB:env.POP_LIFE,XILE_DB:env.FORMAL,POP_PILOT_DB:env.TEACHER,
 WORLD63_POP_LIFECYCLE_UID:'${uid}',WORLD63_POP_LIFECYCLE_ID:base.pilotId,WORLD63_POP_LIFECYCLE_EPOCH:base.epoch,WORLD63_POP_LIFECYCLE_ACTIVE:clock.enabled});
 }catch(e){return Response.json({ok:false,error:String(e.stack)},{status:500})}
}};`;
const fixtureHtml=`<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><style>body{margin:8px;font:16px system-ui,sans-serif;color:#252525;background:#f7f8fa}button{font:inherit}</style><main id="host"></main><script type="module">import {createPopulationLifecyclePanel} from '/lifecycle.js';
const enabled=location.search==='?lifecycle=1';
const panel=enabled?createPopulationLifecyclePanel({admitted:()=>true}):createPopulationLifecyclePanel();
panel.mount(document.getElementById('host'));</script>`;
test('Chromium actual UI through Workerd protected gateway and native D1; exact retry, refresh resume and narrow layouts',async t=>{
 const modules=graph();modules['offline.mjs']={type:'esm',contents:main};
 const mf=new Miniflare({host:'127.0.0.1',port:0,telemetry:{enabled:false},workers:[{config:{
  name:'native-lifecycle-browser',compatibilityDate:'2025-04-01',manifest:{mainModule:'offline.mjs',modules},
  env:{POP_LIFE:{type:'d1',id:'77777777-7777-4777-8777-777777777779',dev:{remote:false}},
       FORMAL:{type:'d1',id:'88888888-8888-4888-8888-888888888889',dev:{remote:false}},
       TEACHER:{type:'d1',id:'99999999-9999-4999-8999-999999999999',dev:{remote:false}}}
 }}]});t.after(async()=>mf.dispose());
 const d=await mf.getD1Database('POP_LIFE'),formal=await mf.getD1Database('FORMAL'),teacher=await mf.getD1Database('TEACHER');
 await d.batch(schema.map(s=>d.prepare(s)));
 await formal.batch([formal.prepare('CREATE TABLE users(uid TEXT)'),formal.prepare("INSERT INTO users VALUES('formal-user')"),formal.prepare('CREATE TABLE society_world(version INTEGER)'),formal.prepare('INSERT INTO society_world VALUES(3086)')]);
 await teacher.batch([teacher.prepare('CREATE TABLE pop_pilot_duty_head(revision INTEGER)'),teacher.prepare('INSERT INTO pop_pilot_duty_head VALUES(14)')]);
 const init=await mf.dispatchFetch('http://fixture.invalid/fixture-init'),boot=await init.json();assert.ok(boot.life.ok&&boot.clock.ok,JSON.stringify(boot));
 const count=async table=>(await d.prepare('SELECT count(*) n FROM '+table).first()).n;
 let events=[],posts=[],dropBefore=false,dropAfter=false,origin,holdRead=null,failRead=false;
 const server=createServer(async(req,res)=>{
  const url=new URL(req.url,origin);
  const send=(status,body,type='application/json')=>{res.writeHead(status,{'Content-Type':type,'Cache-Control':'private,no-store'});res.end(type==='application/json'?JSON.stringify(body):body)};
  if(url.pathname==='/'&&url.searchParams.get('host')==='1')return send(200,hostHtml((req.headers.cookie??'').includes('fixture-session=approved-lifecycle')),'text/html; charset=utf-8');
  if(url.pathname==='/')return send(200,fixtureHtml,'text/html; charset=utf-8');
  if(url.pathname==='/lifecycle-host.js')return send(200,hostSource,'text/javascript; charset=utf-8');
  if(url.pathname==='/lifecycle.js')return send(200,moduleSource,'text/javascript; charset=utf-8');
  if(url.pathname!==endpoint)return send(404,{error:'hidden'});
  try{
   events.push(req.method);
   if(req.method==='GET'&&holdRead){const gate=holdRead;holdRead=null;await gate}
   if(req.method==='GET'&&failRead){failRead=false;return send(503,{reason:'fixture-explicit-read-error'})}
   let body='';for await(const chunk of req)body+=chunk;
   if(req.method==='POST'){const q=JSON.parse(body);posts.push(q);
    assert.deepEqual(Object.keys(q).sort(),['expectedRevision','op','requestId']);assert.equal(q.op,'advance');
    if(dropBefore){dropBefore=false;return send(503,{reason:'fixture-response-lost-before-dispatch'})}}
   // Forward the browser's actual same-origin URL, session and request to
   // Workerd. No mocked state, timestamps, proofs or test DTOs.
   const headers=new Headers();for(const [k,v] of Object.entries(req.headers))if(v!=null&&!['connection','transfer-encoding','host','content-length'].includes(k))headers.set(k,Array.isArray(v)?v.join(', '):v);
   const r=await mf.dispatchFetch(url.href,{method:req.method,headers,...(req.method==='POST'?{body}:{} )});
   const result=await r.json();
   if(req.method==='POST'&&dropAfter){dropAfter=false;return send(503,{reason:'fixture-response-lost-after-native-commit'})}
   return send(r.status,result);
  }catch(e){return send(500,{error:String(e.stack)})}
 });
 await new Promise(r=>server.listen(0,'127.0.0.1',r));origin='http://127.0.0.1:'+server.address().port;t.after(()=>new Promise(r=>server.close(r)));
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',headless:true,args:['--no-sandbox']});t.after(()=>browser.close());
 const ctx=await browser.newContext({viewport:{width:320,height:568}}),page=await ctx.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
 const panel=page.locator('[data-population-lifecycle-pilot]'),a=panel.locator('[data-lifecycle-cohort="pilot-student"]'),b=panel.locator('[data-lifecycle-cohort="pilot-older"]');
 const ready=()=>panel.getByRole('button',{name:'推进下一固定阶段'}),retry=()=>panel.getByRole('button',{name:'重试同一请求'}),resume=()=>panel.getByRole('button',{name:'继续同一请求'});
 const overflow=async(w,h)=>{await page.setViewportSize({width:w,height:h});const x=await panel.evaluate(el=>({scroll:el.scrollWidth,client:el.clientWidth,page:document.documentElement.scrollWidth,v:innerWidth}));assert.ok(x.scroll<=x.client+2&&x.page<=x.v+2,JSON.stringify(x));};
 await Promise.all([page.waitForResponse(r=>r.url().endsWith(endpoint)&&r.status()===404),page.goto(origin+'/?lifecycle=1')]);
 assert.equal(await panel.count(),0);
 await ctx.addCookies([{name:'fixture-session',value:'wrong-lifecycle',url:origin}]);
 await Promise.all([page.waitForResponse(r=>r.url().endsWith(endpoint)&&r.status()===404),page.reload()]);assert.equal(await panel.count(),0);
 const wrongHostFetch=events.length;await page.goto(origin+'/?host=1');await page.waitForLoadState('networkidle');assert.equal(await page.locator('[data-lifecycle-pilot-host]').count(),0);assert.equal(events.length,wrongHostFetch);
 await ctx.addCookies([{name:'fixture-session',value:'approved-lifecycle',url:origin}]);
 // Reproduce the real city-life rerender: the GET is in flight, then the
 // whole card is destroyed and created again. The same protected node must
 // be moved into the new card instead of replacing the in-flight context.
 let release;holdRead=new Promise(r=>{release=r});const initial=events.length;
 const requested=page.waitForRequest(r=>r.url().endsWith(endpoint)&&r.method()==='GET');
 await page.goto(origin+'/?host=1',{waitUntil:'domcontentloaded'});await requested;
 const host=page.locator('[data-lifecycle-pilot-host]');await host.waitFor();
 const oldTarget=await host.elementHandle();await page.getByRole('button',{name:'重新呈现城市详情'}).click();
 assert.equal(await host.count(),1);assert.ok(await oldTarget.evaluate(el=>el===document.querySelector('[data-lifecycle-pilot-host]')&&el.isConnected));
 release();await ready().waitFor();assert.equal(events.length,initial+1);
 await host.getByText('独立人口试点已连接（HTTP 200）。',{exact:true}).waitFor();
 // An admitted host never disappears silently on failure. Retry a GET only.
 failRead=true;await page.reload();await host.getByText(/读取失败（HTTP 503）/).waitFor();assert.equal(await panel.count(),0);
 await host.getByRole('button',{name:'重新连接独立人口试点'}).click();await ready().waitFor();
 await host.getByText('独立人口试点已连接（HTTP 200）。',{exact:true}).waitFor();assert.equal(posts.length,0);
 const noFetch=events.length;await page.goto(origin+'/');await page.waitForLoadState('networkidle');assert.equal(await panel.count(),0);assert.equal(events.length,noFetch);
 await page.goto(origin+'/?lifecycle=1');await ready().waitFor();
 await panel.getByText('25,000,000 人 · 63 城 · 296 区',{exact:true}).waitFor();
 await a.getByText('年龄 17 岁（合成）',{exact:true}).waitFor();await b.getByText('年龄 64 岁（合成）',{exact:true}).waitFor();
 assert.equal(posts.length,0);await overflow(320,568);
 // The initial request was not dispatched. The browser must retain the
 // supplied id in session storage and reuse it after full page reload.
 dropBefore=true;await ready().click();await retry().waitFor();const firstId=posts[0].requestId;
 assert.equal(await count('pop_lifecycle_events'),0);await page.reload();await retry().waitFor();
 await retry().click();await a.getByText('年龄 18 岁（合成）',{exact:true}).waitFor();await b.getByText('年龄 65 岁（合成）',{exact:true}).waitFor();
 await a.getByText(/全日制在学，尚未进入劳动市场/).waitFor();assert.equal(posts[1].requestId,firstId);assert.equal(await count('pop_lifecycle_events'),2);
 await ready().waitFor();await overflow(390,844);
 // Three approved events, actual gateway executes only two per request.
 await ready().click();await resume().waitFor();const secondId=posts.at(-1).requestId;
 await panel.getByText(/本次请求已落实 2 \/ 3 个事件/).waitFor();
 await a.getByText(/已完成毕业登记/).waitFor();await a.getByText(/已确认求职资格，尚未聘用/).waitFor();
 assert.equal(await count('pop_lifecycle_events'),4);
 await page.reload();await resume().waitFor();await panel.getByText(/本次请求已落实 2 \/ 3 个事件/).waitFor();
 dropAfter=true;await resume().click();await b.getByText(/已完成试点退休登记/).waitFor();
 assert.equal(posts.at(-1).requestId,secondId);assert.equal(await count('pop_lifecycle_events'),5);
 await ready().waitFor();await overflow(844,390);
 const before=posts.length;await ready().click();await panel.getByText(/三阶段试点已全部完成/).waitFor();
 await a.getByText('年龄 19 岁（合成）',{exact:true}).waitFor();await b.getByText('年龄 66 岁（合成）',{exact:true}).waitFor();
 assert.equal(posts.length,before+1);assert.equal(await count('pop_lifecycle_events'),7);
 const done=posts.length;await page.reload();await panel.getByText(/三阶段试点已全部完成/).waitFor();
 assert.equal(posts.length,done);assert.equal(await ready().count(),0);assert.equal(await resume().count(),0);assert.equal(await retry().count(),0);
 await overflow(1280,800);
 for(let i=0;i<events.length;i++)if(events[i]==='POST')assert.equal(events[i+1],'GET');
 assert.deepEqual(errors,[]);assert.equal(await count('pop_lifecycle_clock_requests'),3);
 assert.equal((await formal.prepare('SELECT version FROM society_world').first()).version,3086);
 assert.equal((await teacher.prepare('SELECT revision FROM pop_pilot_duty_head').first()).revision,14);
 console.log(JSON.stringify({viewports:[[320,568],[390,844],[844,390],[1280,800]],events:7,clockReceipts:3,exactRetry:true,refreshResume:true,persistentHostRerender:true,visibleFailureAndRetry:true,population:25000000,formal:3086,teacher:14}));
 await ctx.close();
});

