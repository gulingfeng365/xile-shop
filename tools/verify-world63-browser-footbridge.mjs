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
import {region,simulate,width,originY} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {bridgePoint} from '../site/city2d-boulevard.js';
import {avenues} from '../site/city2d-corridors.js';

assert.equal(process.env.CITY_NATIONAL,'1');
const [, ,bundle,chrome]=process.argv;
assert.ok(bundle&&chrome,'Pass the built Worker and local Chromium/headless-shell executable');
const {default:edge}=await import(pathToFileURL(resolve(bundle)).href);
const env=sandbox(),raw=1802479753842;
let pause=true;
Object.assign(env,{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',
 WORLD_CLOCK:{fetch:()=>Response.json({worldMs:raw,paused:pause,rate:pause?0:50,revision:1})}});
const a=await guest(env.db,100000);
env.db.prepare("INSERT INTO society_entities VALUES('people',?,0,?)").run(a.id,JSON.stringify(newBlankPlayer()));
assert.equal((await initializePausedNationalWorld(env,{worldMs:raw,revision:1})).ok,true);
let origin;
const api='/api/world/world63/society';
const ownerHeaders={'X-Xile-Map-Mode':'national-63','Content-Type':'application/json',Cookie:'__Host-xile_session='+a.token};
const view=await(await edge.fetch(new Request('http://127.0.0.1'+api,{headers:ownerHeaders}),env)).json();
assert.match(view.visualReturnScope,/^[a-f0-9]{64}$/);
const world=region(simulate(0));expand(world,0,()=>{});
const line=avenues.find(x=>x.tram),tile=world.at((line.left+1)*width,originY(line.j));
const north=bridgePoint(tile,0),south=bridgePoint(tile,1);
const [tx,ty,targetName]=tile.stops['road-966209930'];
assert.equal(targetName,'杏花人家');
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
const dir=await mkdtemp(join(tmpdir(),'xile-footbridge-browser.'));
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
 await call('Emulation.setDeviceMetricsOverride',{width:428,height:900,deviceScaleFactor:1,mobile:true});
 await call('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:1});
 const evalIn=async expression=>{try{
  const x=await call('Runtime.evaluate',{expression,returnByValue:true});
  if(x.exceptionDetails)throw Error(x.exceptionDetails.exception?.description??x.exceptionDetails.text);
  return x.result.value
 }catch(e){if(/Cannot find context|Inspected target navigated or closed/.test(e.message))return null;throw e}};
 const getMap=()=>evalIn(`document.querySelector('#game')?.dataset.x?{x:+game.dataset.x,y:+game.dataset.y,lift:+game.dataset.height||0,clock:document.querySelector('#society output').textContent,guide:document.querySelector('#walkingJourney:not([hidden]) span')?.textContent}:null`);
 assert.ok((await call('Network.setCookie',{name:'__Host-xile_session',value:a.token,url:origin+'/',secure:true,path:'/'})).success);
 const key='xile.world63.visual-return.v1:'+view.visualReturnScope;
 const data={version:1,mode:'national-63',scene:'street',x:north.x+25,y:north.y};
 await call('Page.addScriptToEvaluateOnNewDocument',{source:'localStorage.setItem('+JSON.stringify(key)+','+JSON.stringify(JSON.stringify(data))+')'});
 await call('Page.navigate',{url:origin+'/open-world'});
 const home=await until(async()=>{const p=await getMap();return p&&p.x===data.x&&p.y===data.y&&p.clock.includes('世界已暂停')&&p},'Paused view failed '+JSON.stringify(exceptions));
 await evalIn("document.querySelector('#trip').click();true");
 await until(()=>evalIn("document.querySelector('#travel').open&&document.querySelector('#findMapDestination')"),'Mobile destination finder did not open');
 await evalIn(`(()=>{const mode=document.querySelector('#walkTrip');mode.click();const input=document.querySelector('#findMapDestination');input.value=${JSON.stringify(targetName)};input.dispatchEvent(new Event('input',{bubbles:true}));return mode.checked})()`).then(x=>assert.equal(x,true));
 const door='door:road-966209930';
 const found=await until(()=>evalIn(`[...document.querySelectorAll('#destinationSearchResults button')].find(x=>x.dataset.destination===${JSON.stringify(door)})?.dataset.destination`),'No exact searched destination');
 await evalIn(`document.querySelector('#destinationSearchResults button[data-destination=' + JSON.stringify(${JSON.stringify(found)}) + ']').click()`);
 const points=[];let last=home,goal;
 const start=Date.now();
 while(Date.now()-start<65000){
  const p=await getMap();if(p){
   assert.ok(Math.hypot(p.x-last.x,p.y-last.y)<130,JSON.stringify({last,p}));
   if(!points.length||p.x!==last.x||p.y!==last.y||p.lift!==last.lift)points.push(p);
   if(Math.hypot(p.x-tx,p.y-ty)<18&&p.guide?.includes('已到目的地')){goal=p;break}
   last=p;
  }
  await sleep(125);
 }
 const elevated=points.filter(p=>p.lift>0);
 const result={viewport:'428×900',from:home,to:[tx,ty],found,maxLift:Math.max(0,...elevated.map(p=>p.lift)),elevatedSamples:elevated.length,
  peak:elevated.find(p=>p.lift===Math.max(0,...elevated.map(q=>q.lift))),landed:points.find(p=>p.y>=south.y&&p.lift===0),end:goal??last,exceptions};
 console.log(JSON.stringify(result));
 assert.ok(elevated.length>=15,'No physically observed ascent/crossing');
 assert.ok(result.landed&&Math.abs(result.landed.x-south.x)<12,'Did not actually alight at the south stairs');
 assert.ok(goal,'No physical continuation to the destination after crossing');
 assert.deepEqual(exceptions,[]);
 console.log('PASS: actual bridge and completed continuing foot trip');

}finally{
 sock?.close();child.kill('SIGTERM');await sleep(300);child.kill('SIGKILL');
 server.closeAllConnections();await new Promise(r=>server.close(r));env.db.close();await rm(dir,{recursive:true,force:true})
}
