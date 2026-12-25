// Isolated real Chromium field response smoke. Uses exact candidate Worker
// and its own SQLite, a normal 1.5x clock and two synthetic accounts.
// Run: CITY_NATIONAL=1 node ... <worker> <playwright-core module path> <chromium executable>
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {pathToFileURL} from 'node:url';
import {sandbox,guest} from '../development/society/preview.mjs';
import {initializePausedNationalWorld} from '../development/society/fresh-national-world.mjs';
import {newBlankPlayer} from '../development/society/player-shape.mjs';
import {readState,writeState} from '../development/society/storage.mjs';
const [, ,bundle,pwPath,chrome]=process.argv;
assert.ok(bundle&&pwPath&&chrome&&process.env.CITY_NATIONAL==='1');
const {default:edge}=await import(pathToFileURL(bundle).href);
const {chromium}=await import(pathToFileURL(pwPath).href);
const env=sandbox(),base=1700000000000;
let paused=true,start=0,origin,server;
const clock=()=>{const elapsed=paused?0:Date.now()-start;return {worldMs:base+Math.floor(elapsed*1.5),motionMs:1000+elapsed,paused,rate:paused?0:1.5,protocol:'world63-dual-phase-v1',revision:paused?1:2}};
Object.assign(env,{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD63_DUAL_PHASE:'cutover-v1',
 WORLD_CLOCK:{fetch:()=>Response.json(clock())}});
const caller=await guest(env.db),officer=await guest(env.db);
for(const u of [caller,officer])env.db.prepare("INSERT INTO society_entities VALUES('people',?,0,?)").run(u.id,JSON.stringify(newBlankPlayer()));
const initialized=await initializePausedNationalWorld(env,{worldMs:base,revision:1});assert.equal(initialized.ok,true,JSON.stringify(initialized));
const before=await readState(env.XILE_DB);
Object.assign(before.state.people[officer.id],{firm:1,role:0});before.state.firms[1].staff.push(officer.id);
await env.XILE_DB.batch(writeState(env.XILE_DB,before.state,before.version+1,before.previous));
const requests=[];
server=createServer(async(req,res)=>{
 try{
  const url=new URL(req.url,origin);assert.equal(url.origin,origin);
  const parts=[];for await(const chunk of req)parts.push(chunk);
  let data;const body=req.method==='GET'||req.method==='HEAD'?undefined:Buffer.concat(parts);
  if(body?.length)try{data=JSON.parse(body.toString())}catch{}
  const r=await edge.fetch(new Request(url,{method:req.method,headers:req.headers,...(body?{body}:{})}),env);
  if(url.pathname.includes('/api/world/world63/society')&&!url.pathname.endsWith('/presence'))requests.push({op:data?.op??'GET',type:data?.type,status:r.status,feed:url.searchParams.get('feed')});
  res.writeHead(r.status,Object.fromEntries(r.headers));res.end(Buffer.from(await r.arrayBuffer()))
 }catch(e){console.error('fixture route',e);res.writeHead(500);res.end()}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));origin='http://127.0.0.1:'+server.address().port;
const api='/api/world/world63/society',req=(u,a,tail='')=>edge.fetch(new Request(origin+api+tail,{method:a?'POST':'GET',headers:{Origin:origin,'Content-Type':'application/json','X-Xile-Map-Mode':'national-63',Cookie:'__Host-xile_session='+u.token},...(a?{body:JSON.stringify(a)}:{})}),env);
const door=[7894110,8350028],target=[7894474,8350028];
const book=await Promise.all([caller,officer].map(async u=>{const r=await req(u,null);assert.equal(r.status,200);const q=await r.json();assert.match(q.visualReturnScope,/^[a-f0-9]{64}$/);return q.visualReturnScope}));
start=Date.now();paused=false;
assert.equal((await req(officer,{room:'district-0-1:1',x:420,y:475},'/presence')).status,200);
assert.equal((await req(officer,{type:'start',request:'fixture-duty-start'})).status,200);
const args=['--no-sandbox','--disable-dev-shm-usage','--disable-background-networking','--disable-gpu','--no-proxy-server','--single-process'];
let browser,page,errors=[],callerBefore,arrivedPoint;
async function open(u,scope,pose){
 browser=await chromium.launch({executablePath:chrome,headless:true,args,timeout:20000});
 const context=await browser.newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:true,deviceScaleFactor:1});
 await context.route('**/*',route=>route.request().url().startsWith(origin+'/')?route.continue():route.abort());
 await context.addInitScript(({scope,pose,origin})=>{if(location.origin===origin)localStorage.setItem('xile.world63.visual-return.v1:'+scope,JSON.stringify(pose))},{scope,pose,origin});
 page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));
 const cdp=await context.newCDPSession(page);
 assert.equal((await cdp.send('Network.setCookie',{name:'__Host-xile_session',value:u.token,url:origin+'/',secure:true,path:'/'})).success,true);
 await page.goto(origin+'/open-world',{waitUntil:'domcontentloaded',timeout:30000});
 await page.waitForFunction(()=>{const x=document.getElementById('game');return x&&x.dataset.x&&document.querySelector('#world63PhoneLink')?.getAttribute('aria-haspopup')==='dialog'},{},{timeout:40000});
 return page;
}
const getMap=async()=>page.locator('#game').evaluate(el=>({x:+el.dataset.x,y:+el.dataset.y,location:el.dataset.location,floor:el.dataset.floor}));
const tap=async loc=>{await loc.tap({timeout:15000})};
async function phone(){
 await tap(page.locator('#world63PhoneLink'));
 await page.locator('#world63PoliceReasons button').first().waitFor({state:'visible',timeout:20000});
 await page.waitForFunction(()=>!document.querySelector('#world63PoliceReasons button')?.disabled,{},{timeout:25000})
}
const receipt=()=>page.locator('#world63PoliceReceipt');
async function stage(text){await page.locator('#world63PoliceFieldAssignment').getByText(text,{exact:false}).waitFor({state:'visible',timeout:25000})}
let phase='caller-open';
try{
 await open(caller,book[0],{version:1,mode:'national-63',scene:'street',x:target[0],y:target[1]});
 await page.waitForFunction(([x,y])=>Math.hypot(+game.dataset.x-x,+game.dataset.y-y)<8,target,{timeout:20000});
 await phone();phase='caller-submit';
 await tap(page.locator('#world63PoliceReasons').getByRole('button',{name:/请求协助/}));
 await receipt().getByText(/待核实/).waitFor({timeout:25000});callerBefore=await receipt().innerText();assert.match(callerBefore,/已附游戏内位置/);
 await browser.close();browser=null;
 phase='officer-open';
 await open(officer,book[1],{version:2,mode:'national-63',scene:'indoor',locationId:'district-0-1',floor:1,x:420,y:475,streetX:door[0],streetY:door[1],at:Date.now()});
 await page.waitForFunction(()=>game.dataset.location==='district-0-1',{},{timeout:25000});
 await phone();phase='review';
 await tap(page.getByRole('button',{name:/接手核实 #/}));
 await page.getByRole('button',{name:/派警并领取现场任务 #/}).waitFor({timeout:25000}); 
 await tap(page.getByRole('button',{name:/派警并领取现场任务 #/}));
 await stage('待确认出发');
 await tap(page.getByRole('button',{name:'关闭手机'}));
 phase='exit-station';
 await page.waitForFunction(()=>!document.querySelector('#action').disabled&&/走出.*警察局/.test(document.querySelector('#action').textContent),{},{timeout:12000});
 await tap(page.locator('#action'));
 await page.waitForFunction(()=>+game.dataset.x>7000000,{},{timeout:20000});
 const outside=await getMap();assert.ok(Math.hypot(outside.x-door[0],outside.y-door[1])<65);
 await phone();phase='depart';
 await tap(page.getByRole('button',{name:'确认已在室外，开始出发'}));
 await stage('待确认到场');
 await tap(page.getByRole('button',{name:/导航至现场/}));
 phase='navigate';
 await page.waitForFunction(([x,y])=>Math.hypot(+game.dataset.x-x,+game.dataset.y-y)<30,target,{timeout:80000});
 arrivedPoint=await getMap();assert.ok(Math.hypot(arrivedPoint.x-outside.x,arrivedPoint.y-outside.y)>200);
 await phone();phase='arrival-click';
 await tap(page.getByRole('button',{name:'确认已到达现场'}));
 await stage('待记录现场处置');
 await tap(page.getByRole('button',{name:'完成现场处置记录'}));
 await page.locator('#world63PoliceFieldAssignment').waitFor({state:'hidden',timeout:25000});
 phase='caller-readback';
 const result=await (await req(caller,null,'?feed=police')).json();assert.equal(result.call.status,'dispatch-completed');
 const response=await readState(env.XILE_DB);assert.equal(response.state.people[caller.id].armory?.case??null,null);
 const d=response.state.people[caller.id].policeCall?.dispatch;
 assert.ok(d&&d.dispatchAt<=d.departedAt&&d.departedAt<=d.arrivedAt&&d.arrivedAt<=d.resolvedAt);
 assert.equal(response.state.people[officer.id].work.policeDispatch,undefined);
 assert.equal(env.db.prepare('SELECT count(*) n FROM society_receipts WHERE actor IN (?,?) AND delta<>0').get(caller.id,officer.id).n,0);
 console.log(JSON.stringify({actualViewport:await page.evaluate(()=>({w:innerWidth,h:innerHeight,touch:navigator.maxTouchPoints,coarse:matchMedia('(pointer:coarse)').matches})),callerBefore,outside,arrivedPoint,receipt:result.call,zeroMonetaryReceipts:true,errors,requests:requests.filter(q=>q.type==='legal')}));
 assert.deepEqual(errors,[]);
}catch(e){console.error('First failed step:',phase,e,errors,requests.slice(-10));if(page)console.error((await page.locator('body').innerText().catch(()=>'' )).slice(-1800));throw e}
finally{await browser?.close().catch(()=>{});server.closeAllConnections();await new Promise(r=>server.close(r));env.db.close()}
