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

assert.equal(process.env.CITY_NATIONAL,'1');
const [, ,bundle,chrome,report]=process.argv;
assert.ok(bundle&&chrome,'Pass the built Worker and local Chromium/headless-shell executable');
const {default:edge}=await import(pathToFileURL(resolve(bundle)).href);
const env=sandbox(),at=Number(process.env.PHASE??77200),raw=(Math.floor(1802479753842/50/80000)*80000+at)*50;
let anchor=Date.now();
let pause=true;
const phaseOrigin=1900, protocol='world63-dual-phase-v1';
Object.assign(env,{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD63_DUAL_PHASE:'cutover-v1',
 WORLD_CLOCK:{fetch:()=>{
  if(pause)return Response.json({worldMs:raw,paused:true,rate:0,revision:1});
  const delta=pause?0:Math.max(0,Date.now()-anchor);
  return Response.json({worldMs:raw+Math.floor(delta*1.5),motionMs:phaseOrigin+delta,
   protocol,paused:pause,rate:pause?0:1.5,revision:1})
 }}});
const a=await guest(env.db,100000);
env.db.prepare("INSERT INTO society_entities VALUES('people',?,0,?)").run(a.id,JSON.stringify(newBlankPlayer()));
assert.equal((await initializePausedNationalWorld(env,{worldMs:raw,revision:1})).ok,true);
let origin;
const api='/api/world/world63/society';
const ownerHeaders={'X-Xile-Map-Mode':'national-63','Content-Type':'application/json',Cookie:'__Host-xile_session='+a.token};
const view=await(await edge.fetch(new Request('http://127.0.0.1'+api,{headers:ownerHeaders}),env)).json();
assert.match(view.visualReturnScope,/^[a-f0-9]{64}$/);
const spot={x:7843270,y:8347480};
anchor=Date.now();pause=false;
const observed=[],network=[];
const server=createServer(async(req,res)=>{
 try{
  const url=new URL(req.url,origin);
  const tx=Date.now();let body;
  if(req.method==='POST'){const parts=[];for await(const q of req)parts.push(q);body=Buffer.concat(parts).toString()}
  if(req.method!=='GET'&&req.method!=='POST'){res.writeHead(405);res.end();return}

  // Never resolve a fixture request off-loopback.
  assert.equal(url.origin,origin);
  const h=new Headers(req.headers);
  const out=await edge.fetch(new Request(url,{headers:h,method:req.method,body}),env);
  if(url.pathname.startsWith('/api/world/world63/society'))network.push({s:tx,e:Date.now(),path:url.pathname,method:req.method,status:out.status,kind:body?JSON.parse(body).type:null});
  if(url.pathname==='/world63-assets/city2d.js'&&out.ok){
   // Observe the real map canvas call without changing any player or object state.
   const source=await out.text(),hook='if(libraryReaderPage!==null)paintLibraryReadingBook(ctx,libraryReaderPage);';
   assert.equal(source.split(hook).length,2,'Expected real in-room reading book draw');
   const patched=source.replace(hook,'if(libraryReaderPage!==null){paintLibraryReadingBook(ctx,libraryReaderPage);globalThis.__libraryDraw?.(libraryReaderPage)}');
   res.writeHead(out.status,Object.fromEntries(out.headers));res.end(patched);return;
  }
  if(url.pathname===api&&req.method==='GET'&&out.ok){
   const clock=(await out.clone().json()).trafficClock;
   assert.equal(clock.protocol,protocol);assert.equal(clock.rate,1.5);
   assert.equal(clock.worldMs,raw+Math.floor((clock.motionMs-phaseOrigin)*1.5));
   observed.push(clock);


  }
  res.writeHead(out.status,Object.fromEntries(out.headers));res.end(Buffer.from(await out.arrayBuffer()))
 }catch(e){console.error(e);res.writeHead(500);res.end()}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));origin='http://127.0.0.1:'+server.address().port;
const dir=await mkdtemp(join(tmpdir(),'xile-library-table-browser.'));
const child=spawn(chrome,['--no-sandbox','--disable-dev-shm-usage','--disable-background-networking',
 '--disable-gpu','--single-process','--no-proxy-server','--remote-debugging-port=0','--user-data-dir='+dir,'about:blank'],{stdio:['ignore','ignore','pipe']});
let stderr='';
child.stderr.on('data',x=>stderr=(stderr+x).slice(-5000));
const until=async(fn,msg,ms=26000)=>{const stop=Date.now()+ms;while(Date.now()<stop){const v=await fn();if(v)return v;await sleep(75)}throw Error(msg)};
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
 await call('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});
 await call('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:1});
 const evalIn=async expression=>{try{
  const x=await call('Runtime.evaluate',{expression,returnByValue:true});
  if(x.exceptionDetails)throw Error(x.exceptionDetails.exception?.description??x.exceptionDetails.text);
  return x.result.value
 }catch(e){if(/Cannot find context|Inspected target navigated or closed/.test(e.message))return null;throw e}};
 const getMap=()=>evalIn(`(()=>{const d=document.getElementById('game')?.dataset;
  return d?.x?{x:+d.x,y:+d.y,floor:d.floor??null,location:d.location,near:d.near,route:d.route,page:d.libraryReadingPage??null,
   action:document.getElementById('action').textContent}:null
 })()`);
 const initial=await call('Network.setCookie',{name:'__Host-xile_session',value:a.token,url:origin+'/',secure:true,path:'/'});
 assert.ok(initial.success);
 const key='xile.world63.visual-return.v1:'+view.visualReturnScope;
 const data={version:1,mode:'national-63',scene:'street',x:spot.x,y:spot.y};
 await call('Page.addScriptToEvaluateOnNewDocument',{source:'localStorage.setItem('+JSON.stringify(key)+','+JSON.stringify(JSON.stringify(data))+')'});
 await call('Page.navigate',{url:origin+'/open-world'});
 const home=await until(async()=>{const p=await getMap();return p&&p.x===data.x&&p.y===data.y&&p},'Pose failed '+JSON.stringify(exceptions));

 await evalIn(`(()=>{globalThis.__libraryPages=[];globalThis.__libraryDraw=n=>{if(__libraryPages.at(-1)!==n)__libraryPages.push(n)};return true})()`);
 const wallet=()=>({
  cash:env.db.prepare('SELECT balance FROM users WHERE id=?').get(a.id).balance,
  deposit:env.db.prepare('SELECT deposit FROM bank_accounts WHERE user_id=?').get(a.id).deposit,
  student:JSON.parse(env.db.prepare("SELECT body FROM society_entities WHERE kind='people' AND entity_id=?").get(a.id).body).students??null
 });
 const before=wallet();
 const element=probe=>evalIn(`(()=>{const e=${probe};
  if(!e||e.disabled||e.hidden)return null;
  e.scrollIntoView({block:'nearest',inline:'nearest'});
  const r=e.getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2;
  if(!r.width||!r.height||!e.contains(document.elementFromPoint(x,y)))return null;
  return {x,y}
 })()`);
 const touch=(type,point)=>call('Input.dispatchTouchEvent',
  {type,touchPoints:point?[{...point,id:1}]:[]});
 const tap=async probe=>{
  const p=await until(()=>element(probe),'Untappable '+probe,4000);
  await touch('touchStart',p);await touch('touchEnd');
 };
 const byId=id=>`document.getElementById(${JSON.stringify(id)})`;
 const byText=label=>`[...document.querySelectorAll('#placeNote[open] #rides button')].find(e=>e.textContent.trim()===${JSON.stringify(label)})`;
 const shot=async suffix=>{
  if(!report)return;
  const png=await call('Page.captureScreenshot',{format:'png',captureBeyondViewport:false});
  await writeFile(report+'.'+suffix+'.png',Buffer.from(png.data,'base64'));
 };
 const at=(near,ms=22000)=>until(async()=>{
  const p=await getMap();return p?.near===near&&p.route==='idle'&&p
 },'Never walked to '+near,ms);
 const floor=n=>until(async()=>{const p=await getMap();return p?.location==='school'&&p.floor===String(n)&&p},'Real school floor '+n+' never opened',5000);
 const go=key=>tap(`document.querySelector('#places [data-place="${key}"]')`);
 assert.equal(home.near,'school');
 await tap(byId('quick'));
 const stairs=[];
 for(const n of [1,2]){
  await floor(n);
  await go('stairs');stairs.push(await at('stairs'));await tap(byId('quick'));
 }
 const third=await floor(3);
 assert.notEqual(third.action,'翻阅桌上选读册','outside interaction distance on floor entry');
 await go('library-table');
 const front=await at('library-table');
 assert.match(front.action,/翻阅桌上选读册/);assert.ok(Math.hypot(front.x-420,front.y-413)<25);
 await tap(byId('quick'));
 const page=async (num,section)=>await until(async()=>{
  const p=await getMap(),title=await evalIn("document.querySelector('#placeNote[open] #title')?.textContent");
  return p?.page===String(num)&&title?.includes(section)&&(await evalIn('__libraryPages.at(-1)'))===num-1&&{p,title,content:await evalIn("document.querySelector('#body').textContent")}
 },'Did not open expected public content: '+section,5000);
 const first=await page(1,'城市');assert.match(first.content,/银杏路的斑马线/);await shot('opened');
 await tap(byText('下一页'));
 const second=await page(2,'自然');assert.match(second.content,/一片叶子的旅行/);await shot('turned');
 await tap(byText('下一页'));await page(3,'经营');
 await tap(byText('下一页'));await page(4,'人文');
 assert.equal(await evalIn(byText('下一页')+'.disabled'),true);
 await tap(byText('上一页'));await page(3,'经营');
 await tap(byText('合上选读册'));
 const closed=await until(async()=>{const p=await getMap();return p?.page===null&&p},'Book did not close');
 const libraryPages=await evalIn('__libraryPages');
 assert.deepEqual(libraryPages,[0,1,2,3,2]);
 assert.deepEqual([first.p.x,first.p.y,second.p.x,second.p.y,closed.x,closed.y],
  [front.x,front.y,front.x,front.y,front.x,front.y],'reading must not move the actor');
 await shot('closed');
 await go('exit');const away=await at('exit');
 assert.notEqual(away.action,'翻阅桌上选读册');assert.equal(away.page,null);
 assert.deepEqual(wallet(),before);
 assert.equal(network.filter(q=>q.method==='POST'&&q.path===api).length,0,'No study, asset or financial commands');
 assert.ok(observed.length>0);assert.deepEqual(exceptions,[]);
 const payload={viewport:'390×844',home,stairs,third,front,first,second,closed,libraryPages,away,before,after:wallet(),
  clock:observed.at(-1),exceptions};
 if(report)await writeFile(report+'.json',JSON.stringify(payload,null,2));
 console.log(JSON.stringify(payload));

}finally{
 sock?.close();child.kill('SIGTERM');await sleep(300);child.kill('SIGKILL');
 server.closeAllConnections();await new Promise(r=>server.close(r));env.db.close();await rm(dir,{recursive:true,force:true})
}
