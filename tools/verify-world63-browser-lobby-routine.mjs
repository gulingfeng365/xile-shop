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
// Run the uninstrumented Worker against a real advancing isolated clock.
const env=sandbox(),day=21500,lotId=890813892;
const seed=(Math.imul(lotId+1,2654435761)^Math.imul(day,3137))>>>0;
const dwell=18+(seed>>>9)%23,out=8*72+seed%(10*72-20-dwell);
const raw=(day*1728+out-576-14)*50000;
let clockPaused=true,clockSamplingAt;
Object.assign(env,{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',
 WORLD_CLOCK:{fetch:()=>Response.json({worldMs:clockPaused?raw:raw+Math.max(0,Date.now()-clockSamplingAt)*50,paused:clockPaused,rate:clockPaused?0:50,revision:clockPaused?1:2})}});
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
const until=async(fn,msg,ms=31000)=>{const stop=Date.now()+ms;while(Date.now()<stop){const v=await fn();if(v)return v;await sleep(75)}throw Error(msg)};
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
 await call('Emulation.setDeviceMetricsOverride',{width:412,height:915,deviceScaleFactor:1,mobile:true});
 await call('Page.enable');await call('Runtime.enable');await call('Network.enable');await call('Debugger.enable');
 const evalIn=async expression=>{try{
  const x=await call('Runtime.evaluate',{expression,returnByValue:true});
  if(x.exceptionDetails)throw Error(x.exceptionDetails.exception?.description??x.exceptionDetails.text);
  return x.result.value
 }catch(e){if(/Cannot find context|Inspected target navigated or closed/.test(e.message))return null;throw e}};
 const getMap=()=>evalIn("document.querySelector('#game')?.dataset.x?{x:+game.dataset.x,y:+game.dataset.y,passenger:game.dataset.passenger,state:game.dataset.autoTrip,clock:document.querySelector('#society output').textContent,guide:document.querySelector('#walkingJourney:not([hidden]) span')?.textContent,notice:document.querySelector('#status')?.textContent,visibleBus:game.dataset.visibleBus,busVehicle:game.dataset.busVehicle}:null");
 const initial=await call('Network.setCookie',{name:'__Host-xile_session',value:a.token,url:origin+'/',secure:true,path:'/'});
 assert.ok(initial.success);
 const signed=await edge.fetch(new Request(origin+'/api/world/world63/society',{headers:{'X-Xile-Map-Mode':'national-63',Cookie:'__Host-xile_session='+a.token}}),env);
 const data=await signed.json();assert.match(data.visualReturnScope,/^[a-f0-9]{64}$/);
 const pose={version:1,mode:'national-63',scene:'street',x:8932652,y:7697893};
 await call('Page.addScriptToEvaluateOnNewDocument',{source:'localStorage.setItem('+JSON.stringify('xile.world63.visual-return.v1:'+data.visualReturnScope)+','+JSON.stringify(JSON.stringify(pose))+')'});
 const assets=await edge.fetch(new Request(origin+'/world63-assets/city2d.js'),env);
 assert.equal(assets.status,200);
 const source=await assets.text();
 const lineNumber=source.split('\n').findIndex(s=>s.includes('visiblePeople++;if(p.visitor)visibleVisitors++'));
 assert.ok(lineNumber>1200);
 const guestId='guest-1-890833892-5';
 const condition=`p.id===${JSON.stringify(guestId)} && (globalThis.__visits ??= []).push({t:performance.now(),x:u,y:v,activity:p.activity,step:p.step}) && false`;
 await call('Debugger.setBreakpointByUrl',{urlRegex:'/world63-assets/city2d\\.js',lineNumber,condition});
 clockSamplingAt=Date.now();clockPaused=false;
 await call('Page.navigate',{url:origin+'/open-world'});
 const home=await until(async()=>{const p=await getMap();return p?.x===pose.x&&p.y===pose.y&&p.clock.includes('50')&&p},'Opening did not restore the real Cloud Port approach');
 const choose=await evalIn(`(()=>{
 document.querySelector('#trip').click();document.querySelector('#walkTrip').click();
 const input=document.querySelector('#findMapDestination');
 input.value='云埠市货运站';input.dispatchEvent(new Event('input'));
 const list=[...document.querySelectorAll('#destinationSearchResults button')];
 const target=list.find(q=>q.textContent.includes('云埠市货运站'));
 if(!target)return list.map(q=>q.textContent);target.click();return true
 })()`);
 assert.equal(choose,true);
 const moved=await until(async()=>{const p=await getMap();return p&&Math.hypot(p.x-home.x,p.y-home.y)>8&&p},'Real mobile map feet did not move toward the registered workplace');
 const atDoor=await until(async()=>{const p=await getMap();const action=await evalIn("!document.querySelector('#action').disabled&&document.querySelector('#action').textContent");
  return p&&action&&/货运站/.test(action)&&p},'No physical freight station entry',9500);
 const tap=await evalIn("(()=>{const r=document.querySelector('#action').getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}})()");
 await call('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[tap]});
 await call('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
 const entered=await until(async()=>await evalIn("game.dataset.location==='district-1-8'&&game.dataset.floor==='1'&&{room:game.dataset.location,x:+game.dataset.x,y:+game.dataset.y}"),'Did not enter the real freight station');
 console.log(JSON.stringify({home,moved,atDoor,entered,fixture:{raw,dwell,out}}));
 const observations=()=>evalIn("globalThis.__visits??[]");
 const rendered=await until(async()=>{const q=await observations();return q?.some(p=>p.activity==='前往问询处'&&p.y<466)&&q},'Guest did not begin walking in the real lobby',28000);
 console.log(JSON.stringify({moving:rendered.at(-1)}));
 const visiting=await until(async()=>{const q=await observations();return q?.some(p=>p.activity==='询问货运流程'&&p.y===250&&p.step===0)&&q},'Guest did not stop at the actual desk',15000);
 console.log(JSON.stringify({atDesk:visiting.at(-1)}));
 const departed=await until(async()=>{const q=await observations();return q?.some(p=>p.activity==='走向大厅出口'&&p.y>=475)&&q},'Guest did not walk back to the actual doorway',55000);
 assert.ok(departed.every(p=>p.x===420));
 assert.ok(departed.some(p=>p.activity==='前往问询处'&&p.y>350));
 const distinct=new Set(departed.map(q=>q.activity));
 assert.deepEqual([...distinct],['前往问询处','询问货运流程','走向大厅出口']);
 const t=departed.at(-1).t;await sleep(1600);
 const after=await observations();
 assert.ok(after.at(-1).y>482&&!after.some(q=>q.t>t+1300),'Guest should disappear only at the exit');
 assert.deepEqual(exceptions,[]);
 console.log(JSON.stringify({phase:[...distinct],first:after[0],last:after.at(-1),frames:after.length,exceptions}));

}finally{
 sock?.close();child.kill('SIGTERM');await sleep(300);child.kill('SIGKILL');
 server.closeAllConnections();await new Promise(r=>server.close(r));env.db.close();await rm(dir,{recursive:true,force:true})
}
