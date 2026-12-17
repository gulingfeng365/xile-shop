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
const env=sandbox(),raw=1802479753842;let clockPaused=true;
Object.assign(env,{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',
 WORLD_CLOCK:{fetch:()=>Response.json({worldMs:raw,paused:clockPaused,rate:clockPaused?0:50,revision:1})}});
const a=await guest(env.db),b=await guest(env.db);
env.db.prepare("INSERT INTO society_entities VALUES('people',?,0,?)").run(a.id,JSON.stringify(newBlankPlayer()));
assert.equal((await initializePausedNationalWorld(env,{worldMs:raw,revision:1})).ok,true);
for(const migration of ['nutrition','practice-rounds'])
 env.db.exec(await readFile(new URL('../database/migrations/'+migration+'.sql',import.meta.url),'utf8'));
for(const [actor,item,name,qty] of [[a,'apple','苹果',4],[b,'water','清水',2]]){
 env.db.prepare("INSERT INTO orders VALUES(?,?,?,18,'')").run('order-'+actor.id,actor.id,'order');
 env.db.prepare("INSERT INTO order_items VALUES(?,?,?,?,18,?,18)").run(actor.id,'order-'+actor.id,item,name,qty);
}
env.db.prepare("INSERT INTO nutrition_consumption(user_id,request_id,product_id,food_kind,quantity,satiation_delta,thirst_delta,satiation_after,thirst_after,created_at) VALUES(?,?, 'apple','food',1,1,0,1,1,'')").run(a.id,crypto.randomUUID());
env.db.prepare("UPDATE society_entities SET body=json_set(body,'$.bag.6',2) WHERE kind='people' AND entity_id=?").run(a.id);
let getDelay=0,origin,postAttempts=0;
const api='/api/world/world63/society';
const testOrigin='https://isolated-cabinet-case.invalid';
clockPaused=false;
const cabinet=(path,args)=>edge.fetch(new Request(testOrigin+path,{method:'POST',headers:{
 Origin:testOrigin,'Content-Type':'application/json','X-Xile-Map-Mode':'national-63',Cookie:'__Host-xile_session='+a.token
},body:JSON.stringify(args)}),env);
assert.equal((await cabinet(api+'/presence',{room:'district-0-11:1',x:166,y:236,vehicle:false})).status,200);
const loan=await cabinet(api,{type:'counter',choice:'borrowTool',tool:'camera',firm:11,request:crypto.randomUUID()});
assert.equal(loan.status,200);
const camLoan=(await loan.json()).me.carried;assert.equal(camLoan.tool,'camera');
const server=createServer(async(req,res)=>{
 try{
  const url=new URL(req.url,origin);
  if(url.pathname===api&&req.method==='GET'&&getDelay)await sleep(getDelay);
  let body;if(req.method!=='GET'){postAttempts++;const parts=[];for await (const chunk of req)parts.push(chunk);body=Buffer.concat(parts)}
  // Never resolve a fixture request off-loopback.
  assert.equal(url.origin,origin);
  const out=await edge.fetch(new Request(url,{headers:req.headers,method:req.method,body}),env);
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
 const css=()=>evalIn("(()=>{const p=document.querySelector('#pocket');return !!p&&!p.hidden&&p.getBoundingClientRect().width>0&&p.getBoundingClientRect().height>=44})()");
 const readBag=()=>evalIn("(()=>{const d=document.querySelector('#inventory');return d?.open?{shop:[...d.querySelectorAll('#officialMapBackpack li:not(.backpackEmpty)')].map(n=>n.textContent),map:[...d.querySelectorAll('#personalMapBackpack li:not(.backpackEmpty)')].map(n=>n.textContent),supplies:!d.querySelector('section').hidden,equipment:[...d.querySelectorAll('#personalMapBackpack p')].map(x=>x.textContent),buttons:[...d.querySelectorAll('#personalMapBackpack button')].map(b=>[b.textContent,b.disabled])}:null})()");
 const navigate=async(actor)=>{
  assert.equal((await call('Network.setCookie',{name:'__Host-xile_session',value:actor.token,url:origin+'/',secure:true,path:'/'})).success,true);
  await call('Page.navigate',{url:origin+'/open-world'});
  await until(css,'Backpack button not physically visible');
  await until(()=>evalIn("document.querySelector('#society output')?.textContent.includes('世界已暂停')"),'Not a paused official map');
  await evalIn("document.querySelector('#pocket').click()");
  return until(async()=>{const bag=await readBag();return bag?.shop?.length&&bag},'Official inventory failed to load')
 };
 await call('Emulation.setDeviceMetricsOverride',{width:412,height:915,deviceScaleFactor:2,mobile:true});
 await call('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:1});
 assert.equal((await call('Network.setCookie',{name:'__Host-xile_session',value:a.token,url:origin+'/',secure:true,path:'/'})).success,true);
 await call('Page.navigate',{url:origin+'/open-world'});
 await until(css,'Backpack button not physically visible');
 await until(()=>evalIn("document.querySelector('#game')?.dataset.item==='camera' && !document.querySelector('#useItem')?.hidden"),'Authoritatively loaned camera is not in hand');
 assert.match(await evalIn("document.querySelector('#useItem').textContent"),/拍照/);
 await evalIn("document.querySelector('#useItem').click()");
 assert.equal(await evalIn("document.querySelector('#photo').open"),true);
 const photo=await evalIn("document.querySelector('#photo img').src.slice(0,22)");
 assert.equal(photo,'data:image/png;base64,');
 assert.equal(env.db.prepare("SELECT json_extract(body,'$.carried.tool') AS tool FROM society_entities WHERE kind='people' AND entity_id=?").get(a.id).tool,'camera');
 await evalIn("document.querySelector('#photo').close()");
 let prior=camLoan;
 const recognized=['camera'];
 for(const [firm,tool,label] of [[5,'flute','吹奏'],[0,'lantern','萤火']]){
  const on=(sector)=>cabinet(api+'/presence',{room:'district-0-'+sector+':1',x:166,y:236,vehicle:false});
  assert.equal((await on(prior.firm)).status,200);
  const back=await cabinet(api,{type:'counter',choice:'returnTool',tool:prior.tool,firm:prior.firm,ticket:prior.ticket,request:crypto.randomUUID()});
  assert.equal(back.status,200);
  assert.equal((await on(firm)).status,200);
  const next=await cabinet(api,{type:'counter',choice:'borrowTool',tool,firm,request:crypto.randomUUID()});
  assert.equal(next.status,200);
  prior=(await next.json()).me.carried;
  await call('Page.reload');
  await until(()=>evalIn("document.querySelector('#game')?.dataset.item==="+JSON.stringify(tool)+" && !document.querySelector('#useItem')?.hidden"),tool+' missing after reload');
  assert.equal((await evalIn("document.querySelector('#useItem').textContent")).trim(),label);
  await evalIn("document.querySelector('#useItem').click()");
  await sleep(400);
  recognized.push(tool)
 }
 assert.deepEqual(exceptions,[]);
 console.log(JSON.stringify({officialToolsInHand:recognized,photo,exceptions,postAttempts}));

}finally{
 sock?.close();child.kill('SIGTERM');await sleep(300);child.kill('SIGKILL');
 server.closeAllConnections();await new Promise(r=>server.close(r));env.db.close();await rm(dir,{recursive:true,force:true})
}
