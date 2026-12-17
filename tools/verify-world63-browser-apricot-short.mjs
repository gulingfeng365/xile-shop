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
import {streetStops} from '../site/city2d-geometry.js';
import {compilePhysicalBus} from '../site/city2d-physical-bus.js';
import {apricotShortSpecs} from '../site/city2d-apricot-short-bus.js';
import {bindCertifiedBusSchedule} from '../site/city2d-bus-schedule.js';
import {newBlankPlayer} from '../development/society/player-shape.mjs';

assert.equal(process.env.CITY_NATIONAL,'1');
const [, ,bundle,chrome]=process.argv;
assert.ok(bundle&&chrome,'Pass the built Worker and local Chromium/headless-shell executable');
const {default:edge}=await import(pathToFileURL(resolve(bundle)).href);
const scene=region(simulate(0));scene.at(...streetStops.home.slice(0,2)).stops=streetStops;expand(scene,0,()=>{});
const target=apricotShortSpecs.find(q=>q.name==='杏花北苑 2 路');
const service=bindCertifiedBusSchedule(compilePhysicalBus(scene,target)),cycle=service.period;
const destination=service.route.stations[1];
const env=sandbox(),raw=Math.round((Math.ceil(1802480205842/50/cycle)*cycle+service.offset-13_000)*50);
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
 const getMap=()=>evalIn("document.querySelector('#game')?.dataset.x?{x:+game.dataset.x,y:+game.dataset.y,passenger:game.dataset.passenger,clock:document.querySelector('#society output').textContent,guide:document.querySelector('#walkingJourney:not([hidden]) span')?.textContent,notice:document.querySelector('#status')?.textContent,visibleBus:game.dataset.visibleBus,busVehicle:game.dataset.busVehicle,frameReal:performance.now(),busPhase:Number(game.dataset.busPhase)}:null");
 const initial=await call('Network.setCookie',{name:'__Host-xile_session',value:a.token,url:origin+'/',secure:true,path:'/'});
 assert.ok(initial.success);
 const signed=await edge.fetch(new Request(origin+'/api/world/world63/society',{headers:{'X-Xile-Map-Mode':'national-63',Cookie:'__Host-xile_session='+a.token}}),env);
 const data=await signed.json();
 assert.match(data.visualReturnScope,/^[a-f0-9]{64}$/);
 const pose={version:1,mode:'national-63',scene:'street',x:7898820,y:8364449};
 await call('Page.addScriptToEvaluateOnNewDocument',{source:'localStorage.setItem('+JSON.stringify('xile.world63.visual-return.v1:'+data.visualReturnScope)+','+JSON.stringify(JSON.stringify(pose))+')'});
 await call('Page.navigate',{url:origin+'/open-world'});

 const home=await until(async()=>{const p=await getMap();return p?.x===pose.x&&p.y===pose.y&&(p.clock.includes('50 倍')||p.clock.includes('50倍'))&&p},'No valid street pose/admission '+JSON.stringify(exceptions));
 assert.equal(home.passenger,undefined);
 await evalIn(`(()=>{const open=document.getElementById('mobility');open.click();
 const q=document.querySelector('#transport select');q.value='${destination.name}';q.dispatchEvent(new Event('change'));return true})()`);
 const panel=await until(async()=>{
  const t=await evalIn("document.querySelector('#transport section').textContent");
  return /杏花北苑 2 路/.test(t)&&t.includes('回到地图候车')&&t;
 },'Certified short line never offered real service',12000);
 assert.match(panel,/从 杏花北苑 出发/);
 await evalIn("Array.from(document.querySelectorAll('#transport section button')).find(p=>p.textContent==='回到地图候车').click();true");
 const waiting=await evalIn("({passenger:game.dataset.passenger,board:document.querySelector('#silverBusHud button').hidden,caption:document.querySelector('#silverBusHud span').textContent})");
 assert.equal(waiting.passenger,undefined);assert.equal(waiting.board,true);assert.match(waiting.caption,/等候/);
 const ready=await until(async()=>{
  const p=await getMap();const shown=await evalIn("!document.querySelector('#silverBusHud button').hidden");
  return shown&&p
 },'physical bus never pulled up and opened doors',24000);
 await evalIn("document.querySelector('#silverBusHud button').click();true");
 const boarded=await until(async()=>{const p=await getMap();return p?.passenger==='公交'&&p},'boarding the visible bus failed',6000);
 assert.equal(boarded.busVehicle,target.key);
 const rolling=await until(async()=>{const p=await getMap();return p?.busVehicle===boarded.busVehicle&&Math.hypot(p.x-boarded.x,p.y-boarded.y)>900&&p},
  'same vehicle did not follow its lane circuit',25000);
 let prev=rolling,spans=0;
 const end=await until(async()=>{
  const p=await getMap();if(!p)return;
  if(p.passenger){assert.equal(p.busVehicle,boarded.busVehicle);assert.ok(Number.isFinite(p.busPhase)&&Number.isFinite(prev.busPhase));
   // A new signed sample can correct the estimated phase. Each observed pose
   // still has to lie within the physical speed bound at the sampled time.
   const realGap=p.frameReal-prev.frameReal,phaseGap=Math.abs(p.busPhase-prev.busPhase);
   assert.ok(phaseGap<=realGap+1000,JSON.stringify({realGap,phaseGap,prev,p}));
   assert.ok(Math.hypot(p.x-prev.x,p.y-prev.y)<=phaseGap*.181+3,JSON.stringify({prev,p}));prev=p;spans++}
  return !p.passenger&&p.x===destination.footX&&p.y===destination.footY&&p
 },'did not alight at the real 杏花北苑北站 curb',95000);
 assert.ok(spans>10);assert.deepEqual(exceptions,[]);
 const deposit=env.db.prepare('SELECT deposit FROM bank_accounts WHERE user_id=?').get(a.id).deposit;
 assert.equal(deposit,2000);
 assert.equal(env.db.prepare('SELECT count(*) n FROM society_receipts WHERE actor=? AND delta!=0').get(a.id).n,0);
 console.log(JSON.stringify({home,waiting,ready,boarded,rolling,end,spans,deposit,exceptions}));
}finally{
 sock?.close();child.kill('SIGTERM');await sleep(300);child.kill('SIGKILL');
 server.closeAllConnections();await new Promise(r=>server.close(r));env.db.close();await rm(dir,{recursive:true,force:true})
}
