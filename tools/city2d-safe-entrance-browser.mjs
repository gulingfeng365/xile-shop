// Local-only synthetic walk, transfer preview and station reload. All
// browser URLs are intercepted. No service, official user or token required.
// Set TEST_OWNER_HTTP=1 to also check the in-memory Worker's headers and CSP.
// Set TEST_CONTINUOUS_CLOCK=1 to advance both clocks through each reload.
import assert from 'node:assert/strict';
import {readFileSync,mkdirSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {gunzipSync} from 'node:zlib';
import {resolve,join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {chromium} from 'playwright';
import {sandbox,guest} from '../development/society/preview.mjs';
import {shiftMs} from '../site/city2d-jobs.js';
import {advance,create} from '../development/society/model.mjs';
import {newBlankPlayer} from '../development/society/player-shape.mjs';
import {writeState} from '../development/society/storage.mjs';
import {region,simulate} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {streetStops,blocker} from '../site/city2d-geometry.js';
import {pedestrianRoadPlace,onRoad} from '../site/city2d-streets.js';

const [file,sha,out,...cases]=process.argv.slice(2),source=readFileSync(file,'utf8');
assert.equal(process.env.CITY_NATIONAL,'1');
assert.equal(createHash('sha256').update(source).digest('hex'),sha);
const {default:owner}=await import(pathToFileURL(resolve(file)));
const assets=new Map([...source.matchAll(/"(\/[\w.-]+\.(?:js|mjs|css|html))":\s*"([A-Za-z0-9+/=]+)"/g)]
 .map(([,k,v])=>[k,gunzipSync(Buffer.from(v,'base64'))]));
const http=process.env.TEST_OWNER_HTTP==='1',continuous=process.env.TEST_CONTINUOUS_CLOCK==='1';
if(!http)assert.ok(assets.has('/open-world.html'),'missing /open-world.html in packed assets');
const map=region(simulate(0));
map.at(...streetStops.home.slice(0,2)).stops={...streetStops};
expand(map,0,()=>{});
const street=(x,y)=>!blocker('street',x,y,map,true)&&!pedestrianRoadPlace(map.at(x,y),x,y)&&!onRoad(map.at(x,y),x,y);
const palace=map.at(7890300,8343720).stops['road-965543380'],west=map.at(7893290,8346600).stops['metro-241469164'];
assert.equal(palace[2],'总统府');
assert.equal(west[2],'喜乐西站');
const origin='https://entrance.invalid',api='/api/world/world63/society';
mkdirSync(out,{recursive:true,mode:0o700});
const browser=await chromium.launch({executablePath:process.env.CHROMIUM||'/usr/bin/chromium',args:['--no-sandbox']});
async function run(kind){
 const book=kind==='book-first',first=kind.endsWith('-first'),firm=kind==='firm-first',recover=kind==='hall-recover'||kind==='hall-recover-first';
 const [x,y]=kind==='metro'?streetStops.home:(book||firm)?[7893670,8352920]:kind.startsWith('retail')?[7842116,8347788]:kind.startsWith('hall')?west:kind==='walk'?[palace[0]-144,palace[1]]:[7843370,8347130];
 const env=sandbox(),a=await guest(env.db,100),{XILE_DB}=env;
 const s=create(first?0:3600000);
 if(first)advance(s,shiftMs);
 s.people[a.id]=first?newBlankPlayer():{...newBlankPlayer(),cid:'isolated-entrance',generation:1};
 XILE_DB.batch([XILE_DB.prepare("INSERT INTO society_receipts VALUES('','national-initial-world.formal.v1','initial-national-world',0,1,?)").bind(0),...writeState(XILE_DB,s,1)]);
 const started=performance.now();
 const clock={worldMs:s.now,rate:1.5,paused:false,revision:3,offsetMinutes:480,protocol:'world63-dual-phase-v1',motionMs:kind==='metro'?60000:0};
 Object.assign(env,{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD63_DUAL_PHASE:'cutover-v1',WORLD_CLOCK:{fetch:()=>{
  if(!continuous)return Response.json(clock);
  const elapsed=Math.floor(performance.now()-started);
  return Response.json({...clock,worldMs:clock.worldMs+Math.floor(elapsed*clock.rate),motionMs:clock.motionMs+elapsed})
 }}});
 const request=(url,body,headers={})=>owner.fetch(new Request(url,{headers:{origin,'content-type':'application/json',
  'x-xile-map-mode':'national-63',...headers,cookie:'__Host-xile_session='+a.token},...(body?{method:'POST',body}:{})}),env);
 const response=await request(origin+api);
 assert.equal(response.status,200);
 const initial=await response.json(),scope=initial.visualReturnScope;
 if(first){
  assert.equal('cid' in initial.me,false);
  assert.equal('generation' in initial.me,false);
  assert.equal(initial.life.generation,1);
 }
 if(book||firm)map.syncFronts(initial.firms);
 assert.ok(street(x,y));
 assert.match(scope,/^[a-f0-9]{64}$/);
 const key='xile.world63.visual-return.v1:'+scope;
 const mobile=kind!=='transfer',viewport=mobile?{width:390,height:844}:{width:1280,height:800};
 const page=await browser.newPage({viewport,hasTouch:mobile,isMobile:mobile,serviceWorkers:'block'});
 const errors=[],posted=[],loaded=[];
 if(http)page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,116))});
 const shot=tag=>page.screenshot({path:join(out,kind+'-'+tag+'.png')});
 const click=locator=>mobile?locator.tap():locator.click();
 page.setDefaultTimeout(18000);
 page.on('pageerror',e=>errors.push(e.message.slice(0,120)));
 await page.route('**/*',async route=>{
  const req=route.request(),u=new URL(req.url());
  if(u.origin!==origin){errors.push('external');return route.abort()}
  const path=u.pathname==='/open-world'?'/open-world.html':u.pathname.replace('/world63-assets','');
  const versioned=['/city2d.js','/city2d-traffic-clock.js','/city2d-destination-search.js'].includes(path)&&
   (u.search.includes('entry44-')||u.searchParams.get('v')==='w63owner2-bridge-walk');
  if(req.method()==='POST'&&u.pathname===api)posted.push(req.postDataJSON()?.type);
  if(http){
   const r=await request(req.url(),req.postData(),req.headers());
   if(!r.ok)errors.push(u.pathname+' '+r.status);
   if(u.pathname==='/open-world'&&!r.headers.get('content-security-policy'))errors.push('Missing CSP');
   if(versioned&&r.ok)loaded.push(path);
   const body=Buffer.from(await r.arrayBuffer());
   if(!page.isClosed())await route.fulfill({status:r.status,body,headers:Object.fromEntries(r.headers)});
   return
  }
  if(assets.has(path)){
   if(versioned)loaded.push(path);
   return route.fulfill({body:assets.get(path),contentType:path.endsWith('html')?'text/html;charset=utf-8':
    path.endsWith('css')?'text/css':'application/javascript;charset=utf-8'});
  }
  if(u.pathname.startsWith(api)){
   const r=await request(req.url(),req.postData(),req.headers());
   if(!page.isClosed())return route.fulfill({status:r.status,body:await r.text(),contentType:'application/json'});
   return;
  }
  return route.fulfill({status:404,body:'{}'});
 });
 await page.addInitScript(({key,x,y,recover})=>{
  if(recover&&window.top!==window)return;
  if(recover&&sessionStorage.getItem('dropHallView')==='once'){
   sessionStorage.removeItem('dropHallView');
   localStorage.removeItem(key);
   window.hallCheckpointMissing=localStorage.getItem(key)===null;
   return;
  }
  if(recover){
   if(sessionStorage.getItem('hallPrimed'))return;
   sessionStorage.setItem('hallPrimed','1');
  }
  const saved=JSON.parse(localStorage.getItem(key));
  const held=JSON.parse(sessionStorage.getItem('xile.world63.metro-approach.v1'));
  if(held)window.testHeldApproach={site:held.site,x:held.px,y:held.py,
   matched:saved?.x===held.px&&saved?.y===held.py&&saved?.at===held.at&&key.endsWith(held.scope),
   hasBoardingData:['service','seat','ticket','paid','vehicle','path'].some(field=>field in held||field in held.legs[0])};
  if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify({mode:'national-63',version:2,scene:'street',x,y,at:Date.now()}));
 },{key,x,y,recover});
 const ready=()=>page.locator('body:not([data-world63-map-loading]) #guide:enabled').waitFor({state:'attached',timeout:35000});
 const pose=()=>page.evaluate(k=>JSON.parse(localStorage.getItem(k)),key);
 const result={kind,viewport,posted,...(first?{generation:1,cidAbsent:true}:{})};
 try{
  await page.goto(origin+'/open-world',{waitUntil:'commit'});
  await ready();
  assert.equal(new Set(loaded).size,3);
  if(kind==='metro'){
   const verifiedGate='metro-0';
   await click(page.locator('#trip'));
   const check=page.locator('#publicModeFilters input[value="地铁"]');
   assert.ok(await check.isChecked());
   await page.locator('#publicModeFilters input[value="公交"]').uncheck();
   await page.getByRole('searchbox',{name:'搜索目的地'}).fill('喜乐市政厅地铁站');
   const choice=page.locator('#destinationSearchResults [data-destination="station:地铁:喜乐市政厅"]');
   await click(choice);
   const approval=page.locator('#autoTripApproval');
   const start=approval.getByRole('button',{name:'确认并开始'});
   await start.waitFor({timeout:35000});
   result.plan=await approval.locator('p').textContent();
   assert.match(result.plan,/银杏路.*站台.*地铁|银杏路.*站台.*2 号线/);
   await shot('plan');await click(start);
   const checkpoints=[];
   const reload=async outdoors=>{
    await page.waitForFunction(({key,outdoors})=>{
     const p=JSON.parse(localStorage.getItem(key));
     return outdoors?p?.scene==='auto'&&p.x>7843265&&p.x<7843560:
      p?.scene==='indoor'&&p.locationId==='metro-0'&&p.floor===1&&p.y<445&&p.y>310;
    },{key,outdoors},{timeout:30000});
    await page.reload({waitUntil:'commit'});await ready();
    const held=await page.evaluate(()=>window.testHeldApproach);
    assert.equal(held?.site,outdoors?'street':verifiedGate);
    assert.ok(held.matched);
    assert.equal(held.hasBoardingData,false);
    assert.equal(await page.evaluate(()=>sessionStorage.getItem('xile.world63.metro-approach.v1')),null);
    checkpoints.push(held);
    await shot(outdoors?'street-reload':'platform-reload');
   };
   await reload(true);
   await reload(false);
   // rememberPose throttles persistence to 250 ms. Both the visible
   // platform and the independently saved first floor must have settled.
   await page.waitForFunction(key=>{
    const p=document.querySelector('#game').dataset,saved=JSON.parse(localStorage.getItem(key));
    return p.location==='metro-0'&&Math.hypot(+p.x-420,+p.y-220)<29&&p.route!=='walking'&&
     saved?.scene==='indoor'&&saved.locationId===p.location&&saved.floor===1&&
     Math.hypot(+p.x-saved.x,+p.y-saved.y)<1&&saved.x===420&&saved.y===220;
   },key,{timeout:28000});
   const p=await pose();
   assert.equal(p.locationId,verifiedGate);assert.equal(p.floor,1);
   assert.ok(Math.hypot(p.x-420,p.y-220)<29);
   result.checkpoints=checkpoints;result.destination=[p.x,p.y];
   await shot('at-closed-gate');
  }else if(book||firm||kind.startsWith('retail')){
   const id=book?'road-966543191':firm?'front-0-0':'road-966043045',name=book?'杏花书屋':firm?'陈安面包房':'麦香面包房',failed=kind==='retail-baseline',snapshots=[];
   const action=page.locator('#action:enabled');
   if(book){
    assert.equal(await action.textContent(),'进入陈安面包房');
    await click(page.locator('#trip'));
    const input=page.getByRole('searchbox',{name:'搜索目的地'});
    await input.fill(name);
    const choice=page.locator('#destinationSearchResults [data-destination="door:'+id+'"]');
    await choice.waitFor();
    assert.match(await choice.textContent(),/杏花书屋/);
    await click(choice);
    const approval=page.locator('#autoTripApproval');
    const start=approval.getByRole('button',{name:'确认并开始'});
    await start.waitFor({timeout:45000});
    result.plan=await approval.locator('p').textContent();
    assert.match(result.plan,/杏花书屋/);
    assert.match(result.plan,/步行/);
    await click(start);
    await page.waitForFunction(({id,key})=>{
     const root=document.querySelector('#game').dataset;
     return root.near===id&&root.route!=='walking'&&JSON.parse(localStorage.getItem(key))?.scene==='street'&&!document.querySelector('#action').disabled;
    },{id,key},{timeout:65000});
    const step=await pose();
    const tile=map.at(step.x,step.y),door=tile.stops[id];
    assert.equal(door?.[2],name);
    assert.ok(Math.hypot(door[0]-step.x,door[1]-step.y)<29);
    assert.equal(await action.textContent(),'进入'+name);
    result.step=[step.x,step.y];
    assert.equal(pedestrianRoadPlace(tile,step.x,step.y),null);
    assert.equal(onRoad(tile,step.x,step.y),false);
    assert.ok(street(step.x,step.y));
    await shot('arrival');
   }
   const [entryX,entryY]=result.step??[x,y];
   assert.equal(map.at(entryX,entryY).stops[id][2],name);
   const waitForPose=async floor=>{
    await page.waitForFunction(({key,id,floor})=>{
     const game=document.querySelector('#game').dataset,saved=JSON.parse(localStorage.getItem(key));
     return game.location===(floor?id:'street')&&(!floor||+game.floor===floor)&&
      saved?.scene===(floor?'indoor':'street')&&(!floor||saved.floor===floor&&saved.locationId===id)&&
      Math.hypot(game.x-saved.x,game.y-saved.y)<1;
    },{key,id,floor});
    return pose();
   };
   const walkTo=async k=>{
    await click(page.locator('#places [data-place="'+k+'"]'));
    await page.waitForFunction(k=>document.querySelector('#game').dataset.near===k&&!document.querySelector('#action').disabled,k);
   };
   const outside=async()=>{
    const p=await waitForPose(0);
    assert.ok(Math.hypot(p.x-entryX,p.y-entryY)<1);
    if(book)assert.ok(street(p.x,p.y));
    assert.equal(await action.textContent(),'进入'+name);
    return {scene:p.scene,x:p.x,y:p.y};
   };
   await outside();await click(action);await waitForPose(1);
   await walkTo('stairs');
   assert.equal(await action.textContent(),'上楼');
   await click(action);await waitForPose(2);
   if(!book)await walkTo('service');
   await page.waitForTimeout(book?25000:10000);
   const held=await waitForPose(2);
   if(book)assert.ok(Math.hypot(held.x-420,held.y-490)<1);
   else assert.ok(Math.hypot(held.x-420,held.y-250)<8);
   assert.ok(Math.hypot(held.streetX-entryX,held.streetY-entryY)<1);
   await shot('upstairs');
   for(let n=0;n<(failed?1:2);n++){
    await page.reload({waitUntil:'commit'});await ready();
    if(failed)snapshots.push(await outside());
    else{
     const p=await waitForPose(2);
     assert.ok(Math.hypot(p.x-held.x,p.y-held.y)<1);
     assert.ok(Math.hypot(p.streetX-entryX,p.streetY-entryY)<1);
     assert.equal(await page.locator('#pin').textContent(),name+' · 2F');
     snapshots.push({scene:p.scene,locationId:p.locationId,floor:p.floor,x:p.x,y:p.y});
    }
    await shot('reload-'+(n+1));
   }
   if(!failed){
    await walkTo('exit');assert.equal(await action.textContent(),'回到1楼');
    await click(action);await waitForPose(1);
    await walkTo('exit');assert.equal(await action.textContent(),'走出'+name);
    await click(action);await outside();await shot('exit');
   }
   Object.assign(result,{id,held:[held.x,held.y],snapshots,exit:!failed});
  }else if(kind==='hall-gate'||kind==='hall-gate-first'||recover){
   const hall='metro-241469164',room=hall+':1',action=page.locator('#action:enabled');
   const waitAt=async (location,u,v)=>{
    await page.waitForFunction(({key,location,u,v})=>{
     const game=document.querySelector('#game').dataset,saved=JSON.parse(localStorage.getItem(key));
     return game.location===location&&game.route!=='walking'&&
      (location==='street'?saved?.scene==='street':saved?.scene==='indoor'&&saved.locationId===location&&
       saved.floor===1&&game.near==='service')&&Math.hypot(+game.x-u,+game.y-v)<2&&Math.hypot(saved.x-u,saved.y-v)<2;
    },{key,location,u,v});
    return pose()
   };
   let lastHeartbeat=0;
   const presenceAt=async (location,u,v)=>{
    for(let n=0;n<50;n++){
     const row=env.db.prepare('SELECT room,x,y,seen,vehicle FROM society_presence WHERE actor=?').get(a.id);
     if(row?.room===location&&row.vehicle===0&&row.seen>lastHeartbeat&&Math.hypot(row.x-u,row.y-v)<8){
      lastHeartbeat=row.seen;return
     }
     await page.waitForTimeout(100)
    }
    assert.fail('No confirmed synthetic presence at '+location);
   };
   const signedRead=async inside=>{
    const response=await request(origin+api);
    assert.equal(response.status,200);
    const view=await response.json();
    assert.equal(view.visualReturnScope,scope);assert.equal(view.account.deposit,100);
    assert.equal(view.me.railJourney,undefined);assert.equal(view.me.metro2Journey,undefined);
    if(recover)assert.deepEqual(view.ordinaryIndoorReturn,inside?{room,x:420,y:220}:undefined);
   };
   await click(action.filter({hasText:/进入铁路候车厅/}));
   await page.waitForFunction(hall=>document.querySelector('#game').dataset.location===hall,hall);
   await click(page.locator('#places [data-place="service"]'));
   const gate=await waitAt(hall,420,220);
   assert.match(await page.locator('#pin').textContent(),/喜乐西站/);
   assert.equal(await action.textContent(),'选择高铁');
   await presenceAt(room,gate.x,gate.y);
   await shot('gate');
   for(let i=0;i<2;i++){
    if(recover){
     await signedRead(true);
     await page.evaluate(()=>sessionStorage.setItem('dropHallView','once'));
    }
    await page.reload({waitUntil:'commit'});await ready();
    if(recover)assert.equal(await page.evaluate(()=>window.hallCheckpointMissing),true);
    const held=await waitAt(hall,gate.x,gate.y);
    await presenceAt(room,held.x,held.y);
    assert.equal(held.floor,1);
    assert.ok(Math.hypot(held.streetX-x,held.streetY-y)<2);
    assert.match(await page.locator('#pin').textContent(),/喜乐西站/);
    assert.equal(await action.textContent(),'选择高铁');
    await signedRead(true)
   }
   await shot('gate-reload');
   await click(page.locator('#places [data-place="exit"]'));
   await page.waitForFunction(()=>document.querySelector('#game').dataset.near==='exit'&&!document.querySelector('#action').disabled);
   assert.equal(await action.textContent(),'回到街道');
   await click(action);
   const outside=await waitAt('street',x,y);
   await presenceAt('street',outside.x,outside.y);
   await page.reload({waitUntil:'commit'});await ready();
   await waitAt('street',outside.x,outside.y);await presenceAt('street',outside.x,outside.y);await signedRead();
   await shot('street-reload');
   Object.assign(result,{hall,gate:[gate.x,gate.y],street:[outside.x,outside.y],reloaded:3,...(recover?{withoutHallCache:2}:{})});
  }else if(kind==='hall'){
   await click(page.locator('#action:enabled').filter({hasText:/进入铁路候车厅/}));
   await page.waitForFunction(k=>JSON.parse(localStorage.getItem(k))?.locationId==='metro-241469164',key);
   const before=await pose();
   assert.equal(before.floor,1);
   for(let n=0;n<2;n++){
    await page.reload({waitUntil:'commit'});await ready();
    const after=await pose();
    assert.equal(after.locationId,before.locationId);
    assert.equal(after.floor,before.floor);
    assert.ok(Math.hypot(after.x-before.x,after.y-before.y)<2);
    await page.waitForFunction(({x,y})=>{
     const p=document.querySelector('#game').dataset;
     return Math.abs(+p.x-x)<1&&Math.abs(+p.y-y)<1;
    },{x:before.x,y:before.y});
    assert.equal(after.scene,'indoor');
    assert.ok(Math.hypot(after.streetX-x,after.streetY-y)<29);
   }
   result.reloaded=2;
   await shot('reload');
  }else{
   await click(page.locator('#trip'));
   const input=page.getByRole('searchbox',{name:'搜索目的地'});
   await input.fill('总统府');
   const choice=page.locator('#destinationSearchResults [data-destination="door:road-965543380"]');
   await choice.waitFor();
   assert.match(await choice.textContent(),/总统府/);
   await shot('finder');
   await click(choice);
   const approval=page.locator('#autoTripApproval');
   await approval.waitFor();
   const start=approval.getByRole('button',{name:'确认并开始'});
   await start.waitFor({timeout:45000});
   result.plan=await approval.locator('p').textContent();
   assert.match(result.plan,/总统府/);
   await shot('plan');
   if(kind==='walk'){
    assert.match(result.plan,/步行/);
    await click(start);
    await page.waitForFunction(({px,py,k})=>{
     const p=document.querySelector('#game').dataset;
     return Math.hypot(Number(p.x)-px,Number(p.y)-py)<29&&document.querySelector('#action').textContent.includes('总统府')&&JSON.parse(localStorage.getItem(k))?.scene==='street';
    },{px:palace[0],py:palace[1],k:key});
    const end=await pose();
    assert.equal(end.scene,'street');
    assert.ok(Math.hypot(end.x-palace[0],end.y-palace[1])<29);
    assert.ok(street(end.x,end.y));
    result.walked=Math.round(Math.hypot(end.x-x,end.y-y));
    assert.ok(result.walked>110);
    result.action=await page.locator('#action').textContent();
    assert.match(result.action,/总统府/);
    await shot('arrival');
   }else assert.match(result.plan,/总统府·西里东行.*等实车停稳开门，乘 1 路.*总统府·中心东行.*下车.*步行到 总统府（已核对步行路径.*本次这些班线不扣费/);
  }
  assert.deepEqual(errors,[]);
  assert.deepEqual(posted,[]);
  assert.equal(env.db.prepare('SELECT deposit FROM bank_accounts WHERE user_id=?').get(a.id).deposit,100);
  console.log(JSON.stringify({...result,deposit:100}));
 }catch(e){
  await shot('failure');
  const p=await pose();
  console.error({kind,errors,posted,loaded,game:await page.evaluate(()=>{const g=document.querySelector('#game')?.dataset;return g&&[g.near,g.location,g.x,g.y,g.route,g.floor]}),scene:p?.scene,x:p?.x,y:p?.y,id:p?.locationId,
   status:await page.locator('#status').allTextContents(),action:await page.locator('#action').allTextContents(),prompt:await page.locator('#autoTripApproval p').allTextContents(),
   markers:await page.locator('#destinationSearchResults [data-destination]').evaluateAll(rows=>rows.slice(0,3).map(d=>d.dataset.destination))});
  throw e;
 }finally{await page.close();env.db.close()}
}
try{for(const kind of cases.length?cases:['walk','transfer','hall'])await run(kind)}finally{await browser.close()}
