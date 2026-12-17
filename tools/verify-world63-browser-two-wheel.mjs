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
const env=sandbox(),raw=1802479753842;
Object.assign(env,{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',
 WORLD_CLOCK:{fetch:()=>Response.json({worldMs:raw,paused:true,rate:0,revision:1})}});
const a=await guest(env.db),b=await guest(env.db);
env.db.prepare("INSERT INTO society_entities VALUES('people',?,0,?)").run(a.id,JSON.stringify(newBlankPlayer()));
assert.equal((await initializePausedNationalWorld(env,{worldMs:raw,revision:1})).ok,true);
let getDelay=0,origin;
const api='/api/world/world63/society';
const server=createServer(async(req,res)=>{
 try{
  const url=new URL(req.url,origin);
  if(url.pathname===api&&req.method==='GET'&&getDelay)await sleep(getDelay);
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
const until=async(fn,msg,ms=42000)=>{const stop=Date.now()+ms;while(Date.now()<stop){const v=await fn();if(v)return v;await sleep(85)}throw Error(msg)};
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
 await call('Emulation.setDeviceMetricsOverride',{width:840,height:620,deviceScaleFactor:1,mobile:false});
 const evalIn=async expression=>{try{
  const x=await call('Runtime.evaluate',{expression,returnByValue:true});
  if(x.exceptionDetails)throw Error(x.exceptionDetails.exception?.description??x.exceptionDetails.text);
  return x.result.value
 }catch(e){if(/Cannot find context|Inspected target navigated or closed/.test(e.message))return null;throw e}};
 const getMap=()=>evalIn("document.body?.hasAttribute('data-world63-owner-play')&&document.querySelector('#game')?.dataset.x?{x:+document.querySelector('#game').dataset.x,y:+document.querySelector('#game').dataset.y,id:document.querySelector('#game').dataset.ridingCycle||null,speed:+document.querySelector('#game').dataset.cycleSpeed||0,status:document.querySelector('#society output').textContent+' '+document.querySelector('#status').textContent}:null");
 const originX=7843080,originY=8346960;
 assert.equal((await call('Network.setCookie',{name:'__Host-xile_session',value:a.token,url:origin+'/',secure:true,path:'/'})).success,true);
 await call('Page.navigate',{url:origin+'/open-world'});
 const home=await until(async()=>{const p=await getMap();return p&&p.status.includes('世界已暂停')&&await evalIn("!document.body.hasAttribute('data-world63-map-loading')")&&p},'Map did not render '+JSON.stringify(exceptions));
 assert.deepEqual([home.x-originX,home.y-originY],[160,200]);
 let press=async (key,code,test,label)=>{
   const dispatch=type=>call('Input.dispatchKeyEvent',{type,key,code:key,windowsVirtualKeyCode:code});
   await dispatch('rawKeyDown');
   try{return await until(async()=>{const p=await getMap();return (p&&test(p))?p:null},label,7000)}
   finally{await dispatch('keyUp')}
 };

 const choose=label=>evalIn(`(()=>{document.querySelector('#cycleButton').click();
  const d=document.querySelector('#cycleMenu');
  if(!d.open)throw Error('cycle dialog did not open');
  [...d.querySelectorAll('button')].find(b=>b.textContent===${JSON.stringify(label)}).click();
  return d.open})()`);
 assert.equal(await choose('自行车'),false);
 const remote=await getMap();
 assert.equal(remote.id,null);assert.ok(Math.hypot(remote.x-home.x,remote.y-home.y)<45);
 let checkpoint=null;
 const approach=await until(async()=>{const p=checkpoint=await getMap();return p&&!p.id&&
   Math.hypot(p.x-originX-200,p.y-originY-214)<=13&&p},'Could not physically walk to the cycle bay',14000).catch(e=>{throw Error(e.message+JSON.stringify(checkpoint))});

 await choose('自行车');
 console.log(JSON.stringify({approach,afterButton:await getMap(),exceptions}));
 const mounted=await until(async()=>{const p=await getMap();return p?.id==='bike'&&p},'No bike mounted');
 assert.ok(Math.hypot(mounted.x-approach.x,mounted.y-approach.y)<=35,JSON.stringify({mounted,approach}));
 const moved=await press('ArrowDown',40,p=>p.y>originY+207&&p.speed>0,'Mounted rider did not move');
 await evalIn("document.querySelector('#jump').click()");
 await until(async()=>{const p=await getMap();return p?.id==='bike'&&p.speed===0},'Brake did not stop the bike');
 await evalIn("document.querySelector('#cycleButton').click()");
 const dismounted=await until(async()=>{const p=await getMap();return p&&!p.id&&p},'Could not dismount at the actual location');
 assert.ok(Math.hypot(dismounted.x-moved.x,dismounted.y-moved.y)<38);
 assert.deepEqual(exceptions,[]);
 assert.equal(env.db.prepare('SELECT count(*) n FROM society_presence').get().n,0);
 console.log(JSON.stringify({start:[160,200],remoteRefused:true,approach:[approach.x-originX,approach.y-originY],
  ride:[moved.x-originX,moved.y-originY],parked:[dismounted.x-originX,dismounted.y-originY],presenceWrites:0,browserErrors:0}));
}finally{
 sock?.close();child.kill('SIGTERM');await sleep(300);child.kill('SIGKILL');
 server.closeAllConnections();await new Promise(r=>server.close(r));env.db.close();await rm(dir,{recursive:true,force:true})
}
