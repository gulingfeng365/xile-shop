// Explicit local-only QA; no credentials, existing accounts or remote D1.
// CITY_NATIONAL=1 XILE_POP_NATIVE_D1_MODULE=<miniflare 5 entry> node tools/xl32-g08-health-browser.qa.mjs
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
import {healthScope} from '../development/society/world63-health-service-plan.mjs';
import {initializeHealthService,healthOperator} from '../development/society/world63-health-service-bootstrap.mjs';
import {healthAssetPath,healthAssetSource,healthHostHook,healthBodyMarker,integrateHealthHost} from './xl32-g08-health-host.mjs';
const {Miniflare}=await import(process.env.XILE_POP_NATIVE_D1_MODULE??'miniflare');
const {build,version}=await import(process.env.XILE_SERVICE_ESBUILD_MODULE??'esbuild-service');
const {chromium}=await import(process.env.XILE_PLAYWRIGHT_MODULE??'playwright');
assert.equal(version,'0.28.2');assert.equal(process.env.CITY_NATIONAL,'1');
const code=name=>new URL('../development/society/world63-'+name,import.meta.url);
const sha=s=>createHash('sha256').update(s).digest('hex');
const read=url=>readFileSync(url,'utf8');
const integrated=integrateHealthHost(read(new URL('../site/city2d-society.js',import.meta.url)));
assert.ok(integrated.includes(healthHostHook));
assert.throws(()=>integrateHealthHost(integrated));
const {outputFiles}=await build({entryPoints:[fileURLToPath(code('health-service-gateway.mjs'))],
 bundle:true,write:false,format:'esm',target:'es2022',platform:'browser',charset:'utf8',
 define:{'globalThis.process':'{"env":{"CITY_NATIONAL":"1"}}'},minify:true,treeShaking:true,logLevel:'silent'});
const api=outputFiles[0].text,panel=read(healthAssetSource);
const harness=`const world63OwnerPlay=true,dialog=document.querySelector('dialog'),popPilotQuery=new URLSearchParams(location.search);
let sessionRejected=false;
${healthHostHook}
window.renderTrial=()=>{const host=document.createElement('div');dialog.replaceChildren(host);appendHealthTeam(host)};
dialog.show();renderTrial();`;
const entry=`import {protectedHealthService,healthPageEnabled} from './runtime.mjs';
const user=r=>r.headers.get('cookie')==='qa-isolated=admitted'?'test-health':'legacy';
const handler=protectedHealthService({enabled:true,authorize:user});
const js=source=>new Response(source,{headers:{'Content-Type':'application/javascript','Cache-Control':'no-store'}});
export default {async fetch(r,e){
 const u=new URL(r.url);
 if(u.pathname==='/open-world'){
  const allowed=healthPageEnabled(u,e,user(r));
  const html='<!doctype html><html lang="zh"><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1">'+
   '<body'+(allowed?' ${healthBodyMarker}':'')+'><dialog></dialog><script type="module" src="/host.js"></script></body></html>';
  return new Response(html,{headers:{'Content-Type':'text/html;charset=utf-8','Cache-Control':'no-store','Content-Security-Policy':"default-src 'self'; connect-src "+(allowed?u.origin+'/api/world/world63/pop-health-team':"'none'")}});
 }
 if(u.pathname==='/host.js')return js(${JSON.stringify(harness)});
 if(u.pathname==='${healthAssetPath}')return js(${JSON.stringify(panel)});
 return handler(r,e)
}};`;
const text=value=>({type:'text',value}),d1=id=>({type:'d1',id,dev:{remote:false}});
const env={WORLD63_POP_HEALTH_TEAM_ACTIVE:text(healthScope.mode),WORLD63_POP_HEALTH_TEAM_EPOCH:text(healthScope.epoch),
 WORLD63_POP_HEALTH_TEAM_ID:text(healthScope.pilotId),WORLD63_POP_HEALTH_TEAM_UID:text('test-health'),
 SOCIETY:text('enabled'),WORLD63_OWNER_ROLLOUT:text('owner-approved-v1'),
 POP_HEALTH_TEAM_DB:d1('81818181-8080-4888-8888-000000000008'),XILE_DB:d1('81818181-8080-4888-8888-000000000009'),
 WORLD_CLOCK:{type:'worker',worker:'qa-clock',dev:{remote:false}}};
const module=contents=>({type:'esm',contents});
const worker=(name,modules,env={})=>({config:{name,env,compatibilityDate:'2025-04-01',manifest:{mainModule:'entry.mjs',modules}}});
const mf=new Miniflare({host:'127.0.0.1',port:0,telemetry:{enabled:false},workers:[
 worker('qa-local-health',{'entry.mjs':module(entry),'runtime.mjs':module(api)},env),
 worker('qa-clock',{'entry.mjs':module('export default {fetch(){throw Error("No formal clock access")}}')})]});
const schemas=['occupation-pilot-identity-d1','occupation-economy-pilot','occupation-duty-d1','occupation-pilot-scene',
 'occupation-work-pilot','occupation-clinic-pilot','health-service-schema'];
async function setup(db){
 const parts=spawnSync('python3',['-c',`import sys,sqlite3,json
s=sys.stdin.read();start=0;r=[]
for i,c in enumerate(s):
 if c==';' and sqlite3.complete_statement(s[start:i+1]):r.append(s[start:i+1].strip());start=i+1
if s[start:].strip():raise ValueError('incomplete SQL')
print(json.dumps(r))`],{input:schemas.map(f=>read(code(f+'.sql'))).join('\n'),encoding:'utf8'});
 assert.equal(parts.status,0,parts.stderr);
 await db.batch([db.prepare('CREATE TABLE pop_pilot_meta(pilot_id TEXT PRIMARY KEY,epoch TEXT NOT NULL,mode TEXT NOT NULL)'),
  db.prepare('INSERT INTO pop_pilot_meta VALUES(?,?,?)').bind(healthScope.pilotId,healthScope.epoch,healthScope.mode)]);
 const sql=JSON.parse(parts.stdout);
 for(let i=0;i<sql.length;i+=25)await db.batch(sql.slice(i,i+25).map(s=>db.prepare(s)));
 const seed=await initializeHealthService(db,healthOperator);assert.ok(seed.ok,JSON.stringify(seed));
 console.log(JSON.stringify({sha256:sha(api),panel:sha(panel),bytes:Buffer.byteLength(api),seed}));
}
let browser;
try{
 const origin=String(await mf.ready).replace(/\/$/,''),url=origin+'/open-world?pop-health-team=1';
 assert.equal(new URL(origin).hostname,'127.0.0.1');
 const db=await mf.getD1Database('POP_HEALTH_TEAM_DB'),formal=await mf.getD1Database('XILE_DB');
 await formal.batch([formal.prepare('CREATE TABLE users(uid TEXT PRIMARY KEY,balance INTEGER)'),
  formal.prepare("INSERT INTO users VALUES('legacy',7019)")]);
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
 await page.goto(url);assert.equal(await page.locator('[data-health-team]').count(),0);
 const denied=await context.request.get(origin+'/api/world/world63/pop-health-team',{headers:{'X-Xile-Map-Mode':'national-63'}});
 assert.equal(denied.status(),404);
 await context.addCookies([{url:origin,name:'qa-isolated',value:'admitted',httpOnly:true}]);
 await page.goto(url+'&pop-pilot=1');assert.equal(await page.locator('[data-health-team]').count(),0);
 await page.goto(url);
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
  if(op==='queue'||op==='rehab'||op==='settle-wage'||op==='start-commute'&&reloads===0){
   await page.reload();assert.equal(await ready(),op);reloads++;
  }
  if(process.env.XL32_TEST_BROWSER)console.log(steps,op,posts.length);
  if(steps===2)await page.setViewportSize({width:320,height:568});
  if(op==='patient-start')await page.setViewportSize({width:390,height:844});
  await page.locator('[data-health-action]').tap();
  if(steps===1)await page.evaluate(()=>{for(let i=0;i<15;i++)window.renderTrial()});
 }
 assert.ok(steps<160);
 assert.equal(posts.length,225);
 assert.equal(posts.filter(x=>x==='care').length,1);
 assert.equal(posts.filter(x=>x==='check-in').length,11);
 assert.equal(await root.locator('li').count(),11);
 const result=await db.prepare(`SELECT balance,cash,stock,revision,
  (SELECT count(DISTINCT cid) FROM pop_pilot_duty_receipt WHERE kind='service') AS served,
  (SELECT count(*) FROM pop_pilot_clinic_actions WHERE op='care') AS bills,
  (SELECT json_extract(body,'$.employers[0].balance') FROM pop_pilot_economy_head) AS employer
  FROM pop_pilot_health_visit,pop_pilot_clinic_unit,pop_pilot_clinic_patient`).first();
 assert.deepEqual(result,{balance:88,cash:12,stock:1,revision:8,served:11,bills:1,employer:188});
 assert.equal((await formal.prepare('SELECT balance FROM users').first()).balance,7019);
 assert.deepEqual(failures,[]);
 console.log(JSON.stringify({result,requests:posts.length,taps:steps-1,reloads,viewports:[[320,568],[390,844]],legacy:'unchanged',browser:browser.version(),localOnly:true}));
}finally{
 try{await browser?.close()}finally{await mf.dispose()}
}
