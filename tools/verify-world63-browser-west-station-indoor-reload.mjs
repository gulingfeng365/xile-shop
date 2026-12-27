// Isolated fixture: walk into 喜乐西站 1F, reach the gate, reload, stay indoors.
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
import {terminals} from '../site/city2d-hubs.js';
import {metro2Gate} from '../site/city2d-corridors.js';
import {blocker} from '../site/city2d-geometry.js';
import {transitCabinLocation} from '../site/city2d-rail-resume.js';

assert.equal(process.env.CITY_NATIONAL,'1');
const [,,bundle,chrome]=process.argv;
assert.ok(bundle&&chrome,'Pass the built Worker and local Chrome executable');
const {default:edge}=await import(pathToFileURL(resolve(bundle)).href);
const env=sandbox(),raw=1802479753842;
let pause=true,clockSamplingAt=Date.now();
env.WORLD_CLOCK={fetch:()=>{
 const delta=pause?0:Date.now()-clockSamplingAt;
 return Response.json({worldMs:raw+Math.floor(delta*1.5),paused:pause,rate:pause?0:1.5,revision:1,
  protocol:'world63-dual-phase-v1',motionMs:33000000000+delta});
}};
Object.assign(env,{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD63_DUAL_PHASE:'cutover-v1'});
const rider=await guest(env.db,640);
env.db.prepare("INSERT INTO society_entities VALUES('people',?,0,?)").run(rider.id,JSON.stringify(newBlankPlayer()));
assert.equal((await initializePausedNationalWorld(env,{worldMs:raw,revision:1})).ok,true);
pause=false;clockSamplingAt=Date.now();

const world=region(simulate(0));expand(world,0,()=>{});
const west=terminals.find(t=>t.name==='喜乐西站');
const tile=world.at(west.i*width,originY(west.j));
const entrance=tile.stops['metro-'+tile.key];
const outdoor={x:entrance[0],y:entrance[1]+40};
assert.equal(!blocker('street',outdoor.x,outdoor.y,world,true),true);
const hallRoom='metro-'+tile.key+':1';
const cabinRoom=transitCabinLocation('高铁','G102','喜乐西站','松泽湖站')+':1';

const api='/api/world/world63/society';
let origin;
const server=createServer(async(req,res)=>{
 try{
  const url=new URL(req.url,origin);
  assert.equal(url.origin,origin);
  const chunks=[];
  if(req.method!=='GET'&&req.method!=='HEAD')for await(const chunk of req)chunks.push(chunk);
  const out=await edge.fetch(new Request(url,{method:req.method,headers:req.headers,
   body:chunks.length?Buffer.concat(chunks):undefined}),env);
  res.writeHead(out.status,Object.fromEntries(out.headers));
  res.end(Buffer.from(await out.arrayBuffer()));
 }catch(e){console.error(e);res.writeHead(500);res.end()}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
origin='http://127.0.0.1:'+server.address().port;
const dir=await mkdtemp(join(tmpdir(),'xlf-west-indoor.'));
const child=spawn(chrome,['--headless=new','--no-sandbox','--disable-dev-shm-usage','--disable-background-networking',
 '--disable-gpu','--no-proxy-server','--remote-debugging-port=0','--user-data-dir='+dir,'about:blank'],
 {stdio:['ignore','ignore','pipe']});
let stderr='';
child.stderr.on('data',x=>stderr=(stderr+x).slice(-5000));
const until=async(fn,msg,ms=20000)=>{const stop=Date.now()+ms;while(Date.now()<stop){const v=await fn();if(v)return v;await sleep(75)}throw Error(msg)};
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
  if(o.method==='Runtime.exceptionThrown')exceptions.push(o.params.exceptionDetails.exception?.description??o.params.exceptionDetails.text);
 });
 const call=(method,params={})=>new Promise((resolve,reject)=>{
  const n=++id;
  const timer=setTimeout(()=>{pending.delete(n);reject(Error('CDP timeout '+method))},20000);
  pending.set(n,{resolve:v=>{clearTimeout(timer);resolve(v)},reject:e=>{clearTimeout(timer);reject(e)}});
  sock.send(JSON.stringify({id:n,method,params}));
 });
 await call('Page.enable');await call('Runtime.enable');await call('Network.enable');
 const evalIn=async expression=>{
  const x=await call('Runtime.evaluate',{expression,returnByValue:true});
  if(x.exceptionDetails)throw Error(x.exceptionDetails.exception?.description??x.exceptionDetails.text);
  return x.result.value;
 };
 const getMap=()=>evalIn(`document.body?.hasAttribute('data-world63-owner-play')&&document.querySelector('#game')?.dataset.x?{
  x:+document.querySelector('#game').dataset.x,y:+document.querySelector('#game').dataset.y,
  location:document.querySelector('#game').dataset.location,near:document.querySelector('#game').dataset.near,
  pin:document.querySelector('#pin')?.textContent,status:document.querySelector('#status')?.textContent,
  visible:getComputedStyle(document.querySelector('#game')).visibility==='visible'
 }:null`);
 const key=async(code,type,vk)=>call('Input.dispatchKeyEvent',{type,key:code==='KeyE'?'e':code.replace('Arrow','').replace('Key',''),code,windowsVirtualKeyCode:vk});
 const hold=async(code,vk,ms)=>{await key(code,'rawKeyDown',vk);await sleep(ms);await key(code,'keyUp',vk);await sleep(80)};
 const tap=async(code,vk)=>{await key(code,'rawKeyDown',vk);await key(code,'keyUp',vk);await sleep(80)};
 const waitMap=()=>until(async()=>{const p=await getMap();return p?.visible&&p},'Map did not render '+JSON.stringify(exceptions));
 assert.equal((await call('Network.setCookie',{name:'__Host-xile_session',value:rider.token,url:origin+'/',secure:true,path:'/'})).success,true);
 const view=await (await edge.fetch(new Request(origin+api,{headers:{'X-Xile-Map-Mode':'national-63',Cookie:'__Host-xile_session='+rider.token}}),env)).json();
 assert.match(view.visualReturnScope,/^[a-f0-9]{64}$/);
 const deposit=view.account.deposit;
 const streetPose=JSON.stringify({version:1,mode:'national-63',scene:'street',x:outdoor.x,y:outdoor.y});
 const streetKey='xile.world63.visual-return.v1:'+view.visualReturnScope;
 // Seed before the first map document so a later pagehide cannot rewrite the outdoor point.
 await call('Page.addScriptToEvaluateOnNewDocument',{source:`try{if(location.pathname==='/open-world'&&!sessionStorage.getItem('xlf-west-seed')){localStorage.setItem(${JSON.stringify(streetKey)},${JSON.stringify(streetPose)});sessionStorage.setItem('xlf-west-seed','1');}}catch{/* about:blank has no storage. */}`});
 await call('Page.navigate',{url:origin+'/open-world'});
 const spawned=await waitMap();
 const home=spawned;
 assert.equal(spawned.location,'street');
 assert.ok(Math.hypot(spawned.x-outdoor.x,spawned.y-outdoor.y)<3,'street restore should place the rider outside 喜乐西站: '+JSON.stringify(spawned));

 const walkUntil=async(pred,code,vk,label,limit=40)=>{
  for(let n=0;n<limit;n++){
   const now=await getMap();
   if(now&&pred(now))return now;
   await hold(code,vk,180);
  }
  throw Error(label+' '+JSON.stringify(await getMap()));
 };
 await walkUntil(p=>p.near&&p.near.startsWith('metro-'),'ArrowUp',38,'did not reach the station door');
 await tap('KeyE',69);
 const hall=await until(async()=>{const p=await getMap();return p?.location===hallRoom.slice(0,-2)&&p},'did not enter 喜乐西站 1F');
 assert.match(hall.pin,/喜乐西站/);
 await walkUntil(p=>Math.hypot(p.x-metro2Gate.x,p.y-metro2Gate.y)<metro2Gate.radius,'ArrowUp',38,'did not reach the 1F 检票口');
 const gate=await getMap();
 assert.equal(gate.location,hallRoom.slice(0,-2));
 await until(()=> {
  const row=env.db.prepare('SELECT room,x,y FROM society_presence WHERE actor=?').get(rider.id);
  return row?.room===hallRoom&&Math.hypot(row.x-metro2Gate.x,row.y-metro2Gate.y)<metro2Gate.radius;
 },'presence did not record the indoor gate');
 const beforeReload=await getMap();
 await call('Page.reload',{ignoreCache:true});
 const restored=await waitMap();
 assert.equal(restored.location,hallRoom.slice(0,-2),'refresh must stay inside 喜乐西站 1F');
 assert.match(restored.pin,/喜乐西站/);
 assert.ok(Math.hypot(restored.x-beforeReload.x,restored.y-beforeReload.y)<8,'refresh must keep the original indoor feet');
 assert.ok(Math.hypot(restored.x-metro2Gate.x,restored.y-metro2Gate.y)<metro2Gate.radius+8);
 const after=await (await edge.fetch(new Request(origin+api,{headers:{'X-Xile-Map-Mode':'national-63',Cookie:'__Host-xile_session='+rider.token}}),env)).json();
 assert.equal(after.account.deposit,deposit);
 assert.equal(after.me.railJourney,undefined);
 assert.equal(after.ordinaryIndoorReturn.room,hallRoom);

 await walkUntil(p=>p.near==='exit','ArrowDown',40,'could not walk back to the hall exit');
 await tap('KeyE',69);
 const street=await until(async()=>{const p=await getMap();return p?.location==='street'&&p},'did not exit to the station street');
 assert.ok(Math.hypot(street.x-outdoor.x,street.y-outdoor.y)<80,'exit should return to the 喜乐西站 forecourt: '+JSON.stringify(street));
 await until(()=>env.db.prepare('SELECT room FROM society_presence WHERE actor=?').get(rider.id)?.room==='street','street presence missing');
 await call('Page.reload',{ignoreCache:true});
 const streetReload=await waitMap();
 assert.equal(streetReload.location,'street');
 assert.ok(Math.hypot(streetReload.x-street.x,streetReload.y-street.y)<12);
 assert.ok(Math.hypot(streetReload.x-outdoor.x,streetReload.y-outdoor.y)<80,'outdoor station reload must stay at the station, not home');

 await call('Page.navigate',{url:'about:blank'});
 await sleep(200);
 env.db.prepare('UPDATE society_presence SET room=?,x=?,y=?,vehicle=0,seen=? WHERE actor=?')
  .run(cabinRoom,420,402,Date.now(),rider.id);
 await call('Page.navigate',{url:origin+'/open-world'});
 const cabinReload=await waitMap();
 assert.notEqual(cabinReload.location,cabinRoom.slice(0,-2),'forged cabin presence must not restore a carriage');
 assert.equal(cabinReload.location.startsWith('metro-ride-'),false);
 assert.equal((await (await edge.fetch(new Request(origin+api,{headers:{'X-Xile-Map-Mode':'national-63',Cookie:'__Host-xile_session='+rider.token}}),env)).json()).ordinaryIndoorReturn,undefined);
 assert.deepEqual(exceptions,[]);
 console.log(JSON.stringify({home:[home.x,home.y],spawned:[spawned.x,spawned.y],gate:[beforeReload.x,beforeReload.y],
  restored:[restored.x,restored.y],cabinReload:cabinReload.location,street:[streetReload.x,streetReload.y],deposit,exceptions}));
}finally{
 sock?.close();child.kill('SIGTERM');await sleep(300);child.kill('SIGKILL');
 server.closeAllConnections();await new Promise(r=>server.close(r));env.db.close();await rm(dir,{recursive:true,force:true});
}
