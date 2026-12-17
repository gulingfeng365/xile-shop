import {coastFerryStops,createCoastFerry} from '../site/city2d-coast-ferry.js';
import {region,simulate} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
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
const route=createCoastFerry(expand(region(simulate(0)),0,()=>{}));
assert.ok(route);
const period=route.result.period;
const env=sandbox(),raw=Math.round((Math.floor(1802480205842/50/period)*period+1000)*50);
let started=0;
let clockPaused=true;
Object.assign(env,{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',
 WORLD_CLOCK:{fetch:()=>Response.json({worldMs:raw+(started?Math.floor((performance.now()-started)*50):0),paused:clockPaused,rate:clockPaused?0:50,revision:1})}});
const a=await guest(env.db);
env.WORLD63_COAST_PILOT="authorized-north-coast-v1";env.WORLD63_COAST_PILOT_AUDIENCE="public-free-pilot-v1";
env.db.prepare("INSERT INTO society_entities VALUES('people',?,0,?)").run(a.id,JSON.stringify(newBlankPlayer()));
assert.equal((await initializePausedNationalWorld(env,{worldMs:raw,revision:1})).ok,true);
// Authoritative saved fixture, not a fresh-production default.


let origin;
const server=createServer(async(req,res)=>{
 try{
  const url=new URL(req.url,origin);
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
 const [aPort,bPort]=coastFerryStops;
 const initial=await call('Network.setCookie',{name:'__Host-xile_session',value:a.token,url:origin+'/',secure:true,path:'/'});
 assert.ok(initial.success);
 assert.equal((await edge.fetch(new Request(origin+'/open-world'),env)).status,401);
 const sessionHeaders={'X-Xile-Map-Mode':'national-63',Cookie:'__Host-xile_session='+a.token};
 const snapshot=await(await edge.fetch(new Request(origin+'/api/world/world63/society',{headers:sessionHeaders}),env)).json();
 assert.match(snapshot.visualReturnScope,/^[a-f0-9]{64}$/);
 const key='xile.world63.visual-return.v1:'+snapshot.visualReturnScope;
 const pose={version:1,mode:'national-63',scene:'street',x:aPort.x,y:aPort.landY};
 await call('Page.addScriptToEvaluateOnNewDocument',{source:'localStorage.setItem('+JSON.stringify(key)+','+JSON.stringify(JSON.stringify(pose))+')'});
 await call('Page.navigate',{url:origin+'/open-world'});
 const read=()=>evalIn("document.querySelector('#game')?.dataset.x?{x:+game.dataset.x,y:+game.dataset.y,phase:game.dataset.coastFerry,enabled:document.body.hasAttribute('data-world63-coast-pilot'),board:!document.querySelector('#coastFerryHud button')?.hidden,clock:document.querySelector('#society output').textContent}:null");
 const dry=await until(async()=>{const p=await read();return p?.enabled&&p?.x===pose.x&&p?.y===pose.y&&p},'coast dry visual entry failed '+JSON.stringify(exceptions));
 assert.equal(dry.board,false);
 console.log('walk approach',dry);
 await evalIn("game.focus(); true");
 const keyStep=(type,key,code,v)=>call('Input.dispatchKeyEvent',{type,key,code,windowsVirtualKeyCode:v,nativeVirtualKeyCode:v});
 await keyStep('rawKeyDown','w','KeyW',87);
 const pier=await until(async()=>{const p=await read();return p?.y<=aPort.endY+5&&p},'pier path did not reach the shoreline deck',14000);
 await keyStep('keyUp','w','KeyW',87);
 assert.equal(pier.board,false);console.log('paused at pier',pier);
 clockPaused=false;started=performance.now();
 await evalIn("document.querySelector('#civic').click(); true");
 await until(async()=>!(await read())?.clock.includes('世界已暂停'),'clock refresh failed',10000);
 await evalIn("document.querySelector('#society').close(); true");
 const waiting=await until(async()=>{const p=await read();return p?.board&&p},'boat did not offer boarding at pier',12000);
 const pos=await evalIn("(() => {const b=document.querySelector('#coastFerryHud button').getBoundingClientRect();return [b.left+b.width/2,b.top+b.height/2]})()");
 await call('Input.dispatchMouseEvent',{type:'mousePressed',x:pos[0],y:pos[1],button:'left',clickCount:1});
 await call('Input.dispatchMouseEvent',{type:'mouseReleased',x:pos[0],y:pos[1],button:'left',clickCount:1});
 const aboard=await until(async()=>{const p=await read();return p?.phase==='aboard'&&p},'physical boat button did not board',7000);
 const between=await until(async()=>{const p=await read();return p?.phase==='aboard'&&p.x>aPort.x+200&&p.x<bPort.x-200&&p},'ferry did not move between berths',16000);
 const arrived=await until(async()=>{const p=await read();return p?.phase==='arrived'&&p},'ferry did not alight at opposite pier',15000);
 assert.equal(arrived.x,bPort.x);assert.equal(arrived.y,bPort.endY);assert.deepEqual(exceptions,[]);
 const writes=env.db.prepare("SELECT count(*) AS n FROM society_receipts WHERE actor=?").get(a.id).n;
 assert.equal(writes,0);
 console.log(JSON.stringify({dry,pier,waiting,aboard,between,arrived,writes,exceptions}));
}finally{
 sock?.close();child.kill('SIGTERM');await sleep(300);child.kill('SIGKILL');
 server.closeAllConnections();await new Promise(r=>server.close(r));env.db.close();await rm(dir,{recursive:true,force:true})
}
