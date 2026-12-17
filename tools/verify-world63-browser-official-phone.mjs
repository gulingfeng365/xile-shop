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

assert.equal(process.env.CITY_NATIONAL,'1');
const [, ,bundle,chrome]=process.argv;
assert.ok(bundle&&chrome,'Pass the built Worker and local Chromium/headless-shell executable');
const {default:edge}=await import(pathToFileURL(resolve(bundle)).href);
const env=sandbox(),raw=1802479753842;
Object.assign(env,{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',
 WORLD_CLOCK:{fetch:()=>Response.json({worldMs:raw,paused:true,rate:0,revision:1})}});
const actor=await guest(env.db);
assert.equal((await initializePausedNationalWorld(env,{worldMs:raw,revision:1})).ok,true);
for(const migration of ['public-uid','telecom-sim'])
 env.db.exec(await readFile(new URL('../database/migrations/'+migration+'.sql',import.meta.url),'utf8'));
const publicUid=env.db.prepare("SELECT public_uid FROM player_uids WHERE user_id=?").get(actor.id).public_uid;
env.db.prepare("INSERT INTO telecom_profiles(user_id,identity_at,sim_at) VALUES(?, 'test','test')").run(actor.id);
const {default:official}=await import('../site/_worker.js');
const contentTypes={html:'text/html',css:'text/css',js:'text/javascript',svg:'image/svg+xml'};
env.ASSETS={async fetch(request){
 const {pathname}=new URL(request.url);
 const name=pathname.slice(1)+(pathname.includes('.')?'':'.html');
 if(!/^[a-z0-9_-]+[.](html|css|js|svg)$/.test(name))return new Response(null,{status:404});
 try{return new Response(await readFile(new URL('../site/'+name,import.meta.url)),{headers:{'Content-Type':contentTypes[name.split('.').at(-1)]}})}
 catch{return new Response(null,{status:404})}
}};
let origin;let telecomPosts=0;const telecomReceipts=[];
const server=createServer(async(req,res)=>{
 try{
  const url=new URL(req.url,origin);
  assert.equal(url.origin,origin);
  if(req.method!=='GET'){if(url.pathname.startsWith('/api/telecom'))telecomPosts++;res.writeHead(405);res.end();return}
  const isMap=/^\/(open-world|world63-assets\/|api\/world\/world63\/)/.test(url.pathname);
  const out=await (isMap?edge:official).fetch(new Request(url,{headers:req.headers}),env,{waitUntil(){},passThroughOnException(){}});
  if(url.pathname==='/api/telecom')telecomReceipts.push(out.status);
  res.writeHead(out.status,Object.fromEntries(out.headers));res.end(Buffer.from(await out.arrayBuffer()))
 }catch(e){console.error(e);res.writeHead(500);res.end()}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));origin='http://127.0.0.1:'+server.address().port;
const dir=await mkdtemp(join(tmpdir(),'xile-official-phone-browser.'));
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
 await call('Emulation.setDeviceMetricsOverride',{width:320,height:740,deviceScaleFactor:2,mobile:true});
 await call('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:1});
 assert.equal((await call('Network.setCookie',{name:'__Host-xile_session',value:actor.token,url:origin+'/',secure:true,path:'/'})).success,true);
 await call('Page.navigate',{url:origin+'/open-world'});
 const entry=await until(()=>evalIn(`(()=>{const map=document.querySelector('#world63PhoneLink'),box=map?.getBoundingClientRect();
  if(!box?.width)return null;
  return {href:map.getAttribute('href'),rel:map.rel,target:map.target,h:box.height,left:box.left,right:box.right}})()`),'Authenticated map phone not visible');
 assert.deepEqual([entry.href,entry.rel,entry.target],['/phone','noopener noreferrer','_blank']);assert.ok(entry.h>=44&&entry.right<=320);
 const clicks=await evalIn('document.querySelector("#world63PhoneLink").getBoundingClientRect().toJSON()');
 const tap={x:clicks.x+clicks.width/2,y:clicks.y+clicks.height/2};
 await call('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[tap]});
 await call('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
 const phone=await until(async()=> (await fetch('http://127.0.0.1:'+port+'/json/list').then(r=>r.json())).find(x=>x.url===origin+'/phone'),'No actual separate official phone tab');
 assert.equal(await evalIn('location.pathname'),'/open-world');
 assert.equal(await evalIn('document.getElementById("streetPhoneDialog").open'),false);
 const old=sock;
 sock=new WebSocket(phone.webSocketDebuggerUrl);
 await new Promise((r,j)=>{sock.addEventListener('open',r,{once:true});sock.addEventListener('error',j,{once:true})});
 sock.addEventListener('message',e=>{const o=JSON.parse(e.data);if(o.id){const p=pending.get(o.id);pending.delete(o.id);o.error?p.reject(Error(JSON.stringify(o.error))):p.resolve(o.result)}if(o.method==='Runtime.exceptionThrown')exceptions.push(o.params.exceptionDetails.text)});
 old.close();
 await call('Runtime.enable');await call('Page.enable');await call('Network.enable');
 assert.equal(await evalIn('window.opener===null'),true);
 await until(()=>evalIn('Boolean(document.querySelector("#phone-clock")?.dateTime)'),'Official phone root missing');
 await evalIn('document.querySelector(\'[data-app="telecom"]\').click()');
 const sim=await until(()=>evalIn(`(()=>{const d=document.querySelector('#phone-frame-host iframe')?.contentDocument;const n=d?.querySelector('#telecom-number')?.textContent;return n?.startsWith('G-')?n:null})()`),'Official communications did not show the signed-in simulated SIM',9000).catch(async e=>{console.error(await evalIn(`[location.pathname,document.querySelector('#phone-frame-status')?.textContent,document.querySelector('#phone-frame-host iframe')?.contentDocument?.querySelector('#telecom-note')?.textContent]`),telecomReceipts,exceptions);throw e});
 assert.equal(sim,'G-'+(100000+publicUid));
 assert.ok(telecomReceipts.includes(200));
 await call('Network.deleteCookies',{name:'__Host-xile_session',url:origin+'/'});
 await call('Page.navigate',{url:origin+'/telecom'});
 await until(()=>evalIn('location.pathname==="/telecom"&&document.getElementById("telecom-signed-out")?.hidden===false'),'Signed-out telecom UI did not deny');
 assert.ok(telecomReceipts.includes(401));
 assert.equal(telecomPosts,0);
 assert.equal(env.db.prepare('SELECT COUNT(*) AS n FROM telecom_sms').get().n,0);
 assert.equal(env.db.prepare('SELECT COUNT(*) AS n FROM telecom_calls').get().n,0);
 assert.deepEqual(exceptions,[]);
 console.log(JSON.stringify({viewport:'320x740',authenticated:true,phoneNewTab:true,mapIntact:true,sim:signedFixture(sim),unauthenticated:401,telecomPosts,exceptions}));
 function signedFixture(value){return value.startsWith('G-')?'same isolated SIM':'different'}

}finally{
 sock?.close();child.kill('SIGTERM');await sleep(300);child.kill('SIGKILL');
 server.closeAllConnections();await new Promise(r=>server.close(r));env.db.close();await rm(dir,{recursive:true,force:true})
}
