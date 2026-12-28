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
 // Current Finder fills nearby destinations asynchronously.
 await tap('#trip');await tap('#walkTrip');
 const destination=await until(()=>evalIn("[...document.querySelectorAll('#destinationShortcuts button')].find(b=>b.textContent.includes('松庭公寓'))?.dataset.destination"),'nearby apartment not found',5000);
 await tap('#destinationShortcuts button[data-destination="'+destination+'"]');
 const sample=()=>getMap();
 const movingFrom=async (from,threshold,msg)=>until(async()=>{
  const p=await sample();
  return p?.guide?.includes('松庭公寓 · 步行导航中')&&p.bearing&&Math.hypot(p.x-from.x,p.y-from.y)>threshold&&p
 },msg,4000).catch(async error=>{console.error({from,last:await sample(),exceptions});throw error});
 const walk=await movingFrom(home,8,'walk did not start');
 await tap('#mapToolsToggle');await tap('#pocket');
 const packOpen=()=>evalIn("document.querySelector('#armory').open&&!document.querySelector('#kitTools').hidden");
 assert.equal(await packOpen(),true);
 const opened=await sample();
 const whileOpen=await movingFrom(opened,20,'navigation stopped after opening the unified backpack');
 assert.equal(await packOpen(),true);
 const visibility=hidden=>evalIn(`(()=>{Object.defineProperties(document,{hidden:{configurable:true,value:${hidden}},visibilityState:{configurable:true,value:${JSON.stringify(hidden?'hidden':'visible')}}});document.dispatchEvent(new Event('visibilitychange'));return true})()`);
 await visibility(true);await sleep(350);
 const hidden=await sample();
 await visibility(false);
 assert.equal(await packOpen(),true);
 const resumedWithPack=await movingFrom(hidden,15,'opened backpack blocked foreground recovery');
 // Equipment pages in the same dialog should still pause walking.
 await tap('#kitCategoryTabs [data-kit-tab=armor]');
 assert.equal(await evalIn("document.querySelector('#armory').open&&document.querySelector('#kitTools').hidden"),true);
 const paused=await sample();await sleep(400);
 const still=await sample();assert.deepEqual([still.x,still.y],[paused.x,paused.y]);
 await tap('#kitCategoryTabs [data-kit-tab=pocket]');
 const returned=await movingFrom(still,8,'switching back to backpack failed to resume');
 await tap('#armory [aria-label="关闭背包"]');
 assert.equal(await evalIn("document.querySelector('#armory').open"),false);
 await evalIn("for(let i=0;i<4;i++)document.getElementById('turnRight').click(); true");
 const closed=await until(async()=>{const p=await sample();return p?.guide?.includes('导航中')&&p.bearing&&p.bearing.charAt(0)!==walk.bearing.charAt(0)&&p.bearing.split(' · ')[1]!==walk.bearing.split(' · ')[1]&&p},'bearing or distance failed after closing inventory',5000).catch(async error=>{console.error(JSON.stringify({walk,whileOpen,hidden,resumedWithPack,last:await sample(),exceptions}));throw error});
 assert.ok(Math.hypot(closed.x-hidden.x,closed.y-hidden.y)<180,'unexpected teleport');
 const arrived=await until(async()=>{
  const p=await sample();return p?.guide?.includes('松庭公寓 · 已到目的地')&&p
 },'did not reach apartment after closing backpack',18000).catch(async error=>{console.error({last:await sample(),exceptions});throw error});
 assert.equal(arrived.passenger,undefined);
 console.log(JSON.stringify({walk,opened,whileOpen,hidden,resumedWithPack,paused,returned,closed,arrived,exceptions}));
 assert.deepEqual(exceptions,[]);
}finally{
 sock?.close();child.kill('SIGTERM');await sleep(300);child.kill('SIGKILL');
 server.closeAllConnections();await new Promise(r=>server.close(r));env.db.close();await rm(dir,{recursive:true,force:true})
}
