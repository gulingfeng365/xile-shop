// Real browser -> independent protected local HTTP test route -> actual #474
// clinic/scene/identity/economy owners + SQLite transactions. Not official.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {createRequire} from 'node:module';
import {readFileSync} from 'node:fs';
import {createClinicBrowserFixture} from './world63-clinic-ui-fixture.mjs';
const require=createRequire(import.meta.url),{chromium}=require('playwright');
const mod=readFileSync(new URL('../site/city2d-occupation-clinic-pilot.js',import.meta.url),'utf8');
const endpoint='/api/world/world63/pop-service-pilot',scope='isolated-nonplayer-v1';
const html=`<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1">
<style>body{margin:10px;font:16px sans-serif}button{min-height:40px;margin:2px}</style><main id="host"></main><script type="module">
import {createClinicPilotPanel,createClinicPilotClient} from '/clinic.js';
createClinicPilotPanel({admitted:()=>location.search==='?clinic-pilot=1',client:createClinicPilotClient({endpoint:'${endpoint}'})}).mount(document.getElementById('host'))
</script>`;
let f,events=[],writes=[],dropOnce=false;
function capabilities(v){
 // Local test gateway explicit server-authoritative whitelist; not production.
 if(!v?.ok)return [];
 return v.patient.phase==='not-started'?['patient-start']:v.patient.phase!=='arrived'?['patient-step']:v.unit.stock>0&&v.patient.balance>=12?['care']:[];
}
const server=createServer(async(req,res)=>{
 let url=new URL(req.url,origin);
 const send=(status,obj,type='application/json')=>{res.writeHead(status,{'Content-Type':type,'Cache-Control':'private,no-store'});res.end(type==='application/json'?JSON.stringify(obj):obj)};
 try{
  if(url.pathname==='/')return send(200,html,'text/html; charset=utf-8');
  if(url.pathname==='/clinic.js')return send(200,mod,'text/javascript; charset=utf-8');
  if(url.pathname!==endpoint||req.headers.cookie!=='fixture-session=isolated-clinic-test')return send(404,{error:'hidden'});
  if(req.headers['x-xile-map-mode']!=='national-63')return send(403,{error:'mode'});
  events.push(req.method);
  if(req.method==='GET'){
   const v=await f.view();return send(v.ok?200:404,{ok:v.ok,formal:false,scope,doctorSelection:f.localId,capabilities:capabilities(v),carePrice:12,clinic:v});
  }
  if(req.method!=='POST'||req.headers.origin!==origin||req.headers['content-type']!=='application/json')return send(403,{error:'method'});
  let body='';for await(const c of req)body+=c;
  const q=JSON.parse(body);
  if(Object.keys(q).sort().join(',')!=='action,requestId,selection'||q.selection!==f.localId||!/^[a-zA-Z0-9_-]{16,96}$/.test(q.requestId))return send(400,{error:'request'});
  const prior=await f.view(),old=f.sqlite.prepare('SELECT op FROM pop_pilot_clinic_actions WHERE request_id=?').get(q.requestId);
  if(!capabilities(prior).includes(q.action)&&old?.op!==q.action)return send(403,{error:'capability'});
  writes.push({action:q.action,requestId:q.requestId});
  const v=await f.perform(q.action,{selection:q.selection,requestId:q.requestId});
  if(q.action==='care'&&dropOnce){dropOnce=false;return send(503,{error:'deliberate lost receipt after commit'})}
  return send(200,{ok:v.ok,formal:false,scope,clinic:v});
 }catch(e){console.error(e);return send(500,{error:'owner'})}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
let browser;
try{
 browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,headless:true,args:['--no-sandbox']});
 for(const [width,height] of [[320,568],[390,844],[844,390],[1280,800]]){
  f=await createClinicBrowserFixture();events=[];writes=[];
  const ctx=await browser.newContext({viewport:{width,height}}),page=await ctx.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await Promise.all([page.waitForResponse(r=>r.url().endsWith(endpoint)&&r.status()===404),page.goto(origin+'/?clinic-pilot=1')]); // no UI for unadmitted account
  assert.equal(await page.locator('[data-occupation-clinic-pilot]').count(),0);
  await ctx.addCookies([{name:'fixture-session',value:'isolated-clinic-test',url:origin}]);
  await page.goto(origin+'/');await page.waitForTimeout(30);assert.equal(await page.locator('[data-occupation-clinic-pilot]').count(),0);
  await page.goto(origin+'/?clinic-pilot=1');
  const panel=page.locator('[data-occupation-clinic-pilot]');await panel.locator('summary').click();
  await panel.getByRole('button',{name:'开始隔离患者就医'}).waitFor();assert.equal(writes.length,0);
  assert.equal(await panel.getByRole('button',{name:/确认一次隔离接诊/}).count(),0);
  await panel.getByRole('button',{name:'开始隔离患者就医'}).click();
  const advance=panel.getByRole('button',{name:/连续推进本阶段/}),stop=panel.getByRole('button',{name:/停止连续步行/});
  await advance.click();await stop.waitFor();const stable=await stop.elementHandle();
  await panel.getByRole('status').filter({hasText:/已核验 [1-9]/}).waitFor();
  assert.equal(await stable.evaluate(el=>el.isConnected),true);
  await stop.click();await advance.and(page.locator(':enabled')).waitFor();
  const stopped=writes.filter(x=>x.action==='patient-step').length;assert.ok(stopped>0&&stopped<48);
  await page.waitForTimeout(120);assert.equal(writes.filter(x=>x.action==='patient-step').length,stopped);
  const care=panel.getByRole('button',{name:/确认一次隔离接诊（12 联邦币/});
  for(let i=0;i<100&&await care.count()===0;i++){
   if(await advance.and(page.locator(':enabled')).count()){
    await advance.click();
    await Promise.race([care.waitFor({timeout:30000}),advance.and(page.locator(':enabled')).waitFor({timeout:30000})]);
   }else await page.waitForTimeout(100);
  }
  await care.waitFor();assert.equal((await f.view()).patient.phase,'arrived');assert.equal(f.receipts(),0);assert.equal((await f.view()).unit.stock,2);
  assert.equal(writes.filter(x=>x.action==='care').length,0);
  if(width===320)dropOnce=true;await care.click();
  if(width===320){
   const retry=panel.getByRole('button',{name:/重试同一请求/}).and(page.locator(':enabled'));await retry.waitFor();const id=writes.at(-1).requestId;
   assert.equal(f.receipts(),1);await retry.click();await panel.getByText(/已核验接诊回执/).waitFor();assert.equal(writes.at(-1).requestId,id);
  }else await panel.getByText(/已核验接诊回执/).waitFor();
  const first=await f.view();assert.deepEqual([first.patient.health,first.patient.energy,first.patient.balance,first.unit.stock,first.unit.cash],[85,80,88,1,12]);assert.equal(f.receipts(),1);
  await care.click();await panel.locator('[data-clinic-unit]').getByText(/药品实存 0；接诊后现金 24 联邦币/).waitFor();
  const second=await f.view();assert.deepEqual([second.patient.health,second.patient.energy,second.patient.balance,second.unit.stock,second.unit.cash],[100,100,76,0,24]);assert.equal(f.receipts(),2);
  assert.equal(await care.count(),0);
  const previous=writes.length;await page.reload();await panel.locator('summary').click();await panel.locator('[data-clinic-patient]').getByText(/生命值 100\/100；体力 100\/100/).waitFor();
  assert.equal(writes.length,previous);assert.equal(f.receipts(),2);assert.equal(f.formalSentinel(),9876);
  for(let i=0;i<events.length;i++)if(events[i]==='POST')assert.equal(events[i+1],'GET');
  const size=await panel.evaluate(el=>({scroll:el.scrollWidth,client:el.clientWidth}));assert.ok(size.scroll<=size.client+3,JSON.stringify(size));assert.deepEqual(errors,[]);
  console.log(JSON.stringify({viewport:[width,height],stopped,resumed:true,doctorMetres:f.doctorMetres,patientMetres:second.patient.walkedMetres,careReceipts:f.receipts(),cash:second.unit.cash,stock:second.unit.stock,formal:f.formalSentinel(),sameIdRetry:width===320}));
  await ctx.close();f.close();f=null;
 }
}finally{await browser?.close();f?.close();await new Promise(r=>server.close(r))}
