import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {spawn} from 'node:child_process';
import {mkdir,mkdtemp,readFile,rm,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {setTimeout as sleep} from 'node:timers/promises';
import {sandbox,guest} from '../development/society/preview.mjs';
import {initializePausedNationalWorld} from '../development/society/fresh-national-world.mjs';
import {newBlankPlayer} from '../development/society/player-shape.mjs';

assert.equal(process.env.CITY_NATIONAL,'1');
const bundle=process.argv[2]||'/tmp/world63-owner-worker.mjs';
const chrome=process.argv[3]||'/usr/bin/google-chrome';
const {default:edge}=await import(pathToFileURL(resolve(bundle)).href);
const env=sandbox(),raw=1802480205842;
let clockPaused=true,clockSamplingAt=Date.now();
Object.assign(env,{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',
 WORLD_CLOCK:{fetch:()=>Response.json({worldMs:clockPaused?raw:raw+Math.max(0,Date.now()-clockSamplingAt)*50,paused:clockPaused,rate:clockPaused?0:50,revision:clockPaused?1:2})}});
const a=await guest(env.db);
env.XILE_OWNER_UID=a.id;
env.db.prepare("INSERT INTO society_entities VALUES('people',?,0,?)").run(a.id,JSON.stringify(newBlankPlayer()));
assert.equal((await initializePausedNationalWorld(env,{worldMs:raw,revision:1})).ok,true);
clockSamplingAt=Date.now();clockPaused=false;

let origin;
const server=createServer(async(req,res)=>{
 try{
  const url=new URL(req.url,origin);
  assert.equal(url.origin,origin);
  const out=await edge.fetch(new Request(url,{method:req.method,headers:req.headers}),env);
  res.writeHead(out.status,Object.fromEntries(out.headers));
  res.end(Buffer.from(await out.arrayBuffer()));
 }catch(e){console.error(e);res.writeHead(500);res.end()}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
origin='http://127.0.0.1:'+server.address().port;
const dir=await mkdtemp(join(tmpdir(),'xlf-critical-browser.'));
const child=spawn(chrome,['--headless=new','--no-sandbox','--disable-dev-shm-usage','--disable-background-networking',
 '--disable-gpu','--no-proxy-server','--remote-debugging-port=0','--user-data-dir='+dir,'about:blank'],{stdio:['ignore','ignore','pipe']});
let stderr='';
child.stderr.on('data',x=>stderr=(stderr+x).slice(-4000));
const until=async(fn,msg,ms=30000)=>{const stop=Date.now()+ms;while(Date.now()<stop){const v=await fn();if(v)return v;await sleep(80)}throw Error(msg+' '+stderr)};
let sock;
try{
 const port=Number(await until(()=>readFile(join(dir,'DevToolsActivePort'),'utf8').then(s=>s.split('\n')[0]).catch(()=>null),'Browser did not start'));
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
  const n=++id;pending.set(n,{resolve,reject});sock.send(JSON.stringify({id:n,method,params}));
 });
 await call('Page.enable');await call('Runtime.enable');await call('Network.enable');
 await call('Emulation.setDeviceMetricsOverride',{width:412,height:915,deviceScaleFactor:1,mobile:true});
 const evalIn=async expression=>{
  const x=await call('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});
  if(x.exceptionDetails)throw Error(x.exceptionDetails.exception?.description??x.exceptionDetails.text);
  return x.result.value;
 };
 const shot=async path=>{
  const img=await call('Page.captureScreenshot',{format:'png'});
  await mkdir('/opt/cursor/artifacts',{recursive:true});
  await writeFile(path,Buffer.from(img.data,'base64'));
 };
 await call('Network.setCookie',{name:'__Host-xile_session',value:a.token,url:origin+'/',secure:true,path:'/'});
 await call('Page.navigate',{url:origin+'/open-world'});
 const ready=await until(async()=>evalIn("document.body?.hasAttribute('data-world63-owner-play')&&document.querySelector('#game')?.dataset.x?{x:+game.dataset.x,y:+game.dataset.y,pocket:document.querySelector('#pocket')?.textContent,armoryHidden:document.querySelector('#armoryOpen')?.hidden||getComputedStyle(document.querySelector('#armoryOpen')).display==='none'}:null"),'Owner map failed '+JSON.stringify(exceptions));
 assert.equal(ready.pocket,'背包');
 assert.equal(ready.armoryHidden,true);

 await evalIn("document.querySelector('#trip').click()");
 await until(()=>evalIn("document.querySelector('#travel')?.open"),'Finder did not open');
 const names=['喜乐超市','银行'];
 const clicks=[];
 for(const name of names){
  if(!await evalIn("document.querySelector('#travel')?.open")){
   await evalIn("document.querySelector('#trip').click()");
   await until(()=>evalIn("document.querySelector('#travel')?.open"),'Finder reopen failed');
  }
  await sleep(120);
  const found=await evalIn(`(async()=>{
   const pick=()=>[...document.querySelectorAll('#travel button,#destinationShortcuts button,#destinationSaved button,#destinationSearchResults button')].find(b=>b.textContent.includes(${JSON.stringify(name)}));
   let hit=pick();
   if(!hit){
    const input=document.querySelector('#findMapDestination');
    if(input){input.value=${JSON.stringify(name)}; input.dispatchEvent(new Event('input',{bubbles:true})); await new Promise(r=>setTimeout(r,250)); hit=pick();}
   }
   if(!hit)return {missing:true,labels:[...document.querySelectorAll('#travel button')].slice(0,12).map(b=>b.textContent.trim())};
   const t0=performance.now();
   hit.click();
   return {name:${JSON.stringify(name)},ms:performance.now()-t0,travelOpen:document.querySelector('#travel')?.open,approval:document.querySelector('#autoTripApproval')?.open,guide:document.querySelector('#walkingJourney')?.textContent||document.querySelector('#status')?.textContent};
  })()`);
  assert.ok(found&&!found.missing, 'missing destination '+name+' '+JSON.stringify(found));
  assert.ok(found.ms<150, name+' click blocked for '+found.ms+'ms');
  clicks.push(found);
  await until(()=>evalIn("document.querySelector('#autoTripApproval')?.open||document.querySelector('#walkingJourney:not([hidden])')||document.querySelector('#game')?.dataset.tripReady==='1'"),name+' route did not appear');
  const responsive=await evalIn("document.querySelector('#trip') && !document.querySelector('#trip').disabled");
  assert.equal(responsive,true);
  if(name!==names.at(-1))await evalIn("document.querySelector('#autoTripApproval')?.open&&document.querySelector('#autoTripApproval button:last-child')?.click()");
 }
 await sleep(250);
 await shot('/opt/cursor/artifacts/find-place-responsive.png');

 await evalIn("document.querySelector('#travel')?.close();document.querySelector('#autoTripApproval')?.close();document.querySelector('#pocket').click()");
 await until(()=>evalIn("document.querySelector('#armory')?.open"),'Unified backpack did not open');
 await evalIn("document.querySelector('#kitCategoryTabs [data-kit-tab=pocket]')?.click()");
 await until(()=>evalIn("!!document.querySelector('[data-backpack-equipment=super-walk], #kitTools, #personalMapBackpack')"),'Pocket tab missing');
 await sleep(400);
 const bag=await evalIn(`({
  title:document.querySelector('#armory h2')?.textContent,
  tools:[...document.querySelectorAll('#tools button')].filter(b=>!b.hidden&&getComputedStyle(b).display!=='none').map(b=>b.textContent.trim()),
  superWalk:!!document.querySelector('[data-backpack-equipment=super-walk]'),
  pocketTab:document.querySelector('#kitCategoryTabs [data-kit-tab=pocket]')?.getAttribute('aria-pressed')
 })`);
 assert.equal(bag.title,'背包');
 assert.equal(await evalIn("document.querySelector('#pocket')?.textContent"),'背包');
 assert.equal(await evalIn("getComputedStyle(document.querySelector('#armoryOpen')).display==='none'||document.querySelector('#armoryOpen').hidden"),true);
 assert.ok(!bag.tools.includes('装备'));
 assert.equal(bag.superWalk,true);
 await evalIn("document.querySelector('[data-backpack-equipment=super-walk]')?.scrollIntoView({block:'center'})");
 await sleep(150);
 await shot('/opt/cursor/artifacts/unified-backpack-superwalk.png');

 const actions=await evalIn("!!document.querySelector('#streetBoard')&&!!document.querySelector('#streetCarjack')&&!!document.querySelector('#streetRob')");
 assert.equal(actions,true);
 console.log(JSON.stringify({clicks,bag,exceptions},null,2));
}finally{
 try{sock?.close()}catch{}
 child.kill();
 server.close();
 await sleep(200);
 await rm(dir,{recursive:true,force:true}).catch(()=>{});
}
