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

let origin,ownerReads=0;
const server=createServer(async(req,res)=>{
 try{
  const url=new URL(req.url,origin);
  if(req.method!=='GET'){res.writeHead(405);res.end();return}
  // Never resolve a fixture request off-loopback.
  assert.equal(url.origin,origin);
  const out=await edge.fetch(new Request(url,{headers:req.headers}),env);
  if(out.status===200&&url.pathname==='/api/world/world63/society') {const state=await out.clone().json();if(state.ownerEquipment?.includes('super-walk'))ownerReads++;}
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

 await until(async()=>{const p=await getMap();return p&&p.clock.includes('世界已暂停')},'Paused view failed');
 assert.ok(await opened());assert.equal(await button(),null);await closed();
 clockPaused=false;
 await call('Page.navigate',{url:origin+'/open-world'});
 await until(async()=>await getMap(),'Owner map absent');
 assert.ok(await opened());
 await until(async()=>await button()==='装备','Owner gear not shown');
 const toggle="document.querySelector('#inventory[open] [data-backpack-equipment=super-walk] button').click()";
 const beforeEquip=ownerReads;
 await evalIn(toggle);
 await until(async()=>ownerReads>beforeEquip&&await button()==='卸下','No fresh signed equipment enable');
 const equippedReads=ownerReads;
 // Hard reload destroys the in-page lease. The prior user choice is not an entitlement.
 await call('Page.reload',{ignoreCache:true});
 await until(async()=>{const p=await getMap();return p&&ownerReads>equippedReads},'No server entitlement reread after reload');
 assert.ok(await opened());assert.equal(await button(),'卸下');
 const afterReloadReads=ownerReads;
 assert.ok(afterReloadReads>equippedReads);
 await evalIn(toggle);assert.equal(await button(),'装备');
 await closed();await call('Page.reload',{ignoreCache:true});
 await until(async()=>await getMap(),'Map absent on second full reload');
 assert.ok(await opened());assert.equal(await button(),'装备');await closed();
 assert.deepEqual(exceptions,[]);
 console.log(JSON.stringify({paused:true,beforeEquip,equippedReads,afterReloadReads,restoredAfterFresh200:true,manualUnequipSurvivedRefresh:true,exceptions}));
}finally{
 sock?.close();
 child.kill('SIGTERM');
 await Promise.race([new Promise(r=>child.once('exit',r)),sleep(1500)]);
 server.closeAllConnections();
 await new Promise(r=>server.close(r));
 env.db.close();
 await rm(dir,{recursive:true,force:true}).catch(()=>{});
}
