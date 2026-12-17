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
const env=sandbox(),raw=1802479753842;
Object.assign(env,{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',
 WORLD_CLOCK:{fetch:()=>Response.json({worldMs:raw,paused:true,rate:0,revision:1})}});
const a=await guest(env.db),b=await guest(env.db);
env.db.prepare("INSERT INTO society_entities VALUES('people',?,0,?)").run(a.id,JSON.stringify(newBlankPlayer()));
assert.equal((await initializePausedNationalWorld(env,{worldMs:raw,revision:1})).ok,true);
let getDelay=0,getFailure=false,getClockOnly=false,origin;
let pause=true,clockSamplingAt=Date.now();
// Start at local 23:58:30. A real two-second delay crosses midnight
// only in the running 50× case, never during the paused reloads.
const display=Date.UTC(1995,0,1,15,58,30);
env.WORLD_CLOCK.fetch=()=>{
 const delta=pause?0:(Date.now()-clockSamplingAt)*50;
 return Response.json({worldMs:raw+delta,paused:pause,rate:pause?0:50,revision:1,
  calendar:{revision:'xile-era-1995-v1',displayInstantMs:display+delta,
   localIso:new Date(display+delta+8*3600000).toISOString().replace('Z','+08:00')}})
};
const api='/api/world/world63/society';
const server=createServer(async(req,res)=>{
 try{
  const url=new URL(req.url,origin);
  if(url.pathname===api&&req.method==='GET'){
   if(getDelay)await sleep(getDelay);
   if(getFailure){res.writeHead(503,{'Content-Type':'application/json'});res.end('{"error":"fixture unavailable"}');return}
  }
  if(req.method!=='GET'){res.writeHead(405);res.end();return}
  // Never resolve a fixture request off-loopback.
  assert.equal(url.origin,origin);
  const out=await edge.fetch(new Request(url,{headers:req.headers}),env);
  if(url.pathname===api&&req.method==='GET'&&getClockOnly){
   const body=await out.json();delete body.visualReturnScope;
   res.writeHead(out.status,{'Content-Type':'application/json'});res.end(JSON.stringify(body));return;
  }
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
 await call('Page.addScriptToEvaluateOnNewDocument',{source:`
  function firstMapPaint(){
   const c=document.querySelector('#game');
   if(!c?.dataset.x||getComputedStyle(c).visibility!=='visible'){requestAnimationFrame(firstMapPaint);return}
   window.fixtureFirstVisible={x:+c.dataset.x,y:+c.dataset.y,
    hour:+c.dataset.worldHour,
    alpha:c.getContext('2d').getImageData(c.width>>1,c.height>>1,1,1).data[3]};
  }
  requestAnimationFrame(firstMapPaint);`});
 const evalIn=async expression=>{try{
  const x=await call('Runtime.evaluate',{expression,returnByValue:true});
  if(x.exceptionDetails)throw Error(x.exceptionDetails.exception?.description??x.exceptionDetails.text);
  return x.result.value
 }catch(e){if(/Cannot find context|Inspected target navigated or closed/.test(e.message))return null;throw e}};
 const getMap=()=>evalIn("document.body?.hasAttribute('data-world63-owner-play')&&document.querySelector('#game')?.dataset.x?{x:+document.querySelector('#game').dataset.x,y:+document.querySelector('#game').dataset.y,near:document.querySelector('#game').dataset.near,status:document.querySelector('#society output').textContent,visible:getComputedStyle(document.querySelector('#game')).visibility==='visible',loading:!document.querySelector('#world63Loading')?.hidden,hour:+document.querySelector('#wallet').dataset.hour,keyCount:Object.keys(localStorage).filter(k=>k.startsWith('xile.world63.visual-return.v1:')).length}:null");
 const visit=async()=>{await call('Page.navigate',{url:origin+'/open-world'});await until(getMap,'Map did not render '+JSON.stringify(exceptions));};
 const session=async a=>assert.equal((await call('Network.setCookie',{name:'__Host-xile_session',value:a.token,url:origin+'/',secure:true,path:'/'})).success,true);
 const waitAdmission=()=>until(async()=>{const p=await getMap();return p?.visible&&p.status.includes('世界已暂停')&&p},'No paused admission on the map');
 const key=async (type)=>call('Input.dispatchKeyEvent',{type,key:'ArrowDown',code:'ArrowDown',windowsVirtualKeyCode:40});
 const walk=async ()=>{await key('rawKeyDown');await sleep(680);await key('keyUp');await sleep(120)};
 const position=p=>[p.x,p.y];
 const savedPositions=()=>evalIn("Object.keys(localStorage).filter(k=>k.startsWith('xile.world63.visual-return.v1:')).map(k=>JSON.parse(localStorage.getItem(k))).map(p=>[Math.round(p.x),Math.round(p.y)])");
 const first=()=>until(()=>evalIn('window.fixtureFirstVisible'),'First visible map frame not observed');
 const waitLoading=()=>until(()=>evalIn("document.querySelector('#world63Loading')&&document.querySelector('#game')&&getComputedStyle(document.querySelector('#game')).visibility==='hidden'&&document.body.hasAttribute('data-world63-map-loading')"),'Loading card did not hide the map');
 const firstAt=async (p,hour)=>{const f=await first();assert.deepEqual(position(f),position(p));assert.equal(f.hour,hour);assert.equal(f.alpha,255);};
 await session(a);await visit();const home=await waitAdmission();
 await walk();const changed=await getMap();
 assert.notDeepEqual(position(changed),position(home));
 // Delay the authenticated view during reload and try immediate movement.
 // The earlier location must win, not the transient house spawn.
 getDelay=2200;
 await call('Page.reload',{ignoreCache:true});
 await waitLoading();
 assert.equal(await evalIn('window.fixtureFirstVisible ?? null'),null);
 await key('rawKeyDown');await sleep(125);await key('keyUp');
 const restored=await waitAdmission();
 assert.deepEqual(position(restored),position(changed),'existing player must restore last coordinates after delayed admission');
 assert.equal(home.hour,23);assert.equal(restored.hour,23);await firstAt(restored,23);
 getDelay=0;
 await call('Emulation.setDeviceMetricsOverride',{width:412,height:915,deviceScaleFactor:2,mobile:true});
 await call('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:1});
 await session(b);
 await call('Page.reload',{ignoreCache:true});
 await sleep(400);
 const newHome=await waitAdmission();
 assert.match(newHome.status,/暂无地图存档/);
 assert.deepEqual(position(newHome),position(home),'second account starts at its own home');
 const area=await evalIn("(()=>{const r=document.querySelector('#stick').getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height*.82}})()");
 await call('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[area]});
 await sleep(1000);
 await call('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
 await sleep(150);
 const moved=await getMap();
 assert.notDeepEqual(position(moved),position(newHome),'mobile joystick must move pre-character account');
 assert.ok((await savedPositions()).some(p=>p[0]===moved.x&&p[1]===moved.y),'touch release must persist exact position before any page lifecycle event');
 getDelay=2200;await call('Page.reload',{ignoreCache:true});await waitLoading();
 const mobile=await waitAdmission();await firstAt(mobile,23);getDelay=0;
 assert.deepEqual(position(mobile),position(moved),'mobile account without character must resume its own street point');
 assert.equal(mobile.keyCount,2);
 // A failed initial authority read must not render home or lost daylight.
 getFailure=true;await call('Page.reload',{ignoreCache:true});
 await until(()=>evalIn("document.querySelector('#world63LoadingText')?.dataset.waiting==='retry'"),'No retry indicator after authority failure');
 await waitLoading();
 assert.equal(await evalIn('window.fixtureFirstVisible ?? null'),null);
 getFailure=false;getClockOnly=true;
 await evalIn("document.querySelector('#world63Loading a').click()");
 await until(()=>evalIn("document.querySelector('#world63LoadingText')?.dataset.waiting==='retry'"),'Clock-only admission should stay hidden');
 await waitLoading();
 assert.equal(await evalIn('window.fixtureFirstVisible ?? null'),null);
 getClockOnly=false;
 await evalIn("document.querySelector('#world63Loading a').click()");
 await sleep(400);
 const retried=await waitAdmission();await firstAt(mobile,23);
 assert.deepEqual(position(retried),position(mobile));
 // The same local fixture in running mode crosses midnight once and draws
 // its published local hour after reload, without resetting to morning.
 pause=false;clockSamplingAt=Date.now();await call('Page.reload',{ignoreCache:true});
 const runningFirst=await first();
 assert.ok(runningFirst.hour===23||runningFirst.hour===0);
 assert.deepEqual(position(runningFirst),position(mobile),'pause to running preserves account without map profile');
 await until(async()=>{const p=await getMap();return p?.visible&&p.hour===0&&p},'Running daylight did not cross midnight');
 await call('Page.reload',{ignoreCache:true});await sleep(500);
 const runningReload=await first();
 assert.equal(runningReload.hour,0);
 assert.deepEqual(position(runningReload),position(mobile));
 // A registered player walks while running, then refreshes twice across clock states.
 await call('Emulation.clearDeviceMetricsOverride');
 await call('Emulation.setTouchEmulationEnabled',{enabled:false});
 await session(a);await call('Page.reload',{ignoreCache:true});await firstAt(restored,0);
 await walk();const runningMoved=await getMap();
 assert.notDeepEqual(position(runningMoved),position(restored),'registered player must move during the running fixture');
 assert.ok((await savedPositions()).some(p=>p[0]===runningMoved.x&&p[1]===runningMoved.y),'key release must persist exact position before any page lifecycle event');
 await call('Page.reload',{ignoreCache:true});await firstAt(runningMoved,0);
 const savedClock=env.WORLD_CLOCK.fetch().json();
 const t=await savedClock;
 pause=true;env.WORLD_CLOCK.fetch=()=>Response.json({...t,paused:true,rate:0});
 await call('Page.reload',{ignoreCache:true});await firstAt(runningMoved,0);
 assert.equal(env.db.prepare("SELECT count(*) n FROM society_entities WHERE kind='people' AND entity_id=?").get(b.id).n,0);
 assert.equal(env.db.prepare('SELECT count(*) n FROM society_presence').get().n,0);
 assert.equal(env.db.prepare("SELECT count(*) n FROM society_receipts WHERE actor<>''").get().n,0);
 assert.deepEqual(exceptions,[]);
 console.log(JSON.stringify({home:position(home),desktop:position(restored),mobile:position(mobile),pausedHour:mobile.hour,runningHourAfterReload:runningReload.hour,runningMoved:position(runningMoved),keyCount:mobile.keyCount,profileWrites:0,presenceWrites:0,exceptions}));
}finally{
 sock?.close();child.kill('SIGTERM');await sleep(300);child.kill('SIGKILL');
 server.closeAllConnections();await new Promise(r=>server.close(r));env.db.close();await rm(dir,{recursive:true,force:true})
}
