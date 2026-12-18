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

// Isolated phone-shaped Chromium acceptance of the actual /open-world entry.
// CITY_NATIONAL=1 node tools/verify-world63-finder-retain-touch.mjs BUILT_WORKER CHROMIUM
// Use an R136-equivalent isolated build (R135 preview guards + #36 builder if
// rebuilding source). Never pass a live endpoint; the worker is a local file.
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
const writeAttempts=[];
const server=createServer(async(req,res)=>{
 try{
  const url=new URL(req.url,origin);
  if(req.method!=='GET'){writeAttempts.push(url.pathname);res.writeHead(405);res.end();return}
  // Never resolve a fixture request off-loopback.
  assert.equal(url.origin,origin);
  const out=await edge.fetch(new Request(url,{headers:req.headers}),env);
  res.writeHead(out.status,Object.fromEntries(out.headers));res.end(Buffer.from(await out.arrayBuffer()))
 }catch(e){console.error(e);res.writeHead(500);res.end()}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));origin='http://127.0.0.1:'+server.address().port;
const dir=await mkdtemp(join(tmpdir(),'xlf-refresh-browser.'));
const child=spawn(chrome,['--no-sandbox','--disable-dev-shm-usage','--disable-background-networking',
 '--disable-gpu','--no-proxy-server','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1','--remote-debugging-port=0','--user-data-dir='+dir,'about:blank'],{stdio:['ignore','ignore','pipe']});
let stderr='';
child.stderr.on('data',x=>stderr=(stderr+x).slice(-5000));
const until=async(fn,msg,ms=31000)=>{const stop=Date.now()+ms;while(Date.now()<stop){const v=await fn();if(v)return v;await sleep(75)}throw Error(msg)};
let sock;
try{
 const port=Number(await until(()=>readFile(join(dir,'DevToolsActivePort'),'utf8').then(s=>s.split('\n')[0]).catch(()=>null),'Browser did not start: '+stderr));
 const pages=await fetch('http://127.0.0.1:'+port+'/json/list').then(r=>r.json());
 sock=new WebSocket(pages.find(x=>x.type==='page').webSocketDebuggerUrl);
 await new Promise((r,j)=>{sock.addEventListener('open',r,{once:true});sock.addEventListener('error',j,{once:true})});
 let id=0;const pending=new Map(),exceptions=[],blockedExternal=[];
 sock.addEventListener('message',e=>{
  const o=JSON.parse(e.data);
  if(o.id){const p=pending.get(o.id);pending.delete(o.id);o.error?p.reject(Error(JSON.stringify(o.error))):p.resolve(o.result)}
  if(o.method==='Fetch.requestPaused'){
   const {requestId,request}=o.params;
   if(new URL(request.url).origin===origin)void call('Fetch.continueRequest',{requestId});
   else {blockedExternal.push(new URL(request.url).origin);void call('Fetch.failRequest',{requestId,errorReason:'BlockedByClient'})}
  }
  if(o.method==='Runtime.exceptionThrown')exceptions.push(o.params.exceptionDetails.exception?.description??o.params.exceptionDetails.text)
 });
 const call=(method,params={})=>new Promise((resolve,reject)=>{
  const n=++id;pending.set(n,{resolve,reject});sock.send(JSON.stringify({id:n,method,params}))
 });
 await call('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});
 await call('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:1});
 await call('Page.enable');await call('Runtime.enable');await call('Network.enable');
 await call('Fetch.enable',{patterns:[{urlPattern:'*',requestStage:'Request'}]});
 const evalIn=async expression=>{try{
  const x=await call('Runtime.evaluate',{expression,returnByValue:true});
  if(x.exceptionDetails)throw Error(x.exceptionDetails.exception?.description??x.exceptionDetails.text);
  return x.result.value
 }catch(e){if(/Cannot find context|Inspected target navigated or closed/.test(e.message))return null;throw e}};
 const getMap=()=>evalIn("document.querySelector('#game')?.dataset.x?{x:+game.dataset.x,y:+game.dataset.y,carried:!!game.dataset.passenger,guide:document.querySelector('#walkingJourney:not([hidden]) span')?.textContent||'',status:document.querySelector('#status')?.textContent||''}:null");
 const initial=await call('Network.setCookie',{name:'__Host-xile_session',value:a.token,url:origin+'/',secure:true,path:'/'});
 assert.ok(initial.success,'the test-only in-memory guest must be usable on loopback');
 await call('Page.navigate',{url:origin+'/open-world'});
 await until(async()=>{const p=await getMap();return p&&await evalIn("document.querySelector('#trip')?.checkVisibility()&&!document.body.hasAttribute('data-world63-map-loading')")&&p},'Published-map entry did not mount (not a product assertion)');
 const viewport=await evalIn("({width:innerWidth,height:innerHeight,coarse:matchMedia('(pointer:coarse)').matches,touch:navigator.maxTouchPoints})");
 assert.deepEqual(viewport,{width:390,height:844,coarse:true,touch:1});
 await evalIn("window.__finderTouchProof=null;document.addEventListener('click',e=>{const target=e.target.closest('#trip,#findMapDestination,#walkTrip,#autoPublicTrip,#destinationSearchResults button,#autoTripApproval button');if(!target)return;window.__finderTouchProof={trusted:e.isTrusted,id:target.id||target.dataset.destination||target.textContent.trim(),type:e.pointerType}},true)");
 const touches=[];
 const tap=async(selector,choice={})=>{
  const point=await until(()=>evalIn("(()=>{const s="+JSON.stringify(selector)+",c="+JSON.stringify(choice)+";const e=[...document.querySelectorAll(s)].find(e=>e.checkVisibility()&&!e.disabled&&(!c.text||(e.firstChild?.textContent||'').trim()===c.text)&&(!c.destination||e.dataset.destination===c.destination));if(!e)return;e.scrollIntoView({block:'center',inline:'nearest'});const r=e.getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2,t=document.elementFromPoint(x,y);return t&&(t===e||e.contains(t))?{x,y,w:r.width,h:r.height,id:e.id||e.dataset.destination||e.textContent.trim()}:null})()"),'Missing or occluded real touch target '+selector+' '+JSON.stringify(choice),8000);
  await evalIn("window.__finderTouchProof=null");
  await call('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:point.x,y:point.y,id:1}]});
  await call('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  const actual=await until(()=>evalIn('window.__finderTouchProof'),'Real touch did not emit expected click for '+point.id,3000);
  assert.ok(actual.trusted&&actual.type==='touch'&&actual.id===point.id,JSON.stringify({point,actual}));
  touches.push(point);
 };
 const A=process.env.FINDER_A||'银杏中学',B=process.env.FINDER_B||'总统府';
 assert.notEqual(A,B);
 const result='#destinationSearchResults button[data-destination]';
 const search=async name=>{
  await tap('#findMapDestination');
  // CDP inserts text, not synthetic .value changes, hardware taps or Android IME evidence.
  const empty=await evalIn("document.querySelector('#findMapDestination').value.length===0");
  assert.ok(empty,'opening Finder must clear last query in this workflow');
  await call('Input.insertText',{text:name});
  assert.equal(await evalIn("document.querySelector('#findMapDestination').value"),name);
 };
 const oldRoute=p=>p&&!p.carried&&p.guide.includes(A)&&!p.guide.includes(B);
 const distance=(p,q)=>Math.hypot(p.x-q.x,p.y-q.y);
 await tap('#trip');await tap('#walkTrip');await search(A);await tap(result,{text:A});
 const from=await until(async()=>{const p=await getMap();return oldRoute(p)&&p},'Baseline A walk not established by Finder');
 const moving=await until(async()=>{const p=await getMap();return oldRoute(p)&&distance(p,from)>3&&p},'Baseline A walk did not move');
 await tap('#trip');
 assert.equal(await evalIn("document.querySelector('#travel').matches(':modal')"),true);
 assert.ok(oldRoute(await getMap()),'Opening Finder dropped the existing walk');
 await tap('#autoPublicTrip');await search(B);
 assert.equal(await evalIn("document.querySelector('#autoPublicTrip').checked&&document.querySelector('#travel').matches(':modal')"),true);
 await tap(result,{text:B});
 const offer=await until(()=>evalIn("(()=>{const d=document.querySelector('#autoTripApproval');return d?.matches(':modal')&&!d.querySelector('p')?.textContent.includes('正在核对')?{title:d.querySelector('h2')?.textContent,summary:d.querySelector('p')?.textContent,closedFinder:!document.querySelector('#travel').open,actions:[...d.querySelectorAll('button:not([hidden]):not([disabled])')].map(b=>b.textContent)}:null})()"),'Tap on destination did not open a settled real route preview');
 assert.equal(offer.title,'确认出行路线');
 assert.ok(offer.closedFinder&&offer.summary.includes(B)&&offer.actions.includes('确认并开始')&&offer.actions.includes('取消'),JSON.stringify(offer));
 assert.doesNotMatch(offer.summary,/暂未核验|改为步行|未找到|不能到达/);
 assert.ok(oldRoute(await getMap()),'Preview interrupted or replaced the old route optimistically');
 await tap('#autoTripApproval button',{text:'取消'});
 await until(()=>evalIn("!document.querySelector('#autoTripApproval').open&&!document.querySelector('#travel').open"),'Touch cancel did not close the native modal');
 const cancelled=await getMap();assert.ok(oldRoute(cancelled),'Cancelling the preview did not preserve the existing destination');
 const resumed=await until(async()=>{const p=await getMap();return oldRoute(p)&&distance(p,cancelled)>3&&p},'Original route did not physically keep moving after touch cancel');
 assert.deepEqual(exceptions,[]);
 console.log(JSON.stringify({viewport,touches,offer,oldTrip:A,oldStart:[from.x,from.y],oldMoved:[moving.x,moving.y],cancelled:[cancelled.x,cancelled.y],resumed:[resumed.x,resumed.y],nonLoopbackBlocked:blockedExternal.length,mutatingHttpAccepted:0,writeAttempts:[...new Set(writeAttempts)]}));
}finally{
 sock?.close();child.kill('SIGTERM');await sleep(300);child.kill('SIGKILL');
 server.closeAllConnections();await new Promise(r=>server.close(r));env.db.close();await rm(dir,{recursive:true,force:true})
}
