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
import {newBlankPlayer} from '../development/society/player-shape.mjs';

assert.equal(process.env.CITY_NATIONAL,'1');
const [, ,bundle,chrome]=process.argv;
assert.ok(bundle&&chrome,'Pass the built Worker and local Chromium/headless-shell executable');
const {default:edge}=await import(pathToFileURL(resolve(bundle)).href);
const env=sandbox(),raw=1802480205842;
let clockPaused=true,clockSamplingAt;
Object.assign(env,{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',
 WORLD_CLOCK:{fetch:()=>Response.json({worldMs:clockPaused?raw:raw+Math.max(0,Date.now()-clockSamplingAt)*50,paused:clockPaused,rate:clockPaused?0:50,revision:clockPaused?1:2})}});
const a=await guest(env.db);
env.db.prepare("INSERT INTO society_entities VALUES('people',?,0,?)").run(a.id,JSON.stringify(newBlankPlayer()));
assert.equal((await initializePausedNationalWorld(env,{worldMs:raw,revision:1})).ok,true);
clockSamplingAt=Date.now();clockPaused=false;
let origin;
const server=createServer(async(req,res)=>{
 try{
  const url=new URL(req.url,origin);
  if(req.method!=='GET'){res.writeHead(405);res.end();return}
  // Never resolve a fixture request off-loopback.
  assert.equal(url.origin,origin);
  const out=await edge.fetch(new Request(url,{headers:req.headers}),env);
  res.writeHead(out.status,Object.fromEntries(out.headers));res.end(Buffer.from(await out.arrayBuffer()))
 }catch(e){console.error(e);res.writeHead(500);res.end()}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));origin='http://127.0.0.1:'+server.address().port;
const dir=await mkdtemp(join(tmpdir(),'xlf-refresh-browser.'));
const child=spawn(chrome,['--headless','--no-sandbox','--disable-dev-shm-usage','--disable-background-networking',
 '--no-proxy-server','--remote-debugging-port=0','--user-data-dir='+dir,'about:blank'],{stdio:['ignore','ignore','pipe']});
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
 await call('Page.navigate',{url:origin+'/open-world'});
 const home=await until(async()=>{const p=await getMap();return p&&(p.clock.includes('50 倍')||p.clock.includes('50倍'))&&p},'Running view failed '+JSON.stringify(exceptions));
 assert.equal(home.passenger,undefined);
 const tap=async selector=>{
  const point=await evalIn(`(()=>{const e=document.querySelector(${JSON.stringify(selector)});if(!e)return; e.scrollIntoView({block:'center'});const r=e.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}})()`);
  assert.ok(point,selector);const touch={...point,id:1};
  await call('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[touch]});
  await call('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
 };
 await call('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:1});
 assert.equal(await evalIn("document.querySelectorAll('#far,#mobility').length"),0);
 assert.equal(await evalIn("document.getElementById('places').hidden"),true);
 await tap('#trip');
 assert.equal(await evalIn("document.querySelector('#travel').open"),true);
 const shortcuts=await evalIn(`({
   saved:document.querySelector('#destinationSaved [data-shortcut="plot-ginkgo-124"]')?.dataset.destination,
   savedDistance:document.querySelector('#destinationSaved [data-shortcut="plot-ginkgo-124"] small')?.textContent,
   nearby:[...document.querySelectorAll('#destinationShortcuts button[data-destination]')].map(b=>({
    target:b.dataset.destination,distance:b.querySelector('small')?.textContent
   })),
   movedOutOfNearby:!document.querySelector('#destinationShortcuts [data-shortcut="plot-ginkgo-124"]'),
   generic:!!document.querySelector('#destinationShortcuts [data-shortcut="bus"],#destinationShortcuts [data-destination="door:bus"]'),
   stations:[...document.querySelectorAll('#destinationShortcuts [data-bus-side]')].map(b=>({
    name:b.dataset.busSide,target:b.dataset.destination,distance:b.querySelector('small')?.textContent
   }))
  })`);
 const positiveDistance=/^直线 (?:不足 1 米|[1-9]\d* 米|[1-9]\d*\.\d+ 公里)$/;
 assert.equal(shortcuts.saved,'door:plot-ginkgo-124');
 assert.match(shortcuts.savedDistance,positiveDistance);
 assert.ok(shortcuts.nearby.length,'expected genuine nearby locations with measured distances');
 assert.ok(shortcuts.nearby.some(({target})=>target.startsWith('door:')));
 for(const {distance} of shortcuts.nearby)assert.ok(distance==='直线 当前位置'||positiveDistance.test(distance),distance);

 assert.equal(shortcuts.movedOutOfNearby,true);
 assert.equal(shortcuts.generic,false);
 for(const {name,target,distance} of shortcuts.stations){
  assert.ok(name);
  assert.equal(target,'bus:'+name);
  assert.match(distance,/^直线 [1-9]\d* 米$/);
 }
 const modeState=()=>evalIn(`(()=>{
   const all=document.querySelector('#toggleAllTransitModes');
   const items=[...document.querySelectorAll('#publicModeFilters input[value]')];
   return {pressed:all.getAttribute('aria-pressed'),available:items.filter(c=>!c.disabled).map(c=>c.value).sort(),
    checked:items.filter(c=>!c.disabled&&c.checked).map(c=>c.value).sort(),
    disabledChecked:items.filter(c=>c.disabled&&c.checked).length,
    hasManualRail:items.some(c=>['高铁','普通铁路','普通火车'].includes(c.value))}
 })()`);
 const initialModes=await modeState();
 assert.deepEqual(initialModes.available,['公交','地铁'].sort());
 assert.deepEqual(initialModes,{...initialModes,pressed:'true',checked:initialModes.available,disabledChecked:0,hasManualRail:false});
 await tap('#toggleAllTransitModes');
 assert.deepEqual(await modeState(),{...initialModes,pressed:'false',checked:[]});
 await tap('#toggleAllTransitModes');assert.deepEqual(await modeState(),initialModes);
 await call('Input.dispatchKeyEvent',{type:'keyDown',key:'Escape',code:'Escape',windowsVirtualKeyCode:27});
 await call('Input.dispatchKeyEvent',{type:'keyUp',key:'Escape',code:'Escape',windowsVirtualKeyCode:27});
 assert.equal(await until(()=>evalIn("!document.querySelector('#travel').open"),'Escape did not return to map'),true);
 const backed=await getMap();assert.deepEqual([backed.x,backed.y],[home.x,home.y]);
 await tap('#trip');
 await tap('#findMapDestination');
 await call('Input.insertText',{text:'总统府'});
 assert.equal(await evalIn("document.querySelector('#findMapDestination').value"),'总统府');
 const result=await evalIn("document.querySelector('#destinationSearchResults button')?.dataset.destination");
 assert.equal(result,'door:road-965543380');
 const stage=()=>evalIn(`({finder:document.getElementById('travel').open,
   transport:document.getElementById('transport').open,query:document.getElementById('findMapDestination').value,
   destination:document.querySelector('#destinationSearchResults button')?.dataset.destination,
   mode:document.querySelector('#destinationModes input[type="radio"][name="destinationMode"]:checked')?.id,
   filtersHidden:document.getElementById('publicModeFilters').hidden})`);
 assert.equal(await evalIn("document.getElementById('findTransitServices')===null"),true);
 const publicStage={finder:true,transport:false,query:'总统府',destination:result,mode:'autoPublicTrip',filtersHidden:false};
 assert.deepEqual(await stage(),publicStage);
 await tap('#walkTrip');
 assert.deepEqual(await stage(),{...publicStage,mode:'walkTrip',filtersHidden:true});
 await tap('#autoPublicTrip');assert.deepEqual(await stage(),publicStage);
 assert.deepEqual(await modeState(),initialModes);
 const beforePreview=await getMap();
 assert.deepEqual([beforePreview.x,beforePreview.y,beforePreview.passenger],[home.x,home.y,undefined]);
 await tap('#destinationSearchResults button');
 // The temporary pending caption also mentions the destination. A
 // preview is complete only once a real option can actually be selected.
 await until(()=>evalIn(`(()=>{const panel=document.querySelector('#autoTripApproval');
  return panel?.open&&!panel.querySelector('p').textContent.startsWith('正在')&&
   [...panel.querySelectorAll('button')].some(b=>!b.disabled&&!b.hidden&&b.getClientRects().length&&['确认并开始','改为步行'].includes(b.textContent))
 })()`),'No actionable route after planning');
 const available=await evalIn("({closed:!document.querySelector('#travel').open,confirm:document.querySelector('#autoTripApproval').open,text:document.querySelector('#autoTripApproval p').textContent,fallback:[...document.querySelectorAll('#autoTripApproval button')].some(b=>!b.hidden&&b.textContent==='改为步行')})");
 assert.ok(available.closed&&available.confirm,JSON.stringify({available,exceptions}));
 assert.match(available.text,/总统府|部分路线/);
 assert.doesNotMatch(available.text,/正在规划|正在核对/);
 const afterPreview=await getMap();
 assert.deepEqual([afterPreview.x,afterPreview.y,afterPreview.passenger],[home.x,home.y,undefined]);
 const saved=process.env.NAV_SCREENSHOT;
 if(saved){
  const content=await call('Page.captureScreenshot',{format:'png',captureBeyondViewport:false});
  await (await import('node:fs/promises')).writeFile(saved,Buffer.from(content.data,'base64'))
 }
 if(available.fallback){
  await evalIn("[...document.querySelectorAll('#autoTripApproval button')].find(b=>b.textContent==='改为步行').id='proofWalkFallback'");
  await tap('#proofWalkFallback')
 }else{
  await call('Input.dispatchKeyEvent',{type:'keyDown',key:'Escape',code:'Escape',windowsVirtualKeyCode:27});
  await call('Input.dispatchKeyEvent',{type:'keyUp',key:'Escape',code:'Escape',windowsVirtualKeyCode:27});
  await until(()=>evalIn("!document.querySelector('#autoTripApproval').open"),'Route preview did not close');
  await tap('#trip');await tap('#walkTrip');await tap('#findMapDestination');
  await call('Input.insertText',{text:'总统府'});await tap('#destinationSearchResults button');
 }
 const moved=await until(async()=>{const p=await getMap();return p?.guide?.includes('总统府')&&Math.hypot(p.x-home.x,p.y-home.y)>9&&p},'Fallback did not start physically walking',8000);
 assert.ok(Math.hypot(moved.x-home.x,moved.y-home.y)<130);
 assert.equal(moved.passenger,undefined);assert.deepEqual(exceptions,[]);
 console.log(JSON.stringify({shortcuts,available,from:[home.x,home.y],moved:[moved.x,moved.y],guide:moved.guide,exceptions}));
}finally{
 sock?.close();
 if(child.exitCode===null&&child.signalCode===null){
  const exit=new Promise(resolve=>child.once('exit',resolve));
  child.kill('SIGTERM');
  await Promise.race([exit,sleep(1200)]);
  if(child.exitCode===null&&child.signalCode===null){child.kill('SIGKILL');await exit}
 }
 server.closeAllConnections();await new Promise(r=>server.close(r));env.db.close();await rm(dir,{recursive:true,force:true})
}
