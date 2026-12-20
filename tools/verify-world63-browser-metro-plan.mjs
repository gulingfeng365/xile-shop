import {width,originY} from '../site/city2d-region.js';
import {stops} from '../site/city2d-transit.js';
import {installSilverMetro2Entrance,metro2Stops} from '../site/city2d-corridors.js';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {spawn} from 'node:child_process';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {setTimeout as sleep} from 'node:timers/promises';
import {sandbox,guest} from '../development/society/preview.mjs';
import {initializePausedNationalWorld} from '../development/society/fresh-national-world.mjs';
import {region,simulate} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {compilePhysicalBus,silverRightBus} from '../site/city2d-physical-bus.js';
import {streetStops} from '../site/city2d-geometry.js';

import {newBlankPlayer} from '../development/society/player-shape.mjs';

assert.equal(process.env.CITY_NATIONAL,'1');
const [, ,bundle,chrome]=process.argv;
assert.ok(bundle&&chrome,'Pass the built Worker and local Chromium/headless-shell executable');
const {default:edge}=await import(pathToFileURL(resolve(bundle)).href);
const scene=region(simulate(0));scene.at(...streetStops.home.slice(0,2)).stops=streetStops;expand(scene,0,()=>{});
import {civicFeeder} from '../site/city2d-apricot-civic-geometry.js';
const civic=process.argv.includes('--civic');
const transfer=process.argv.includes('--transfer');
const reverse=process.argv.includes('--reverse'),mixed=transfer||process.argv.includes('--mixed');
installSilverMetro2Entrance(scene,stops.get(metro2Stops[0]),()=>true);
const src=stops.get(metro2Stops[+reverse]),target=civic?'银杏路':transfer&&reverse?'大学路':metro2Stops[+!reverse];
const tile=scene.at(src.i*width,originY(src.j));
const university=transfer&&!reverse?compilePhysicalBus(scene,civic?civicFeeder:silverRightBus).stations.find(s=>s.name===(civic?'杏花北苑':'大学路')):null;
const [sx,sy]=university?[university.footX,university.footY]:tile.stops['metro-'+tile.key];
// Leave time to observe the restored queue before the feeder opens its doors.
const env=sandbox(),raw=1802480205842-(civic?45000*50:0);
let clockPaused=true,clockSamplingAt;
Object.assign(env,{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',
 WORLD_CLOCK:{fetch:()=>Response.json({worldMs:clockPaused?raw:raw+Math.max(0,Date.now()-clockSamplingAt)*50,paused:clockPaused,rate:clockPaused?0:50,revision:clockPaused?1:2})}});
const a=await guest(env.db);
const legacyGate=process.argv.includes('--legacy-gate'),player=newBlankPlayer();
if(legacyGate)player.railHistory=[{id:'test-ride-1',generation:player.generation??0,line:'G102',
 from:'松泽湖站',to:'喜乐西站',departedAt:raw-500000,arrivedAt:raw-10000}];
env.db.prepare("INSERT INTO society_entities VALUES('people',?,0,?)").run(a.id,JSON.stringify(newBlankPlayer()));
assert.equal((await initializePausedNationalWorld(env,{worldMs:raw,revision:1})).ok,true);
if(legacyGate)env.db.prepare("UPDATE society_entities SET body=? WHERE kind='people' AND entity_id=?").run(JSON.stringify(player),a.id);
clockSamplingAt=Date.now();clockPaused=false;
const reload=process.argv.includes('--reload'),trips=[];
let origin;
const server=createServer(async(req,res)=>{
 try{
  const url=new URL(req.url,origin);
  if(req.method!=='GET'&&!(reload&&req.method==='POST'&&url.pathname.startsWith('/api/world/world63/'))){res.writeHead(405);res.end();return}
  // Never resolve a fixture request off-loopback.
  assert.equal(url.origin,origin);
  let body;
  if(req.method==='POST'){
   const chunks=[];for await(const part of req)chunks.push(part);
   body=Buffer.concat(chunks);
   const action=JSON.parse(body);
   if(action.type==='metro2')trips.push([action.op,action.service]);
  }
  const out=await edge.fetch(new Request(url,{headers:req.headers,method:req.method,body}),env);
  if(req.method==='POST'&&!out.ok)console.log(url.pathname,out.status,(await out.clone().json()).error);
  res.writeHead(out.status,Object.fromEntries(out.headers));res.end(Buffer.from(await out.arrayBuffer()))
 }catch(e){console.error(e);res.writeHead(500);res.end()}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));origin='http://127.0.0.1:'+server.address().port;
const dir=await mkdtemp(join(tmpdir(),'xlf-refresh-browser.'));
const child=spawn(chrome,['--no-sandbox','--disable-dev-shm-usage','--disable-background-networking',
 '--disable-gpu','--single-process','--no-proxy-server','--remote-debugging-port=0','--user-data-dir='+dir,'about:blank'],{stdio:['ignore','ignore','pipe']});
let stderr='';
child.stderr.on('data',x=>stderr=(stderr+x).slice(-5000));
const until=async(fn,msg,ms=31000)=>{const stop=Date.now()+ms;while(Date.now()<stop){const v=await fn();if(v)return v;await sleep(75)}throw Error(msg)};
let sock;
try{
 const port=Number(await until(()=>readFile(join(dir,'DevToolsActivePort'),'utf8').then(s=>s.split('\n')[0]).catch(()=>null),'Browser did not start: '+stderr));
 const pages=await fetch('http://127.0.0.1:'+port+'/json/list').then(r=>r.json());
 sock=new WebSocket(pages.find(x=>x.type==='page').webSocketDebuggerUrl);
 await new Promise((r,j)=>{sock.addEventListener('open',r,{once:true});sock.addEventListener('error',j,{once:true})});
 let id=0;const pending=new Map(),exceptions=[];
 sock.addEventListener('message',e=>{
  const o=JSON.parse(e.data);
  if(o.id){const p=pending.get(o.id);pending.delete(o.id);o.error?p.reject(Error(JSON.stringify(o.error))):p.resolve(o.result)}
  if(o.method==='Runtime.exceptionThrown')exceptions.push(o.params.exceptionDetails.exception?.description??o.params.exceptionDetails.text)
 });
 const call=(method,params={})=>new Promise((resolve,reject)=>{
  const n=++id;pending.set(n,{resolve,reject});sock.send(JSON.stringify({id:n,method,params}))
 });
 await call('Emulation.setDeviceMetricsOverride',{width:412,height:915,deviceScaleFactor:1,mobile:true});
 await call('Page.enable');await call('Runtime.enable');await call('Network.enable');
 const evalIn=async expression=>{try{
  const x=await call('Runtime.evaluate',{expression,returnByValue:true});
  if(x.exceptionDetails)throw Error(x.exceptionDetails.exception?.description??x.exceptionDetails.text);
  return x.result.value
 }catch(e){if(/Cannot find context|Inspected target navigated or closed/.test(e.message))return null;throw e}};
 const getMap=()=>evalIn("document.querySelector('#game')?.dataset.x?{x:+game.dataset.x,y:+game.dataset.y,passenger:game.dataset.passenger,clock:document.querySelector('#society output').textContent,guide:document.querySelector('#walkingJourney:not([hidden]) span')?.textContent,notice:document.querySelector('#status')?.textContent,visibleBus:game.dataset.visibleBus,busVehicle:game.dataset.busVehicle}:null");
 const initial=await call('Network.setCookie',{name:'__Host-xile_session',value:a.token,url:origin+'/',secure:true,path:'/'});
 assert.ok(initial.success);
 const signed=await edge.fetch(new Request(origin+'/api/world/world63/society',{headers:{'X-Xile-Map-Mode':'national-63',Cookie:'__Host-xile_session='+a.token}}),env);
 const data=await signed.json();
 assert.match(data.visualReturnScope,/^[a-f0-9]{64}$/);
 const hall=process.argv.includes('--hall');
 const station=stops.get(reverse?'松泽湖站':'喜乐西站');
 const block=scene.at(station.i*width,originY(station.j));
 const pose=legacyGate?{version:2,mode:'national-63',scene:'street',x:420,y:220,at:Date.UTC(2026,11,20,16,57)}:hall?{version:2,mode:'national-63',scene:'indoor',locationId:'metro-'+block.key,floor:1,x:420,y:220}:
  {version:1,mode:'national-63',scene:'street',x:sx,y:sy};
 const seed=await call('Page.addScriptToEvaluateOnNewDocument',{source:'localStorage.setItem('+JSON.stringify('xile.world63.visual-return.v1:'+data.visualReturnScope)+','+JSON.stringify(JSON.stringify(pose))+')'});
 await call('Page.navigate',{url:origin+'/open-world'});

 if(legacyGate){
  await until(async()=> (await getMap())?.clock.includes('50'),'no entry');
  const repair="Array.from(document.querySelectorAll('#orderHud button')).find(b=>b.textContent.includes('修复站厅错位'))";
  console.log('before',await getMap());
  await until(()=>evalIn('!!'+repair),'missing recovery',5500);
  await evalIn(repair+'.click();true');
  const after=await until(async()=>{const p=await getMap();return p?.x>10000&&p},'not moved',3500);
  const [x,y]=block.stops[pose.locationId??'metro-'+block.key];
  assert.ok(Math.hypot(x-after.x,y-after.y)<2);
  console.log('after',after);
  const previous=await evalIn('performance.timeOrigin');
  await call('Page.reload',{ignoreCache:true});
  await until(async()=>{const next=await evalIn('performance.timeOrigin');return next&&next!==previous&&(await getMap())?.clock.includes('50')},'not reloaded');
  assert.equal(await evalIn('!!'+repair),false);
  console.log('PASS one receipt used once');
 }else if(hall){
  await until(async()=> (await getMap())?.clock.includes('50'),'no entry');
  await call('Page.removeScriptToEvaluateOnNewDocument',{identifier:seed.identifier});
  const state=()=>evalIn("({pin:document.querySelector('#pin').textContent,action:document.querySelector('#action').textContent,notice:document.querySelector('#status').textContent})");
  const click=async text=>evalIn("(()=>{const el=[...document.querySelectorAll('button')].find(b=>b.offsetWidth&&b.textContent.trim()==="+JSON.stringify(text)+");if(el)el.click();return !!el})()");
  try{
   await until(async()=> (await state()).action==='选择高铁','lost station',4500);
   assert.ok((await state()).pin.includes(station.name));
   for(const [start,line,gate,finish] of [['选择高铁','K102','02 普铁检票口','选择普通铁路'],['选择普通铁路','G102','01 高铁检票口','选择高铁']]){
    assert.ok(await click(start));
    assert.ok(await click(line+' → '+(reverse?'喜乐西站':'松泽湖站')));
    assert.ok(await click('步行到'+gate));
    await until(async()=> (await state()).action===finish,'gate walk failed',9000);
    console.log(await state());
   }
   assert.ok(await click('出站'));
   await until(async()=> (await state()).action==='回到街道','no street exit',8000);
   assert.ok(await click('回到街道'));
   const current=await until(async()=>{const p=await getMap();return p?.x>10000&&p},'room coordinates leaked');
   const [x,y]=block.stops[pose.locationId];
   assert.ok(Math.hypot(x-current.x,y-current.y)<2);
   console.log('PASS',station.name,current.x,current.y);
  }finally{console.log(await state(),exceptions.slice(0,2))}
 }else{
 const home=await until(async()=>{const p=await getMap();return p?.x===pose.x&&p.y===pose.y&&(p.clock.includes('50 倍')||p.clock.includes('50倍'))&&p},'No valid street pose/admission '+JSON.stringify(exceptions));
 assert.equal(home.passenger,undefined);
 await until(()=>evalIn("!!document.querySelector('#game')?.dataset.x&&!document.querySelector('#world63Loading:not([hidden])')"),"map not ready");
 await evalIn(`(()=>{document.querySelector('#trip').click();return true})()`);
 await until(()=>evalIn("!!document.querySelector('#destinationShortcuts button')"),'nearby not ready');
 if(process.argv.includes('--walk-reload')){
  await call('Page.removeScriptToEvaluateOnNewDocument',{identifier:seed.identifier});
  await evalIn(`(()=>{document.querySelector('#walkTrip').click();
   const q=document.querySelector('#findMapDestination');q.value='喜乐西站';q.dispatchEvent(new Event('input',{bubbles:true}));return true})()`);
  await until(()=>evalIn("document.querySelector('#destinationSearchResults button')?.textContent.includes('喜乐西站')"),'missing station');
  await evalIn("document.querySelector('#destinationSearchResults button').click();true");
  const walking=async()=>{const p=await getMap();return p?.guide?.includes('喜乐西站')&&p};
  const before=await until(async()=>{const p=await walking();return p&&Math.hypot(p.x-sx,p.y-sy)>32&&p},'no movement');
  console.log('before',before);
  const reloadWalk=async()=>{
   const previous=await evalIn('performance.timeOrigin');
   await call('Page.reload',{ignoreCache:true});
   await until(async()=>{const next=await evalIn('performance.timeOrigin');return next&&next!==previous&&(await getMap())?.clock.includes('50')},'not reloaded');
  };
  await reloadWalk();
  const after=await until(walking,'lost walking route',12000);
  assert.ok(Math.hypot(after.x-before.x,after.y-before.y)<100);
  assert.equal(after.passenger,undefined);
  console.log('after',after);
  await until(async()=>{const p=await walking();return p&&Math.hypot(p.x-after.x,p.y-after.y)>32},'not walking again');
  await evalIn("document.querySelector('#bearing').click();true");
  await reloadWalk();
  assert.ok(!await walking());
  console.log('PASS continued on refresh and stayed cancelled');
 }else{
 await evalIn(`(()=>{document.querySelector('#autoPublicTrip').click();if(!${mixed})document.querySelector('#publicModeFilters input[value=公交]').click();
 const q=document.querySelector('#findMapDestination');q.value=${JSON.stringify(target)};q.dispatchEvent(new Event('input',{bubbles:true}));return true})()`);
 const match=await until(()=>evalIn("document.querySelector('#destinationSearchResults button')?.textContent"),'missing metro entrance',16000);
 assert.ok(match.includes(target)&&match.includes(transfer&&reverse?'站牌':'地铁入口'));
 assert.equal(await evalIn("document.querySelector('#findMapDestination').value"),target);
 await evalIn("document.querySelector('#destinationSearchResults button').click();true");
 const plan=await until(()=>evalIn("document.querySelector('#autoTripApproval[open]')?.innerText.match(/确认并开始|改为步行/)"),'no verified destination',civic?60000:10000);
 assert.ok(plan);
 const summary=await evalIn("document.querySelector('#autoTripApproval').innerText");
 console.log(pose,summary);
 if(transfer){
  assert.match(summary,civic?/杏花北苑社区接驳.*喜乐市政厅.*喜乐 2 号线.*银杏路.*A 口/:reverse?/喜乐市政厅.*喜乐 2 号线.*银杏路.*A 口.*银杏路公交.*大学路/:/大学路.*银杏路公交.*银杏路.*喜乐 2 号线.*喜乐市政厅.*A 口/);
 }else assert.ok(summary.includes('步行到 '+src.name)&&summary.includes('喜乐 2 号线')&&summary.includes('在 '+target+' 下车')&&summary.includes('从 A 口走出'));
 assert.equal((await getMap()).passenger,undefined);
 if(reload){
  await evalIn("Array.from(document.querySelectorAll('#autoTripApproval button')).find(b=>b.textContent==='确认并开始').click();true");
  const view=()=>evalIn("({state:document.querySelector('#game')?.dataset.autoTrip,text:document.querySelector('#status')?.textContent,action:document.querySelector('#action')?.textContent})");
  try{
   const busRide=()=>until(async()=>{
    const p=await getMap();
    return p?.passenger==='公交'&&p.busVehicle===(civic?civicFeeder.key:'silver-bus:01')&&p.busVehicle===p.visibleBus;
   },'no visible bus',civic?650000:180000);
   const queueReload=transfer&&!reverse&&process.argv.includes('--queue-reload');
   if(queueReload){
    await until(async()=> (await view())?.state==='wait','no pending bus');
    await call('Page.removeScriptToEvaluateOnNewDocument',{identifier:seed.identifier});
    const previous=await evalIn('performance.timeOrigin');
    console.log('before queue reload',await view());
    await call('Page.reload',{ignoreCache:true});
    await until(async()=>{
     const next=await evalIn('performance.timeOrigin');
     return next&&next!==previous&&(await view())?.state==='wait';
    },'missing restored queue');
    console.log('after queue reload',await view());
    assert.equal((await getMap()).passenger,undefined);
   }
   if(transfer&&!reverse)await busRide();
   if(process.argv.includes('--platform-reload')){
    await until(async()=> (await view())?.state==='metro-platform'&&(await view()).action==='乘地铁','missing platform wait',180000);
    if(!queueReload)await call('Page.removeScriptToEvaluateOnNewDocument',{identifier:seed.identifier});
    const previous=await evalIn('performance.timeOrigin');
    console.log('platform before',await view());
    await call('Page.reload',{ignoreCache:true});
    await until(async()=>{
     const next=await evalIn('performance.timeOrigin');
     return next&&next!==previous&&['metro-platform','metro-boarding','metro-riding'].includes((await view())?.state);
    },'missing restored platform intent',16000);
    console.log('platform after',await view());
   }
   await until(async()=> (await view())?.state==='metro-riding','no ride',civic?400000:transfer?180000:38000);
   console.log('onboard',await view(),trips);
   if(transfer&&!queueReload&&!process.argv.includes('--platform-reload'))await call('Page.removeScriptToEvaluateOnNewDocument',{identifier:seed.identifier});
   await call('Page.reload',{ignoreCache:true});
   if(transfer&&reverse)await busRide();
   await until(async()=> (await view())?.text?.includes('已到目的地：'+target),'missing exit after reload',transfer?120000:20000);
   assert.deepEqual(trips.map(r=>r[0]),['board','arrive']);
   assert.equal(trips[0][1],trips[1][1]);
  }finally{console.log(await view(),trips,exceptions.slice(0,2))}
 }
 console.log('PASS',match);
 }
 }
}finally{
 sock?.close();child.kill('SIGTERM');await sleep(300);child.kill('SIGKILL');
 server.closeAllConnections();await new Promise(r=>server.close(r));env.db.close();await rm(dir,{recursive:true,force:true})
}
