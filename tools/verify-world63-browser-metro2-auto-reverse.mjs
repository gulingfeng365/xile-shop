import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {spawn} from 'node:child_process';
import {mkdtemp,readFile,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {setTimeout as sleep} from 'node:timers/promises';
import {sandbox,guest} from '../development/society/preview.mjs';
import {initializePausedNationalWorld} from '../development/society/fresh-national-world.mjs';
import {region,simulate,width,originY} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {walkingConnectionDistance} from '../site/city2d-traffic-clock.js';
import {installSilverMetro2Entrance} from '../site/city2d-corridors.js';
import {streetStops,blocker} from '../site/city2d-geometry.js';
import {stops} from '../site/city2d-transit.js';
import {newBlankPlayer} from '../development/society/player-shape.mjs';

assert.equal(process.env.CITY_NATIONAL,'1');
const [, ,bundle,chrome]=process.argv;
assert.ok(bundle&&chrome,'Pass the built Worker and local Chromium/headless-shell executable');
const {default:edge}=await import(pathToFileURL(resolve(bundle)).href);
const scene=region(simulate(0));expand(scene,0,()=>{});
const hall=stops.get('喜乐市政厅'),tile=scene.at(hall.i*width,originY(hall.j)),entrance='metro-'+tile.key;
const verified=(x,y)=>!blocker('street',x,y,scene,true);
const [u,v]=installSilverMetro2Entrance(scene,stops.get('银杏路'),verified);
const originFrom=[[-48,0],[48,0],[0,48],[0,-48]].map(([x,y])=>({x:u+x,y:v+y}))
 .find(from=>walkingConnectionDistance(from,{x:u,y:v},{width:scene.w,walkable:verified})!==null);
assert.ok(originFrom);
const [shopX,shopY]=tile.stops['district-0-1'];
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
  assert.equal(url.origin,origin);
  let body;
  if(req.method==='POST'){
   if(!url.pathname.startsWith('/api/world/')){res.writeHead(405);res.end();return}
   const chunks=[];for await(const part of req)chunks.push(part);body=Buffer.concat(chunks)
  }else if(req.method!=='GET'){res.writeHead(405);res.end();return}
  const out=await edge.fetch(new Request(url,{method:req.method,body,headers:req.headers}),env);
  res.writeHead(out.status,Object.fromEntries(out.headers));res.end(Buffer.from(await out.arrayBuffer()))
 }catch(e){console.error(e);res.writeHead(500);res.end()}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));origin='http://127.0.0.1:'+server.address().port;
const dir=await mkdtemp(join(tmpdir(),'xlf-refresh-browser.'));
const child=spawn(chrome,['--headless=new','--no-sandbox','--disable-dev-shm-usage','--disable-background-networking',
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
 const getMap=()=>evalIn("document.querySelector('#game')?.dataset.x?{x:+game.dataset.x,y:+game.dataset.y,passenger:game.dataset.passenger,clock:document.querySelector('#society output').textContent,guide:document.querySelector('#walkingJourney:not([hidden]) span')?.textContent,notice:document.querySelector('#status')?.textContent,visibleBus:game.dataset.visibleBus,busVehicle:game.dataset.busVehicle,frameReal:performance.now(),busPhase:Number(game.dataset.busPhase),state:game.dataset.autoTrip,location:game.dataset.location,near:game.dataset.near}:null");
 const initial=await call('Network.setCookie',{name:'__Host-xile_session',value:a.token,url:origin+'/',secure:true,path:'/'});
 assert.ok(initial.success);
 const signed=await edge.fetch(new Request(origin+'/api/world/world63/society',{headers:{'X-Xile-Map-Mode':'national-63',Cookie:'__Host-xile_session='+a.token}}),env);
 const data=await signed.json();
 assert.match(data.visualReturnScope,/^[a-f0-9]{64}$/);
 const pose={version:1,mode:'national-63',scene:'street',x:originFrom.x,y:originFrom.y};
 await call('Page.addScriptToEvaluateOnNewDocument',{source:'localStorage.setItem('+JSON.stringify('xile.world63.visual-return.v1:'+data.visualReturnScope)+','+JSON.stringify(JSON.stringify(pose))+')'});
 await call('Page.navigate',{url:origin+'/open-world'});

 const home=await until(async()=>{const p=await getMap();return p?.x===pose.x&&p.y===pose.y&&p.clock.replace(/\s/g,'').includes('50倍')&&p},'No actual City Hall entrance: '+JSON.stringify(exceptions));
 const queued=await evalIn(`(()=>{
  document.querySelector('#trip').click();
  const filter=document.querySelector('#publicModeFilters input[value="公交"]');if(filter?.checked)filter.click();
  const rail=document.querySelector('#publicModeFilters input[value="地铁"]');if(!rail?.checked)rail?.click();
  const search=document.querySelector('#findMapDestination');search.value='喜乐城警察局';search.dispatchEvent(new Event('input'));
  const target=document.querySelector('#destinationSearchResults [data-destination="door:district-0-1"]');
  if(!target)return {error:'no shop',results:document.querySelector('#destinationSearchResults').textContent};
  target.click();return {plan:document.querySelector('#autoTripApproval p').textContent};
 })()`);
 assert.match(queued.plan??JSON.stringify(queued),/喜乐 2 号线.*步行到 喜乐城警察局/);
 await evalIn("document.querySelector('#autoTripApproval button').click();true");
 const steps=[];
 const state=async(predicate,reason,ms)=>{
  try{return await until(async()=>{const p=await getMap();if(p&&steps.at(-1)?.state!==p.state)steps.push(p);
   return p&&predicate(p)&&p},reason,ms)}
  catch(e){console.error(JSON.stringify({reason,steps,last:await getMap(),exceptions,receipt:receipt()}));throw e}
 };
 const receipt=()=>env.db.prepare("SELECT json_extract(body,'$.metro2Journey') journey,json_extract(body,'$.metro2History') history FROM society_entities WHERE kind='people' AND entity_id=?").get(a.id);
 await state(p=>p.state==='metro-approach'&&p.location==='street','no physical approach',10000);
 const entered=await state(p=>p.state==='metro-platform'&&p.location==='metro-0'&&p.y>250,'no physical station entrance',12000);
 const platform=await state(p=>p.state==='metro-platform'&&p.location==='metro-0'&&p.near==='service','no physical platform walk',12000);
 const boarded=await state(p=>p.passenger==='地铁'&&p.state==='metro-riding','no signed board',23000);
 const journey=JSON.parse(receipt().journey);assert.equal(journey.from,'银杏路');assert.equal(journey.to,'喜乐市政厅');
 const arrived=await state(p=>p.state==='metro-exit'&&p.location===entrance&&!p.passenger,'no proved alighting',14000);
 const history=JSON.parse(receipt().history);assert.equal(history.id,journey.id);assert.equal(history.to,journey.to);
 const exited=await state(p=>p.state==='last'&&p.location==='street'&&!p.passenger,'did not walk out A door',12000);
 assert.ok(Math.hypot(exited.x-shopX,exited.y-shopY)>20);
 const finish=await state(p=>p.state==='arrived'&&p.location==='street'&&Math.hypot(p.x-shopX,p.y-shopY)<17,'did not physically finish last walk',14000);
 assert.deepEqual(exceptions,[]);assert.equal(env.db.prepare('SELECT deposit FROM bank_accounts WHERE user_id=?').get(a.id).deposit,2000);
 console.log(JSON.stringify({home,queued,entered,platform,boarded,arrived,exited,finish,journey,history,steps,exceptions}));
}finally{
 sock?.close();child.kill('SIGTERM');await sleep(300);child.kill('SIGKILL');
 server.closeAllConnections();await new Promise(r=>server.close(r));env.db.close();await rm(dir,{recursive:true,force:true})
}
