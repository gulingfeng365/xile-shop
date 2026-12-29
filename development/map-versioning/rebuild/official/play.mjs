// Run with tools/with-society-preview.mjs. All browser requests are routed to
// the in-memory test owner and local map files. No external network fallback.
import {createRequire} from 'node:module';
import {createHash} from 'node:crypto';
import {readFileSync,mkdirSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {resolve,join} from 'node:path';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
import {fakeLedger} from '../mobility/offline.mjs';
import {database} from './isolated.mjs';
import {world63VisualReturnScope} from '../../../society/world63-visual-return.mjs';
const {chromium}=createRequire(import.meta.url)('playwright');
const {CITY_URL:local,MAP_REVIEW_ROOT,WORKER_ARTIFACT,CHROMIUM_PATH,MAP_SHOTS}=process.env;
assert(/^http:\/\/127\.0\.0\.1:\d+$/.test(local)&&MAP_REVIEW_ROOT&&WORKER_ARTIFACT&&MAP_SHOTS);
const root=resolve(MAP_REVIEW_ROOT),file=k=>readFileSync(join(root,WORKER_ARTIFACT,k));
const bundle=JSON.parse(file('handoff.json')),files=JSON.parse(file('owner-assets.json'));
const {pin,browser:{prefix},prefix:api}=bundle;
const sha=s=>createHash('sha256').update(s).digest('hex');
const releaseDigest=sha('isolated-activation'),priorPrefix=prefix.slice('/world63-assets'.length);
const shell=gunzipSync(Buffer.from(files[priorPrefix+'open-world.html'],'base64')).toString().replaceAll(prefix,'/world63-assets/');
const epoch={request_id:'national-initial-world.formal.v2',world_ms:10000};
const profile=await fetch(local+'/open-world',{redirect:'manual'});
const trial=profile.headers.get('set-cookie')?.split(';')[0];
assert(trial?.startsWith('trial_id='));
const clean=[];
const {db,d1,set}=database({after:f=>clean.push(f)});
const commercial=process.argv.includes('--commerce');
const billing=commercial?fakeLedger(db):d1;
if(commercial)db.exec("INSERT INTO bank_accounts VALUES('one',300,0)");
const directory=process.argv.includes('--directory');
const combat=process.argv.includes('--combat');
const mobility=process.argv.includes('--mobility');
const atlas=process.argv.includes('--atlas');
const population=process.argv.includes('--population');
const recover=process.argv.includes('--recover-walk');
const rail=recover||population||process.argv.includes('--rail')||directory||combat||mobility||atlas;
const desktop=process.argv.includes('--desktop');
const trialDistrict=rail?JSON.parse(file('map/districts/YD-XL-XLC-YX.json')):null;
const plans=population?(await import('./play-population.mjs')).sampleStreet(trialDistrict,pin):null;
const startDoor=plans?.home??trialDistrict?.metro.lines.find(l=>l.stations.length===20).stations[0].plotId;
if(rail)set('one',{birthHome:{door:startDoor},lease:{until:450,door:startDoor,room:'101',home:startDoor+'#101',floor:1}});
else set('one');
const activeUser='one';
const visual=await world63VisualReturnScope(d1,activeUser,{generation:1},epoch);
if(!rail)db.prepare('INSERT INTO society_presence VALUES(?,?,?,?,?,?)').run(activeUser,'shop:1',64,64,0,1);
const time=Date.now();
function sample(){
 const motionMs=72000+Date.now()-time;
 return {motionMs,worldMs:motionMs*50,revision:1,protocol:'world63-dual-phase-v1',rate:50,paused:false};
}
// Only used to construct a Request object passed directly to the handler.
// Playwright itself navigates exclusively to the loopback preview.
const owner='https://xn--fjqs1p.shop';
const base={async fetch(req){
 const u=new URL(req.url),path=u.pathname;
 if(path==='/open-world')return new Response(shell,{headers:{'content-type':'text/html; charset=utf-8',
  'content-security-policy':"default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' blob: data:; connect-src "+owner+"/api/world/"}});
 if(path.startsWith('/api/world/world63/society')&&!u.searchParams.has('feed')){
  const other=path.replace('/api/world/world63/','/api/world/');
  if(!['/api/world/society','/api/world/society/presence'].includes(other))return Response.json({},{status:404});
  const r=await fetch(local+other+u.search,{method:req.method,redirect:'manual',headers:{Cookie:trial,
   Origin:local,'Content-Type':'application/json'},body:req.method==='POST'?await req.arrayBuffer():undefined});
  const data=await r.json();
  if(data.me){
   data.visualReturnScope=visual;
   data.trafficClock=sample();
  }
  return Response.json(data,{status:r.status});
 }
 if(path.startsWith('/world63-assets/')){
  const name=path.slice('/world63-assets/'.length),b=files[priorPrefix+name];
  if(b)return new Response(gunzipSync(Buffer.from(b,'base64')),{headers:{'Content-Type':name.endsWith('.css')?'text/css':'text/javascript'}});
 }
 return Response.json({ok:false},{status:404});
}};
const {attachNational}=await import(pathToFileURL(join(root,'scene.mjs')));
// Freeze the version-specific name index for every cold restart. The build
// folder can receive the next release while this passenger is still riding.
const names=readFileSync(join(root,'places.b64'),'utf8');
assert.equal(JSON.parse(gunzipSync(Buffer.from(names,'base64')))[0],pin.manifestDigest);
const build=()=>attachNational(base,{bundle,bundleDigest:sha(file('handoff.json')),releaseDigest,
 names,prior:[],patched:Object.fromEntries(
 Object.entries(files).map(([k,v])=>['/'+k.slice(priorPrefix.length),v])),
 readRelease:()=>releaseDigest});
const env={SOCIETY:'enabled',WORLD63_DUAL_PHASE:'cutover-v1',XILE_DB:billing,
 WORLD_CLOCK:{fetch:async()=>Response.json(sample())},
 XL_MAP_296_ASSETS:{async fetch(req){
  const p=new URL(req.url).pathname.slice(api.length);
  if(!bundle.resources.some(v=>v.path===p))return new Response(null,{status:404});
  return new Response(file('map/'+p));
 }}};
let app=build();
const browser=await chromium.launch({executablePath:CHROMIUM_PATH,headless:true,
 args:['--enable-unsafe-swiftshader','--disable-dev-shm-usage']});
const ctx=await browser.newContext({viewport:desktop?{width:1440,height:900}:{width:390,height:844},
 isMobile:!desktop,hasTouch:!desktop,serviceWorkers:'block'});
const errors=[],assets=new Set(),counts={};
let outage='unused';
const walkReceipt=[];
await ctx.route('**/*',async route=>{
 const r=route.request(),u=new URL(r.url());
 if(u.origin!==local)return route.abort();
 try{
  const h=new Headers(r.headers());
  h.set('Cookie','__Host-xile_session=isolated-one');
  if(h.get('origin')===local)h.set('Origin',owner);
  const req=new Request(owner+u.pathname+u.search,{method:r.method(),headers:h,
   body:r.method()==='POST'?r.postDataBuffer():undefined});
  if(population&&u.pathname===api+'scene/crowd'){
   const json=plans.respond(r,visual,sample().worldMs);
   counts.crowd=(counts.crowd??0)+1;
   return route.fulfill({json});
  }
  const pose=recover&&u.pathname===api+'scene/pose';
  const move=pose&&r.method()==='POST'?JSON.parse(r.postData()):null;
  if(pose&&outage==='read-missing'&&r.method()==='GET'){
   outage='untouched';walkReceipt.push('lost read');
   return route.fulfill({status:503,json:{ok:false}});
  }
  if(move?.action==='move'&&outage==='drop-before'){
   outage='read-missing';walkReceipt.push('lost write');
   return route.fulfill({status:503,json:{ok:false}});
  }
  const out=await app.fetch(req,env,{});
  if(move?.action==='move'&&outage==='drop-receipt'){
   const v=await out.clone().json();
   if(v.ok){
    outage='read-confirm';walkReceipt.push('lost receipt',v.pose.seq);
    return route.fulfill({status:503,json:{ok:false}});
   }
  }
  if(pose&&r.method()==='GET'&&outage==='read-confirm'){
   const v=await out.clone().json();walkReceipt.push('reconciled',v.pose.seq);
   outage='drop-before';
  }
  if(u.pathname.startsWith(api)||u.pathname==='/open-world')counts[u.pathname.split('/').at(-1)]=out.status;
  if(u.pathname.startsWith(prefix))assets.add(u.pathname);
  if(out.status>=400&&!u.pathname.startsWith('/api/'))errors.push([u.pathname,out.status]);
  const headers=Object.fromEntries(out.headers);
  if(headers['content-security-policy'])headers['content-security-policy']=headers['content-security-policy'].replaceAll(owner,local);
  return route.fulfill({status:out.status,headers,body:Buffer.from(await out.arrayBuffer())});
 }catch(e){
  errors.push([u.pathname,e.message.slice(0,80)]);await route.abort().catch(()=>{});
 }
});
const page=await ctx.newPage();
page.on('pageerror',e=>{
 if(!errors.length)console.log('Page error',e.stack?.slice(0,820));
 errors.push(['page',e.message.slice(0,125)]);
});
mkdirSync(MAP_SHOTS,{recursive:true});
const shot=name=>page.screenshot({path:join(MAP_SHOTS,name+'.png'),timeout:12000});
const click=loc=>desktop?loc.click({timeout:15000}):loc.tap({timeout:15000});
const act=id=>click(page.locator('[data-map-action="'+id+'"]'));
const state=()=>page.locator('#game').evaluate(el=>[el.dataset.mapScene,el.dataset.mapDoor,el.dataset.near,el.dataset.mapRevision,el.dataset.x,el.dataset.y]);
const scene=(name,timeout=65000)=>page.locator('body:not([data-world63-map-loading]) #game[data-map-scene="'+name+'"]').waitFor({state:'visible',timeout});
try{
 await page.goto(local+'/open-world',{waitUntil:'domcontentloaded',timeout:55000});
 if(recover){
  await scene('street');
  const sign=page.locator('#xlStreetSign');
  await click(sign);
  const doors=page.locator('#xlCityGuide [data-place-action="door"]');
  await doors.first().waitFor({state:'visible'});
  const target=doors.filter({hasText:/直线 (?:[3-9]\d|[1-9]\d{2}) 米/}).first();
  outage='drop-receipt';await click(await target.count()?target:doors.last());
  const reconnect=page.locator('#world63LoadingText');
  await reconnect.filter({hasText:'角色位置未同步'}).waitFor({timeout:45000,state:'visible'});
  assert.match(await reconnect.innerText(),/503/);
  assert.deepEqual(walkReceipt,['lost receipt',walkReceipt[1],'reconciled',walkReceipt[1],'lost write','lost read']);
  await shot('reconnect');
  await page.reload({waitUntil:'domcontentloaded',timeout:65000});
  await scene('street');await sign.waitFor({state:'visible'});
  await shot('restored');
  console.log('movement',walkReceipt);
 }else if(population){
  const {playPeople}=await import('./play-population.mjs');
  console.log('projection',JSON.stringify(await playPeople({page,click,shot,scene})));
 }else if(atlas){
  const {playAtlas}=await import('./play-atlas.mjs');
  console.log('atlas',JSON.stringify(await playAtlas({page,click,shot,scene,desktop,trialDistrict})));
 }else if(mobility){
  const {playMobility}=await import('./play-mobility.mjs');
  console.log('mobility',JSON.stringify(await playMobility({page,click,shot,scene,desktop})));
 }else if(combat){
  const {playCombat}=await import('./play-combat.mjs');
  const receipt=await playCombat({page,click,shot,scene,pin,desktop});
  console.log('combat',JSON.stringify(receipt));
 }else if(directory){
  const {playDirectory}=await import('./play-directory.mjs');
  const receipt=await playDirectory({page,click,shot,scene,pin,desktop});
  console.log('directory',JSON.stringify(receipt));
 }else if(rail){
  const {playRail}=await import('./play-rail.mjs');
  const reload=async()=>{app=build();await page.reload({waitUntil:'domcontentloaded',timeout:55000})};
  const receipt=await playRail({page,click,act,shot,scene,reload,pin,trialDistrict,db});
  console.log('rail',JSON.stringify(receipt));
 }else{
 await scene('floor');
 const p=await state();
 assert.equal(p[1],'shop');assert.equal(p[3],pin.revision);
 await shot('floor');
 console.log('indoor',p);
 const cameraAssets=['city2d-rebuild-interior3d.js','three-walk/vendor/three.module.min.js',
  'three-walk/vendor/three.core.min.js'].map(name=>prefix+name);
 assert(!cameraAssets.some(path=>assets.has(path)));
 assert(!Array.from(assets).some(p=>p.includes('three-walk/')));
 await act('camera');
 await page.locator('canvas#xlFloorEye').waitFor({state:'visible',timeout:15000});
 // The full site can fill Chromium's Resource Timing buffer before fullscreen.
 // Wait for the live camera control and check the routed requests directly.
 await page.waitForFunction(()=>document.fullscreenElement&&document.querySelector('#xlFloorEye')?.width>300&&
  document.querySelector('[data-map-action="camera"]')?.textContent==='回到俯视');
 for(const path of cameraAssets)assert(assets.has(path),path);
 assert.deepEqual(await state(),p);
 await shot('camera');
 await act('camera');
 await page.waitForFunction(()=>!document.fullscreenElement&&!document.querySelector('#xlFloorEye'));
 assert.deepEqual(await state(),p);
 await act('exit');await scene('street');
 await page.waitForFunction(()=>document.querySelector('#game')?.dataset.near==='shop');
 const street=await state();
 await shot('street');console.log('street',street);
 app=build();
 await page.reload({waitUntil:'domcontentloaded',timeout:55000});
 await scene('street');
 await page.waitForFunction(()=>document.querySelector('#game')?.dataset.near==='shop');
 assert.deepEqual(await state(),street);
 await shot('resumed');
 await click(page.locator('#quick'));
 await scene('floor');assert.equal((await state())[1],'shop');
 console.log('verified approved scene, fullscreen, exit, cold reload, reentry');
 }
 assert.equal(errors.length,0);
} catch(e){
 const note=await page.locator('#world63LoadingText').textContent({timeout:500}).catch(()=>null);
 if(recover)console.log('interruption test',outage,walkReceipt);
 console.log('halted',note,await state().catch(()=>null));
 await shot('failed').catch(()=>{});
 throw e;
}finally{
 console.log(JSON.stringify({counts,errors:errors.slice(0,12),assets:assets.size}));
 await browser.close();
 for(const f of clean)f();
}
