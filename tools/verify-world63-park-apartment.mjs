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
const stride=[];
const server=createServer(async(req,res)=>{
 try{
  const url=new URL(req.url,origin);
  let body;
  if(req.method==='POST'&&url.pathname==='/api/world/world63/society'){
   const chunks=[];let bytes=0;
   for await(const chunk of req){bytes+=chunk.length;if(bytes>1024){res.writeHead(413);res.end();return}chunks.push(chunk)}
   body=Buffer.concat(chunks).toString('utf8');
   const payload=JSON.parse(body);
   if(payload.type!=='stride'||typeof payload.run!=='boolean'){res.writeHead(405);res.end();return}
   stride.push(payload.run);
  }else if(req.method!=='GET'){res.writeHead(405);res.end();return}
  // Never resolve a fixture request off-loopback.
  assert.equal(url.origin,origin);
  const out=await edge.fetch(new Request(url,{method:req.method,headers:req.headers,body}),env);
  res.writeHead(out.status,Object.fromEntries(out.headers));res.end(Buffer.from(await out.arrayBuffer()))
 }catch(e){console.error(e);res.writeHead(500);res.end()}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));origin='http://127.0.0.1:'+server.address().port;
const dir=await mkdtemp(join(tmpdir(),'xlf-refresh-browser.'));
const child=spawn(chrome,['--headless=new','--no-sandbox','--disable-dev-shm-usage','--disable-background-networking',
 '--disable-gpu','--single-process','--no-proxy-server','--remote-debugging-port=0','--user-data-dir='+dir,'about:blank'],{stdio:['ignore','ignore','pipe']});
let stderr='';
child.stderr.on('data',x=>stderr=(stderr+x).slice(-5000));
const until=async(fn,msg,ms=30000)=>{const stop=Date.now()+ms;while(Date.now()<stop){const v=await fn();if(v)return v;await sleep(75)}throw Error(msg)};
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
  const x=await call('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});
  if(x.exceptionDetails)throw Error(x.exceptionDetails.exception?.description??x.exceptionDetails.text);
  return x.result.value
 }catch(e){if(/Cannot find context|Inspected target navigated or closed/.test(e.message))return null;throw e}};
 const getMap=()=>evalIn("document.querySelector('#game')?.dataset.x?{x:+game.dataset.x,y:+game.dataset.y,passenger:game.dataset.passenger,clock:document.querySelector('#society output').textContent,guide:document.querySelector('#walkingJourney:not([hidden]) span')?.textContent,bearing:document.querySelector('#bearing:not([hidden])')?.textContent,notice:document.querySelector('#status')?.textContent}:null");
 const initial=await call('Network.setCookie',{name:'__Host-xile_session',value:a.token,url:origin+'/',secure:true,path:'/'});
 assert.ok(initial.success);
 await call('Page.navigate',{url:origin+'/open-world'});
 const home=await until(async()=>{const p=await getMap();return p&&(p.clock.includes('50 倍')||p.clock.includes('50倍'))&&p},'Running view failed '+JSON.stringify(exceptions));

 const tap=async selector=>{
  const p=await evalIn(`(()=>{
   const b=document.querySelector(${JSON.stringify(selector)});if(!b)return;
   b.scrollIntoView({block:'center'});
   const r=b.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2;
   return {x,y,hit:b.contains(document.elementFromPoint(x,y))}
  })()`);
  assert.ok(p?.hit,selector+JSON.stringify(p));
  await call('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:p.x,y:p.y,id:1}]});
  await call('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
 };
 async function select(name){
  await tap('#trip');await tap('#walkTrip');
  await evalIn(`(()=>{const e=document.querySelector('#findMapDestination');e.value=${JSON.stringify(name)};e.dispatchEvent(new Event('input',{bubbles:true}));return true})()`);
  const selector='#destinationSearchResults button[data-destination]';
  await until(()=>evalIn(`document.querySelector('${selector}')?.textContent.includes(${JSON.stringify(name)})`),'missing '+name,6000);
  const key=await evalIn(`document.querySelector('${selector}').dataset.destination`);
  assert.equal(key,name==='湖畔公园'?'door:入口':'door:plot-ginkgo-605');
  await tap(selector);
 }
 const reach=async name=>{
  await select(name);
  const start=Date.now();
  let last=null,still=0;
  while(Date.now()-start<100000){
   const p=await getMap();
   if(p?.guide?.includes(name+' · 已到目的地')){console.log('arrived',name,p.x,p.y);return}
   if(p){
    if(process.env.TRACE_WALK)console.log(p.x,p.y,p.bearing,p.guide?.slice(0,14));
    assert.equal(p.passenger,undefined);
    if(last)assert.ok(Math.hypot(last.x-p.x,last.y-p.y)<150,'unexpected jump');
    if(last&&Math.hypot(last.x-p.x,last.y-p.y)<2)still++;else still=0;
    if(still>=14)throw Error('stopped '+name+' '+JSON.stringify(p));
    last=p
   }
   await sleep(1000);
  }
  throw Error('timeout '+name)
 };
 await reach('湖畔公园');
 await reach('松庭公寓');
 assert.deepEqual(exceptions,[]);
}finally{
 sock?.close();child.kill('SIGTERM');await sleep(300);child.kill('SIGKILL');
 server.closeAllConnections();await new Promise(r=>server.close(r));env.db.close();await rm(dir,{recursive:true,force:true})
}
