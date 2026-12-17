import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {spawn} from 'node:child_process';
import {mkdtemp,readFile,rm,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {setTimeout as sleep} from 'node:timers/promises';
import {sandbox,guest} from '../development/society/preview.mjs';
import {initializePausedNationalWorld} from '../development/society/fresh-national-world.mjs';
import {newBlankPlayer} from '../development/society/player-shape.mjs';
import {hash} from '../development/society/worker.mjs';
import {connections,terminals,railAxes} from '../site/city2d-hubs.js';
import {blockKey} from '../site/city2d-grid.js';
import {metro2Gate} from '../site/city2d-corridors.js';
import {consist} from '../site/city2d-terminal.js';
import {trainPosition} from '../site/city2d-alignment.js';

assert.equal(process.env.CITY_NATIONAL,'1');
const [, ,bundle,chrome]=process.argv;
assert.ok(bundle&&chrome,'Pass the built Worker and local Chromium/headless-shell executable');
const {default:edge}=await import(pathToFileURL(resolve(bundle)).href);
const env=sandbox(),raw=1802479753842;
Object.assign(env,{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',
 WORLD_CLOCK:{fetch:()=>Response.json({worldMs:raw,paused:true,rate:0,revision:1})}});
const a=await guest(env.db,123),token2=crypto.randomUUID();
env.db.prepare("INSERT INTO sessions VALUES(?,?,'2099-01-01','')").run(await hash(token2),a.id);
env.db.prepare("INSERT INTO society_entities VALUES('people',?,0,?)").run(a.id,JSON.stringify(newBlankPlayer()));
assert.equal((await initializePausedNationalWorld(env,{worldMs:raw,revision:1})).ok,true);
env.db.prepare("UPDATE society_entities SET body=? WHERE kind='people' AND entity_id=?")
 .run(JSON.stringify({...newBlankPlayer(),cid:'qa-rail-rider',generation:2,energy:64}),a.id);
// Seed only the accepted visual gate position. The real existing owner route
// below issues the passage; no fabricated railJourney, external service or history.
const api='/api/world/world63/society',line=connections.find(v=>v.name==='G102'&&v.mode==='高铁');
assert.ok(line);
const [to,from]=line.path,station=terminals.find(t=>t.name===from),axis=railAxes.find(l=>l.name===line.name);
const motion0=35000000000;
const clock={worldMs:raw,motionMs:motion0,paused:false,rate:1.5,revision:3,protocol:'world63-dual-phase-v1'};
Object.assign(env,{WORLD63_DUAL_PHASE:'cutover-v1',WORLD_CLOCK:{fetch:()=>{
 return Response.json(clock)
 }}});
const sampleAt=t=>{clock.motionMs=motion0+t;clock.worldMs=raw+Math.floor(1.5*t)};
const posts=[];
let origin;
const server=createServer(async(req,res)=>{
 try{
  const url=new URL(req.url,origin);
  assert.equal(url.origin,origin);
  const chunks=[];for await (const chunk of req)chunks.push(chunk);
  const body=Buffer.concat(chunks);
  if(url.pathname==='/phone'&&req.method==='GET'){
   const phone=await readFile(new URL('../site/phone.html',import.meta.url));
   res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});res.end(phone);return
  }
  const response=await edge.fetch(new Request(url,{method:req.method,headers:req.headers,...(body.length?{body}:{})}),env);
  const packet=Buffer.from(await response.arrayBuffer());
  if(url.pathname===api&&req.method==='POST'){
   const cmd=JSON.parse(body.toString());
   if(cmd.type==='railLife')posts.push({operation:cmd.op,status:response.status,line:cmd.line,
    journey:cmd.journey,request:cmd.request});
  }
  res.writeHead(response.status,Object.fromEntries(response.headers));res.end(packet)
 }catch(e){console.error(e);res.writeHead(500);res.end()}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));origin='http://127.0.0.1:'+server.address().port;
const accepted=(path,body,token=a.token)=>fetch(origin+path,{method:body?'POST':'GET',headers:{
 Cookie:'__Host-xile_session='+token,Origin:origin,'Content-Type':'application/json','X-Xile-Map-Mode':'national-63'
},...(body?{body:JSON.stringify(body)}:{})});
const gate=await accepted(api+'/presence',{room:'metro-'+blockKey(station.i,station.j)+':1',x:metro2Gate.x,y:metro2Gate.y});
assert.equal(gate.status,200,'official fixture gate posting was not accepted');
const board=await accepted(api,{type:'railLife',op:'board',line:line.name,from,to,request:'qa-g102-official-board'});
assert.equal(board.status,200,'official railway action did not issue a journey');
const auth=(await board.json()).me.railJourney;
assert.equal(auth.departMotion,motion0);
const dir=await mkdtemp(join(tmpdir(),'xile-g102-rail-browser.'));
const child=spawn(chrome,['--no-sandbox','--disable-dev-shm-usage','--disable-background-networking',
 '--disable-gpu','--single-process','--no-proxy-server','--remote-debugging-port=0','--user-data-dir='+dir,'about:blank'],{stdio:['ignore','ignore','pipe']});
let stderr='';
child.stderr.on('data',x=>stderr=(stderr+x).slice(-5000));
const until=async(fn,msg,ms=36000)=>{const stop=Date.now()+ms;while(Date.now()<stop){const v=await fn();if(v)return v;await sleep(20)}throw Error(msg)};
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
 const setCookie=async value=>assert.equal((await call('Network.setCookie',{name:'__Host-xile_session',value,url:origin+'/',secure:true,path:'/'})).success,true);
 {
  await call('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:2,mobile:true});
  await call('Emulation.setTouchEmulationEnabled',{enabled:true});
 }
 const map=()=>evalIn(`(()=>{const c=document.querySelector('#game');return c?{train:c.dataset.train,chainage:Number(c.dataset.chainage),
  location:c.dataset.location,cabin:c.dataset.cabin??null,railView:c.dataset.railView??null,windowSide:c.dataset.g102Window??null,x:Number(c.dataset.x),y:Number(c.dataset.y),visible:getComputedStyle(c).visibility==='visible'}:null})()`);
 const follow=async ms=>{
  const target=trainPosition(axis,from,ms/(line.seconds*1000),0,consist.pitch);
  return until(async()=>{
   const frame=await map();
   return frame?.visible&&frame.train===line.name&&Math.abs(frame.chainage-target.at)<Math.max(4500,axis.length*3/line.seconds)&&frame;
  },'G102 camera did not follow the confirmed in-flight position '+JSON.stringify(exceptions));
 };
 const firstMs=8000;
 sampleAt(firstMs);await setCookie(a.token);
 await call('Page.navigate',{url:origin+'/open-world'});
 await follow(firstMs);
 const click=async expression=>{
  const hit=await evalIn(`(()=>{const b=${expression};if(!b)return null;b.scrollIntoView({block:'nearest'});
   const r=b.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2};})()`);
  assert.ok(hit&&hit.x>0&&hit.y>0,'camera control must be visible');
  await call('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[hit]});
  await call('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
 };
 const opened="document.querySelector('#trainHud .railJourneyToggle')";
 const toggle="document.querySelector('[data-rail-camera-toggle]')";

 const win="Array.from(document.querySelectorAll('#trainHud button')).find(b=>b.textContent.includes('看窗外'))";
 const leave="Array.from(document.querySelectorAll('button')).find(b=>b.textContent==='离开车窗')";
 await click(opened);await click(toggle);
 const aisle=await until(async()=>{const p=await map();return p?.cabin==='高铁'&&p},'Did not enter cabin');
 assert.deepEqual([aisle.x,aisle.y],[420,402]);
 assert.equal(await evalIn(win+'?.disabled'),true,'should not be able to see out from aisle');
 const dispatch=(type,key)=>call('Input.dispatchKeyEvent',{type,key,code:key});
 const step=async(key,arrived)=>{
  await dispatch('keyDown',key);
  try{return await until(async()=>{const p=await map();return p?.cabin==='高铁'&&arrived(p)&&p},'Cabin movement did not reach '+key+' '+JSON.stringify(await map()),8000)}
  finally{await dispatch('keyUp',key)}
 };
 await step('ArrowUp',p=>p.y<=268&&p.y>=252);
 await step('ArrowLeft',p=>Math.abs(p.x-256)<9);
 const ready=await until(async()=>await evalIn(win+'?.disabled')===false&&await map(),'No reachable window control '+JSON.stringify(await map()));
 await click(win);
 const firstWindow=await until(async()=>{const p=await map();return p?.railView==='window'&&p.windowSide==='left'&&p},'Did not render left window '+JSON.stringify(await map()));
 assert.ok(Number.isFinite(firstWindow.chainage));
 const screen=await call('Page.captureScreenshot',{format:'png'});
 await writeFile('/workspace/shared/xile-r47-window-active.png',Buffer.from(screen.data,'base64'));
 sampleAt(firstMs+3200);
 const later=await until(async()=>{const v=await map();return v?.windowSide==='left'&&Math.abs(v.chainage-firstWindow.chainage)>50&&v},'No authoritative train motion in window');
 assert.ok(Math.abs(later.chainage-firstWindow.chainage)>50);
 await click(leave);
 const back=await until(async()=>{const p=await map();return p?.cabin==='高铁'&&!p.windowSide&&p},'Could not return to cabin');
 assert.deepEqual([back.x,back.y],[ready.x,ready.y]);
 const snapshot=await accepted(api,null,a.token).then(r=>r.json());
 assert.equal(snapshot.me.railJourney.id,auth.id);assert.equal(snapshot.me.railJourney.arriveMotion,auth.arriveMotion);
 assert.equal(env.db.prepare('SELECT deposit FROM bank_accounts WHERE user_id=?').get(a.id).deposit,123);
 assert.deepEqual(exceptions,[]);
 console.log(JSON.stringify({from,to,aisle,ready,firstWindow,later,back,exceptions,unchangedArrival:auth.arriveMotion}));

}finally{
 sock?.close();child.kill('SIGTERM');await sleep(300);child.kill('SIGKILL');
 server.closeAllConnections();await new Promise(r=>server.close(r));env.db.close();await rm(dir,{recursive:true,force:true})
}
