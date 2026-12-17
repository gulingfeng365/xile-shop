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
let paused=true;
Object.assign(env,{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',
 WORLD_CLOCK:{fetch:()=>Response.json({worldMs:raw,paused,rate:paused?0:50,revision:1})}});
const a=await guest(env.db),b=await guest(env.db);
env.db.prepare("INSERT INTO society_entities VALUES('people',?,0,?)").run(a.id,JSON.stringify(newBlankPlayer()));
assert.equal((await initializePausedNationalWorld(env,{worldMs:raw,revision:1})).ok,true);
for(const migration of ['nutrition','practice-rounds'])
 env.db.exec(await readFile(new URL('../database/migrations/'+migration+'.sql',import.meta.url),'utf8'));
paused=false;
for(const [actor,item,name,qty] of [[a,'notes','纸上旅行笔记本',1],[b,'water','清水',2]]){
 env.db.prepare("INSERT INTO orders VALUES(?,?,?,18,'')").run('order-'+actor.id,actor.id,'order');
 env.db.prepare("INSERT INTO order_items VALUES(?,?,?,?,18,?,18)").run(actor.id,'order-'+actor.id,item,name,qty);
}
let origin,notebookReads=0,journalReads=0;
const api='/api/world/world63/society';
const server=createServer(async(req,res)=>{
 try{
  const url=new URL(req.url,origin);
  if(url.pathname===api+'/official-backpack'&&url.searchParams.get('sku')==='notes')notebookReads++;
  if(url.pathname===api&&url.searchParams.get('feed')==='personal-journal')journalReads++;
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
 await call('Emulation.setDeviceMetricsOverride',{width:412,height:915,deviceScaleFactor:1,mobile:true});
 const evalIn=async expression=>{try{
  const x=await call('Runtime.evaluate',{expression,returnByValue:true});
  if(x.exceptionDetails)throw Error(x.exceptionDetails.exception?.description??x.exceptionDetails.text);
  return x.result.value
 }catch(e){if(/Cannot find context|Inspected target navigated or closed/.test(e.message))return null;throw e}};
 const css=()=>evalIn("(()=>{const p=document.querySelector('#pocket');return !!p&&!p.hidden&&p.getBoundingClientRect().width>0&&p.getBoundingClientRect().height>=44})()");
 const readBag=()=>evalIn("(()=>{const d=document.querySelector('#inventory');return d?.open?{shop:[...d.querySelectorAll('#officialMapBackpack li:not(.backpackEmpty)')].map(n=>n.textContent),map:[...d.querySelectorAll('#personalMapBackpack li:not(.backpackEmpty)')].map(n=>n.textContent),supplies:!d.querySelector('section').hidden}:null})()");
 const navigate=async(actor)=>{
  assert.equal((await call('Network.setCookie',{name:'__Host-xile_session',value:actor.token,url:origin+'/',secure:true,path:'/'})).success,true);
  await call('Page.navigate',{url:origin+'/open-world'});
  await until(css,'Backpack button not physically visible');
  await until(()=>evalIn("document.querySelector('#society output')?.textContent.includes('50 倍时间')||document.querySelector('#society output')?.textContent.includes('暂无地图存档')"),'Not an operational official map');
  await evalIn("document.querySelector('#pocket').click()");
  return until(async()=>{const bag=await readBag();return bag?.shop?.length&&bag},'Official inventory failed to load')
 };
 const first=await navigate(a);
 assert.match(first.shop.join('\n'),/纸上旅行笔记本 × 1/);
 const take="Array.from(document.querySelectorAll('#officialMapBackpack button')).find(n=>n.textContent==='拿出旅行笔记本'&&!n.disabled)";
 await until(()=>evalIn("!!("+take+")"),'Owned notebook action missing');
 await evalIn(take+'.click()');
 await until(()=>evalIn("document.querySelector('#game').dataset.item==='owned-notebook'&&!document.querySelector('#useItem').hidden"),'Notebook was not held');
 await evalIn("document.querySelector('#useItem').click()");
 await until(()=>evalIn("document.querySelector('#society').open&&document.querySelector('#society section').textContent.includes('正式个人记录')"),'Owned notebook did not open the journal');
 await until(()=>evalIn("document.querySelector('#society section').textContent.includes('暂无已留存的记录。')"),'Official journal read did not complete');
 assert.equal(notebookReads,2);assert.ok(journalReads>0);
 const second=await navigate(b);
 assert.deepEqual(second.shop,['清水 × 2']);
 assert.equal(await evalIn("Array.from(document.querySelectorAll('#officialMapBackpack button')).some(n=>n.textContent.includes('旅行笔记本'))"),false);
 assert.notEqual(await evalIn("document.querySelector('#game').dataset.item"),'owned-notebook');
 assert.equal(env.db.prepare("SELECT COUNT(*) AS n FROM nutrition_consumption").get().n,0);
 assert.equal(env.db.prepare("SELECT COUNT(*) AS n FROM order_items WHERE product_id='notes'").get().n,1);
 assert.deepEqual(exceptions,[]);
 console.log(JSON.stringify({owner:first,other:second,notebookReads,journalReads,inventoryWrites:0,exceptions}));

}finally{
 sock?.close();child.kill('SIGTERM');await sleep(300);child.kill('SIGKILL');
 server.closeAllConnections();await new Promise(r=>server.close(r));env.db.close();await rm(dir,{recursive:true,force:true})
}
