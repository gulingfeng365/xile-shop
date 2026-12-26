// Exact packed Worker + local Workerd on loopback + real Chromium mobile UI.
// Dedicated synthetic users, fresh D1, cookie name bridge only for loopback.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {sandbox} from '../development/society/preview.mjs';
import {initializePausedNationalWorld} from '../development/society/fresh-national-world.mjs';
import {newBlankPlayer} from '../development/society/player-shape.mjs';
import {sha} from './xl32-g08-campus-live-build.mjs';
import {liveSchoolScopes} from '../development/society/world63-academic-campus-live.mjs';
import {initializeApprovedSchoolStore} from './xl32-g08-campus-live-store.mjs';
const {Miniflare}=await import(process.env.XILE_POP_NATIVE_D1_MODULE??'miniflare');
const {chromium}=await import(process.env.XILE_PLAYWRIGHT_MODULE??'playwright');
const [packed,prior]=process.argv.slice(2),manifest=JSON.parse(readFileSync(join(packed,'campus-manifest.json'),'utf8'));
assert.equal(manifest.host.prior,'ea9fd78e81a3cbcd835e8d560d8bead994977434bf709865110e725ae96e9a76');
const names=['pop-catalog-staffing-runtime.mjs','pop-lifecycle-pilot-runtime.mjs','pop-named-market-runtime.mjs','pop-pilot-runtime.mjs','pop-retail-pilot-runtime.mjs','pop-service-pilot-runtime.mjs'];
const expected=['1a1675838d34b998dec827d0a0d6ba6be958d26f10a8998fd1cdb30e74196bcc','c74c373a3909955635659e242eb1e3794d31e7b5c725e42ee78a0c1c8fdfb035','385ebef1ae9becbf3b7e5f912eff68d6734640e552c9e23468395d2d06a8baf8','0c523b87806b466bb3d2266887cfeb465db5e31d1a041a83c877ab2ba3f56803','bafb9515349e165291d41c397690e87177c732599d7ed5d600b0fecf584f141c','b75ab454bd50ba5b6de41c10469e416e1abba01686db0af837e9c45f3ed34eb5'];
const esm=contents=>({type:'esm',contents}),modules={};
for(let i=0;i<names.length;i++){const src=readFileSync(join(prior,names[i]),'utf8');assert.equal(sha(src),expected[i]);modules[names[i]]=esm(src)}
for(const [name,digest] of [['worker.mjs',manifest.host.worker],[manifest.runtime.name,manifest.runtime.sha256]]){
 const src=readFileSync(join(packed,name),'utf8');assert.equal(sha(src),digest);modules[name]=esm(src);
}
modules['entry.mjs']=esm("import app from './worker.mjs';"+String.raw`
export default {fetch(r,e,c){
 const a=new Request(r),token=a.headers.get('cookie')?.split(/;\s*/).find(v=>v.startsWith('qa-isolated='))?.slice(12);
 if(token)a.headers.set('cookie','__Host-xile_session='+token);
 return app.fetch(a,e,c);
}};`);
const index=Number(process.env.XILE_SCHOOL_INDEX??4),scope=liveSchoolScopes[index],binding='POP_CAMPUS_TEAM_'+index+'_DB';
const uid=crypto.randomUUID(),guest=crypto.randomUUID(),session=crypto.randomUUID(),legacy=crypto.randomUUID();
const asText=value=>({type:'text',value}),d1=()=>({type:'d1',id:crypto.randomUUID(),dev:{remote:false}});
const env={XILE_DB:d1(),[binding]:d1(),SOCIETY:asText('enabled'),WORLD63_OWNER_ROLLOUT:asText('owner-approved-v1'),WORLD63_DUAL_PHASE:asText('cutover-v1'),
 WORLD_CLOCK:{type:'worker',worker:'qa-clock',dev:{remote:false}},
 WORLD63_POP_CAMPUS_TEAM_ACTIVE:asText(scope.mode),WORLD63_POP_CAMPUS_TEAM_UID:asText(uid)};
const worker=(name,modules,env={})=>{
 if(process.env.XILE_MINIFLARE_LEGACY!=='1')return {config:{name,env,compatibilityDate:'2025-04-01',manifest:{mainModule:'entry.mjs',modules}}};
 const values=kind=>Object.fromEntries(Object.entries(env).filter(([,v])=>v.type===kind).map(([k,v])=>[k,kind==='text'?v.value:kind==='d1'?v.id:v.worker]));
 return {name,compatibilityDate:'2025-04-01',modules:['entry.mjs',...Object.keys(modules).filter(p=>p!=='entry.mjs')].map(path=>({type:'ESModule',path,contents:modules[path].contents})),
  bindings:values('text'),d1Databases:values('d1'),serviceBindings:values('worker')};
};
const opts=bindings=>({host:'127.0.0.1',port:0,telemetry:{enabled:false},workers:[worker('g08-campus-r515',modules,bindings),
 worker('qa-clock',{'entry.mjs':esm('let start;export default {fetch(){start??=Date.now();return Response.json({protocol:"world63-dual-phase-v1",worldMs:1802480205842+Math.floor((Date.now()-start)*1.5),motionMs:100000+(Date.now()-start),revision:2,rate:1.5,paused:false})}}')})]});
const mf=new Miniflare(opts(env));
const api='/api/world/world63/pop-campus-team',pagePath='/open-world?pop-campus-team=1',endpoint=api+'?campus='+index;
const headers={'X-Xile-Map-Mode':'national-63'};
const snapshot=async db=>{
 const digest=async q=>sha(JSON.stringify((await db.prepare(q).all()).results));
 return [await digest('SELECT * FROM users ORDER BY id'),await digest('SELECT * FROM sessions ORDER BY user_id'),
  await digest('SELECT * FROM bank_accounts ORDER BY user_id'),await digest('SELECT * FROM bank_events'),
  await digest("SELECT * FROM society_entities WHERE kind='people' ORDER BY entity_id"),
  await digest("SELECT name FROM sqlite_master WHERE type='table' ORDER BY name")];
};
let browser;
try{
 const origin=String(await mf.ready).replace(/\/$/,'');assert.equal(new URL(origin).hostname,'127.0.0.1');
 const formal=await mf.getD1Database('XILE_DB'),db=await mf.getD1Database(binding);
 const local=sandbox(),ddl=local.db.prepare("SELECT sql FROM sqlite_master WHERE sql IS NOT NULL AND name NOT GLOB 'sqlite_*' AND name!='anchor' ORDER BY rowid").all();local.db.close();
 await formal.batch([...ddl.map(x=>formal.prepare(x.sql)),formal.prepare("INSERT INTO users VALUES(?,?,'','',0,''),(?,?,'','',0,'')").bind(uid,uid,guest,guest),
  formal.prepare("INSERT INTO sessions VALUES(?,?,'2099-01-01',''),(?,?,'2099-01-01','')").bind(sha(session),uid,sha(legacy),guest),
  formal.prepare("INSERT INTO bank_accounts VALUES(?,7019,?,0,''),(?,7019,?,0,'')").bind(uid,uid,guest,guest),
  formal.prepare("INSERT INTO society_entities VALUES('people',?,0,?),('people',?,0,?)").bind(uid,JSON.stringify(newBlankPlayer()),guest,JSON.stringify(newBlankPlayer()))]);
 const clock={worldMs:1802480205842,rate:0,paused:true,revision:1};
 const world=await initializePausedNationalWorld({SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',XILE_DB:formal,WORLD_CLOCK:{fetch:()=>Response.json(clock)}},clock);
 assert.ok(world.ok,world.reason);assert.equal(world.players,2);
 const initial=await fetch(origin+'/api/world/world63/society',{headers:{...headers,cookie:'qa-isolated='+session}});const actualInitial=await initial.json();assert.equal(initial.status,200,JSON.stringify(actualInitial));assert.match(actualInitial.visualReturnScope,/^[a-f0-9]{64}$/);
 const before=await snapshot(formal);
 const gate=(cookie,path=endpoint)=>fetch(origin+path,{headers:{...headers,...(cookie?{cookie:'qa-isolated='+cookie}:{})}});
 assert.equal((await gate(session)).status,404); // fresh unmarked store remains hidden
 const init={db,actualId:env[binding].id,approvedId:env.POP_COMMUNITY_TEAM_DB.id,existingD1Ids:[env.XILE_DB.id],approved:true,index};
 await assert.rejects(()=>initializeApprovedSchoolStore({...init,db:formal,actualId:env.XILE_DB.id}));
 await assert.rejects(()=>initializeApprovedSchoolStore({...init,existingD1Ids:[init.actualId]}));
 const created=await initializeApprovedSchoolStore(init);console.log({created});
 await assert.rejects(()=>initializeApprovedSchoolStore(init)); // never reseed
 assert.equal((await gate()).status,404);assert.equal((await gate(legacy)).status,404);
 const first=await gate(session);assert.equal(first.status,200);assert.equal((await first.json()).pilot.next,'teacher-start');
 const answers=['红','12','6 公里','核实原单据','注明数据来源','分类并保留分歧','98%','180','5','25%','保留并解释'];
 const pageGate=async(cookie,path,admit)=>{const r=await gate(cookie,path);assert.equal(r.status,200);assert.equal((await r.text()).includes('data-world63-pop-campus-team="1"'),admit);assert.equal(r.headers.get('content-security-policy').includes(api),admit)};
 await pageGate(legacy,pagePath,false);await pageGate(session,'/open-world',false);await pageGate(session,pagePath+'&pop-campus-team=1',false);await pageGate(session,pagePath+'&pop-pilot=1',false);await pageGate(session,pagePath,true);
 assert.equal((await gate(session,api)).status,404);assert.equal((await gate(session,api+'?campus=abc')).status,404);
 assert.equal((await gate(session,api+'?campus='+((index+1)%6))).status,404);assert.equal((await gate(session,endpoint+'&campus='+index)).status,404);
 for(const [path,digest] of Object.entries({...manifest.host.changed,...manifest.host.added})){
  if(path==='/open-world.html')continue;const r=await gate(session,'/world63-assets'+path);assert.equal(r.status,200);assert.equal(sha(new Uint8Array(await r.arrayBuffer())),digest,path)
 }
 if(process.env.XILE_HTTP_ONLY==='1'){
  let v=(await (await gate(session)).json()).pilot,n=0;const seen=[];
  while(v.next){
   assert.ok(n<200);const action=v.next,requestId='campus-native-'+String(++n).padStart(8,'0'),body={action,requestId};
   if(action==='answer'){const choice=v.question.choices.findIndex(x=>answers.includes(x));assert.ok(choice>=0);body.selection='answer-'+choice}
   const r=await fetch(origin+endpoint,{method:'POST',headers:{...headers,cookie:'qa-isolated='+session,origin,'Content-Type':'application/json'},body:JSON.stringify(body)});
   assert.equal(r.status,200,await r.clone().text());v=(await r.json()).pilot;assert.ok(v.ok,JSON.stringify({action,v}));seen.push(action);
   if(n%10===0){assert.deepEqual((await (await gate(session)).json()).pilot,v);console.log({n,next:v.next,worldMs:v.worldMs})}
  }
  assert.equal(v.intervals,24);assert.equal(v.measured,14400000);assert.equal(v.settlements,1);assert.equal(v.school+v.wallet,100);assert.equal(v.graduated,index!==0);assert.deepEqual(await snapshot(formal),before);
  console.log(JSON.stringify({worker:manifest.host.worker,runtime:manifest.runtime.sha256,actualNativeHTTP:true,actions:n,unique:new Set(seen).size,final:v,unchangedFormal:true,localOnly:true,browser:false}));
 }else{
  browser=await chromium.launch({headless:true,executablePath:process.env.XILE_CHROMIUM??'/usr/bin/chromium',args:['--disable-gpu','--disable-background-networking','--no-sandbox']});
  const ctx=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  await ctx.addCookies([{url:origin,name:'qa-isolated',value:session,httpOnly:true}]);
  const page=await ctx.newPage(),errors=[],posts=[];page.on('pageerror',e=>errors.push(e.message.slice(0,180)));page.on('request',r=>{if(r.url()===origin+endpoint&&r.method()==='POST')posts.push(r.postDataJSON().action)});
  await page.route('**/*',route=>{const r=route.request(),u=new URL(r.url());return u.origin!==origin||r.method()!=='GET'&&u.pathname!==api?route.abort():route.continue()});
  await page.addInitScript(i=>sessionStorage.setItem('campus-team-choice',String(i)),index);
  const panel=page.getByRole('region',{name:'六校区教学和工资独立试点'});
  async function enter(){const [ready,res]=await Promise.all([page.waitForResponse(r=>new URL(r.url()).pathname==='/api/world/world63/society',{timeout:90000}),page.goto(origin+pagePath,{waitUntil:'domcontentloaded',timeout:90000})]);assert.equal(ready.status(),200);assert.equal(res.status(),200);
   await page.locator('body:not([data-world63-map-loading])').waitFor({timeout:90000});
   const [read]=await Promise.all([page.waitForResponse(r=>r.url()===origin+endpoint&&r.request().method()==='GET',{timeout:90000}),page.locator('#civic').tap({timeout:45000})]);
   assert.equal(read.status(),200);const p=(await read.json()).pilot;assert.ok(p.ok,JSON.stringify(p));await panel.waitFor();return p}
  let v=await enter(),n=0,reloads=0;assert.equal(v.next,'teacher-start');
  while(v.next){
   const action=v.next;assert.ok(n<200);let target=panel.getByRole('button').first();
   if(v.question){const choice=v.question.choices.find(x=>answers.includes(x));assert.ok(choice);target=panel.getByRole('button',{name:choice,exact:true})}
   const [r]=await Promise.all([page.waitForResponse(r=>r.url()===origin+endpoint&&r.request().method()==='POST',{timeout:90000}),target.tap({timeout:60000})]);assert.equal(r.status(),200);assert.equal(r.request().postDataJSON().action,action);
   v=(await r.json()).pilot;assert.ok(v.ok,JSON.stringify(v));n++;
   if(n===4||v.next==='begin'||v.next==='settle-wage'){if(n===4)await page.setViewportSize({width:320,height:568});else await page.setViewportSize({width:390,height:844});assert.deepEqual(await enter(),v);reloads++;assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true)}
   if(n%10===0)console.log({n,next:v.next,worldMs:v.worldMs});
  }
  assert.equal(v.intervals,24);assert.equal(v.measured,14400000);assert.equal(v.settlements,1);assert.equal(v.school+v.wallet,100);assert.equal(v.graduated,index!==0);assert.equal(posts.filter(x=>x==='settle-wage').length,1);assert.deepEqual(await snapshot(formal),before);
  assert.deepEqual(errors,[]);console.log(JSON.stringify({worker:manifest.host.worker,runtime:manifest.runtime.sha256,actualMapUI:true,actions:n,reloads,final:v,browser:browser.version(),localOnly:true,unchangedFormal:true}));
 }
}finally{await browser?.close();await mf.dispose()}
