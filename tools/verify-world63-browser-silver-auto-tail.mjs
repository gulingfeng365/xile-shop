import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {spawn} from 'node:child_process';
import {mkdtemp,readFile,rm,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {setTimeout as sleep} from 'node:timers/promises';
import {sandbox,guest} from '../development/society/preview.mjs';
import {initializePausedNationalWorld} from '../development/society/fresh-national-world.mjs';
import {newBlankPlayer} from '../development/society/player-shape.mjs';
import {streetStops} from '../site/city2d-geometry.js';
import {region,simulate,width,originY} from '../site/city2d-region.js';
import {stops as stopDirectory} from '../site/city2d-transit.js';
import {expand} from '../site/city2d-roam.js';
import {compilePhysicalBus,silverRightBus} from '../site/city2d-physical-bus.js';

assert.equal(process.env.CITY_NATIONAL,'1');
const [, ,bundle,chrome,report]=process.argv;
assert.ok(bundle&&chrome,'Pass the built Worker and local Chromium/headless-shell executable');
const {default:edge}=await import(pathToFileURL(resolve(bundle)).href);
const env=sandbox(),raw=1802479753842;
const scene=region(simulate(0));scene.at(...streetStops.home.slice(0,2)).stops={...streetStops};expand(scene,0,()=>{});
const circuit=compilePhysicalBus(scene,silverRightBus);
assert.ok(circuit,'Need the candidate right-door topology, not legacy');
const stops=circuit.stations.map(s=>({name:s.name,x:s.footX,y:s.footY}));
const campus=stopDirectory.get(stops[1].name),tile=scene.at(campus.i*width,originY(campus.j));
const [goalX,goalY,goalName]=tile.stops['plot-ginkgo-003'],goal={x:goalX,y:goalY,name:goalName};
assert.equal(goalName,'桂香里');assert.ok(Math.hypot(goalX-stops[1].x,goalY-stops[1].y)>90);
let anchor=null;
let pause=true;
const phaseOrigin=Number(process.env.SILVER_QA_START_MS??Math.ceil(circuit.cycleMs-5200)), protocol='world63-dual-phase-v1';
Object.assign(env,{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD63_DUAL_PHASE:'cutover-v1',
 WORLD_CLOCK:{fetch:()=>{
  if(pause)return Response.json({worldMs:raw,paused:true,rate:0,revision:1});
  const delta=pause?0:Math.max(0,Date.now()-(anchor??Date.now()));
  return Response.json({worldMs:raw+Math.floor(delta*1.5),motionMs:phaseOrigin+delta,
   protocol,paused:pause,rate:pause?0:1.5,revision:1})
 }}});
const a=await guest(env.db,123);
env.db.prepare("INSERT INTO society_entities VALUES('people',?,0,?)").run(a.id,JSON.stringify(newBlankPlayer()));
assert.equal((await initializePausedNationalWorld(env,{worldMs:raw,revision:1})).ok,true);
let origin;
const api='/api/world/world63/society';
const ownerHeaders={'X-Xile-Map-Mode':'national-63','Content-Type':'application/json',Cookie:'__Host-xile_session='+a.token};
const view=await(await edge.fetch(new Request('http://127.0.0.1'+api,{headers:ownerHeaders}),env)).json();
assert.match(view.visualReturnScope,/^[a-f0-9]{64}$/);
const spot=stops[0];
pause=false;
const observed=[],network=[];
const server=createServer(async(req,res)=>{
 try{
  const url=new URL(req.url,origin);
  const tx=Date.now();let body;
  if(req.method==='POST'){const parts=[];for await(const q of req)parts.push(q);body=Buffer.concat(parts).toString()}
  if(req.method!=='GET'&&req.method!=='POST'){res.writeHead(405);res.end();return}

  // Never resolve a fixture request off-loopback.
  assert.equal(url.origin,origin);
  const h=new Headers(req.headers);
  if(url.pathname===api&&req.method==='GET'&&anchor===null)anchor=Date.now();
  const out=await edge.fetch(new Request(url,{headers:h,method:req.method,body}),env);
  if(url.pathname.startsWith('/api/world/world63/society'))network.push({s:tx,e:Date.now(),path:url.pathname,method:req.method,status:out.status,kind:body?JSON.parse(body).type:null});
  const probes={
   '/world63-assets/city2d.js':[
    'updateSilverBus();updateMetro2();',
    'globalThis.__silverObserveFeet?.({x,y,walking:path.length>0,passenger:!!silverRide,state:autoTrip?.state??null, actualAlight:autoTrip?.actualAlight??null});'],
   '/world63-assets/city2d-traffic.js':[
    'const door=streetBusAccess(a,mode);',
    'if(a.route==="silver-bus:01")globalThis.__silverObserveBus?.({x:a.x,y:a.y,angle:a.angle,at:a.atStop,to:a.nextStop,cycle:a.cycle,door});']
  };
  if(Object.hasOwn(probes,url.pathname)&&out.ok){
   const [hook,probe]=probes[url.pathname],source=await out.text();
   assert.equal(source.split(hook).length,2,'Expected unique actual simulation probe '+url.pathname);
   const h=new Headers(out.headers);h.delete('content-length');h.delete('etag');
   res.writeHead(out.status,Object.fromEntries(h));res.end(source.replace(hook,hook+'\n'+probe));return
  }
  if(url.pathname===api&&req.method==='GET'&&out.ok){
   const clock=(await out.clone().json()).trafficClock;
   assert.equal(clock.protocol,protocol);assert.equal(clock.rate,1.5);
   assert.equal(clock.worldMs,raw+Math.floor((clock.motionMs-phaseOrigin)*1.5));
   observed.push(clock);


  }
  res.writeHead(out.status,Object.fromEntries(out.headers));res.end(Buffer.from(await out.arrayBuffer()))
 }catch(e){console.error(e);res.writeHead(500);res.end()}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));origin='http://127.0.0.1:'+server.address().port;
const dir=await mkdtemp(join(tmpdir(),'xile-silver-right-bus-browser.'));
const child=spawn(chrome,['--no-sandbox','--disable-dev-shm-usage','--disable-background-networking',
 '--disable-gpu','--single-process','--no-proxy-server','--remote-debugging-port=0','--user-data-dir='+dir,'about:blank'],{stdio:['ignore','ignore','pipe']});
let stderr='';
child.stderr.on('data',x=>stderr=(stderr+x).slice(-5000));
const until=async(fn,msg,ms=26000)=>{const stop=Date.now()+ms;while(Date.now()<stop){const v=await fn();if(v)return v;await sleep(75)}throw Error(msg)};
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
 await call('Page.enable');await call('Runtime.enable');await call('Network.enable');
 await call('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});
 await call('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:1});
 const evalIn=async expression=>{try{
  const x=await call('Runtime.evaluate',{expression,returnByValue:true});
  if(x.exceptionDetails)throw Error(x.exceptionDetails.exception?.description??x.exceptionDetails.text);
  return x.result.value
 }catch(e){if(/Cannot find context|Inspected target navigated or closed/.test(e.message))return null;throw e}};
 const getMap=()=>evalIn(`(()=>{const d=document.getElementById('game')?.dataset,h=document.getElementById('silverBusHud');
  return d?.x?{x:+d.x,y:+d.y,location:d.location,near:d.near,route:d.route,state:d.autoTrip??null,vehicle:d.busVehicle??null,passenger:d.passenger??null,
   hud:h&&!h.hidden?h.firstElementChild.textContent:null,notice:document.getElementById('status')?.textContent}:null
 })()`);
 const initial=await call('Network.setCookie',{name:'__Host-xile_session',value:a.token,url:origin+'/',secure:true,path:'/'});
 assert.ok(initial.success);
 const key='xile.world63.visual-return.v1:'+view.visualReturnScope;
 const data={version:1,mode:'national-63',scene:'street',x:spot.x,y:spot.y};
 await call('Page.addScriptToEvaluateOnNewDocument',{source:'localStorage.setItem('+JSON.stringify(key)+','+JSON.stringify(JSON.stringify(data))+')'});
 await call('Page.navigate',{url:origin+'/open-world'});
 const home=await until(async()=>{const p=await getMap();return p&&p.x===data.x&&p.y===data.y&&p},'Pose failed '+JSON.stringify(exceptions));

 await evalIn(`(()=>{globalThis.__qaSilverFeet=[];globalThis.__qaSilverBus=[];
  globalThis.__silverObserveFeet=f=>{f.t=performance.now();const p=__qaSilverFeet.at(-1);if(!p||f.t-p.t>=20)__qaSilverFeet.push(f)};
  globalThis.__silverObserveBus=f=>{f.t=performance.now();__qaSilverBus.push(f);if(__qaSilverBus.length>480)__qaSilverBus.shift()};
  return true})()`);
 const wallet=()=>({
  cash:env.db.prepare('SELECT balance FROM users WHERE id=?').get(a.id).balance,
  deposit:env.db.prepare('SELECT deposit FROM bank_accounts WHERE user_id=?').get(a.id).deposit,
  receipts:env.db.prepare('SELECT count(*) n FROM society_receipts WHERE actor=?').get(a.id).n,
 });
 const before=wallet(),runStarted=Date.now();
 const element=probe=>evalIn(`(()=>{const e=${probe};
  if(!e||e.disabled||e.hidden)return null;e.scrollIntoView({block:'nearest',inline:'nearest'});
  const r=e.getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2;
  return r.width&&r.height&&e.contains(document.elementFromPoint(x,y))?{x,y}:null
 })()`);
 const touch=(type,point)=>call('Input.dispatchTouchEvent',{type,touchPoints:point?[{...point,id:1}]:[]});
 async function tap(probe,ms=5000){
  const p=await until(()=>element(probe),'Untappable '+probe,ms);await touch('touchStart',p);await touch('touchEnd');
 }
 const byId=id=>`document.getElementById(${JSON.stringify(id)})`;
 const byText=(scope,text)=>`[...document.querySelectorAll(${JSON.stringify(scope)})].find(e=>e.textContent.trim()===${JSON.stringify(text)})`;
 const near=(p,s,d=1.5)=>Math.hypot(p.x-s.x,p.y-s.y)<d;
 async function shot(suffix){
  if(!report)return;
  const png=await call('Page.captureScreenshot',{format:'png',captureBeyondViewport:false});
  await writeFile(report+'.'+suffix+'.png',Buffer.from(png.data,'base64'));
 }

 assert.ok(near(home,stops[0]));
 await tap(byId('trip'));
 await tap(byId('findMapDestination'));
 await call('Input.insertText',{text:goal.name});
 await tap("document.querySelector('#destinationSearchResults button[data-destination=\"door:plot-ginkgo-003\"]')",12000);
 const summary=await until(async()=>{
  const t=await evalIn("document.querySelector('#autoTripApproval[open] p')?.textContent");
  return t&&t.includes('银杏')&&t.includes('大学路')&&t.includes('桂香里')&&/不扣费/.test(t)&&t;
 },'Planner did not offer the genuine single bus and post-curb walk',10000).catch(async e=>{console.error(await evalIn(`({travel:!!document.querySelector('#travel[open]'), approval:document.querySelector('#autoTripApproval[open] p')?.textContent, hits:[...document.querySelectorAll('#destinationSearchResults button')].map(b=>[b.dataset.destination,b.textContent]), choices:[...document.querySelectorAll('#destinationModes input')].map(n=>[n.id||n.value,n.checked,n.disabled]),notice:document.querySelector('#status')?.textContent})`));await shot('no-plan');throw e});
 assert.match(summary,/步行到.*桂香里/);
 await tap(byText('#autoTripApproval[open] button','确认并开始'));
 const exact=stop=>JSON.stringify({x:stop.x,y:stop.y,name:stop.name});
 const sampledRide=await until(()=>evalIn(`(()=>{const f=__qaSilverFeet.find(q=>q.passenger);const b=__qaSilverBus.find(q=>q.at===${JSON.stringify(stops[0].name)}&&q.door?.side===1);
  return f&&b?{rider:f,door:b}:null})()`),'No actual rendered door and automatic boarding',66000);
 assert.ok(near({x:sampledRide.door.door.curbX,y:sampledRide.door.door.curbY},stops[0]));
 await shot('ridden');
 const onMotion=await until(()=>evalIn(`__qaSilverFeet.find(q=>q.passenger&&Math.hypot(q.x-${stops[0].x},q.y-${stops[0].y})>150)||null`),
  'The character did not travel aboard the physical bus',20000);
 const atStop=await until(()=>evalIn(`__qaSilverFeet.find(q=>q.state==='resume-connector'&&!q.passenger&&
  q.actualAlight?.name===${JSON.stringify(stops[1].name)})||null`),'No actual recorded alight',28000);
 assert.deepEqual(atStop.actualAlight,JSON.parse(exact(stops[1])));
 assert.ok(near(atStop,stops[1]));assert.ok(!near(atStop,goal,16));
 const advanced=await until(()=>evalIn(`__qaSilverFeet.find(q=>q.state==='last'&&q.walking&&!q.passenger&&
  Math.hypot(q.x-${stops[1].x},q.y-${stops[1].y})>25&&Math.hypot(q.x-${goal.x},q.y-${goal.y})>16)||null`),
  'No genuine intermediate foot positions after alighting',12000);
 const done=await until(async()=>{const p=await getMap();return p?.state==='arrived'&&!p.passenger&&near(p,goal,16.9)&&p},
  'The final legs did not reach the named real entrance',20000);
 assert.ok(!near(done,stops[1],25));
 await shot('after-final-walk');
 assert.deepEqual(wallet(),before,'No real payment or booking in this isolated procedure');
 assert.equal(network.filter(q=>q.method==='POST'&&q.path===api).length,0);
 assert.deepEqual(exceptions,[]);
 const result={viewport:'390x844 touch',summary,from:stops[0],to:stops[1],goal,elapsedMs:Date.now()-runStarted,
  sampledRide,onMotion,atStop,advanced,done,wallet:before,formalTicketOrSeat:false,verifiedClockReads:observed.length,exceptions};
 if(report)await writeFile(report+'.json',JSON.stringify(result,null,2));
 console.log(JSON.stringify(result));
}finally{
 sock?.close();child.kill('SIGTERM');await sleep(300);child.kill('SIGKILL');
 server.closeAllConnections();await new Promise(r=>server.close(r));env.db.close();await rm(dir,{recursive:true,force:true})
}
