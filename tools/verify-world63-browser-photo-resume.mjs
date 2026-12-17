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
let clockPaused=true,clockSamplingAt;
Object.assign(env,{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',
 WORLD_CLOCK:{fetch:()=>Response.json({worldMs:clockPaused?raw:raw+Math.max(0,Date.now()-clockSamplingAt)*50,paused:clockPaused,rate:clockPaused?0:50,revision:clockPaused?1:2})}});
const a=await guest(env.db);
env.db.prepare("INSERT INTO society_entities VALUES('people',?,0,?)").run(a.id,JSON.stringify(newBlankPlayer()));
assert.equal((await initializePausedNationalWorld(env,{worldMs:raw,revision:1})).ok,true);
clockSamplingAt=Date.now();clockPaused=false;
const api='/api/world/world63/society';
const testOrigin='http://127.0.0.1';
const cabinet=(path,args)=>edge.fetch(new Request(testOrigin+path,{method:'POST',headers:{
 Origin:testOrigin,'Content-Type':'application/json','X-Xile-Map-Mode':'national-63',Cookie:'__Host-xile_session='+a.token
},body:JSON.stringify(args)}),env);
assert.equal((await cabinet(api+'/presence',{room:'district-0-11:1',x:166,y:236,vehicle:false})).status,200);
const loan=await cabinet(api,{type:'counter',choice:'borrowTool',tool:'camera',firm:11,request:crypto.randomUUID()});
assert.equal(loan.status,200);
const camLoan=(await loan.json()).me.carried;assert.equal(camLoan.tool,'camera');
if (process.env.PHOTO_FIXTURE_ONLY==='1'){
 console.log(JSON.stringify({authenticatedBorrow:true,tool:camLoan.tool,firm:camLoan.firm}));
 env.db.close();process.exit(0)
}
let origin;
const server=createServer(async(req,res)=>{
 try{
  const url=new URL(req.url,origin);
  let body;if(req.method!=='GET'){const parts=[];for await (const chunk of req)parts.push(chunk);body=Buffer.concat(parts)}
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
 await call('Emulation.setDeviceMetricsOverride',{width:412,height:915,deviceScaleFactor:1,mobile:true});
 await call('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:1});
 const evalIn=async expression=>{
  try {
   const x=await call('Runtime.evaluate',{expression,returnByValue:true});
   if(x.exceptionDetails)throw Error(x.exceptionDetails.exception?.description??x.exceptionDetails.text);
   return x.result.value
  }catch(e){if(/Cannot find context|Inspected target navigated or closed/.test(e.message))return null;throw e}
 };
 const map=()=>evalIn(`(()=>{
   const game=document.querySelector('#game'),guide=document.querySelector('#walkingJourney:not([hidden])');
   return game?.dataset.x?{x:+game.dataset.x,y:+game.dataset.y,item:game.dataset.item,
     photo:document.querySelector('#photo').open,guide:guide?.querySelector('span')?.textContent,
     guideCard:guide?.textContent,notice:document.querySelector('#status')?.textContent}:null
 })()`);
 const delta=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
 const tap=async selector=>{
  const point=await evalIn(`(()=>{
   const e=document.querySelector(${JSON.stringify(selector)});
   if(!e||e.hidden||e.disabled||!e.getClientRects().length)return;
   e.scrollIntoView({block:'nearest'});const r=e.getBoundingClientRect();
   const x=r.x+r.width/2,y=r.y+r.height/2;
   return e.contains(document.elementFromPoint(x,y))?{x,y}:null
  })()`);
  assert.ok(point,'Touch target not visible/hit-testable: '+selector);
  await call('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{...point,id:1}]});
  await call('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
 };
 assert.equal((await call('Network.setCookie',{name:'__Host-xile_session',value:a.token,url:origin+'/',secure:true,path:'/'})).success,true);
 await call('Page.navigate',{url:origin+'/open-world'});
 const home=await until(async()=>{const p=await map();return p?.item==='camera'&&p},'Real camera loan failed to equip from server');
 await tap('#trip');await tap('#walkTrip');await tap('#findMapDestination');
 await call('Input.insertText',{text:'总统府'});
 await until(()=>evalIn("document.querySelector('#destinationSearchResults button')?.dataset.destination==='door:road-965543380'"),'Real palace entrance not indexed');
 await tap('#destinationSearchResults button');
 const inMotion=await until(async()=>{const p=await map();return p?.guide?.includes('总统府')&&delta(p,home)>12&&p},'Walking did not physically start');
 await tap('#useItem');
 await until(()=>evalIn("document.querySelector('#photo[open] img')?.src.startsWith('data:image/png;base64,')"),'Player did not take an actual canvas photo');
 const atPhoto=await map();
 assert.ok(atPhoto.photo&&atPhoto.guide?.includes('总统府'),JSON.stringify(atPhoto));
 await sleep(1200);const held=await map();
 assert.deepEqual([held.x,held.y,held.guide],[atPhoto.x,atPhoto.y,atPhoto.guide]);
 await tap('#photo button[aria-label="关闭照片"]');
 const resumed=await until(async()=>{const p=await map();return !p?.photo&&p?.guide===inMotion.guide&&delta(p,held)>12&&p},'Closing the photo did not resume the same walking route',9000);
 assert.ok(delta(resumed,held)<160,'Unexpected position jump');
 const loanState=env.db.prepare("SELECT json_extract(body,'$.carried.tool') AS tool,json_extract(body,'$.carried.ticket') AS ticket FROM society_entities WHERE kind='people' AND entity_id=?").get(a.id);
 assert.deepEqual({...loanState},{tool:'camera',ticket:camLoan.ticket});
 assert.deepEqual(exceptions,[]);
 console.log(JSON.stringify({home,inMotion,atPhoto,held,resumed,resumeDistance:delta(resumed,held)}))
}finally{
 sock?.close();child.kill('SIGTERM');await sleep(300);child.kill('SIGKILL');
 server.closeAllConnections();await new Promise(r=>server.close(r));env.db.close();await rm(dir,{recursive:true,force:true})
}
