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
let clockPaused=false;
Object.assign(env,{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',
 WORLD_CLOCK:{fetch:()=>Response.json({worldMs:raw,paused:clockPaused,rate:clockPaused?0:50,revision:1})}});
const a=await guest(env.db);
env.db.prepare("INSERT INTO society_entities VALUES('people',?,0,?)").run(a.id,JSON.stringify(newBlankPlayer()));
assert.equal((await initializePausedNationalWorld(env,{worldMs:raw,revision:1})).ok,true);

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
 const getMap=()=>evalIn("document.querySelector('#game')?.dataset.x?{x:+game.dataset.x,y:+game.dataset.y,passenger:game.dataset.passenger,clock:document.querySelector('#society output').textContent,stamina:game.dataset.stamina,pace:game.dataset.pace,guide:document.querySelector('#walkingJourney:not([hidden]) span')?.textContent,bearing:document.querySelector('#bearing:not([hidden])')?.textContent,notice:document.querySelector('#status')?.textContent}:null");
 const initial=await call('Network.setCookie',{name:'__Host-xile_session',value:a.token,url:origin+'/',secure:true,path:'/'});
 assert.ok(initial.success);
 await call('Page.navigate',{url:origin+'/open-world'});
 const home=await until(async()=>{const p=await getMap();return p&&(p.clock.includes('50 倍')||p.clock.includes('50倍'))&&p},'Paused view failed '+JSON.stringify(exceptions));
 const homePos=[home.x,home.y];
 const el = id=>evalIn("document.getElementById("+JSON.stringify(id)+").click(); true");
 await el('trip');
 const intro=await evalIn(`(() => {
   const q=id=>document.getElementById(id);
   return {open:q('travel').open, defaults:['autoPublicTrip','walkTrip','navigate','motorwayMode'].map(id=>q(id).checked),
     controls:['walkTrip','navigate','motorwayMode'].map(id=>q(id).type),
     labels:[q('trip').textContent,q('mobility').textContent,q('vehicle').textContent],
     toolbar:q('tools').getBoundingClientRect().width,world:q('game').getBoundingClientRect().width};
 })()`);
 assert.equal(intro.open,true);
 assert.deepEqual(intro.controls,['radio','radio','radio']);assert.deepEqual(intro.defaults,[true,false,false,false]);
 assert.deepEqual(intro.labels,['找地点','公交与换乘','车辆']);assert.ok(intro.toolbar<intro.world);
 await el('navigate');
 await evalIn("document.querySelector('#lines [data-city=\"1\"]').click(); true");
 assert.equal(await evalIn("document.querySelector('#transport').open"),false);
 assert.ok((await getMap()).bearing?.includes('km'));
 await el('mobility');assert.equal(await evalIn("document.querySelector('#transport').open"),true);
 await evalIn("document.querySelector('#transport').close();true");
 await el('vehicle');
 assert.deepEqual(await evalIn("[+game.dataset.x,+game.dataset.y]"),homePos);
 // Use a straight, empty freight-apron lane, not the paused public bus stop.
 const sessionHeaders={'X-Xile-Map-Mode':'national-63',Cookie:'__Host-xile_session='+a.token};
 const snapshot=await(await edge.fetch(new Request(origin+'/api/world/world63/society',{headers:sessionHeaders}),env)).json();
 assert.match(snapshot.visualReturnScope,/^[a-f0-9]{64}$/);
 const key='xile.world63.visual-return.v1:'+snapshot.visualReturnScope;
 const pose={version:1,mode:'national-63',scene:'street',x:7895301,y:8349728};
 await call('Page.addScriptToEvaluateOnNewDocument',{source:'localStorage.setItem('+JSON.stringify(key)+','+JSON.stringify(JSON.stringify(pose))+')'});
 await call('Page.navigate',{url:origin+'/open-world'});
 await until(async()=>{const v=await getMap();return v?.x===pose.x&&v?.y===pose.y},'Walking pose not restored');
 const sample = async action => evalIn(`(async()=>{
    const map=document.getElementById('game');
    const read=()=>[+map.dataset.x,+map.dataset.y];
    const frame=()=>new Promise(requestAnimationFrame);
    const old=read();
    ${action}
    let start=await frame();
    for(let i=0;i<90;i++){if(read()[0]!==old[0])break;start=await frame()}
    const first=read();let t=start,dt=0;
    while(dt<1.10){const now=await frame();dt+=Math.min((now-t)/1000,.16);t=now}
    const last=read();return {first,last,delta:Math.abs(last[0]-first[0]),dt,pace:Math.abs(last[0]-first[0])/dt};
 })()`);
 const keyboard="game.focus(); game.dispatchEvent(new KeyboardEvent('keydown',{bubbles:true,key:'d',code:'KeyD'}));";
 const manual=await sample(keyboard);
 await evalIn("game.dispatchEvent(new KeyboardEvent('keyup',{bubbles:true,key:'d',code:'KeyD'}));true");
 assert.ok(manual.delta>25&&manual.pace>=28&&manual.pace<=42,JSON.stringify(manual));
 const automatic=await sample("const r=game.getBoundingClientRect(), scale=Math.max(Math.min(2.15,Math.max(r.width/840,r.height/560,.93)),Math.max(r.width/1280,r.height/960));game.dispatchEvent(new MouseEvent('click',{clientX:r.left+r.width/2+300*scale,clientY:r.top+r.height/2,bubbles:true}));");
 assert.ok(automatic.delta>25,JSON.stringify({automatic,status:await getMap(),far:await evalIn("Array.from(document.querySelectorAll('#far option')).map(x=>x.value)")}));
 assert.ok(Math.abs(automatic.pace/manual.pace-1)<.11,JSON.stringify({manual,automatic}));
 const sprint=await sample("document.getElementById('run').click();");
 assert.ok(sprint.pace>automatic.pace*1.8,JSON.stringify({sprint,automatic,status:await getMap()}));
 const effort=await getMap();
 assert.ok(+effort.stamina<100&&+effort.pace>75,JSON.stringify(effort));
 assert.deepEqual(exceptions,[]);
 console.log(JSON.stringify({intro,manual,automatic,sprint,stamina:effort.stamina,exceptions}));
}finally{
 sock?.close();child.kill('SIGTERM');await sleep(300);child.kill('SIGKILL');
 server.closeAllConnections();await new Promise(r=>server.close(r));env.db.close();await rm(dir,{recursive:true,force:true})
}
