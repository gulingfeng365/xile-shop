import {writeFile} from 'node:fs/promises';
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
const child=spawn(chrome,['--headless=new','--no-sandbox','--disable-dev-shm-usage','--disable-background-networking',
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
 if(process.env.XILE_TOUCH_VIEW==='1')await call('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:2,mobile:true});
 const getMap=()=>evalIn("document.body?.hasAttribute('data-world63-owner-play')&&document.querySelector('#game')?.dataset.x?{x:+document.querySelector('#game').dataset.x,y:+document.querySelector('#game').dataset.y,carAction:document.querySelector('#action').dataset.roadInspection==='1'&&!document.querySelector('#action').disabled,blocked:document.querySelector('#game').dataset.blockedByVehicle==='true',status:document.querySelector('#society output').textContent+' '+document.querySelector('#status').textContent}:null");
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
 assert.equal(home.carAction,false,'front door remains the home action');
 let flank;
 try{
  flank=await press('ArrowRight',39,p=>p.carAction,'Visible nearby vehicle never became available');
 }catch(e){throw Error(e.message+'; gameplay '+JSON.stringify(await getMap())+'; browser '+JSON.stringify(exceptions))}

 assert.ok(flank.x-originX>188&&flank.x-originX<320,JSON.stringify(flank));
 const screenshot=await call('Page.captureScreenshot',{format:'png',fromSurface:true});
 await writeFile('/tmp/xile-r15-traffic-preview.png',Buffer.from(screenshot.data,'base64'));
 const quickLabel=await evalIn("document.querySelector('#quick').textContent");
 assert.match(quickLabel,/^(查看车辆|互动)$/);
 await evalIn(process.env.XILE_TOUCH_VIEW==='1'?"document.querySelector('#quick').click()":"document.querySelector('#action').click()");
 if(process.env.XILE_TOUCH_VIEW==='1'&&quickLabel==='互动'){
  const options=await until(()=>evalIn("document.querySelector('#placeNote').open&&[...document.querySelectorAll('#rides button')].map(b=>b.textContent)"),'No mobile interaction selector');
  assert.match(options[0],/^与.+交谈$/);assert.equal(options[1],'查看车辆');
  await evalIn("document.querySelector('#rides button:nth-child(2)').click()");
 }
 const popup=await until(()=>evalIn("document.querySelector('#placeNote').open&&{title:document.querySelector('#title').textContent,body:document.querySelector('#body').textContent,options:[...document.querySelectorAll('#rides button')].map(b=>b.textContent)}"),'No vehicle inspection dialog');
 assert.match(popup.title,/公交车/);assert.deepEqual(popup.options,['在这里等候','返回街道']);
 await evalIn("document.querySelector('#rides button').click()");
 assert.equal(await evalIn("document.querySelector('#placeNote').open"),false);
 await until(()=>evalIn("document.querySelector('#status').textContent.includes('已停步等候')"),'Wait action did not stop');
 assert.deepEqual(exceptions,[]);
 assert.equal(env.db.prepare('SELECT count(*) n FROM society_presence').get().n,0);
 console.log(JSON.stringify({viewport:process.env.XILE_TOUCH_VIEW==='1'?'390x844':'desktop',homeAction:'door',flank,popup,waitConfirmed:true,browserErrors:0,presenceWrites:0}));
}finally{
 sock?.close();child.kill('SIGTERM');await sleep(300);child.kill('SIGKILL');
 server.closeAllConnections();await new Promise(r=>server.close(r));env.db.close();await rm(dir,{recursive:true,force:true})
}
