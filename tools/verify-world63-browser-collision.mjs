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
const until=async(fn,msg,ms=13000)=>{const stop=Date.now()+ms;while(Date.now()<stop){const v=await fn();if(v)return v;await sleep(75)}throw Error(msg)};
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
 const evalIn=async expression=>{try{
  const x=await call('Runtime.evaluate',{expression,returnByValue:true});
  if(x.exceptionDetails)throw Error(x.exceptionDetails.exception?.description??x.exceptionDetails.text);
  return x.result.value
 }catch(e){if(/Cannot find context|Inspected target navigated or closed/.test(e.message))return null;throw e}};
 const getMap=()=>evalIn("document.body?.hasAttribute('data-world63-owner-play')&&document.querySelector('#game')?.dataset.x?{x:+document.querySelector('#game').dataset.x,y:+document.querySelector('#game').dataset.y,blocked:document.querySelector('#game').dataset.blockedByVehicle==='true',status:document.querySelector('#society output').textContent+' '+document.querySelector('#status').textContent}:null");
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
 if(process.env.XILE_TEST_ACTIVE_DRIVER==='1'){
  await evalIn(`(()=>{const c=document.querySelector('#game');
   c.addEventListener('xile:local-vehicle-contact',e=>{window.testDriverContact=e.detail});
   document.querySelector('#vehicle').click()
  })()`);
  const start=await until(()=>evalIn(`(()=>{const c=document.querySelector('#game');
   return c.dataset.car==='true'?[+c.dataset.x,+c.dataset.y]:null})()`),'Ordinary vehicle did not start');
  assert.deepEqual(start.map((p,i)=>p-[originX,originY][i]),[160,316]);
  const stop=await press('ArrowRight',39,p=>p.x>originX+160&&p.status.includes('车辆已停下'),'No active driving contact');
  const evidence=await evalIn(`{const c=document.querySelector('#game');
   window.testDriverContact&&{kind:window.testDriverContact.kind,severity:window.testDriverContact.severity,
    x:+c.dataset.x,y:+c.dataset.y,speed:+c.dataset.speed,hud:document.querySelector('#speedometer').textContent}}`);
  assert.ok(evidence?.kind==='car'||evidence?.kind==='pedestrian',JSON.stringify({stop,evidence}));
  assert.equal(evidence.speed,0);
  assert.ok(evidence.x>originX+160&&evidence.x<originX+766);
  assert.equal(evidence.y,originY+316);
  assert.match(evidence.hud,/车辆接触/);
  assert.deepEqual(exceptions,[]);
  assert.equal(env.db.prepare('SELECT count(*) n FROM society_presence').get().n,0);
  console.log(JSON.stringify({start,stop,evidence,browserErrors:0,presenceWrites:0}));
 }else{
 const edge=await press('ArrowDown',40,p=>p.blocked,'Walking never contacted test bus');
 assert.ok(edge.y-originY>=200&&edge.y-originY<=216,JSON.stringify(edge));
 const flank=await press('ArrowRight',39,p=>p.x-originX>287,'Could not walk around the bus');
 const south=await press('ArrowDown',40,p=>p.y-originY>275,'Walking around bus did not allow crossing');
 assert.ok(south.x>=flank.x-1);
 assert.deepEqual(exceptions,[]);
 assert.equal(env.db.prepare('SELECT count(*) n FROM society_presence').get().n,0);
 console.log(JSON.stringify({start:[160,200],busCentre:[162.56,244],blocked:[edge.x-originX,edge.y-originY],around:[south.x-originX,south.y-originY],browserErrors:0,presenceWrites:0}));
 }
}finally{
 sock?.close();child.kill('SIGTERM');await sleep(300);child.kill('SIGKILL');
 server.closeAllConnections();await new Promise(r=>server.close(r));env.db.close();await rm(dir,{recursive:true,force:true})
}
