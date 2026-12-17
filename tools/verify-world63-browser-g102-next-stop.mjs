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
const until=async(fn,msg,ms=36000)=>{const stop=Date.now()+ms;while(Date.now()<stop){const v=await fn();if(v)return v;await sleep(75)}throw Error(msg)};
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
  location:c.dataset.location,cabin:c.dataset.cabin??null,railView:c.dataset.railView??null,x:Number(c.dataset.x),y:Number(c.dataset.y),visible:getComputedStyle(c).visibility==='visible'}:null})()`);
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
  await call('Input.dispatchMouseEvent',{type:'mousePressed',button:'left',clickCount:1,...hit});
  await call('Input.dispatchMouseEvent',{type:'mouseReleased',button:'left',clickCount:1,...hit});
 };
 const opened="document.querySelector('#trainHud .railJourneyToggle')";
 const toggle="document.querySelector('[data-rail-camera-toggle]')";
 const askExpr="Array.from(document.querySelectorAll('#trainHud .railCabinInteraction button')).find(b=>b.textContent=== "+JSON.stringify('向'+auth.passenger+'问下一站')+")";
 const readAsk=()=>evalIn(`(()=>{const b=${askExpr};return b?{visible:b.getBoundingClientRect().height>0,
  disabled:b.disabled,text:b.textContent,reply:b.parentElement.querySelector('output:last-of-type')?.textContent}:null})()`);
 await click(opened);
 const outside=await until(readAsk,'G102 inquiry control was not constructed');
 assert.equal(outside.visible,false,'No outside-view inquiry');
 await click(toggle);
 const aisle=await until(async()=>{const p=await map();return p?.cabin==='高铁'&&p},'Did not actually enter cabin');
 assert.deepEqual([aisle.x,aisle.y],[420,402]);
 const far=await readAsk();assert.ok(far.visible&&far.disabled,'Inquiry must require proximity');
 const dispatch=(type,key)=>call('Input.dispatchKeyEvent',{type,key,code:key});
 const step=async(key,arrived)=>{
  await dispatch('keyDown',key);
  try{return await until(async()=>{const p=await map();return p?.cabin==='高铁'&&arrived(p)&&p},'Cabin movement did not reach '+key,8000)}
  finally{await dispatch('keyUp',key)}
 };
 // Around the seat bank, through the walkable cross-aisle. No synthetic UI presence writes.
 await step('ArrowUp',p=>p.y<=270);
 const seat=await step('ArrowLeft',p=>p.x<=320&&Math.hypot(p.x-311,p.y-265)<18);
 const presence=await until(()=>{
  const p=env.db.prepare('SELECT room,x,y FROM society_presence WHERE actor=?').get(a.id);
  return p?.room===aisle.location+':1'&&Math.hypot(p.x-300,p.y-225)<55&&Math.hypot(p.x-311,p.y-265)<18&&p
 },'Actual authoritative cabin presence not within range',4500);
 const ready=await readAsk();assert.ok(ready.visible&&!ready.disabled,'Near-seat inquiry should now be clickable');
 const snapshot=(token=a.token)=>accepted(api,null,token).then(r=>r.json());
 const starting=(await snapshot()).me.railJourney;assert.equal(starting.id,auth.id);
 const balance=()=>env.db.prepare('SELECT deposit FROM bank_accounts WHERE user_id=?').get(a.id).deposit;
 const beforeBalance=balance();
 await click(askExpr);
 const finished=await until(async()=>{const v=(await snapshot()).me.railJourney;return v?.nextStopInquiry&&v},'Real owner inquiry did not commit',4300);
 const reply=finished.nextStopInquiry;
 assert.equal(reply.passenger,auth.passenger);assert.equal(reply.station,to);assert.ok(reply.answer.includes(to));
 assert.equal(finished.id,auth.id);assert.equal(finished.departMotion,auth.departMotion);assert.equal(finished.arriveMotion,auth.arriveMotion);
 assert.equal(finished.scene,starting.scene);assert.equal(finished.spoke,starting.spoke);
 const locked=await until(async()=>{const v=await readAsk();return v?.visible&&v.disabled&&v.reply===reply.answer&&v},'Actual passenger reply not displayed/locked');
 await click(askExpr); // hardware-style repeat click on disabled native control
 const otherSession=(await snapshot(token2)).me.railJourney;
 assert.deepEqual(otherSession.nextStopInquiry,reply);assert.equal(otherSession.arriveMotion,auth.arriveMotion);
 assert.equal(balance(),beforeBalance);assert.equal(balance(),123);
 assert.equal(posts.filter(p=>p.operation==='askNextStop').length,1);
 assert.equal(posts.find(p=>p.operation==='askNextStop').status,200);
 assert.equal(posts.find(p=>p.operation==='askNextStop').journey,auth.id);
 assert.deepEqual(env.db.prepare("SELECT delta FROM society_receipts WHERE actor=? AND json_extract(command,'$.op')='askNextStop'").all(a.id).map(x=>x.delta),[0]);
 if(process.env.RAIL_QA_SCREENSHOT){
  const screenshot=await call('Page.captureScreenshot',{format:'png'});
  await writeFile(process.env.RAIL_QA_SCREENSHOT,Buffer.from(screenshot.data,'base64'));
 }
 assert.deepEqual(exceptions,[]);
 console.log(JSON.stringify({from,to,viewport:'390x844',outside,aisle,far,seat,presence,locked,reply,
  deadlineOriginal:auth.arriveMotion,deadlineFinal:finished.arriveMotion,balance:balance(),posts,exceptions}));

}finally{
 sock?.close();child.kill('SIGTERM');await sleep(300);child.kill('SIGKILL');
 server.closeAllConnections();await new Promise(r=>server.close(r));env.db.close();await rm(dir,{recursive:true,force:true})
}
