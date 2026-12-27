// Actual browser -> protected local HTTP harness -> actual #476 owners, real
// map and SQLite transactions. No official gateway/account or production data.
import assert from 'node:assert/strict';import {createServer} from 'node:http';import {createRequire} from 'node:module';import {readFileSync} from 'node:fs';
import {createCleaningBrowserFixture} from './world63-cleaning-ui-fixture.mjs';
const require=createRequire(import.meta.url),{chromium}=require('playwright');
const mod=readFileSync(new URL('../site/city2d-occupation-cleaning-pilot.js',import.meta.url),'utf8');
const endpoint='/api/world/world63/pop-service-pilot',scope='isolated-nonplayer-v1';
const html=`<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><style>body{margin:10px;font:16px sans-serif}button{min-height:40px;margin:2px}</style><main id="host"></main><script type="module">import {createCleaningPilotPanel,createCleaningPilotClient} from '/cleaning.js';
createCleaningPilotPanel({admitted:()=>location.search==='?cleaning-pilot=1',client:createCleaningPilotClient({endpoint:'${endpoint}'})}).mount(document.getElementById('host'))</script>`;
const phaseAction={arrived:'cleaning-start','cleaning-transit':'cleaning-walk','cleaning-ready':'cleaning-clean','patch-clean':'cleaning-return','disposal-transit':'cleaning-return-walk','disposal-ready':'cleaning-dispose'};
const opMap={'cleaning-start':'start','cleaning-walk':'walk','cleaning-clean':'clean','cleaning-return':'return','cleaning-return-walk':'return-walk','cleaning-dispose':'dispose'};
const caps=v=>v?.ok&&phaseAction[v.worker.phase]?[phaseAction[v.worker.phase]]:[];
let f,events=[],writes=[],dropOnce=false;
const server=createServer(async(req,res)=>{
 const url=new URL(req.url,origin),send=(status,obj,type='application/json')=>{res.writeHead(status,{'Content-Type':type,'Cache-Control':'private,no-store'});res.end(type==='application/json'?JSON.stringify(obj):obj)};
 try{
  if(url.pathname==='/')return send(200,html,'text/html; charset=utf-8');
  if(url.pathname==='/cleaning.js')return send(200,mod,'text/javascript; charset=utf-8');
  if(url.pathname!==endpoint||req.headers.cookie!=='fixture-session=isolated-cleaning-test')return send(404,{error:'hidden'});
  if(req.headers['x-xile-map-mode']!=='national-63')return send(403,{error:'mode'});
  events.push(req.method);
  if(req.method==='GET'){const v=await f.view();return send(v.ok?200:404,{ok:v.ok,scope,formal:false,kind:'cleaning',workerSelection:f.localId,capabilities:caps(v),cleaning:v})}
  if(req.method!=='POST'||req.headers.origin!==origin||req.headers['content-type']!=='application/json')return send(403,{error:'method'});
  let body='';for await(const c of req)body+=c;const q=JSON.parse(body);
  if(Object.keys(q).sort().join(',')!=='action,requestId,selection'||q.selection!==f.localId||!/^[a-zA-Z0-9_-]{16,96}$/.test(q.requestId))return send(400,{error:'request'});
  const v0=await f.view(),old=f.sqlite.prepare('SELECT op FROM pop_pilot_cleaning_actions WHERE request_id=?').get(q.requestId);
  if(!caps(v0).includes(q.action)&&old?.op!==opMap[q.action])return send(403,{error:'capability'});
  writes.push({action:q.action,id:q.requestId});const v=await f.perform(q.action,{selection:q.selection,requestId:q.requestId});
  if(q.action==='cleaning-dispose'&&dropOnce){dropOnce=false;return send(503,{error:'deliberate lost receipt after commit'})}
  return send(200,{ok:v.ok,scope,cleaning:v});
 }catch(e){console.error(e);return send(500,{error:'owner'})}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
let browser;
try{
 browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,headless:true,args:['--no-sandbox']});
 for(const [width,height] of [[320,568],[390,844],[844,390],[1280,800]]){
  f=await createCleaningBrowserFixture();events=[];writes=[];
  const ctx=await browser.newContext({viewport:{width,height}}),page=await ctx.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
  await Promise.all([page.waitForResponse(r=>r.url().endsWith(endpoint)&&r.status()===404),page.goto(origin+'/?cleaning-pilot=1')]);
  assert.equal(await page.locator('[data-occupation-cleaning-pilot]').count(),0);
  await ctx.addCookies([{name:'fixture-session',value:'isolated-cleaning-test',url:origin}]);
  await page.goto(origin+'/');await page.waitForTimeout(30);assert.equal(await page.locator('[data-occupation-cleaning-pilot]').count(),0);
  await page.goto(origin+'/?cleaning-pilot=1');
  const panel=page.locator('[data-occupation-cleaning-pilot]');
  await panel.locator('summary').click();const btn=label=>panel.getByRole('button',{name:label}).and(page.locator(':enabled'));
  const start=btn('开始本次隔离清洁工单'),clean=btn(/清扫一次/),carry=btn('开始携带废弃物返回交接点'),dispose=btn(/确认交接/),batch=btn(/连续推进本段/);
  await start.waitFor();assert.equal(writes.length,0);assert.equal(await clean.count(),0);
  await start.click();await batch.waitFor();
  await batch.click();await clean.waitFor();
  const patch=await f.view();assert.deepEqual([patch.worker.x,patch.worker.y],[300,420]);assert.equal(patch.job.dirt,60);
  const firstWalk=writes.filter(x=>x.action==='cleaning-walk').length;assert.ok(firstWalk>0);assert.equal(f.receipts(),0);
  for(const [dirt,cloth,held] of [[35,2,25],[10,1,50],[0,0,60]]){
   await clean.click();await panel.locator('[data-cleaning-job]').getByText(new RegExp('工单剩余污渍 '+dirt+' 单位；剩余抹布 '+cloth+' 次')).waitFor();
   const actual=await f.view();assert.deepEqual([actual.job.dirt,actual.job.clothCharges,actual.job.wasteHeld],[dirt,cloth,held]);
  }
  assert.equal(await clean.count(),0);assert.equal(await dispose.count(),0);assert.equal(f.receipts(),0);
  await carry.click();await batch.waitFor();await batch.click();await dispose.waitFor();
  const atDrop=await f.view();assert.deepEqual([atDrop.worker.x,atDrop.worker.y],[205,245]);assert.equal(atDrop.job.wasteHeld,60);
  const secondWalk=writes.filter(x=>x.action==='cleaning-return-walk').length;assert.ok(secondWalk>0);assert.equal(f.receipts(),0);
  if(width===320)dropOnce=true;await dispose.click();
  if(width===320){
   const retry=btn(/重试同一请求/);await retry.waitFor();const id=writes.at(-1).id;assert.equal(f.receipts(),1);
   await retry.click();await panel.getByText(/已核验持久化交接回执/).waitFor();
   await panel.getByRole('status').filter({hasText:/服务端回读已确认/}).waitFor();assert.equal(writes.at(-1).id,id);
  }else await panel.getByText(/已核验持久化交接回执/).waitFor();
  const final=await f.view();assert.deepEqual([final.job.dirt,final.job.clothCharges,final.job.bags,final.job.wasteHeld,final.job.wasteCollected],[0,0,0,0,60]);
  assert.equal(f.receipts(),1);assert.equal((await f.economy.readTrial()).wagesPaid,0);assert.equal(await dispose.count(),0);
  const beforeReload=writes.length;await page.reload();await panel.locator('summary').click();await panel.getByText(/已核验持久化交接回执/).waitFor();assert.equal(writes.length,beforeReload);assert.equal(f.receipts(),1);assert.equal(f.formalSentinel(),9876);
  for(let i=0;i<events.length;i++)if(events[i]==='POST')assert.equal(events[i+1],'GET');
  const size=await panel.evaluate(el=>({scroll:el.scrollWidth,client:el.clientWidth}));assert.ok(size.scroll<=size.client+3,JSON.stringify(size));assert.deepEqual(errors,[]);
  assert.equal(writes.filter(x=>x.action==='cleaning-clean').length,3);
  console.log(JSON.stringify({viewport:[width,height],commuteMetres:f.commuteMetres,firstWalk,secondWalk,cleanActions:3,receipt:1,delivered:60,bag:0,cloth:0,formal:f.formalSentinel(),wages:0,sameIdRetry:width===320}));
  await ctx.close();f.close();f=null;
 }
}finally{await browser?.close();f?.close();await new Promise(r=>server.close(r))}
