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
import {apricotShortSpecs} from '../site/city2d-apricot-short-bus.js';
import {compilePhysicalBus} from '../site/city2d-physical-bus.js';
import {bindCertifiedBusSchedule} from '../site/city2d-bus-schedule.js';
import {region,simulate} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {newBlankPlayer} from '../development/society/player-shape.mjs';

assert.equal(process.env.CITY_NATIONAL,'1');
const [, ,bundle,chrome]=process.argv;
assert.ok(bundle&&chrome,'Pass the built Worker and local Chromium/headless-shell executable');
const {default:edge}=await import(pathToFileURL(resolve(bundle)).href);
const map=region(simulate(0));expand(map,0,()=>{});
const west=apricotShortSpecs.find(s=>s.name.endsWith(' 4 路')),east=apricotShortSpecs.find(s=>s.name.endsWith(' 5 路'));
const westClock=bindCertifiedBusSchedule(compilePhysicalBus(map,west));
const eastClock=bindCertifiedBusSchedule(compilePhysicalBus(map,east));
const firstStop=westClock.route.stations[1],lastStop=eastClock.route.stations[1];
const westDwell=westClock.dwell+westClock.route.legs[0].travel+(westClock.layoverAt===1?westClock.extra:0);
const env=sandbox(),raw=Math.round((Math.ceil(1802480205842/50/westClock.period)*westClock.period+westClock.offset+westDwell-17000)*50);
const now=()=>raw+(Date.now()-clockSamplingAt)*50;
let clockPaused=true,clockSamplingAt;
Object.assign(env,{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',
 WORLD_CLOCK:{fetch:()=>Response.json({worldMs:clockPaused?raw:now(),paused:clockPaused,rate:clockPaused?0:50,revision:clockPaused?1:2})}});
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
 const data=await signed.json();assert.match(data.visualReturnScope,/^[a-f0-9]{64}$/);
 const pose={version:1,mode:'national-63',scene:'street',x:firstStop.footX,y:firstStop.footY};
 await call('Page.addScriptToEvaluateOnNewDocument',{source:'localStorage.setItem('+JSON.stringify('xile.world63.visual-return.v1:'+data.visualReturnScope)+','+JSON.stringify(JSON.stringify(pose))+')'});
 await call('Page.navigate',{url:origin+'/open-world'});
 const home=await until(async()=>{const p=await getMap();return p?.x===pose.x&&p.y===pose.y&&p.clock.includes('50')&&p},'No real west-side bus stop '+JSON.stringify(exceptions));
 await evalIn("document.querySelector('#trip').click();document.querySelector('#findTransitServices').click();true");
 const match="(()=>{const b=Array.from(document.querySelectorAll('#transport section button'),p=>p.textContent);return b.some(t=>t.includes('杏花北苑西站 → 杏花北苑 · 看候车点'))&&b.some(t=>t.includes('杏花北苑 → 杏花北苑东站 · 看候车点'))})()";
 try{await until(()=>evalIn(match),'Both physical services did not finish certification',28000)}
 catch(e){console.error(await evalIn("document.querySelector('#transport section').textContent.slice(0,2200)"));throw e}
 await evalIn(`(()=>{document.querySelector('#transport').close();document.querySelector('#trip').click();
  const search=document.querySelector('#findMapDestination');search.value='杏花北苑东站';search.dispatchEvent(new Event('input'));
  const destination=Array.from(document.querySelectorAll('#destinationSearchResults button')).find(b=>b.textContent.includes('杏花北苑东站站牌'));
  if(!destination)return false;destination.click();return true})()`);
 const plan=await evalIn("document.querySelector('#autoTripApproval p').textContent");
 if(!plan)console.error(JSON.stringify({plan,dom:await evalIn("({status:document.querySelector('#status').textContent,results:document.querySelector('#destinationSearchResults').textContent,state:game.dataset.autoTrip})"),home}));
 assert.match(plan,/杏花北苑西站.*杏花北苑 4 路.*杏花北苑东站.*杏花北苑 5 路|杏花北苑西站.*杏花北苑 4 路.*杏花北苑 5 路.*杏花北苑东站/);
 await evalIn("document.querySelector('#autoTripApproval button').click();true");
 const state=()=>evalIn("game.dataset.autoTrip");
 const waitVehicle=async (fn,message,timeout=26000)=>{
  try{return await until(fn,message,timeout)}
  catch(e){console.error(JSON.stringify({stage:message,point:await getMap(),state:await state(),status:await evalIn("document.querySelector('#silverBusHud span')?.textContent"),now:now()/50,exceptions}));throw e}
 };
 await until(async()=>await state()==='wait','No first bus wait state');

 const westRide=await waitVehicle(async()=>{const p=await getMap();return p?.passenger==='公交'&&p},'No actual first automatic boarding',40000);
 await until(async()=>{const p=await getMap();return p?.busVehicle===westRide.busVehicle&&Math.hypot(p.x-westRide.x,p.y-westRide.y)>80},'First vehicle did not move',20000);
 console.log(JSON.stringify({first:westRide.busVehicle,worldPhase:now()/50}));

 await waitVehicle(async()=>{const p=await getMap();return !p?.busVehicle&&await state()==='wait'&&p},'No automatic wait at actual transfer hub',66000);

 const eastRide=await waitVehicle(async()=>{const p=await getMap();return p?.busVehicle&&p.busVehicle!==westRide.busVehicle&&p},'No actual second automatic boarding',60000);
 await until(async()=>{const p=await getMap();return p?.busVehicle===eastRide.busVehicle&&Math.hypot(p.x-eastRide.x,p.y-eastRide.y)>80},'Second vehicle did not move',20000);
 console.log(JSON.stringify({second:eastRide.busVehicle,worldPhase:now()/50}));

 const done=await until(async()=>{const p=await getMap();return !p?.busVehicle&&await state()==='arrived'&&p},'No confirmed destination arrival',64000);
 assert.ok(Math.hypot(done.x-lastStop.footX,done.y-lastStop.footY)<17);
 assert.equal(env.db.prepare('SELECT deposit FROM bank_accounts WHERE user_id=?').get(a.id).deposit,2000);
 assert.deepEqual(exceptions,[]);
 console.log(JSON.stringify({home,plan,westRide,eastRide,done,usedFixtureClockSeek:false,exceptions}));
}finally{
 sock?.close();child.kill('SIGTERM');await sleep(300);child.kill('SIGKILL');
 server.closeAllConnections();await new Promise(r=>server.close(r));env.db.close();await rm(dir,{recursive:true,force:true})
}
