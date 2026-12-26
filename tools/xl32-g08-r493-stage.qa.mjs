// Acceptance of the staged Worker on 127.0.0.1 only. No staging/production
// bindings, saved cookies or persistent stores. Existing role tests cover
// complete shifts. This check targets the combined entry, gates and rollout.
import assert from 'node:assert/strict';
import {sandbox} from '../development/society/preview.mjs';
import {initializePausedNationalWorld} from '../development/society/fresh-national-world.mjs';
import {newBlankPlayer} from '../development/society/player-shape.mjs';
import {sha} from './xl32-g08-academic-build.mjs';
import {readCandidate,loadSources} from './xl32-g08-r493-stage.mjs';
const [mode,dir]=process.argv.slice(2);
const other=mode==='health-v1-academic-v1'?'health-v2-academic-v1':'health-v1-academic-v1';
const {manifest,files}=readCandidate(mode,dir),trials=await loadSources(mode);
assert.throws(()=>readCandidate(other,dir),/mismatch/);
await assert.rejects(()=>loadSources(other),/health service version/);
const {Miniflare}=await import(process.env.XILE_POP_NATIVE_D1_MODULE??'miniflare');
const {chromium}=await import(process.env.XILE_PLAYWRIGHT_MODULE??'playwright');
const uid=crypto.randomUUID(),guest=crypto.randomUUID(),session=crypto.randomUUID(),legacy=crypto.randomUUID();
const esm=contents=>({type:'esm',contents});
const modules=Object.fromEntries(Object.entries(files).map(([name,source])=>[name,esm(source)]));
// A loopback HTTP cookie cannot be a __Host- cookie. Only its synthetic
// name is translated. No Worker HTML, script, style or header is replaced.
modules['entry.mjs']=esm("import app from './worker.mjs';"+String.raw`
export default {fetch(r,e,c){
 const a=new Request(r),token=a.headers.get('cookie')?.split(/;\s*/).find(v=>v.startsWith('qa-isolated='))?.slice(12);
 if(token)a.headers.set('cookie','__Host-xile_session='+token);
 return app.fetch(a,e,c);
}};`);
const asText=value=>({type:'text',value}),d1=()=>({type:'d1',id:crypto.randomUUID(),dev:{remote:false}});
const env={XILE_DB:d1(),SOCIETY:asText('enabled'),WORLD63_OWNER_ROLLOUT:asText('owner-approved-v1'),
 WORLD_CLOCK:{type:'worker',worker:'qa-clock',dev:{remote:false}}};
const kinds=Object.keys(trials),binding=k=>'POP_'+k.toUpperCase()+'_TEAM_DB',otherKind=k=>kinds.find(x=>x!==k);
const field=(k,suffix)=>'WORLD63_POP_'+k.toUpperCase()+'_TEAM_'+suffix;
for(const [k,{scope}] of Object.entries(trials)){
 env[binding(k)]=d1();
 for(const [id,value] of Object.entries({ID:scope.pilotId,EPOCH:scope.epoch,ACTIVE:scope.mode,UID:uid}))
  env[field(k,id)]=asText(value);
}
const worker=(name,modules,env={})=>({config:{name,env,compatibilityDate:'2025-04-01',manifest:{mainModule:'entry.mjs',modules}}});
const opts=bindings=>({host:'127.0.0.1',port:0,telemetry:{enabled:false},workers:[
 worker('qa-r493',modules,bindings),
 worker('qa-clock',{'entry.mjs':esm('let start;export default {fetch(){start??=Date.now();return Response.json({worldMs:1802480205842+(Date.now()-start)*50,revision:2,rate:50,paused:false})}}')})
]});
const mf=new Miniflare(opts(env));
const query=k=>'pop-'+k+'-team=1',api=k=>'/api/world/world63/pop-'+k+'-team',pageUrl=k=>'/open-world?'+query(k);
const stores={},dbs=['XILE_DB',...kinds.map(binding)].map(b=>env[b].id);
assert.equal(new Set(dbs).size,3);
const marker=k=>'data-world63-pop-'+k+'-team="1"';
const head=async db=>{
 const record=await db.prepare('SELECT revision,body FROM pop_pilot_economy_head').first();
 return {revision:record.revision,checksum:sha(record.body)};
};
const accountSnapshot=async db=>{
 const digest=async q=>sha(JSON.stringify((await db.prepare(q).all()).results));
 return [await digest('SELECT * FROM users ORDER BY id'),await digest('SELECT * FROM sessions ORDER BY user_id'),
  await digest('SELECT * FROM bank_accounts ORDER BY user_id'),await digest('SELECT * FROM bank_events'),
  await digest("SELECT * FROM society_entities WHERE kind='people' ORDER BY entity_id"),
  await digest("SELECT name FROM sqlite_master WHERE type='table' ORDER BY name")];
};
const checkGate=async(ctx,origin,path,admitted)=>{
 const r=await ctx.request.get(origin+path,{maxRedirects:0});
 assert.equal(r.status(),200);
 const body=await r.text(),csp=r.headers()['content-security-policy'];
 assert.ok(body.includes('data-world63-owner-play'));
 for(const k of kinds){
  assert.equal(body.includes(marker(k)),admitted===k,'page marker '+path);
  assert.equal(csp.includes(api(k)),admitted===k,'CSP '+path);
 }
};
let browser;
try{
 const origin=String(await mf.ready).replace(/\/$/,'');
 assert.equal(new URL(origin).hostname,'127.0.0.1');
 const db=await mf.getD1Database('XILE_DB');
 const local=sandbox();
 const ddl=local.db.prepare("SELECT sql FROM sqlite_master WHERE sql IS NOT NULL AND name NOT GLOB 'sqlite_*' AND name!='anchor' ORDER BY rowid").all();
 local.db.close();
 await db.batch([...ddl.map(x=>db.prepare(x.sql)),
  db.prepare("INSERT INTO users VALUES(?,?,'','',0,''),(?,?,'','',0,'')").bind(uid,uid,guest,guest),
  db.prepare("INSERT INTO sessions VALUES(?,?,'2099-01-01',''),(?,?,'2099-01-01','')").bind(sha(session),uid,sha(legacy),guest),
  db.prepare("INSERT INTO bank_accounts VALUES(?,7019,?,0,''),(?,7019,?,0,'')").bind(uid,uid,guest,guest),
  db.prepare("INSERT INTO society_entities VALUES('people',?,0,?),('people',?,0,?)")
   .bind(uid,JSON.stringify(newBlankPlayer()),guest,JSON.stringify(newBlankPlayer()))]);
 // The game's visual re-entry scope requires the original initialization
 // receipt, as in verify-world63-browser-current-journey. Only the fresh
 // in-memory loopback D1 created above can ever reach this call.
 const clock={worldMs:1802480205842,rate:0,paused:true,revision:1};
 const snapshot=await initializePausedNationalWorld({SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',
  XILE_DB:db,WORLD_CLOCK:{fetch:()=>Response.json(clock)}},clock);
 assert.equal(snapshot.ok,true,snapshot.reason);assert.equal(snapshot.players,2);
 const scene=await fetch(origin+'/api/world/world63/society',{headers:{cookie:'qa-isolated='+session,'X-Xile-Map-Mode':'national-63'}});
 assert.equal(scene.status,200);
 const world=await scene.json();
 assert.equal(world.trafficClock.paused,false);assert.match(world.visualReturnScope,/^[a-f0-9]{64}$/);
 console.log(JSON.stringify({mode,syntheticWorld:true,actors:snapshot.players,firms:snapshot.simulatedFirms}));
 const before=await accountSnapshot(db);
 const headers={'X-Xile-Map-Mode':'national-63'},server={...headers,cookie:'qa-isolated='+session};
 const blocked=async(k,h={})=>{
  const r=await fetch(origin+api(k),{headers:h,redirect:'manual'});assert.equal(r.status,404);await r.arrayBuffer();
 };
 for(const k of kinds){
  const svc=trials[k],dev=stores[k]=await mf.getD1Database(binding(k)),id=env[binding(k)].id;
  await blocked(k,server); // no marker means no read or automatic setup
  await assert.rejects(()=>svc.store.initializeStore(db));
  const init={db:dev,actualId:id,approvedId:id,existingD1Ids:dbs.filter(n=>n!==id),approved:true};
  await assert.rejects(()=>svc.setup({...init,existingD1Ids:dbs}));
  const {created,seeded}=await svc.setup(init);
  assert.equal(created.schemaStatements,manifest.versions[k].statements);assert.equal(seeded.ok,true);
  await assert.rejects(()=>trials[otherKind(k)].store.initializeStore(dev));
  await blocked(k,headers);
  await blocked(k,{...headers,cookie:'qa-isolated='+legacy});
  const bypass=await fetch(origin+api(k)+'?'+query(otherKind(k)),{headers:server});
  assert.equal(bypass.status,400);await bypass.arrayBuffer();
 }
 const start={};
 for(const k of kinds)start[k]=await head(stores[k]);
 console.log(JSON.stringify({mode,localStores:3,bootstrapped:true}));
 browser=await chromium.launch({headless:true,executablePath:process.env.XILE_CHROMIUM??'/usr/bin/chromium',
  args:['--disable-gpu','--disable-background-networking','--no-sandbox']});
 const ctx=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
 const login=value=>ctx.addCookies([{url:origin,name:'qa-isolated',value,httpOnly:true}]);
 await login(legacy);
 for(const k of kinds)await checkGate(ctx,origin,pageUrl(k),null);
 await login(session);
 await checkGate(ctx,origin,'/open-world',null);
 for(const k of kinds){
  for(const flag of [query(k),query(otherKind(k)),'pop-pilot=1','pop-support=1'])
   await checkGate(ctx,origin,pageUrl(k)+'&'+flag,null);
  await checkGate(ctx,origin,pageUrl(k),k);
 }
 for(const [path,digest] of Object.entries({...manifest.assets.changed,...manifest.assets.added})){
  if(path==='/open-world.html')continue;
  const r=await ctx.request.get(origin+'/world63-assets'+path);
  assert.equal(r.status(),200);assert.equal(sha(await r.body()),digest,path);
 }
 console.log(JSON.stringify({mode,gates:true,assets:true}));
 const page=await ctx.newPage(),errors=[],posts=[],calls=[],failed=[];
 page.on('pageerror',e=>errors.push(e.message.slice(0,160)));
 page.on('response',r=>{if(r.status()>=400)failed.push([r.status(),new URL(r.url()).pathname])});
 page.on('request',r=>{
  const k=kinds.find(n=>r.url()===origin+api(n));
  if(k){calls.push(k);if(r.method()==='POST')posts.push(k)}
 });
 // Render the real city and life dialog. Ordinary account operations are
 // read-only during the test. Only trial endpoints may receive a POST.
 await page.route('**/*',async route=>{
  const req=route.request(),u=new URL(req.url());
  if(u.origin!==origin)return route.abort();
  if(req.method()==='GET'||kinds.some(k=>api(k)===u.pathname))
   return route.continue();
  return route.abort();
 });
 const inspect=async(k,n)=>{
  const root=page.locator('[data-'+k+'-team]');
  try{
   const [ready,response]=await Promise.all([
    page.waitForResponse(r=>new URL(r.url()).pathname==='/api/world/world63/society',{timeout:65000}),
    page.goto(origin+pageUrl(k),{waitUntil:'domcontentloaded',timeout:60000})]);
   assert.equal(response.status(),200);assert.equal(ready.status(),200);
   await page.locator('body:not([data-world63-map-loading])').waitFor({timeout:35000});
   const [result]=await Promise.all([
    page.waitForResponse(r=>r.url()===origin+api(k)&&r.request().method()==='GET',{timeout:65000}),
    page.locator('#civic').tap({timeout:18000})]);
   assert.equal(result.status(),200);
   const data=(await result.json()).pilot;
   assert.equal(data.ok,true);assert.equal(data.formal,false);assert.equal(data.staffing.assigned,n);
   await root.locator('[data-'+k+'-action="seek-work"]').waitFor({timeout:25000});
   assert.equal(await root.count(),1);assert.equal(await page.locator('[data-'+otherKind(k)+'-team]').count(),0);
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
   console.log(JSON.stringify({k,n,mapReady:true,dialog:true}));
   return data;
  }catch(e){
   console.error(JSON.stringify({k,errors:errors.slice(-5),failed:failed.slice(-10),calls,status:
    await page.locator('body').innerText({timeout:2500}).then(x=>x.slice(0,350)).catch(()=>null)}));
   throw e;
  }
 };
 for(const k of kinds){
  const other=otherKind(k),unchanged=await head(stores[other]),index=calls.length;
  const first=await inspect(k,0);assert.equal(first.next.action,'seek-work');
  const [result]=await Promise.all([
   page.waitForResponse(r=>r.url()===origin+api(k)&&r.request().method()==='POST',{timeout:45000}),
   page.locator('[data-'+k+'-action="seek-work"]').tap({timeout:30000})]);
  const request=result.request().postDataJSON();
  assert.equal(result.status(),200);assert.equal((await result.json()).pilot.ok,true);
  const current=await head(stores[k]);assert.equal(current.revision,start[k].revision+1);
  assert.notEqual(current.checksum,start[k].checksum);assert.deepEqual(await head(stores[other]),unchanged);
  const replay=await ctx.request.post(origin+api(k),{headers:{...headers,Origin:origin},data:request});
  assert.equal(replay.status(),200);assert.equal((await replay.json()).pilot.replayed,true);
  assert.deepEqual(await head(stores[k]),current);
  const resumed=await inspect(k,1);
  assert.notEqual(resumed.next.selection,first.next.selection);assert.ok(calls.slice(index).every(n=>n===k));
  console.log(JSON.stringify({mode,k,assigned:1,restored:true,replayed:true}));
 }
 assert.deepEqual(posts,kinds);assert.deepEqual(errors,[]);assert.deepEqual(await accountSnapshot(db),before);
 await browser.close();browser=null;
 // Swap only *test* database handles to verify the HTTP marker denial.
 const denied=async(bindings,reason)=>{
  await mf.setOptions(opts(bindings));await mf.ready;
  for(const k of kinds){
   const r=await mf.dispatchFetch('http://127.0.0.1'+api(k),{headers:server});
   assert.equal(r.status,404,reason);await r.arrayBuffer();
  }
 };
 await denied({...env,[binding('academic')]:env[binding('health')],[binding('health')]:env[binding('academic')]},'wrong physical store');
 await denied({...env,[field('academic','EPOCH')]:asText('old.academic'),[field('health','EPOCH')]:asText('old.health')},'wrong epoch');
 await denied({...env,[field('academic','ACTIVE')]:asText('off'),[field('health','ACTIVE')]:asText('off')},'off');
 await mf.setOptions(opts(env));await mf.ready;
 for(const k of kinds){
  const r=await mf.dispatchFetch('http://127.0.0.1'+api(k),{headers:server});
  assert.equal(r.status,200);assert.equal((await r.json()).pilot.staffing.assigned,1);
 }
 console.log(JSON.stringify({mode,worker:manifest.modules['worker.mjs'],mobile:[390,844],posts,legacyAccountUntouched:true,
  unauthorizedHidden:true,isolated:true,wrongStoreHidden:true,wrongEpochHidden:true,defaultOff:true}));
}finally{
 await browser?.close();await mf.dispose();
}
