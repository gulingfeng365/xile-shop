// Local workerd and Chromium. Optional arguments are the exact prior
// module directory, Worker SHA-256 and uncompressed society SHA-256.
// All generated users and sessions live exclusively in this disposable run.
import {readFileSync,readdirSync} from 'node:fs';
import {join} from 'node:path';
import assert from 'node:assert/strict';
import {healthScope} from '../development/society/world63-health-service-plan.mjs';
import {healthAssetPath,healthHostHook,healthBodyMarker,integrateHealthHost} from './xl32-g08-health-host.mjs';
import {buildHealth,healthHostPatch,sha,moduleName} from './xl32-g08-health-build.mjs';
import {initializeApprovedHealthStore,initializeStore} from './xl32-g08-health-store.mjs';
const {Miniflare}=await import(process.env.XILE_POP_NATIVE_D1_MODULE??process.env.MINIFLARE_PACKAGE??'miniflare');
const {chromium}=await import(process.env.XILE_PLAYWRIGHT_MODULE??'playwright');
const [base,mainHash,societyHash]=process.argv.slice(2);
const {code:api,panel,manifest}=await buildHealth();
const owner=crypto.randomUUID(),guest=crypto.randomUUID(),session=crypto.randomUUID(),legacy=crypto.randomUUID();
const read=url=>readFileSync(url,'utf8');
const integrated=integrateHealthHost(read(new URL('../site/city2d-society.js',import.meta.url)));
assert.ok(integrated.includes(healthHostHook));
assert.throws(()=>integrateHealthHost(integrated));
const modules={},module=contents=>({type:'esm',contents});
modules[moduleName]=module(api);
let patched;
if(base){
 const prior=read(join(base,'worker.mjs'));
 assert.throws(()=>healthHostPatch(prior,'',societyHash,panel));
 assert.throws(()=>healthHostPatch(prior,mainHash,'',panel));
 patched=healthHostPatch(prior,mainHash,societyHash,panel);
 assert.throws(()=>healthHostPatch(patched.body,patched.report.worker,societyHash,panel));
 modules['worker.mjs']=module(patched.body);
 for(const name of readdirSync(base).filter(n=>/^pop-[-a-z0-9]+-runtime\.mjs$/.test(n))){
  assert.ok(!Object.hasOwn(modules,name));modules[name]=module(read(join(base,name)));
 }
}
const harness=`const world63OwnerPlay=document.body.hasAttribute('data-world63-owner-play'),
 dialog=document.querySelector('#society'),popPilotQuery=new URLSearchParams(location.search);
let sessionRejected=false;
${healthHostHook}
window.renderTrial=()=>{const host=document.createElement('div');document.querySelector('#root').replaceChildren(host);appendHealthTeam(host)};
dialog.showModal();renderTrial();`;
const host=base?`
 import app from './worker.mjs';
 const dispatch=(r,e)=>app.fetch(r,e);
`:`
 import {protectedHealthService,healthPageEnabled} from './${moduleName}';
 const user=r=>r.headers.get('cookie')==='__Host-xile_session=${session}'?'${owner}':'${guest}';
 const handler=protectedHealthService({enabled:true,authorize:user});
 const dispatch=(r,e)=>{
  const u=new URL(r.url);
  if(u.pathname==='/open-world'){
   const allowed=healthPageEnabled(u,e,user(r));
   const html='<body data-world63-owner-play'+(allowed?' ${healthBodyMarker}':'')+'>';
   return new Response(html,{headers:{'Content-Type':'text/html;charset=utf-8','Cache-Control':'no-store',
    'Content-Security-Policy':"default-src 'self'; connect-src "+(allowed?u.origin+'/api/world/world63/pop-health-team':"'none'")}});
  }
  if(u.pathname==='/world63-assets${healthAssetPath}')return js(${JSON.stringify(panel)});
  return handler(r,e);
 };
`;
modules['entry.mjs']=module(host+`
 const js=source=>new Response(source,{headers:{'Content-Type':'application/javascript','Cache-Control':'no-store'}});
 export default {async fetch(r,e){
  const u=new URL(r.url);
  if(u.pathname==='/world63-assets/health-fixture.js')return js(${JSON.stringify(harness)});
  const req=new Request(r);
  const token=r.headers.get('cookie')?.split(/;\\s*/).find(s=>s.startsWith('qa-isolated='))?.slice(12);
  if(token)req.headers.set('Cookie','__Host-xile_session='+token);
  const result=await dispatch(req,e);
  if(u.pathname!=='/open-world'||!result.ok)return result;
  const text=await result.text(),body=text.match(/<body [^>]+>/)?.[0];
  const css=text.match(/<link rel="stylesheet" href="\\/world63-assets\\/city2d\\.css[^"]*">/)?.[0]??'';
  if(!body)throw Error('host body not found');
  const html='<!doctype html><html lang="zh"><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1">'+
   css+body+'<dialog id="society"><section id="root"></section></dialog>'+
   '<script type="module" src="/world63-assets/health-fixture.js"></script></body></html>';
  return new Response(html,{headers:result.headers});
 }};
`);
const text=value=>({type:'text',value}),d1=id=>({type:'d1',id,dev:{remote:false}});
const env={WORLD63_POP_HEALTH_TEAM_ACTIVE:text(healthScope.mode),WORLD63_POP_HEALTH_TEAM_EPOCH:text(healthScope.epoch),
 WORLD63_POP_HEALTH_TEAM_ID:text(healthScope.pilotId),WORLD63_POP_HEALTH_TEAM_UID:text(owner),
 SOCIETY:text('enabled'),WORLD63_OWNER_ROLLOUT:text('owner-approved-v1'),
 POP_HEALTH_TEAM_DB:d1('81818181-8080-4888-8888-000000000008'),XILE_DB:d1('81818181-8080-4888-8888-000000000009'),
 WORLD_CLOCK:{type:'worker',worker:'qa-clock',dev:{remote:false}}};
const worker=(name,modules,env={})=>({config:{name,env,compatibilityDate:'2025-04-01',manifest:{mainModule:'entry.mjs',modules}}});
const mf=new Miniflare({host:'127.0.0.1',port:0,telemetry:{enabled:false},workers:[
 worker('qa-local-health',modules,env),
 worker('qa-clock',{'entry.mjs':module('export default {fetch(){return Response.json({worldMs:1798155000000,rate:50,paused:false})}}')})]});
async function setup(db){
 const init={db,actualId:env.POP_HEALTH_TEAM_DB.id,approvedId:env.POP_HEALTH_TEAM_DB.id,existingD1Ids:[env.XILE_DB.id],approved:true};
 await assert.rejects(()=>initializeApprovedHealthStore({...init,actualId:env.XILE_DB.id}));
 await assert.rejects(()=>initializeApprovedHealthStore({...init,existingD1Ids:[init.actualId]}));
 await assert.rejects(()=>initializeApprovedHealthStore({...init,approved:false}));
 const {created,seeded}=await initializeApprovedHealthStore(init);
 await assert.rejects(()=>initializeStore(db));
 console.log(JSON.stringify({runtime:manifest.runtime,panel:manifest.panel,host:patched?.report,created,seeded}));
}
let browser;
try{
 const origin=String(await mf.ready).replace(/\/$/,''),url=origin+'/open-world?pop-health-team=1';
 assert.equal(new URL(origin).hostname,'127.0.0.1');
 const db=await mf.getD1Database('POP_HEALTH_TEAM_DB'),formal=await mf.getD1Database('XILE_DB');
 await formal.batch([formal.prepare('CREATE TABLE users(id TEXT PRIMARY KEY,balance INTEGER)'),
  formal.prepare('CREATE TABLE sessions(token_hash TEXT PRIMARY KEY,user_id TEXT,expires_at TEXT)'),
  formal.prepare('INSERT INTO users VALUES(?,7019),(?,7019)').bind(owner,guest),
  formal.prepare("INSERT INTO sessions VALUES(?,?,'2099-01-01'),(?,?,'2099-01-01')").bind(sha(session),owner,sha(legacy),guest)]);
 await assert.rejects(()=>initializeStore(formal));
 await setup(db);
 browser=await chromium.launch({headless:true,executablePath:process.env.XILE_CHROMIUM??'/usr/bin/chromium',args:['--disable-gpu','--no-sandbox']});
 const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
 const page=await context.newPage(),failures=[],posts=[];
 page.on('pageerror',e=>failures.push(e.message));
 page.on('response',async r=>{
  if(!r.url().endsWith('/pop-health-team'))return;
  try{
   const payload=await r.json();
   if(!payload.pilot?.ok)failures.push(JSON.stringify(payload).slice(0,180));
   if(r.request().method()==='POST')posts.push(r.request().postDataJSON().action);
  }catch{failures.push('incomplete response')}
 });
 const login=value=>context.addCookies([{url:origin,name:'qa-isolated',value,httpOnly:true}]);
 await login(legacy);
 const apiPath='/api/world/world63/pop-health-team';
 const denied=await context.request.get(origin+apiPath,{headers:{'X-Xile-Map-Mode':'national-63'}});
 assert.equal(denied.status(),404);
 for(const suffix of ['','&pop-pilot=1','&pop-support=1','&pop-academic-team=1','&pop-health-team=1']){
  if(suffix)await login(session);
  const response=await page.goto(url+suffix);
  assert.equal(response.status(),200);
  assert.ok(!response.headers()['content-security-policy'].includes(apiPath));
  assert.equal(await page.locator('[data-health-team]').count(),0);
 }
 const asset=await context.request.get(origin+'/world63-assets'+healthAssetPath);
 assert.equal(sha(await asset.text()),manifest.panel.sha256);
 if(base){
  const society=await context.request.get(origin+'/world63-assets/city2d-society.js');
  assert.equal(sha(await society.text()),patched.report.changed['/city2d-society.js']);
 }
 const admitted=await page.goto(url);
 assert.equal(admitted.status(),200);
 assert.ok(admitted.headers()['content-security-policy'].includes(apiPath));
 const root=page.locator('[data-health-team]');
 const ready=async()=>{
  await page.waitForFunction(()=>document.querySelector('[data-health-action], [data-operation=completed], [data-operation=retry], [data-operation=blocked]'),null,{timeout:150000});
  const op=await root.getAttribute('data-operation');
  if(['retry','blocked'].includes(op)||failures.length)throw Error([op,...failures,await root.textContent()].join(' '));
  assert.equal(await root.count(),1);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  return op;
 };
 let steps=0,reloads=0;
 while(++steps<160){
  const op=await ready();
  if(op==='completed')break;
  if(op==='queue'||op==='rehab'||op==='settle-wage'&&[0,5].includes(posts.filter(x=>x==='settle-wage').length)||
     op==='start-commute'&&reloads===0){
   await page.reload();assert.equal(await ready(),op);reloads++;
   const paid=posts.filter(x=>x==='settle-wage').length;
   if(op==='settle-wage'){
    assert.equal(await root.locator('[data-payroll-status=paid]').count(),paid);
    assert.equal(await root.locator('[data-payroll-status=held]').count(),11-paid);
   }
  }
  if(process.env.XL32_TEST_BROWSER)console.log(steps,op,posts.length);
  if(steps===2)await page.setViewportSize({width:320,height:568});
  if(op==='patient-start')await page.setViewportSize({width:390,height:844});
  await page.locator('[data-health-action]').tap();
  if(steps===1)await page.evaluate(()=>{for(let i=0;i<15;i++)window.renderTrial()});
 }
 assert.ok(steps<160);
 assert.equal(posts.length,245);
 assert.equal(posts.filter(x=>x==='hold-shift').length,11);
 assert.equal(posts.filter(x=>x==='settle-wage').length,11);
 assert.equal(posts.filter(x=>x==='care').length,1);
 assert.equal(posts.filter(x=>x==='check-in').length,11);
 assert.equal(await root.locator('li').count(),11);
 await root.locator('[data-health-payroll] summary').tap();
 const rows=root.locator('[data-payroll-status=paid]');
 assert.equal(await rows.count(),11);
 assert.ok((await rows.last().textContent()).includes('已结 12 联邦币'));
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
 const result=await db.prepare(`SELECT balance,cash,stock,revision,
  (SELECT count(DISTINCT cid) FROM pop_pilot_duty_receipt WHERE kind='service') AS served,
  (SELECT count(*) FROM pop_pilot_clinic_actions WHERE op='care') AS bills,
  (SELECT json_extract(body,'$.employers[0].balance') FROM pop_pilot_economy_head) AS employer,
  (SELECT sum(json_extract(w.value,'$.balance')) FROM pop_pilot_economy_head e JOIN json_each(e.body,'$.wallets') w) AS wages,
  (SELECT count(*) FROM pop_pilot_economy_receipts WHERE kind='settle') AS settlements,
  (SELECT count(DISTINCT cid) FROM pop_pilot_health_frame) AS measuredSupport
  FROM pop_pilot_health_visit,pop_pilot_clinic_unit,pop_pilot_clinic_patient`).first();
 assert.deepEqual(result,{balance:88,cash:12,stock:1,revision:8,served:11,bills:1,employer:22,wages:178,settlements:11,measuredSupport:10});
 assert.equal((await formal.prepare('SELECT count(*) AS n FROM users WHERE balance=7019').first()).n,2);
 assert.deepEqual(failures,[]);
 console.log(JSON.stringify({result,requests:posts.length,taps:steps-1,reloads,viewports:[[320,568],[390,844]],legacy:'unchanged',browser:browser.version(),localOnly:true}));
}finally{
 try{await browser?.close()}finally{await mf.dispose()}
}
