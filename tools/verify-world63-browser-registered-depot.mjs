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
import {chooseRegisteredDepotBay} from '../site/city2d-depot-bays.js';
import {fleet,quoteCar} from '../site/city2d-fleet.js';
import {region,simulate} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';

assert.equal(process.env.CITY_NATIONAL,'1');
const [, ,bundle,chrome]=process.argv;
assert.ok(bundle&&chrome,'Pass the built Worker and local Chromium/headless-shell executable');
const {default:edge}=await import(pathToFileURL(resolve(bundle)).href);
const env=sandbox(),raw=1802479753842;
let pause=true;
Object.assign(env,{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',
 WORLD_CLOCK:{fetch:()=>Response.json({worldMs:raw,paused:pause,rate:pause?0:50,revision:1})}});
const a=await guest(env.db,100000);
env.db.prepare("INSERT INTO society_entities VALUES('people',?,0,?)").run(a.id,JSON.stringify(newBlankPlayer()));
assert.equal((await initializePausedNationalWorld(env,{worldMs:raw,revision:1})).ok,true);
let origin;
const api='/api/world/world63/society';
const ownerHeaders={'X-Xile-Map-Mode':'national-63','Content-Type':'application/json',Cookie:'__Host-xile_session='+a.token};
const model=fleet.findIndex(q=>q[4]==='compact'),price=quoteCar(model).daily;
pause=false;
const leased=await edge.fetch(new Request('http://127.0.0.1'+api,{method:'POST',headers:{...ownerHeaders,Origin:'http://127.0.0.1'},body:JSON.stringify({type:'rentCar',city:0,model,price,request:'browser-registered-vehicle'})}),env);
assert.equal(leased.status,200,await leased.clone().text());
pause=true;
const view=await(await edge.fetch(new Request('http://127.0.0.1'+api,{headers:ownerHeaders}),env)).json();
assert.equal(view.me.caravan.model,model);
assert.match(view.visualReturnScope,/^[a-f0-9]{64}$/);
const world=region(simulate(0));expand(world,0,()=>{});
const found=chooseRegisteredDepotBay(world,{city:0,model});
assert.equal(found?.pickup?.source,'freight-apron');
const spot=found.pickup;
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
const until=async(fn,msg,ms=25000)=>{const stop=Date.now()+ms;while(Date.now()<stop){const v=await fn();if(v)return v;await sleep(75)}throw Error(msg)};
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
 const getMap=()=>evalIn("document.body?.hasAttribute('data-world63-owner-play')&&document.querySelector('#game')?.dataset.x?{x:+document.querySelector('#game').dataset.x,y:+document.querySelector('#game').dataset.y,car:document.querySelector('#game').dataset.car==='true',ground:document.querySelector('#game').dataset.driveSurface??'',speed:document.querySelector('#game').dataset.speed,heading:document.querySelector('#game').dataset.heading,model:document.querySelector('#game').dataset.model,notice:document.querySelector('#status').textContent,bearing:document.querySelector('#bearing').textContent,bearingHidden:document.querySelector('#bearing').hidden,status:document.querySelector('#society output').textContent}:null");
 assert.equal((await call('Network.setCookie',{name:'__Host-xile_session',value:a.token,url:origin+'/',secure:true,path:'/'})).success,true);
 const enter=async()=>{
  await call('Page.navigate',{url:origin+'/open-world'});
  return until(async()=>{const p=await getMap();return p&&p.status.includes('世界已暂停')&&p},'Map did not render '+JSON.stringify(exceptions))
 };
 const mark=async()=>{
  await evalIn("document.querySelector('#civic').click()");
  await until(()=>evalIn("document.querySelector('#society').open"),'Society unavailable');
  await evalIn("[...document.querySelectorAll('#society nav button')].find(b=>b.textContent==='车队').click()");
  await until(()=>evalIn("[...document.querySelectorAll('#society section button')].some(b=>b.textContent==='导航去提车')"),'Authorized pickup control missing');
  await evalIn("[...document.querySelectorAll('#society section button')].find(b=>b.textContent==='导航去提车').click()");
  return until(async()=>{const p=await getMap();return p&&!p.bearingHidden&&p},'Pickup bearing did not render')
 };
 const attempt=()=>evalIn("document.getElementById('vehicle').click(); true");
 const home=await enter();
assert.equal(await evalIn("document.getElementById('cycleButton')===null"),true);
await attempt();
const first=await until(async()=>{const p=await getMap();return p&&!p.bearingHidden&&p},'Open Drive did not locate registered pickup');
assert.match(first.bearing,/营运车辆/);
assert.deepEqual([first.x,first.y,first.car],[home.x,home.y,false]);
const marker=await mark();
 assert.match(marker.bearing,/营运车辆/);
 await attempt();await sleep(250);
 const refused=await getMap();
 assert.deepEqual([refused.x,refused.y,refused.car],[home.x,home.y,false]);
 // Seed an ordinary previously saved *walking* pose through the official
 // visual-return path to avoid minutes of simulated approach in this test.
 const key='xile.world63.visual-return.v1:'+view.visualReturnScope;
 const data={version:1,mode:'national-63',scene:'street',x:Math.round(spot.door.x),y:Math.round(spot.door.y)};
 // Install as a navigation script since the pagehide callback only saves
 // the original scene one last time before the next page starts.
 await call('Page.addScriptToEvaluateOnNewDocument',{source:'localStorage.setItem('+JSON.stringify(key)+','+JSON.stringify(JSON.stringify(data))+')'});
 await enter();
 const near=await until(async()=>{const p=await getMap();return p?.x===data.x&&p?.y===data.y&&p},'Verified door location not restored');
 await mark();await attempt();
 const boarded=await until(async()=>{const p=await getMap();return p?.car&&p},'Could not board at registered car door; '+JSON.stringify(await getMap()));
 assert.deepEqual([boarded.x,boarded.y,boarded.model],[spot.x,spot.y,'compact']);
 await attempt();
 const parked=await until(async()=>{const p=await getMap();return p&&!p.car&&p},'Could not park');
 assert.equal(await evalIn("document.getElementById('cycleButton')===null"),true,'Official entry must not expose trial two-wheel stock');
 assert.ok(Math.hypot(parked.x-spot.x,parked.y-spot.y)<81);
 assert.deepEqual(exceptions,[]);
 assert.equal(env.db.prepare('SELECT count(*) n FROM society_presence').get().n,0);
 assert.equal(env.db.prepare('SELECT count(*) n FROM society_receipts WHERE actor=?').get(a.id).n,1);
 console.log(JSON.stringify({city:0,model:'compact',start:[home.x,home.y],farBoardRefused:true,door:[near.x,near.y],boarded:[boarded.x,boarded.y],parked:[parked.x,parked.y],exceptions,presenceWrites:0,leaseReceipts:1}));
}finally{
 sock?.close();child.kill('SIGTERM');await sleep(300);child.kill('SIGKILL');
 server.closeAllConnections();await new Promise(r=>server.close(r));env.db.close();await rm(dir,{recursive:true,force:true})
}
