// Disposable Miniflare D1 + Worker and mobile Chromium only. No live bindings.
// CITY_NATIONAL=1 node tools/xl32-g10-household-native.qa.mjs [PRIOR_DIR MAIN_SHA SOCIETY_SHA]
import {readFileSync,readdirSync,mkdtempSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import assert from 'node:assert/strict';
import {householdScope} from '../development/society/world63-household-demand-gateway.mjs';
import {householdExperiencePath as api} from '../development/society/world63-household-demand-experience.mjs';
import {householdAssetPath,householdBodyMarker,householdHook,integrateHouseholdHost} from './xl32-g10-household-host.mjs';
import {buildHousehold,householdHostPatch,sha,moduleName} from './xl32-g10-household-build.mjs';
import {initializeApprovedHouseholdStore} from './xl32-g10-household-store.mjs';

const {Miniflare}=await import(process.env.XILE_POP_NATIVE_D1_MODULE??process.env.MINIFLARE_PACKAGE??'miniflare');
const {chromium}=await import(process.env.XILE_PLAYWRIGHT_MODULE??'playwright');
const [base,mainHash,societyHash]=process.argv.slice(2);
const {code,panel,manifest}=await buildHousehold();
const read=path=>readFileSync(path,'utf8');
const integrated=integrateHouseholdHost(read(new URL('../site/city2d-society.js',import.meta.url)));
assert.ok(integrated.includes(householdHook));assert.throws(()=>integrateHouseholdHost(integrated));
const module=contents=>({type:'esm',contents}),modules={[moduleName]:module(code)};
const user=crypto.randomUUID(),other=crypto.randomUUID(),key=crypto.randomUUID(),legacy=crypto.randomUUID();
let patch;
if(base){
 const prior=read(join(base,'worker.mjs'));
 const apply=(a,b,c)=>householdHostPatch(prior,a,b,panel,c);
 assert.throws(()=>apply('',societyHash,manifest.panel.sha256));
 assert.throws(()=>apply(mainHash,'',manifest.panel.sha256));
 assert.throws(()=>apply(mainHash,societyHash,''));
 patch=apply(mainHash,societyHash,manifest.panel.sha256);
 assert.throws(()=>householdHostPatch(patch.body,patch.report.worker,societyHash,panel,manifest.panel.sha256));
 modules['worker.mjs']=module(patch.body);
 for(const file of readdirSync(base).filter(x=>/^pop-[-a-z0-9]+-runtime\.mjs$/.test(x))){
  assert.ok(!Object.hasOwn(modules,file));modules[file]=module(read(join(base,file)));
 }
}
const mount=`const world63OwnerPlay=document.body.hasAttribute('data-world63-owner-play'),
 dialog=document.querySelector('#society'),popPilotQuery=new URLSearchParams(location.search);
 let sessionRejected=false;
 ${householdHook}
 window.renderTrial=()=>{const host=document.createElement('div');document.querySelector('#root').replaceChildren(host);appendHouseholdPilot(host)};
 dialog.showModal();renderTrial();`;
const host=base?`import app from './worker.mjs';const dispatch=(r,e)=>app.fetch(r,e);`:`
 import {createProtectedHouseholdPilot,householdPage} from './${moduleName}';
 const user=r=>r.headers.get('cookie')==='__Host-xile_session=${key}'?'${user}':'${other}';
 const gateway=createProtectedHouseholdPilot({enabled:true,authorize:user});
 const dispatch=(r,e)=>{
  const url=new URL(r.url);
  if(url.pathname==='/open-world'){
   const allowed=householdPage(url,e,user(r));
   return new Response('<body data-world63-owner-play'+(allowed?' ${householdBodyMarker}':'')+'>',{headers:{
    'Content-Type':'text/html;charset=utf-8','Cache-Control':'no-store',
    'Content-Security-Policy':"default-src 'self'; connect-src "+(allowed?url.origin+'${api}':"'none'")}});
  }
  if(url.pathname==='/world63-assets${householdAssetPath}')return js(${JSON.stringify(panel)});
  return gateway(r,e);
 };`;
// Loopback HTTP test adapter. The actual Worker receives HTTPS and a synthetic
// cookie, as if TLS was terminated by a reverse proxy. Preserve any cross-site
// Origin so the production gateway's checks can reject it.
modules['entry.mjs']=module(host+`
 const js=source=>new Response(source,{headers:{'Content-Type':'application/javascript','Cache-Control':'no-store'}});
 export default {async fetch(r,env){
  const u=new URL(r.url);
  if(u.hostname!=='127.0.0.1')return new Response('',{status:403});
  if(u.pathname==='/world63-assets/household-qa.js')return js(${JSON.stringify(mount)});
  const local=u.origin;u.protocol='https:';
  const req=new Request(u,r);
  if(req.headers.get('origin')===local)req.headers.set('origin',u.origin);
  const token=r.headers.get('cookie')?.split(/;\\s*/).find(s=>s.startsWith('qa-isolated='))?.slice(12);
  if(token)req.headers.set('cookie','__Host-xile_session='+token);
  const result=await dispatch(req,env);
  if(u.pathname!=='/open-world'||!result.ok)return result;
  const page=await result.text(),body=page.match(/<body [^>]+>/)?.[0];
  if(!body)throw Error('host body missing');
  const css=page.match(/<link rel="stylesheet" href="\\/world63-assets\\/city2d\\.css[^"]*">/)?.[0]??'';
  const html='<!doctype html><html lang="zh"><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1">'+
   css+body+'<dialog id="society"><section id="root"></section></dialog>'+
   '<script type="module" src="/world63-assets/household-qa.js"></script></body></html>';
  const headers=new Headers(result.headers);
  const csp=headers.get('Content-Security-Policy');if(csp)headers.set('Content-Security-Policy',csp.replaceAll(u.origin,local));
  return new Response(html,{headers});
 }};`);
const text=value=>({type:'text',value}),d1=id=>({type:'d1',id,dev:{remote:false}});
const env={WORLD63_POP_HOUSEHOLD_UID:text(user),WORLD63_POP_HOUSEHOLD_EPOCH:text(householdScope.epoch),
 WORLD63_POP_HOUSEHOLD_ACTIVE:text(householdScope.mode),WORLD63_POP_HOUSEHOLD_ID:text(householdScope.pilotId),
 WORLD63_OWNER_ROLLOUT:text('owner-approved-v1'),SOCIETY:text('enabled'),
 POP_HOUSEHOLD_PILOT_DB:d1(crypto.randomUUID()),XILE_DB:d1(crypto.randomUUID()),
 WORLD_CLOCK:{type:'worker',worker:'qa-clock',dev:{remote:false}}};
// Miniflare 4's explicit local modules / binding options are supported in
// addition to the original Miniflare 5 manifest format. Keep the same actual
// Worker entry, native D1 databases and named clock service in both.
const worker=(name,modules,env={})=>{
 if(process.env.XILE_MINIFLARE_LEGACY!=='1')return {config:{name,env,compatibilityDate:'2025-04-01',manifest:{mainModule:'entry.mjs',modules}}};
 const values=kind=>Object.fromEntries(Object.entries(env).filter(([,v])=>v.type===kind).map(([k,v])=>
  [k,kind==='text'?v.value:kind==='d1'?v.id:v.worker]));
 return {name,compatibilityDate:'2025-04-01',
  modules:['entry.mjs',...Object.keys(modules).filter(p=>p!=='entry.mjs')].map(path=>
   ({type:'ESModule',path,contents:modules[path].contents})),
  bindings:values('text'),d1Databases:values('d1'),serviceBindings:values('worker')};
};
const mf=new Miniflare({host:'127.0.0.1',port:0,telemetry:{enabled:false},workers:[
 worker('qa-local-household',modules,env),
 worker('qa-clock',{'entry.mjs':module('export default {fetch(){return Response.json({worldMs:1798155000000,rate:50,paused:false})}}')})]});
let browser;
try{
 const origin=String(await mf.ready).replace(/\/$/,''),url=origin+'/open-world?pop-household-pilot=1';
 assert.equal(new URL(origin).hostname,'127.0.0.1');
 const db=await mf.getD1Database('POP_HOUSEHOLD_PILOT_DB'),formal=await mf.getD1Database('XILE_DB');
 await formal.batch([formal.prepare('CREATE TABLE users(id TEXT PRIMARY KEY,balance INTEGER)'),
  formal.prepare('CREATE TABLE sessions(token_hash TEXT PRIMARY KEY,user_id TEXT,expires_at TEXT)'),
  formal.prepare('INSERT INTO users VALUES(?,6704),(?,6704)').bind(user,other),
  formal.prepare("INSERT INTO sessions VALUES(?,?,'2099-01-01'),(?,?,'2099-01-01')").bind(sha(key),user,sha(legacy),other)]);
 const init={db,actualId:env.POP_HOUSEHOLD_PILOT_DB.id,approvedId:env.POP_HOUSEHOLD_PILOT_DB.id,existingD1Ids:[env.XILE_DB.id],approved:true};
 for(const bad of [{db:formal},{actualId:env.XILE_DB.id},{approved:false},{existingD1Ids:[init.actualId]}])
  await assert.rejects(()=>initializeApprovedHouseholdStore({...init,...bad}));
 const seeded=await initializeApprovedHouseholdStore(init);
 await assert.rejects(()=>initializeApprovedHouseholdStore(init));
 console.log(JSON.stringify({runtime:manifest.runtime,panel:manifest.panel,host:patch?.report,seeded}));
 const io=(session,body,headers={})=>fetch(origin+api,{method:body?'POST':'GET',headers:{
  'X-Xile-Map-Mode':'national-63',cookie:'qa-isolated='+session,origin,...(body?{'Content-Type':'application/json'}:{}),...headers},
  body:body?JSON.stringify(body):undefined});
 assert.equal((await io(legacy)).status,404);
 assert.equal((await io(key,null,{'X-Xile-Map-Mode':'legacy'})).status,404);
 assert.equal((await io(key,{operation:'checkout'},{origin:'https://other.invalid'})).status,403);
 const start=await io(key),body=await start.json();
 assert.equal(start.status,200,JSON.stringify(body).slice(0,90));assert.equal(body.next,'counter');assert.equal(body.paidIncomeToday,12);assert.equal(body.paidForFoodToday,0);
 const forged={operation:'checkout',requestId:crypto.randomUUID(),expectedVersion:body.version,
  expectedHouseholdRevision:body.householdRevision,expectedLifecycleRevision:body.lifecycleRevision};
 assert.equal((await io(key,forged)).status,409);
 assert.equal((await io(key,{...forged,operation:'counter',price:1})).status,400);
 const before=await db.prepare(`SELECT (SELECT deposit FROM bank_accounts WHERE user_id=(SELECT actor FROM household_trial_meta)) AS deposit,
   json_extract(body,'$.stock') AS stock,json_extract(body,'$.cash') AS cash FROM society_entities
   WHERE kind='firms' AND entity_id=(SELECT CAST(json_extract(body,'$.firm') AS TEXT) FROM society_entities
     WHERE kind='people' AND entity_id=(SELECT actor FROM household_trial_meta))`).first();
 assert.equal(before.deposit,24);
 const httpOnly=process.env.XILE_HOUSEHOLD_HTTP_ONLY==='1';
 let actualBrowser=false,shots=null,reloads=0;
 const errors=[],posts=[];
 if(httpOnly){
  // Real native Worker/D1 fallback for hosts without a Chromium binary.
  // Test the same signed main, static panel and CSP, all server actions and
  // rereads. Do NOT claim touch, layout or actual browser acceptance.
  const fetchPage=(session,suffix='')=>fetch(url+suffix,{headers:{cookie:'qa-isolated='+session}});
  for(const [session,suffix] of [[legacy,''],[key,'&pop-pilot=1'],[key,'&pop-household-pilot=1']]){
   const r=await fetchPage(session,suffix);
   assert.equal(r.status,200);assert.ok(!r.headers.get('content-security-policy').includes(api));
   assert.ok(!(await r.text()).includes(householdBodyMarker));
  }
  const admitted=await fetchPage(key);
  assert.equal(admitted.status,200);assert.ok(admitted.headers.get('content-security-policy').includes(api));
  assert.ok((await admitted.text()).includes(householdBodyMarker));
  const staticPanel=await fetch(origin+'/world63-assets'+householdAssetPath);
  assert.equal(staticPanel.status,200);assert.equal(sha(await staticPanel.text()),manifest.panel.sha256);
  if(base){const r=await fetch(origin+'/world63-assets/city2d-society.js');
   assert.equal(r.status,200);assert.equal(sha(await r.text()),patch.report.changed['/city2d-society.js']);}
  let frame=body;
  for(let i=0;i<16&&frame.next;i++){
   const q={operation:frame.next,requestId:crypto.randomUUID(),expectedVersion:frame.version,
    expectedHouseholdRevision:frame.householdRevision,expectedLifecycleRevision:frame.lifecycleRevision};
   const r=await io(key,q),ack=await r.json();
   assert.equal(r.status,200,JSON.stringify(ack));assert.equal(ack.operation,q.operation);
   assert.equal(ack.version,frame.version+1);posts.push(q);
   frame=await (await io(key)).json();assert.equal(frame.version,ack.version);
   if(['checkout','return'].includes(q.operation)){assert.deepEqual(await (await io(key)).json(),frame);reloads++;}
  }
  assert.equal(frame.next,null);
 }else{
 actualBrowser=true;
 browser=await chromium.launch({headless:true,executablePath:process.env.XILE_CHROMIUM??'/usr/bin/chromium',args:['--disable-gpu']});
 const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,serviceWorkers:'block'});
 await context.route('**/*',route=>new URL(route.request().url()).origin===origin?route.continue():route.abort());
 const page=await context.newPage();
 page.on('pageerror',e=>errors.push(e.message));
 page.on('response',async response=>{
  if(!response.url().endsWith(api))return;
  try{
   const result=await response.json();if(!result.ok)errors.push(response.status()+' '+result.code);
   if(response.request().method()==='POST')posts.push(response.request().postDataJSON());
  }catch{errors.push('incomplete response')}
 });
 const login=value=>context.addCookies([{url:origin,name:'qa-isolated',value,httpOnly:true}]);
 await login(legacy);
 for(const suffix of ['','&pop-pilot=1','&pop-safety-pilot=1','&pop-health-team=1','&pop-household-pilot=1']){
  if(suffix)await login(key);
  const response=await page.goto(url+suffix);
  assert.equal(response.status(),200);assert.ok(!response.headers()['content-security-policy'].includes(api));
  assert.equal(await page.locator('[data-household-pilot]').count(),0);
 }
 const script=await context.request.get(origin+'/world63-assets'+householdAssetPath);
 assert.equal(sha(await script.text()),manifest.panel.sha256);
 if(base){
  const host=await context.request.get(origin+'/world63-assets/city2d-society.js');
  assert.equal(sha(await host.text()),patch.report.changed['/city2d-society.js']);
 }
 const response=await page.goto(url);
 assert.equal(response.status(),200);assert.ok(response.headers()['content-security-policy'].includes(api));
 const section=page.locator('[data-household-pilot]');shots=mkdtempSync(join(tmpdir(),'xl32-g10-native-'));
 const ready=async prior=>{
  await page.waitForFunction(previous=>{
   const el=document.querySelector('[data-household-pilot]');
   return el&&(el.dataset.operation==='retry'||el.dataset.operation!=='loading'&&el.dataset.version&&el.dataset.version!==previous);
  },prior,{timeout:75000});
  assert.deepEqual(errors,[]);assert.equal(await section.count(),1);
  const stage=await section.evaluate(el=>({...el.dataset}));
  assert.notEqual(stage.operation,'retry',await section.textContent());
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  return stage;
 };
 let stage=await ready('');
 for(let n=0;n<16;n++){
  const {version,operation}=stage;
  if(['checkout','return','completed'].includes(operation))await page.screenshot({path:join(shots,operation+'.png')});
  if(operation==='completed')break;
  if(n===1)await page.setViewportSize({width:320,height:568});
  if(n===3)await page.setViewportSize({width:390,height:844});
  if(operation==='checkout'||operation==='return'||n===5){
   await page.reload();assert.deepEqual(await ready(''),stage);reloads++;
  }
  await section.locator('[data-household-action]').tap();
  if(!n)await page.evaluate(()=>{for(let i=0;i<10;i++)window.renderTrial()});
  stage=await ready(version);
 }
 assert.equal(stage.operation,'completed');
 }
 assert.equal(posts.length,seeded.steps);
 assert.equal(posts.filter(q=>q.operation==='checkout').length,1);
 const paid=posts.find(q=>q.operation==='checkout');
 const replay=await io(key,paid);assert.equal((await replay.json()).replayed,true);
 const end=await (await io(key)).json();
 assert.equal(end.energy,95);assert.equal(end.meals,0);assert.equal(end.paidForFoodToday,18);assert.equal(end.needs.food.needed,3);
 const after=await db.prepare(`SELECT (SELECT deposit FROM bank_accounts WHERE user_id=(SELECT actor FROM household_trial_meta)) AS deposit,
  (SELECT count(*) FROM society_receipts WHERE delta=-18 AND json_extract(command,'$.type')='shop') AS charges,
  json_extract(body,'$.stock') AS stock,json_extract(body,'$.cash') AS cash FROM society_entities WHERE kind='firms'
  AND entity_id=(SELECT CAST(json_extract(body,'$.firm') AS TEXT) FROM society_entities
    WHERE kind='people' AND entity_id=(SELECT actor FROM household_trial_meta))`).first();
 assert.equal(after.deposit,6);assert.equal(after.charges,1);assert.equal(after.stock,before.stock-1);assert.equal(after.cash,before.cash+18);
 await assert.rejects(()=>db.prepare('UPDATE household_trial_meta SET proof=?').bind('{}').run());
 await db.prepare('CREATE TABLE sessions(id TEXT)').run();
 assert.equal((await io(key)).status,404);
 const check=await formal.prepare('SELECT sum(balance) AS amount,count(*) AS players FROM users').first();
 assert.equal(check.amount,13408);assert.equal(check.players,2);
 assert.deepEqual(errors,[]);
 console.log(JSON.stringify({formal:false,actualBrowser,viewport:actualBrowser?[320,390]:null,browser:browser?.version()??null,shots,reloads,steps:posts.length,
  version:end.version,paidIncome:end.paidIncomeToday,energy:end.energy,doors:end.journey.crossedDoors,walked:end.journey.walkedMetres,
  before,after,errors:errors.length,unchangedIsolatedControl:check}));
}finally{try{await browser?.close()}finally{await mf.dispose()}}
