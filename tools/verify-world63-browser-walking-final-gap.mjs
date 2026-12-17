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
const child=spawn(chrome,['--no-sandbox','--disable-dev-shm-usage','--disable-background-networking',
 '--headless=new','--disable-gpu','--single-process','--no-proxy-server','--remote-debugging-port=0','--user-data-dir='+dir,'about:blank'],{stdio:['ignore','ignore','pipe']});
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


 const h={'X-Xile-Map-Mode':'national-63',Cookie:'__Host-xile_session='+a.token};
 const current=await(await edge.fetch(new Request(origin+'/api/world/world63/society',{headers:h}),env)).json();
 assert.match(current.visualReturnScope,/^[a-f0-9]{64}$/);
 const key='xile.world63.visual-return.v1:'+current.visualReturnScope;
 // Known clear public freight apron from nav-pace fixture (server-generated
 // scope required), not a forged move; then actual map/UI chooses the goal.

 const attempts=[];
 let accepted=null;
 for(const pose of [{version:1,mode:'national-63',scene:'street',x:7895301,y:8349728},
                    {version:1,mode:'national-63',scene:'street',x:7843740,y:8347240}]){
  const source='localStorage.setItem('+JSON.stringify(key)+','+JSON.stringify(JSON.stringify(pose))+')';
  const startup=await call('Page.addScriptToEvaluateOnNewDocument',{source});
  await call('Page.navigate',{url:origin+'/open-world'});
  await until(async()=>{const p=await getMap();return p?.x===pose.x&&p?.y===pose.y},'Verified pose not restored');
  await call('Page.removeScriptToEvaluateOnNewDocument',{identifier:startup.identifier});
  for(const [dx,dy] of [[-20,0],[0,20],[0,-20],[20,0],[-14,-14],[14,14],[-14,14],[14,-14]]){
   if(await evalIn("!document.querySelector('#travel').open"))await tap('#trip');
   await tap('#walkTrip');await tap('#findMapGround');
   const xy=await evalIn(`(()=>{
    const canvas=document.querySelector('#game'),r=canvas.getBoundingClientRect();
    const scale=Math.max(Math.min(2.15,Math.max(r.width/840,r.height/560,.93)),r.width/1280,r.height/960);
    const x=r.x+r.width/2+${dx}*scale,y=r.y+r.height/2+${dy}*scale*.62;
    return {x,y,hit:document.elementFromPoint(x,y)?.id}
   })()`);
   if(xy.hit!=='game'){attempts.push({pose,dx,dy,hit:xy.hit});continue}
   await call('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:xy.x,y:xy.y,id:2}]});
   await call('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
   await sleep(125);
   const target=await evalIn("document.querySelector('#travel[open] #civicDestinationChoice strong')?.textContent??null");
   attempts.push({pose,dx,dy,target});
   if(!target||!/目的地：地面标记/.test(target)||target.includes('附近'))continue;
   accepted={pose,dx,dy,target};break
  }
  if(accepted)break
 }
 assert.ok(accepted,'No unobstructed native surface marker: '+JSON.stringify(attempts));
 const {pose,dx,dy,target}=accepted;
 await tap('#walkTrip');
 assert.equal(await evalIn("document.querySelector('#civicDestinationChoice button')?.dataset.civicDestination"),'map-ground');
 await tap('#civicDestinationChoice button');
 const result=await until(async()=>{const p=await getMap();return p?.notice?.includes('已到目的地')&&p},'Final walk did not physically complete at '+JSON.stringify(accepted),7500);
 const advanced=[result.x-pose.x,result.y-pose.y],walked=Math.hypot(...advanced);
 const initialDist=Math.hypot(dx,dy),remaining=Math.hypot(dx-advanced[0],dy-advanced[1]);
 assert.ok(initialDist>16&&initialDist<24);
 assert.ok(walked>=2&&walked<=initialDist&&remaining<17&&dx*advanced[0]+dy*advanced[1]>0,JSON.stringify({accepted,result,remaining,walked}));
 assert.deepEqual(exceptions,[]);
 console.log(JSON.stringify({attempts,accepted,target,initialDist,walked,remaining,result}))
}finally{
 sock?.close();child.kill('SIGTERM');await sleep(300);child.kill('SIGKILL');
 server.closeAllConnections();await new Promise(r=>server.close(r));env.db.close();await rm(dir,{recursive:true,force:true})
}
