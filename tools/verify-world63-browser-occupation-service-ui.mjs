// Browser -> exact #483 authenticated handler via local test route suffix
// adapter -> actual isolated SQLite owners; no real login or production.
import assert from 'node:assert/strict';import {createServer} from 'node:http';import {createRequire} from 'node:module';import {readFileSync} from 'node:fs';
import {createServiceBrowserFixture} from './world63-service-ui-fixture.mjs';
const require=createRequire(import.meta.url),{chromium}=require('playwright');
const names=['city2d-occupation-service-pilot.js','city2d-occupation-pilot.js','city2d-occupation-clinic-pilot.js','city2d-occupation-cleaning-pilot.js'];
const modules=Object.fromEntries(names.map(n=>[n,readFileSync(new URL('../site/'+n,import.meta.url),'utf8')]));
const base='/api/world/world63/pop-service-pilot',allowed='server-admitted-fixture';
let fixture,kind,events=[],writes=[],assets=[];
const html=mark=>`<!doctype html><html><meta name="viewport" content="width=device-width,initial-scale=1"><style>body{margin:10px;font:16px sans-serif}button{min-height:40px;margin:2px;max-width:100%;white-space:normal}</style><body${mark?' data-world63-pop-service-pilot="'+mark+'"':''}><main id="host"></main><script type="module">
const q=new URLSearchParams(location.search),m=document.body.dataset.world63PopServicePilot,k=m==='clinic'?'pop-clinic-pilot':m==='cleaning'?'pop-cleaning-pilot':null,b=m==='clinic'?'pop-cleaning-pilot':'pop-clinic-pilot';
if(k&&q.getAll(k).length===1&&q.get(k)==='1'&&!q.has(b)&&!q.has('pop-pilot')&&!q.has('pop-service-pilot')){
 const module=await import('/city2d-occupation-service-pilot.js');const panel=module.createOccupationServicePilotPanel({admitted:()=>true});await panel.mount(document.getElementById('host'));window.redrawServiceFixture=()=>{const n=document.createElement('main');document.body.append(n);document.getElementById('host')?.remove();n.id='host';return panel.mount(n)};
}
</script></body></html>`;
const server=createServer(async(req,res)=>{
 const url=new URL(req.url,origin),send=(status,data,type='application/json')=>{res.writeHead(status,{'Content-Type':type,'Cache-Control':'private,no-store'});res.end(type==='application/json'?JSON.stringify(data):data)};
 try{
  const auth=req.headers.cookie==='fixture-session=isolated-service-test';
  if(url.pathname==='/'){
   const q=url.searchParams,key=kind==='clinic'?'pop-clinic-pilot':'pop-cleaning-pilot',other=kind==='clinic'?'pop-cleaning-pilot':'pop-clinic-pilot';
   const mark=auth&&q.getAll(key).length===1&&q.get(key)==='1'&&!q.has(other)&&!q.has('pop-pilot')&&!q.has('pop-service-pilot')?kind:null;
   return send(200,html(mark),'text/html; charset=utf-8')
  }
  const name=url.pathname.slice(1);if(modules[name]!==undefined){assets.push(name);return send(200,modules[name],'text/javascript; charset=utf-8')}
  // Emulates only the root suffix-admission wrapper, not the authenticated
  // gateway: exact request goes into real #483 handler after fixed path rebase.
  if(url.pathname!==base+'/'+kind)return send(404,{error:'wrong-fixed-route'});
  events.push(req.method);const pieces=[];for await(const data of req)pieces.push(data);
  const body=Buffer.concat(pieces),headers=new Headers();
  for(const [k,v] of Object.entries(req.headers))if(typeof v==='string')headers.set(k,v);
  if(auth)headers.set('x-fixture-auth',allowed);else headers.delete('x-fixture-auth');
  const original=new URL(url);original.pathname=base;
  if(req.method==='POST'){const input=JSON.parse(body);assert.deepEqual(Object.keys(input).sort(),['action','requestId','selection']);assert.equal(input.selection,fixture.m.selection);writes.push(input.action)}
  const r=await fixture.handler(new Request(original,{method:req.method,headers,...(req.method==='POST'?{body}:{})}),fixture.env);
  return send(r.status,await r.json());
 }catch(e){console.error(e);return send(500,{error:'local failed'})}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
let browser;
try{
 browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,headless:true,args:['--no-sandbox']});
 for(const [role,width,height] of [['clinic',320,568],['clinic',1280,800],['cleaning',390,844],['cleaning',844,390]]){
  kind=role;fixture=await createServiceBrowserFixture(kind);events=[];writes=[];assets=[];
  const ctx=await browser.newContext({viewport:{width,height}}),page=await ctx.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
  const q=kind==='clinic'?'pop-clinic-pilot=1':'pop-cleaning-pilot=1',other=kind==='clinic'?'pop-cleaning-pilot=1':'pop-clinic-pilot=1';
  await page.goto(origin+'/?'+q);await page.waitForTimeout(40);assert.equal(events.length,0);assert.equal(assets.length,0);assert.equal(await page.locator('[data-occupation-service-pilot]').count(),0);
  await ctx.addCookies([{name:'fixture-session',value:'isolated-service-test',url:origin}]);
  for(const bad of ['',other,q+'&'+other,q+'&'+q,q+'&pop-pilot=1','pop-service-pilot=1']){
   await page.goto(origin+'/?'+bad);await page.waitForTimeout(30);assert.equal(await page.locator('[data-occupation-service-pilot]').count(),0);assert.equal(events.length,0);assert.equal(assets.length,0)
  }
  await page.goto(origin+'/?'+q);
  const common=page.locator('[data-occupation-service-pilot]'),career=common.locator('[data-occupation-pilot]');
  await career.locator('summary').click();
  const button=(label,holder=career)=>holder.getByRole('button',{name:label}).and(page.locator(':enabled'));
  await button('找工作（仅隔离试点）').waitFor();assert.equal(writes.length,0);
  const oldPanel=await common.elementHandle(),readCount=events.length;await page.evaluate(()=>window.redrawServiceFixture());
  assert.ok(await oldPanel.evaluate(el=>el.isConnected));assert.equal(events.length,readCount);assert.equal(fixture.n('pop_pilot_economy_receipts'),0);
  assert.equal(await common.locator('[data-occupation-clinic-pilot],[data-occupation-cleaning-pilot]').count(),0);
  await button('找工作（仅隔离试点）').click();await button('开始隔离通勤').click();
  const step=button(/推进通勤/),wait=button(/等待排班/),check=button(/工作点签到/);
  for(let i=0;i<100;i++){
   const ready=await Promise.race([step.waitFor({timeout:30000}).then(()=>1),wait.waitFor({timeout:30000}).then(()=>2)]);
   if(ready===2)break;await step.click();
  }
  assert.ok(writes.filter(x=>x==='advance-commute').length>0);
  assert.equal(await common.locator('[data-occupation-clinic-pilot],[data-occupation-cleaning-pilot]').count(),0);
  for(let i=0;i<12;i++){
   const ready=await Promise.race([wait.waitFor({timeout:30000}).then(()=>1),check.waitFor({timeout:30000}).then(()=>2)]);
   if(ready===2)break;await wait.click();
  }
  await check.waitFor();assert.ok(writes.filter(x=>x==='wait-for-shift').length>0);assert.equal(fixture.n('pop_pilot_duty_receipt'),0);
  await check.click();
  const service=common.locator(kind==='clinic'?'[data-occupation-clinic-pilot]':'[data-occupation-cleaning-pilot]');
  await service.locator('summary').click();assert.equal(fixture.n('pop_pilot_duty_receipt'),1);assert.equal(await career.count(),0);
  const serviceHandle=await service.elementHandle(),serviceReads=events.length;await page.evaluate(()=>window.redrawServiceFixture());
  assert.ok(await serviceHandle.evaluate(el=>el.isConnected));assert.equal(events.length,serviceReads);
  const oppositeAsset=kind==='clinic'?'city2d-occupation-cleaning-pilot.js':'city2d-occupation-clinic-pilot.js';assert.equal(assets.includes(oppositeAsset),false);
  if(kind==='clinic'){
   const start=button('开始隔离患者就医',service),batch=button(/连续推进本阶段/,service),care=button(/确认一次隔离接诊（12 联邦币/,service);
   await start.click();await batch.click();await care.waitFor();await care.click();await service.getByText(/已核验接诊回执/).waitFor();await care.click();
   await service.locator('[data-clinic-unit]').getByText(/药品实存 0；接诊后现金 24 联邦币/).waitFor();
  }else{
   const batch=button(/连续推进本段/,service),clean=button(/清扫一次/,service),carry=button(/开始携带废弃物/,service);
   await button('开始本次隔离清洁工单',service).click();await batch.click();
   for(const dirt of [35,10,0]){await clean.click();await service.locator('[data-cleaning-job]').getByText(new RegExp('工单剩余污渍 '+dirt+' 单位')).waitFor()}
   await carry.click();await batch.click();await button(/确认交接/,service).click();await service.getByText(/已核验持久化交接回执/).waitFor()
  }
  const durable=fixture.s.prepare("SELECT count(*) n FROM pop_pilot_duty_receipt WHERE kind='service'").get().n;assert.equal(durable,kind==='clinic'?2:1);
  const allPosts=writes.length;await page.reload();await service.locator('summary').click();assert.equal(await career.count(),0);assert.equal(writes.length,allPosts);
  assert.equal(fixture.formal.prepare('SELECT n FROM wallet_canary').get().n,9876);assert.equal(fixture.primary.prepare('SELECT n FROM payroll_canary').get().n,12);
  assert.equal(fixture.n('pop_pilot_economy_receipts'),1);assert.equal(fixture.n('pop_pilot_duty_binding'),1);
  for(let i=0;i<events.length;i++)if(events[i]==='POST')assert.equal(events[i+1],'GET');
  assert.deepEqual(errors,[]);const size=await common.evaluate(el=>({scroll:el.scrollWidth,client:el.clientWidth}));assert.ok(size.scroll<=size.client+3,JSON.stringify(size));
  console.log(JSON.stringify({kind,viewport:[width,height],commuteSteps:writes.filter(x=>x==='advance-commute').length,waitSteps:writes.filter(x=>x==='wait-for-shift').length,posts:allPosts,serviceReceipts:durable,formal:9876,teacher:12,oppositeLoaded:false}));
  await ctx.close();fixture.close();fixture=null;
 }
}finally{await browser?.close();fixture?.close();await new Promise(r=>server.close(r))}
