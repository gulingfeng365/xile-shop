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
const [, ,bundle,chrome]=process.argv;
assert.ok(bundle&&chrome,'Pass the built Worker and local Chromium/headless-shell executable');
const {default:edge}=await import(pathToFileURL(resolve(bundle)).href);
const env=sandbox(),raw=1802480205842;
let clockPaused=true;
Object.assign(env,{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',
 WORLD_CLOCK:{fetch:()=>Response.json({worldMs:raw,paused:clockPaused,rate:clockPaused?0:50,revision:1})}});
const a=await guest(env.db),member=await guest(env.db),equipped=await guest(env.db);
const legacy=newBlankPlayer();delete legacy.generation;delete legacy.vitals;
const armored={...newBlankPlayer(),cid:'fixture-actual-role',generation:2,fitness:100,health:56,
 vitals:{natural:0,protection:{key:'fixture-only-armor',max:12,durability:0}}};
const helmet={key:'helmet-lv2',max:16,durability:4};
const slotted={...newBlankPlayer(),cid:'fixture-slotted-role',vitals:{natural:0,armor:{head:helmet}}};
for(const u of [a,member,equipped])env.db.prepare("INSERT INTO society_entities VALUES('people',?,0,?)").run(u.id,JSON.stringify(newBlankPlayer()));
assert.equal((await initializePausedNationalWorld(env,{worldMs:raw,revision:1})).ok,true);
// Fixture-only private database values. Browser HTTP stays GET-only.
const setPerson=(u,row)=>env.db.prepare("UPDATE society_entities SET body=? WHERE kind='people' AND entity_id=?").run(JSON.stringify(row),u.id);
for(const [u,row] of [[a,legacy],[member,armored],[equipped,slotted]])setPerson(u,row);

let origin,ownerReads=0;
const server=createServer(async(req,res)=>{
 try{
  const url=new URL(req.url,origin);
  if(req.method!=='GET'){res.writeHead(405);res.end();return}
  // Never resolve a fixture request off-loopback.
  assert.equal(url.origin,origin);
  const out=await edge.fetch(new Request(url,{headers:req.headers}),env);
  if(out.status===200&&url.pathname==='/api/world/world63/society') {const state=await out.clone().json();if(state.ownerEquipment?.includes('super-walk'))ownerReads++;}
  res.writeHead(out.status,Object.fromEntries(out.headers));res.end(Buffer.from(await out.arrayBuffer()))
 }catch(e){console.error(e);res.writeHead(500);res.end()}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));origin='http://127.0.0.1:'+server.address().port;
const dir=await mkdtemp(join(tmpdir(),'xlf-refresh-browser.'));
const child=spawn(chrome,['--headless=new','--no-sandbox','--disable-dev-shm-usage','--disable-background-networking',
 '--disable-gpu','--single-process','--no-proxy-server','--remote-debugging-port=0','--user-data-dir='+dir,'about:blank'],{stdio:['ignore','ignore','pipe']});
let stderr='';
child.stderr.on('data',x=>stderr=(stderr+x).slice(-5000));
const until=async(fn,msg,ms=30000)=>{const stop=Date.now()+ms;while(Date.now()<stop){const v=await fn();if(v)return v;await sleep(75)}throw Error(msg)};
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
 await call('Emulation.setDeviceMetricsOverride',{width:320,height:740,deviceScaleFactor:1,mobile:true});
 await call('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:1});
 const evalIn=async expression=>{try{
  const x=await call('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});
  if(x.exceptionDetails)throw Error(x.exceptionDetails.exception?.description??x.exceptionDetails.text);
  return x.result.value
 }catch(e){if(/Cannot find context|Inspected target navigated or closed/.test(e.message))return null;throw e}};
 const getMap=()=>evalIn("document.querySelector('#game')?.dataset.x?{x:+game.dataset.x,y:+game.dataset.y,passenger:game.dataset.passenger,clock:document.querySelector('#society output').textContent,guide:document.querySelector('#walkingJourney:not([hidden]) span')?.textContent,bearing:document.querySelector('#bearing:not([hidden])')?.textContent,notice:document.querySelector('#status')?.textContent}:null");
 const initial=await call('Network.setCookie',{name:'__Host-xile_session',value:a.token,url:origin+'/',secure:true,path:'/'});
 assert.ok(initial.success);
 await call('Page.navigate',{url:origin+'/open-world'});

 const hud=()=>evalIn(`(()=>{
  const p=document.querySelector('#world63Condition');
  if(!p||p.hidden)return null;
  const r=p.getBoundingClientRect(),b={};
  for(const m of p.querySelectorAll('meter')){
   const row=m.parentElement,mr=m.getBoundingClientRect(),text=row.querySelector('[data-vital-value]'),tr=text.getBoundingClientRect();
   b[m.dataset.vital]={hidden:row.hidden,value:text.textContent,v:m.value,max:m.max,
    fits:row.hidden||mr.right<=tr.left+1&&tr.right<=r.right+1&&mr.width>=30};
  }
  return {width:innerWidth,height:innerHeight,b,x:r.left,y:r.top,right:r.right,bottom:r.bottom}
 })()`);
 const shot=async(file)=>{
  if(!process.env.VITAL_HUD_SHOT)return;
  const img=await call('Page.captureScreenshot',{format:'png'});
  await writeFile(process.env.VITAL_HUD_SHOT+'-'+file+'.png',Buffer.from(img.data,'base64'));
 };
 const noArmor=await until(async()=>{const r=await hud();return r?.b.health.value==='100/100'&&r},'legacy HUD did not paint');
 assert.equal(noArmor.b.protection.hidden,true);
 assert.equal(noArmor.b.shield.value,'30/30');
 await shot('legacy');
 assert.equal((await call('Network.setCookie',{name:'__Host-xile_session',value:member.token,url:origin+'/',secure:true,path:'/'})).success,true);
 await call('Page.navigate',{url:origin+'/open-world'});
 const worn=await until(async()=>{const r=await hud();return r?.b.protection.value==='0/12'&&r},'authoritative zero durability HUD did not paint');
 assert.equal(worn.b.protection.hidden,false);
 assert.equal(worn.b.protection.v,0);assert.equal(worn.b.protection.max,12);
 assert.equal(worn.b.health.value,'56/100');assert.equal(worn.b.shield.value,'0/52');
 for(const r of [noArmor,worn]){
  assert.ok(r.x>=0&&r.y>=0&&r.right<=r.width&&r.bottom<=r.height,JSON.stringify(r));
  assert.ok(Object.values(r.b).every(n=>n.fits),JSON.stringify(r));
 }
 await shot('zero');

 clockPaused=false; // Exercise live equipment controls with the fixture clock only.
 assert.equal((await call('Network.setCookie',{name:'__Host-xile_session',value:equipped.token,url:origin+'/',secure:true,path:'/'})).success,true);
 await call('Page.navigate',{url:origin+'/open-world'});
 const modern=await until(async()=>{const r=await hud();return r?.b.shield.value==='4/46'&&r},'slotted shield did not paint');
 await shot('slotted');
 assert.equal(modern.b.protection.value,'4/16','equipped helmet durability must appear after loading');
 assert.ok(modern.b.protection.fits);
 const pocket=()=>evalIn("document.querySelector('[data-worn-protection]:not([hidden])')?.textContent ?? null");
 const touch=async selector=>{
  const point=await until(()=>evalIn(`(()=>{
   const target=document.querySelector(${JSON.stringify(selector)}),r=target.getBoundingClientRect();
   const x=r.x+r.width/2,y=r.y+r.height/2,hit=document.elementFromPoint(x,y);
   if(hit?.closest("#world63Loading"))return null;
   return {x,y,id:hit?.id,hit:target.contains(hit)};
  })()`),"map is still loading");
  assert.ok(point.hit,selector+' is covered by '+point.id);
  await call('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:point.x,y:point.y}]});
  await call('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
 };
 // Measure both sides of the overlap. Raising the menu alone would make
 // the backpack tappable at the cost of the joystick and action buttons.
 const tools=async (width,height,mode='map')=>{
  await touch('#mapToolsToggle');
  await until(()=>evalIn("document.querySelector('#mapToolsToggle').getAttribute('aria-expanded')==='true'"),'tools did not open');
  const controls=await evalIn(`['pocket','trip','mapToolsToggle','stick','run','jump','everyday','quick'].map(id=>{
   const target=document.getElementById(id),r=target.getBoundingClientRect();
   const x=r.left+r.width/2,y=r.top+r.height/2;
   const misses=[];
   for(const [dx,dy] of [[0,0],[-19,0],[19,0],[0,-19],[0,19]]){
    const hit=document.elementFromPoint(x+dx,y+dy);
    if(!target.contains(hit))misses.push([dx,dy,hit?.id]);
   }
   return {id,x,y,w:r.width,h:r.height,misses};
  })`);
  await shot('tools-'+mode+'-'+width+'x'+height);
  console.log(JSON.stringify({mode,width,height,controls}));
  for(const control of controls){
   assert.ok(control.w>=44&&control.h>=44,control.id);
   assert.deepEqual(control.misses,[],mode+' '+width+'x'+height+' '+control.id+' covered');
  }
  await touch('#pocket');
  assert.equal(await evalIn("document.querySelector('#armory').open"),true,JSON.stringify(exceptions));
  await until(async()=>await pocket()==='已穿戴防具 · 耐久 4/16','slotted durability missing in backpack');
 };
 for(const [width,height] of [[320,740],[320,568],[360,740],[375,812],[412,915],[740,320],[390,844]]){
  await call('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:true});
  await evalIn("new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r(true))))");
  await tools(width,height);
  if(width===390)break; // Leave the last backpack open for the foreground refresh checks.
  await touch('#armory [aria-label="关闭背包"]');
  await until(()=>evalIn("!document.querySelector('#armory').open"),'backpack did not close');
  if((width===320&&height===740)||width===740){
   await touch('#viewToolsToggle');await touch('#mapPresentationEnter');
   const mode=await until(()=>evalIn("document.querySelector('.frame').dataset.mapPresentation"),'presentation did not open');
   await evalIn("new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r(true))))");
   await tools(width,height,mode);
   await touch('#armory [aria-label="关闭背包"]');
   await touch('#mapPresentationExit');
   await until(()=>evalIn("!document.querySelector('.frame').dataset.mapPresentation"),'presentation did not close');
  }
 }
 const helmetRow=()=>evalIn("document.querySelector('#equippedSlots [data-slot=helmet]')?.textContent");
 assert.equal(await helmetRow(),'防弹头盔 Lv2卸下');
 assert.equal(await evalIn("document.querySelector('#armory').open"),true,JSON.stringify(exceptions));
 await until(async()=>await pocket()==='已穿戴防具 · 耐久 4/16','slotted durability missing in backpack');
 const detail=()=>evalIn("document.querySelector('[data-shield-details]:not([hidden])')?.textContent ?? null");
 assert.equal(await detail(),'基础护盾 0/30 · 头部 4/16。护具按部位生效。');
 const visibility=hidden=>evalIn(`(()=>{
  Object.defineProperty(document,'hidden',{configurable:true,value:${hidden}});
  document.dispatchEvent(new Event('visibilitychange'));
 })()`);
 await visibility(true);
 assert.equal(await detail(),null);
 assert.equal(await pocket(),null);
 setPerson(equipped,{...slotted,vitals:{...slotted.vitals,armor:{head:{...helmet,durability:0}}}});
 await visibility(false);
 await until(async()=>await pocket()==='已穿戴防具 · 耐久 0/16 · 已耗尽，不再提供额外护盾','foreground did not read depleted armor');
 const reloadMap=async()=>{
  const before=await evalIn("performance.timeOrigin");
  await call('Page.reload');
  await until(()=>evalIn(`performance.timeOrigin!==${before}&&!!document.querySelector('#game')?.dataset.x`),'new map did not load');
 };
 await reloadMap();
 const refreshed=await until(async()=>{const r=await hud();return r?.b.protection.value==='0/16'&&r},'reload lost saved zero durability');
 assert.equal(refreshed.b.shield.value,'0/46');
 assert.equal(refreshed.b.health.value,'100/100');
 await touch('#mapToolsToggle');
 await touch('#pocket');
 assert.equal(await helmetRow(),'防弹头盔 Lv2卸下');
 const mixedVest={key:'legacy-vest',max:12,durability:5};
 setPerson(equipped,{...slotted,vitals:{...slotted.vitals,protection:mixedVest}});
 await reloadMap();
 const mixed=await until(async()=>{const r=await hud();return r?.b.shield.value==='9/58'&&r},'legacy vest missing beside helmet');
 assert.equal(mixed.b.protection.value,'9/28');
 await touch('#mapToolsToggle');
 await touch('#pocket');
 await until(async()=>await pocket()==='已穿戴防具 · 耐久 9/28','mixed durability missing in backpack');
 assert.equal(await detail(),'基础护盾 0/30 · 头部 4/16 · 躯干 5/12。护具按部位生效。');
 // Hold a simulated equipment rejection in this page. Never send a write.
 await evalIn(`(()=>{
  const original=window.fetch;
  window.stowCount=0;
  window.fetch=(url,options)=>{
   if(options?.method==='POST'&&JSON.parse(options.body).op==='stow'){
    window.stowCount++;
    return new Promise(resolve=>{window.rejectStow=()=>resolve(Response.json({error:'测试卸下失败'},{status:409}))});
   }
   return original(url,options);
  };
 })()`);
 const pendingState=()=>evalIn(`[document.querySelector('#equippedSlots [data-slot=helmet] button')?.disabled,document.querySelector('#armoryResult').textContent]`);
 await touch('#equippedSlots [data-slot=helmet] button');
 assert.deepEqual(await pendingState(),[true,'正在卸下防弹头盔 Lv2…']);
 await evalIn("document.querySelector('[data-kit-tab=armor]').click()");
 assert.deepEqual(await pendingState(),[true,'正在卸下防弹头盔 Lv2…']);
 await evalIn("document.querySelector('#equippedSlots [data-slot=helmet] button').click()");
 await until(()=>evalIn("!!window.rejectStow"),'missing stow submission');
 await evalIn("window.rejectStow()");
 await until(async()=>!(await pendingState())[0],'retry button not restored');
 assert.deepEqual(await pendingState(),[false,'测试卸下失败']);
 assert.equal(await evalIn("window.stowCount"),1);
 await touch('#equippedSlots [data-slot=helmet] button');
 assert.deepEqual(await pendingState(),[true,'正在卸下防弹头盔 Lv2…']);
 await until(()=>evalIn("window.stowCount===2"),'manual retry did not submit');
 await evalIn("window.rejectStow()");
 await until(async()=>!(await pendingState())[0],'retry stuck');
 // A cleared torso must not resurrect legacy armor when no other piece remains.
 setPerson(equipped,{...slotted,vitals:{natural:0,protection:mixedVest,armor:{torso:null}}});
 await reloadMap();
 const empty=await until(async()=>{const r=await hud();return r?.b.shield.value&&r},'missing shield after removing last piece');
 assert.equal(empty.b.shield.value,'0/30');
 assert.equal(empty.b.protection.hidden,true);
 await touch('#mapToolsToggle');
 await touch('#pocket');
 assert.equal(await pocket(),null);
 assert.equal(env.db.prepare('SELECT count(*) n FROM society_presence').get().n,0);
 assert.equal(env.db.prepare("SELECT count(*) n FROM society_receipts WHERE actor!=''").get().n,0);
 assert.deepEqual(exceptions,[]);
 console.log(JSON.stringify({noArmor,worn,modern,refreshed,mixed,exceptions}));
}finally{
 sock?.close();
 child.kill('SIGTERM');
 await Promise.race([new Promise(r=>child.once('exit',r)),sleep(1500)]);
 server.closeAllConnections();
 await new Promise(r=>server.close(r));
 env.db.close();
 await rm(dir,{recursive:true,force:true}).catch(()=>{});
}
