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
 await call('Page.enable');await call('Runtime.enable');await call('Network.enable');
 const evalIn=async expression=>{try{
  const x=await call('Runtime.evaluate',{expression,returnByValue:true});
  if(x.exceptionDetails)throw Error(x.exceptionDetails.exception?.description??x.exceptionDetails.text);
  return x.result.value
 }catch(e){if(/Cannot find context|Inspected target navigated or closed/.test(e.message))return null;throw e}};
 const getMap=()=>evalIn("document.querySelector('#game')?.dataset.x?{x:+game.dataset.x,y:+game.dataset.y,passenger:game.dataset.passenger,clock:document.querySelector('#society output').textContent,guide:document.querySelector('#walkingJourney:not([hidden]) span')?.textContent,notice:document.querySelector('#status')?.textContent,visibleBus:game.dataset.visibleBus,busVehicle:game.dataset.busVehicle}:null");
 const initial=await call('Network.setCookie',{name:'__Host-xile_session',value:a.token,url:origin+'/',secure:true,path:'/'});
 assert.ok(initial.success);
 await call('Page.navigate',{url:origin+'/open-world'});
 const home=await until(async()=>{const p=await getMap();return p&&(p.clock.includes('50 倍')||p.clock.includes('50倍'))&&p},'Running view failed '+JSON.stringify(exceptions));
 assert.equal(home.passenger,undefined);
 const initialFeet=[home.x,home.y];
 await evalIn("document.querySelector('#trip').click();document.querySelector('#findTransitServices').click()");
 const previewButton="Array.from(document.querySelectorAll('#transport button')).find(b=>b.textContent.includes('大学路 → 银杏路 · 看候车点'))";
 assert.ok(await evalIn('!!('+previewButton+')'));
 await evalIn('('+previewButton+').click()');
 const preview=await evalIn("document.querySelector('#transport section label').textContent");
 assert.match(preview,/查看线路 · 大学路 → 银杏路/);
 const afterBrowse=await getMap();
 assert.deepEqual([afterBrowse.x,afterBrowse.y],initialFeet);
 assert.equal(afterBrowse.passenger,undefined);
 const fromHere="Array.from(document.querySelectorAll('#transport button')).find(b=>b.textContent==='从当前位置规划到目的站')";
 assert.ok(await evalIn('!!('+fromHere+')'));
 await evalIn('('+fromHere+').click()');
 const byFeet=await evalIn("document.querySelector('#autoTripApproval p').textContent");
 assert.match(byFeet,/从当前位置出发。步行到 银杏路/);assert.doesNotMatch(byFeet,/自动上/);
 await evalIn("document.querySelector('#autoTripApproval button').click()");
 const left=await until(async()=>{const p=await getMap();return p&&!p.passenger&&(p.x!==home.x||p.y!==home.y)&&p},'real feet did not start walking',5000);
 // Same player, moved point, new destination: the plan starts at the
 // walking coordinates, then reaches an actual vehicle with a door.
 await evalIn("document.querySelector('#trip').click()");
 const dest="document.querySelector('#lines [data-bus-side=大学路]')";
 assert.ok(await evalIn('!!'+dest));
 await evalIn(dest+'.click()');
 const plan=await evalIn("document.querySelector('#autoTripApproval p').textContent");
 assert.match(plan,/从当前位置出发。步行到 银杏路.*银杏路公交.*不扣费/);
 assert.equal((await getMap()).passenger,undefined);
 await evalIn("document.querySelector('#autoTripApproval button').click()");
 const moving=await until(async()=>{const p=await getMap();return p&&!p.passenger&&Math.hypot(p.x-left.x,p.y-left.y)>5&&p},'real path did not continue from the moved point',6000);
 assert.deepEqual(exceptions,[]);
 console.log(JSON.stringify({initialFeet,linePreview:preview,positionUnchangedAfterBrowse:true,fromHere:byFeet,movedFeet:[left.x,left.y],plan,continuedFromNewPoint:[moving.x,moving.y],exceptions}));
}finally{
 sock?.close();child.kill('SIGTERM');await sleep(300);child.kill('SIGKILL');
 server.closeAllConnections();await new Promise(r=>server.close(r));env.db.close();await rm(dir,{recursive:true,force:true})
}
