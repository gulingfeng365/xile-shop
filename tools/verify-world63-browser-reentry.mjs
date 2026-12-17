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
let getDelay=0,origin;
const api='/api/world/world63/society';
const server=createServer(async(req,res)=>{
 try{
  const url=new URL(req.url,origin);
  if(url.pathname===api&&req.method==='GET'&&getDelay)await sleep(getDelay);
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
 const evalIn=async expression=>{try{
  const x=await call('Runtime.evaluate',{expression,returnByValue:true});
  if(x.exceptionDetails)throw Error(x.exceptionDetails.exception?.description??x.exceptionDetails.text);
  return x.result.value
 }catch(e){if(/Cannot find context|Inspected target navigated or closed/.test(e.message))return null;throw e}};
 const getMap=()=>evalIn("document.body?.hasAttribute('data-world63-owner-play')&&document.querySelector('#game')?.dataset.x?{x:+document.querySelector('#game').dataset.x,y:+document.querySelector('#game').dataset.y,near:document.querySelector('#game').dataset.near,status:document.querySelector('#society output').textContent,keyCount:Object.keys(localStorage).filter(k=>k.startsWith('xile.world63.visual-return.v1:')).length}:null");
 const visit=async()=>{await call('Page.navigate',{url:origin+'/open-world'});await until(getMap,'Map did not render '+JSON.stringify(exceptions));};
 const session=async a=>assert.equal((await call('Network.setCookie',{name:'__Host-xile_session',value:a.token,url:origin+'/',secure:true,path:'/'})).success,true);
 const waitAdmission=()=>until(async()=>{const p=await getMap();return p&&p.status.includes('世界已暂停')&&p},'No paused admission on the map');
 const key=async (type)=>call('Input.dispatchKeyEvent',{type,key:'ArrowDown',code:'ArrowDown',windowsVirtualKeyCode:40});
 const walk=async ()=>{await key('rawKeyDown');await sleep(680);await key('keyUp');await sleep(120)};
 const position=p=>[p.x,p.y];
 await session(a);await visit();const home=await waitAdmission();
 await walk();const changed=await getMap();
 assert.notDeepEqual(position(changed),position(home));
 // Delay the authenticated view during reload and try immediate movement.
 // The earlier location must win, not the transient house spawn.
 getDelay=1200;
 await call('Page.reload',{ignoreCache:true});
 await sleep(550);
 await key('rawKeyDown');await sleep(125);await key('keyUp');
 const restored=await waitAdmission();
 assert.deepEqual(position(restored),position(changed),'existing player must restore last coordinates after delayed admission');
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
 await call('Page.reload',{ignoreCache:true});await sleep(400);
 const mobile=await waitAdmission();
 assert.deepEqual(position(mobile),position(moved),'mobile account without character must resume its own street point');
 assert.equal(mobile.keyCount,2);
 assert.equal(env.db.prepare("SELECT count(*) n FROM society_entities WHERE kind='people' AND entity_id=?").get(b.id).n,0);
 assert.equal(env.db.prepare('SELECT count(*) n FROM society_presence').get().n,0);
 assert.equal(env.db.prepare("SELECT count(*) n FROM society_receipts WHERE actor<>''").get().n,0);
 assert.deepEqual(exceptions,[]);
 console.log(JSON.stringify({home:position(home),desktop:position(restored),mobile:position(mobile),keyCount:mobile.keyCount,profileWrites:0,presenceWrites:0,exceptions}));
}finally{
 sock?.close();child.kill('SIGTERM');await sleep(300);child.kill('SIGKILL');
 server.closeAllConnections();await new Promise(r=>server.close(r));env.db.close();await rm(dir,{recursive:true,force:true})
}
