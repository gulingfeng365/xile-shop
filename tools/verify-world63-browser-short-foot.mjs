import {pedestrianVehicleBlocked,roadVehicleFootprint} from '../site/city2d-traffic.js';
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
const until=async(fn,msg,ms=26000)=>{const stop=Date.now()+ms;while(Date.now()<stop){const v=await fn();if(v)return v;await sleep(75)}throw Error(msg)};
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
 await call('Emulation.setDeviceMetricsOverride',{width:428,height:900,deviceScaleFactor:1,mobile:true});
 await call('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:1});
 const evalIn=async expression=>{try{
  const x=await call('Runtime.evaluate',{expression,returnByValue:true});
  if(x.exceptionDetails)throw Error(x.exceptionDetails.exception?.description??x.exceptionDetails.text);
  return x.result.value
 }catch(e){if(/Cannot find context|Inspected target navigated or closed/.test(e.message))return null;throw e}};
 const getMap=()=>evalIn("document.querySelector('#game')?.dataset.x?{x:+game.dataset.x,y:+game.dataset.y,passenger:game.dataset.passenger,clock:document.querySelector('#society output').textContent,guide:document.querySelector('#walkingJourney:not([hidden]) span')?.textContent,bearing:document.querySelector('#bearing:not([hidden])')?.textContent,notice:document.querySelector('#status')?.textContent}:null");
 const initial=await call('Network.setCookie',{name:'__Host-xile_session',value:a.token,url:origin+'/',secure:true,path:'/'});
 assert.ok(initial.success);
 // Seed a saved pose west of a legitimately leased car in the isolated database.
 const key='xile.world63.visual-return.v1:'+view.visualReturnScope;
 const data={version:1,mode:'national-63',scene:'street',x:spot.x-132,y:spot.y};
 await call('Page.addScriptToEvaluateOnNewDocument',{source:'localStorage.setItem('+JSON.stringify(key)+','+JSON.stringify(JSON.stringify(data))+')'});
 await call('Page.navigate',{url:origin+'/open-world'});
 const home=await until(async()=>{const p=await getMap();return p&&p.x===data.x&&p.y===data.y&&p.clock.includes('世界已暂停')&&p},'Paused view failed '+JSON.stringify(exceptions));
 await evalIn("document.querySelector('#vehicle').click();true");
 await until(async()=> (await getMap())?.bearing?.includes('营运车辆'),'Missing leased compact on foot');
 const target=[home.x+264,home.y];
 const rotate=await evalIn("(()=>{for(let i=0;i<8;i++)document.querySelector('#turnRight').click();for(let i=0;i<10;i++)document.querySelector('#zoomOut').click();return [game.dataset.yaw,game.dataset.zoom]})()");
 assert.equal(rotate[1],'0.68');
 await until(()=>evalIn("game.dataset.yaw==='8'"),'Map did not finish rotating');
 await sleep(150);
 const touch=await evalIn("(()=>{const r=game.getBoundingClientRect(),w=r.width,h=r.height;const scale=Math.max(Math.min(2.15,Math.max(w/840,h/560,.93))*.68,Math.max(w/1280,h/960));return {x:r.left+w/2-264*scale,y:r.top+h/2,w,h}})()");
 assert.ok(touch.x>0&&touch.y>0,JSON.stringify(touch));
 await call('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:touch.x,y:touch.y}]});
 await call('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
 const guided=await until(async()=>{const p=await getMap();return p?.bearing?.includes('选定地点')&&p},'No short target arrow '+JSON.stringify(await getMap())+JSON.stringify(exceptions));
 assert.match(guided.bearing,/^[→↘↓↙←↖↑↗] 选定地点 · (?:[6-9]|1[01]) m/);
 const points=[];let last=[home.x,home.y];
 const parked=roadVehicleFootprint({...spot,style:fleet[model][4],angle:spot.heading});
 assert.ok(pedestrianVehicleBlocked([parked],home.x,home.y,...target),'Direct walk should be obstructed');
 const end=await until(async()=>{
  const p=await getMap();if(!p||p.passenger)return null;
  assert.ok(Math.hypot(p.x-last[0],p.y-last[1])<115,'Unexpected jump along actual short walking route');
  last=[p.x,p.y];points.push(last);
  assert.ok(Math.abs(p.x-parked.x)>parked.halfLength+5||Math.abs(p.y-parked.y)>parked.halfWidth+5,'Went through parked vehicle');
  return p.guide?.includes('已到目的地')&&p;
 },'Short map tap did not actually arrive; last '+JSON.stringify(await getMap()),16000);
 assert.ok(points.some(([x,y])=>Math.abs(x-parked.x)<parked.halfLength&&Math.abs(y-home.y)>parked.halfWidth+5),'No around-vehicle detour was observed');
 assert.ok(Math.hypot(end.x-target[0],end.y-target[1])<16);
 assert.deepEqual(exceptions,[]);
 assert.equal(env.db.prepare('SELECT count(*) n FROM society_presence').get().n,0);
 console.log(JSON.stringify({from:[home.x,home.y],bearing:guided.bearing,viewport:touch,yaw:180,target,arrival:[end.x,end.y],detour:points.filter(([x])=>Math.abs(x-parked.x)<33),tripStarted:false,presenceWrites:0,exceptions}));

}finally{
 sock?.close();child.kill('SIGTERM');await sleep(300);child.kill('SIGKILL');
 server.closeAllConnections();await new Promise(r=>server.close(r));env.db.close();await rm(dir,{recursive:true,force:true})
}
