import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {spawn} from 'node:child_process';
import {mkdtemp,readFile,rm,writeFile} from 'node:fs/promises';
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
let clockPaused=true;
Object.assign(env,{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',
 WORLD_CLOCK:{fetch:()=>Response.json({worldMs:raw,paused:clockPaused,rate:clockPaused?0:50,revision:1})}});
const a=await guest(env.db),member=await guest(env.db);
env.XILE_OWNER_UID=a.id;
for (const u of [a,member]) env.db.prepare("INSERT INTO society_entities VALUES('people',?,0,?)").run(u.id,JSON.stringify(newBlankPlayer()));
assert.equal((await initializePausedNationalWorld(env,{worldMs:raw,revision:1})).ok,true);

const activeWork={elapsed:1000,started:raw,done:false};
env.db.prepare("UPDATE society_entities SET body=json_set(body,'$.work',json(?)) WHERE kind='people' AND entity_id=?").run(JSON.stringify(activeWork),a.id);
let origin,ownerReads=0,waitRead=false;
const societyAPI='/api/world/world63/society';
const server=createServer(async(req,res)=>{
 try{
  const url=new URL(req.url,origin);
  if(req.method!=='GET'){res.writeHead(405);res.end();return}
  // Never resolve a fixture request off-loopback.
  assert.equal(url.origin,origin);
  if(url.pathname===societyAPI&&req.headers.cookie?.includes(a.token)){
   ownerReads++;
   if(waitRead)await sleep(350)
  }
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

 const button=()=>evalIn("document.querySelector('#inventory[open] [data-backpack-equipment=super-walk] button')?.textContent??null");
 const opened=()=>evalIn("document.querySelector('#pocket').click();document.querySelector('#inventory').open");
 const closed=()=>evalIn("document.querySelector('#inventory').close();true");
 const noSeparate=()=>evalIn("document.querySelector('#armoryOpen').hidden&&!Array.from(document.querySelectorAll('#tools button')).some(b=>b.textContent.includes('超级跑'))");
 const verifyShell=()=>evalIn("document.querySelector('#pocket').textContent==='背包'");

 const home=await until(async()=>{const p=await getMap();return p&&p.clock.includes('世界已暂停')&&p},'Paused view failed');
 assert.ok(home);assert.ok(await verifyShell());assert.ok(await opened());assert.equal(await button(),null);assert.ok(await noSeparate());await closed();
 clockPaused=false;
 await call('Page.navigate',{url:origin+'/open-world'});
 await until(async()=>await getMap(),'Owner map absent');
 assert.ok(await opened());
 await until(async()=>await button()==='装备','Owner gear not shown');
 assert.ok(await noSeparate());await closed();
 const sessionHeaders={'X-Xile-Map-Mode':'national-63',Cookie:'__Host-xile_session='+a.token};
 const snapshot=await(await edge.fetch(new Request(origin+'/api/world/world63/society',{headers:sessionHeaders}),env)).json();
 assert.deepEqual(snapshot.ownerEquipment,['super-walk']);
 assert.deepEqual(snapshot.me.work,activeWork);
 // Simulate an idle client without altering server time or permissions.
 waitRead=true;
 const readsBefore=ownerReads;
 await evalIn("(()=>{ const original=performance.now.bind(performance); Object.defineProperty(performance,'now',{value:()=>original()+46_000}); return true})()");
 assert.ok(await opened());
 assert.equal(await button(),null);
 await until(async()=>await button()==='装备','Opening stale Backpack failed to renew active worker authorization');
 assert.ok(ownerReads>readsBefore);
 waitRead=false;await closed();
 const key='xile.world63.visual-return.v1:'+snapshot.visualReturnScope;
 const pose={version:1,mode:'national-63',scene:'street',x:7895301,y:8349728};
 const setPose='localStorage.setItem('+JSON.stringify(key)+','+JSON.stringify(JSON.stringify(pose))+')';
 const reset=async()=>{
   await evalIn(setPose);
   await call('Page.navigate',{url:origin+'/open-world'});
   await until(async()=>{const v=await getMap();return v?.x===pose.x&&v?.y===pose.y},'Walking pose not restored');
 };
 await reset();
 const toggle="document.querySelector('#inventory[open] [data-backpack-equipment=super-walk] button').click()";
 const sample=()=>evalIn(`(async()=>{
    const map=document.getElementById('game'), old=+map.dataset.x;
    const frame=()=>new Promise(requestAnimationFrame);
    const input=type=>map.dispatchEvent(new KeyboardEvent(type,{bubbles:true,key:'d',code:'KeyD'}));
    const start=await frame();input('keydown');
    let elapsed=0,prior=start;
    try{while(elapsed<.065){const now=await frame();elapsed+=Math.max(0,Math.min((now-prior)/1000,.16));prior=now}}
    finally{input('keyup')}
    return {delta:+map.dataset.x-old,elapsed};
 })()`);
 const normal=await sample();
 assert.ok(normal.delta>0&&normal.delta<10,JSON.stringify(normal));
 await reset();assert.ok(await opened());await evalIn(toggle);
 await until(async()=>await button()==='卸下','Owner server recheck did not confirm equip');
 if(process.env.OWNER_BACKPACK_SCREENSHOT){
  const image=await call('Page.captureScreenshot',{format:'png'});
  await writeFile(process.env.OWNER_BACKPACK_SCREENSHOT,Buffer.from(image.data,'base64'))
 }
 await closed();
 const boosted=await sample();
 assert.ok(boosted.delta>30&&boosted.delta>normal.delta*8,JSON.stringify({normal,boosted}));
 assert.ok(await opened());await evalIn(toggle);
 assert.equal(await button(),'装备');await closed();
 const stopped=await sample();
 assert.ok(stopped.delta>=0&&stopped.delta<10,JSON.stringify(stopped));
 await call('Network.setCookie',{name:'__Host-xile_session',value:member.token,url:origin+'/',secure:true,path:'/'});
 await call('Page.navigate',{url:origin+'/open-world'});
 await until(async()=>{const p=await getMap();return p&&p.clock.includes('50 倍时间')&&p},'Initialized ordinary member unavailable');
 assert.ok(await verifyShell());assert.ok(await opened());assert.equal(await button(),null);assert.ok(await noSeparate());
 assert.deepEqual(exceptions,[]);
 console.log(JSON.stringify({paused:true,normal,boosted,stopped,memberNoButton:true,staleWorkingOwnerReverified:true}));
}finally{
 sock?.close();
 child.kill('SIGTERM');
 await Promise.race([new Promise(r=>child.once('exit',r)),sleep(1500)]);
 await new Promise(r=>server.close(r));
 env.db.close();
 await rm(dir,{recursive:true,force:true}).catch(()=>{});
}
