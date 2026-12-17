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
let clockPaused=true;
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
 const getMap=()=>evalIn("document.querySelector('#game')?.dataset.x?{x:+game.dataset.x,y:+game.dataset.y,passenger:game.dataset.passenger,clock:document.querySelector('#society output').textContent,guide:document.querySelector('#walkingJourney:not([hidden]) span')?.textContent,bearing:document.querySelector('#bearing:not([hidden])')?.textContent,notice:document.querySelector('#status')?.textContent}:null");
 const initial=await call('Network.setCookie',{name:'__Host-xile_session',value:a.token,url:origin+'/',secure:true,path:'/'});
 assert.ok(initial.success);
 await call('Page.navigate',{url:origin+'/open-world'});
 const home=await until(async()=>{const p=await getMap();return p&&p.clock.includes('世界已暂停')&&p},'Paused view failed '+JSON.stringify(exceptions));
 assert.equal(home.passenger,undefined);
 await evalIn("document.querySelector('#trip').click();document.querySelector('#findTransitServices').click()");
 await evalIn("(()=>{const q=document.querySelector('#transport select');q.value='大学路';q.dispatchEvent(new Event('change'))})()");
 const buttons=await evalIn("Array.from(document.querySelectorAll('#transport section button'),b=>b.textContent)");
 const go='步行导航到出发站';
 assert.ok(buttons.includes(go),JSON.stringify(buttons));
 assert.ok(!buttons.includes('上车出发')&&!buttons.includes('步行到站并上车'),JSON.stringify(buttons));
 await evalIn("Array.from(document.querySelectorAll('#transport section button')).find(b=>b.textContent==="+JSON.stringify(go)+").click()");
 const guided=await until(async()=>{const p=await getMap();return p?.bearing&&p},'No visible station arrow or distance');
 assert.match(guided.bearing,/^[→↘↓↙←↖↑↗] .+ · (?:不足 1|[0-9.]+) (?:m|km)/);
 const moved=await until(async()=>{const p=await getMap();return p&&!p.passenger&&(p.x!==home.x||p.y!==home.y)&&p},'The walker never left home while shared world paused');
 const station=await until(async()=>{const p=await getMap();return p?.guide?.includes('已到上车点')&&p},'The walk never reached the physical platform');
 assert.equal(station.passenger,undefined);
 const chosen=await evalIn("(()=>{const b=[...document.querySelectorAll('#places [data-place]')].find(b=>b.dataset.place!=='bus'&&!b.dataset.place.startsWith('stop')&&!b.classList.contains('selected'));if(!b)return null;const name=b.textContent;b.click();return name})()");
 assert.ok(chosen,JSON.stringify({station,choices:await evalIn("[...document.querySelectorAll('#places [data-place]')].map(b=>[b.dataset.place,b.textContent])")}));
 const landmark=await until(async()=>{const p=await getMap();return p?.bearing?.includes(chosen)&&p},'The local landmark '+chosen+' did not show arrow and distance');
 assert.match(landmark.bearing,/^[→↘↓↙←↖↑↗] .+ · .+ m/);
 assert.deepEqual(exceptions,[]);
 console.log(JSON.stringify({home:[home.x,home.y],firstBearing:guided.bearing,walking:[moved.x,moved.y],station:[station.x,station.y],landmarkBearing:landmark.bearing,boarded:false,exceptions:[]}));
}finally{
 sock?.close();child.kill('SIGTERM');await sleep(300);child.kill('SIGKILL');
 server.closeAllConnections();await new Promise(r=>server.close(r));env.db.close();await rm(dir,{recursive:true,force:true})
}
