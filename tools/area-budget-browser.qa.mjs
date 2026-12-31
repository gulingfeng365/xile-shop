// Isolated dual Finder acceptance. Only public source files and the local raw
// build-city2d-worker.py --world63-owner-rollout fixture, with in-memory routes.
// Run with CITY_NATIONAL=1, XILE_CHROMIUM and XILE_PLAYWRIGHT_MODULE.
// node tools/area-budget-browser.qa.mjs . /tmp/local-player.js full
import {previewBudgetScene,composeNationalMapWorker} from './national-map-assets.mjs';
import assert from 'node:assert/strict';
import {readFileSync,mkdirSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {resolve,join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {gunzipSync} from 'node:zlib';
const [rootArg,packArg,mode='quick',proofDir]=process.argv.slice(2);
const root=resolve(rootArg),pack=resolve(packArg),read=path=>readFileSync(path,'utf8');
const origin='https://linked-world63.invalid',api='/api/world/world63/society';
assert.equal(process.env.CITY_NATIONAL,'1');
const parentSource=read(pack);
const {candidate:raw,rollback,report}=await composeNationalMapWorker(parentSource,{parentSHA:createHash('sha256').update(parentSource).digest('hex')});
assert.ok(await rollback(raw)===parentSource);
assert.equal(report.parentSHA,report.rollbackSHA);
assert.ok(raw.startsWith('const files = {'));
const packed=JSON.parse(raw.slice('const files = '.length,raw.indexOf(';\n')));
const files=['city2d-urban-apartment-panel.js','city2d-urban-apartment-catalogue.js','city2d-area-budget.js','city2d-area-prices.js','city2d.js','open-world.html','city2d-society.js'];
const hashes={};
if(proofDir)mkdirSync(resolve(proofDir),{recursive:true});
for(const name of files){
 const text=gunzipSync(Buffer.from(packed['/'+name],'base64')).toString('utf8');
 const src=name==='city2d.js'?previewBudgetScene():read(join(root,'site',name));
 if(name==='city2d.js')for(const token of ['mountUrbanApartmentCataloguePanel','mountAreaBudget','apartmentDetails.after(areaDetails)']){
  assert.ok(text.includes(token)&&src.includes(token),name+' lost '+token)
 }
 if(name==='open-world.html')assert.ok(text.includes('-life-'+report.changed['/city2d.js'].slice(0,12)));
 if(name==='city2d-area-prices.js')assert.equal(text===src,true);
 if(name.startsWith('city2d-urban-apartment-')||name==='city2d-area-budget.js'){
  const bare=s=>s.replace(/(city2d-[a-z0-9-]+\.js)\?v=[a-zA-Z0-9._-]+/g,'$1');
  assert.equal(bare(text)===bare(src),true,'packed source drift: '+name);
 }
 hashes[name]=createHash('sha256').update(text).digest('hex');
}
console.log(JSON.stringify({source:rootArg,packSHA256:createHash('sha256').update(raw).digest('hex'),packedCount:Object.keys(packed).length,hashes}));
const load=name=>import(pathToFileURL(join(root,'development/society',name+'.mjs')));
const {world63OwnerEntry}=await load('world63-owner-entry');
const {sandbox,guest}=await load('preview'),{create}=await load('model'),{newBlankPlayer}=await load('player-shape'),{writeState}=await load('storage');
const app=world63OwnerEntry(packed);
globalThis.fetch=()=>{throw Error('outside test origin')};
async function fixture(){
 const {db,XILE_DB}=sandbox(),time=1800000000000,s=create(time),users=[];
 for(const name of ['youdan-loans','youdan-credit'])db.exec(read(join(root,'database/migrations/'+name+'.sql')));
 for(let i=0;i<2;i++){
  const actor=await guest(db,10000);users.push(actor);
  s.people[actor.id]={...newBlankPlayer(),cid:'test-budget-'+i,generation:1};
 }
 const epoch=XILE_DB.prepare("INSERT INTO society_receipts VALUES('','national-initial-world.formal.v1','initial-national-world',0,1,?)").bind(time);
 await XILE_DB.batch([epoch,...writeState(XILE_DB,s,1)]);
 const bindings={SOCIETY:'enabled',XILE_DB,WORLD_CLOCK:{fetch:()=>Response.json({worldMs:time,rate:50,paused:false})},
  WORLD63_OWNER_ROLLOUT:'owner-approved-v1',XILE_OWNER_UID:'owner-not-in-fixture'};
 const snapshot=()=>[db.prepare('SELECT total_changes() n').get().n,
  db.prepare('SELECT count(*) n FROM society_receipts').get().n,
  ...users.map(u=>db.prepare('SELECT deposit FROM bank_accounts WHERE user_id=?').get(u.id).deposit)];
 db.exec('PRAGMA query_only=ON');const baseline=snapshot();
 const scopes=[];
 for(const u of users){
  const response=await app.fetch(new Request(origin+api+'?crew=0',{headers:{Cookie:'__Host-xile_session='+u.token,Origin:origin,'X-Xile-Map-Mode':'national-63'}}),bindings);
  assert.equal(response.status,200,'synthetic authenticated GET');
  const value=await response.json();
  assert.equal(value.readOnly,true);assert.equal(value.preview,false);assert.match(value.visualReturnScope,/^[a-f0-9]{64}$/);
  scopes.push(value.visualReturnScope);
 }
 assert.notEqual(scopes[0],scopes[1]);assert.deepEqual(snapshot(),baseline);
 const anonymous=await app.fetch(new Request(origin+'/open-world',{headers:{Accept:'text/html'}}),bindings);
 assert.equal(anonymous.status,303);
 return {db,bindings,users,scopes,snapshot,baseline};
}
if(mode==='preflight'){const t=await fixture();console.log('read-only in-memory fixture OK');t.db.close()}
const income='54673',saved={version:1,mode:'national-63',scene:'street',x:6986996,y:7820908};
async function run(browser,width,height,physicalFirst){
 const t=await fixture(),context=await browser.newContext({viewport:{width,height},hasTouch:width<500,locale:'zh-CN',serviceWorkers:'block'});
 const errors=[],requests=[],reads=[],writes=[];let closed=false,backgroundPresence=0,external=0,leaked=false,phase='setup';
 const login=index=>context.addCookies([{name:'__Host-xile_session',value:t.users[index].token,domain:new URL(origin).hostname,path:'/',secure:true,httpOnly:true,sameSite:'Strict'}]);
 const seen=name=>requests.filter(path=>path.endsWith('/'+name)).length;
 const privacy=async page=>{
  assert.equal(await page.evaluate(value=>[localStorage,sessionStorage].some(s=>JSON.stringify(s).includes(value)),income),false);
  assert.equal(leaked,false);assert.deepEqual(writes,[]);assert.deepEqual(t.snapshot(),t.baseline);
 };
 const page=await context.newPage();page.setDefaultTimeout(17000);
 try{
  await login(0);
  await context.route('**/*',async route=>{
   const req=route.request(),url=new URL(req.url());
   if(url.origin!==origin){external++;return route.abort()}
   if(url.href.includes(income)||req.postData()?.includes(income))leaked=true;
   // The ordinary map announces its position in the background independently
   // of either Finder control. Never forward it to the owner or its database.
   if(req.method()==='POST'&&url.pathname===api+'/presence'){
    const sample=req.postDataJSON();
    assert.ok(sample.leave===true||[sample.x,sample.y].every(Number.isFinite));
    assert.ok(!['income','budget','quality','housing','price','operation','command'].some(k=>k in sample));
    backgroundPresence++;
    return route.fulfill({status:200,json:{nearby:[],signals:[],routines:{},paused:false}});
   }
   if(req.method()!=='GET'){writes.push([req.method(),url.pathname]);return route.abort()}
   requests.push(url.pathname);
   try{
    const response=await app.fetch(new Request(url,{method:'GET',headers:await req.allHeaders()}),t.bindings);
    const body=Buffer.from(await response.arrayBuffer());
    if(response.status>=400)errors.push(url.pathname+' '+response.status);
    if(url.pathname===api&&response.ok){
     const v=JSON.parse(body.toString());
     if(v.me&&v.readOnly===true)reads.push(t.scopes.indexOf(v.visualReturnScope));
    }
    await route.fulfill({status:response.status,headers:Object.fromEntries(response.headers),body});
   }catch(e){if(!closed)errors.push(url.pathname+' '+e.name);await route.abort().catch(()=>{})}
  });
  page.on('pageerror',e=>errors.push(e.name+' '+e.message.slice(0,120)));
  await page.addInitScript(({keys,saved})=>{
   for(const key of keys)localStorage.setItem(key,JSON.stringify(saved));
   window.foreground=visible=>{Object.defineProperty(document,'hidden',{configurable:true,value:!visible});document.dispatchEvent(new Event('visibilitychange'))};
  },{keys:t.scopes.map(scope=>'xile.world63.visual-return.v1:'+scope),saved});
  const $=s=>page.locator(s),dialog=$('#travel'),cost=$('#localLivingCosts'),summary=cost.locator('summary').first();
  const address=page.getByText('住宅实际房号查询 · 仅物理户型',{exact:true});
  const panel=$('[data-urban-apartment-read-only]'),search=panel.getByRole('searchbox',{name:'住宅门牌或房号'});
  const query=async n=>{
   phase='address-'+n;const room='road-905051661#'+n;
   await search.fill(room);await panel.getByRole('button',{name:'核对房号'}).click();
   const row=panel.locator('[data-apartment-home-id="'+room+'"][data-apartment-layout="independent-studios"]');
   if(n===104){
    await panel.getByRole('status').filter({hasText:'所查房号未核验'}).waitFor();
    assert.equal(await row.count(),0);return;
   }
   await row.waitFor();assert.equal(await row.count(),1);
   assert.equal(await row.getAttribute('data-apartment-group'),'road-905051661:1');
   assert.match(await row.innerText(),/物理床位/);assert.match(await row.innerText(),/未核验/);
  };
  const capture=async(locator,name)=>{
   if(!proofDir)return;
   await locator.scrollIntoViewIfNeeded();
   await dialog.screenshot({path:resolve(proofDir,width+'-'+name+'.png'),animations:'disabled'});
  };
  const area=async()=>{
   phase='budget';await summary.click();
   await $('#area-results').filter({hasText:'参考月租'}).waitFor();
   await $('#area-offers').filter({hasText:'本市可见挂牌 30 套'}).waitFor();
   assert.match(await $('#area-offers').innerText(),/面包房营养餐/);
   assert.equal(await $('#area-income').inputValue(),'');
   assert.doesNotMatch(await cost.innerText(),/road-/);
  };
  const checkWidth=async loc=>{
   const [w,s]=await loc.evaluate(e=>[e.clientWidth,e.scrollWidth]);
   assert.ok(w>0&&s<=w+1,'horizontal overflow '+w+'/'+s)
  };
  const state=()=>page.evaluate(()=>{const d=document.querySelector('#game').dataset;return [+d.x,+d.y,d.route,d.location]});
  phase='map';assert.equal((await page.goto(origin+'/open-world',{waitUntil:'domcontentloaded'})).status(),200);
  await page.waitForFunction(({x,y})=>{const b=document.body,d=document.querySelector('#game')?.dataset;return b.hasAttribute('data-world63-owner-play')&&!b.hasAttribute('data-world63-map-loading')&&!b.hasAttribute('data-rural-map-loading')&&d&&+d.x===x&&+d.y===y},saved,{timeout:44000});
  const before=await state();console.log('map-ready',width);
  phase='finder';await $('#trip').click();await dialog.waitFor();
  assert.equal(await summary.count(),1);assert.equal(await address.count(),1);
  assert.equal(await cost.evaluate(e=>e.previousElementSibling.matches('details')&&e.previousElementSibling.querySelector('summary').textContent.includes('物理户型')),true);
  for(const name of files.slice(0,4))assert.equal(seen(name),0,'unexpected eager '+name);
  const openAddress=async()=>{phase='open-physical';await address.click();await panel.waitFor()};
  if(physicalFirst){
   await openAddress();await query(101);assert.equal(seen(files[2])+seen(files[3]),0);await area();
  }else{
   await area();assert.equal(seen(files[0])+seen(files[1]),0);await openAddress();await query(101);
  }
  await capture(panel.locator('[data-apartment-home-id="road-905051661#101"][data-apartment-layout="independent-studios"]'),'physical');
  phase='both';await checkWidth(dialog);await checkWidth(cost);await checkWidth(panel);
  await $('#area-quality').selectOption('2');await $('#area-people').selectOption('4');
  assert.equal(await $('#area-beds').inputValue(),'4');
  await $('#area-income').fill('0');await $('#area-week').filter({hasText:'仍可负担 0 套'}).waitFor();
  await $('#area-income').fill(income);await $('#area-week').filter({hasText:'仍可负担 30 套'}).waitFor();
  await capture($('#area-week'),'affordability');
  await query(102);assert.equal(await $('#area-income').inputValue(),income);
  await query(104);assert.equal(await $('#area-income').inputValue(),income);
  await query(101);await privacy(page);
  phase='reopen';await summary.click();await $('#area-income').waitFor({state:'detached'});
  assert.equal(await search.inputValue(),'road-905051661#101');
  await area();await address.click();await panel.waitFor({state:'hidden'});
  if(proofDir){await address.evaluate(e=>e.scrollIntoView({block:'start'}));await dialog.screenshot({path:resolve(proofDir,width+'-paired.png'),animations:'disabled'})}
  await openAddress();await query(102);
  assert.equal(await panel.count(),1);assert.equal(await $('#area-results').count(),1);assert.deepEqual(await state(),before);
  phase='close';console.log('paired',width);await dialog.getByRole('button',{name:'关闭',exact:true}).first().click();await dialog.waitFor({state:'hidden'});
  await $('#area-income').waitFor({state:'detached'});
  await $('#trip').click();await dialog.waitFor();await area();
  assert.equal(await panel.count(),1);await privacy(page);
  await $('#area-income').fill(income);
  phase='switch';console.log('reopened',width);await page.evaluate(()=>window.foreground(false));await $('#area-income').waitFor({state:'detached'});
  await login(1);
  const refreshed=page.waitForResponse(r=>new URL(r.url()).pathname===api&&r.request().method()==='GET');
  await page.evaluate(()=>window.foreground(true));await refreshed;
  assert.ok(reads.includes(0)&&reads.includes(1),'two isolated ordinary sessions');
  if(!await dialog.isVisible())await $('#trip').click();
  await area();if(!await panel.isVisible())await openAddress();await query(101);
  assert.equal(await $('#area-income').inputValue(),'');assert.equal(await panel.count(),1);
  phase='finish';await dialog.getByRole('button',{name:'关闭',exact:true}).first().click();await dialog.waitFor({state:'hidden'});
  await $('#area-income').waitFor({state:'detached'});await privacy(page);
  const counts=files.slice(0,4).map(seen);
  assert.deepEqual(counts,[1,1,1,1]);assert.deepEqual(errors,[]);assert.equal(external,0);assert.deepEqual(writes,[]);
  console.log(JSON.stringify({width,height,physicalFirst,rooms:[101,102],unknown:104,visibleListed:30,loaded:counts,
   distinctSessions:new Set(reads).size,clearOnSwitch:true,reopen:true,backgroundPresenceIntercepted:backgroundPresence,mutationCount:t.snapshot()[0]-t.baseline[0],writes:writes.length,external,positionUnchanged:true,gets:requests.length}));
 }catch(e){
  console.log('failed',JSON.stringify({width,phase,errors:errors.slice(0,5),writes:writes.slice(0,4),reads,external,urls:requests.length,
   state:await page.evaluate(()=>({tools:document.querySelector('#tools')?.className,trip:getComputedStyle(document.querySelector('#trip')).display,open:[...document.querySelectorAll('dialog[open]')].map(x=>x.id),ready:!!document.querySelector('#game')?.dataset?.x,visible:document.querySelector('#travel')?.open,offers:document.querySelector('#area-offers')?.textContent?.slice(0,80),status:document.querySelector('[data-urban-apartment-read-only] [role=status]')?.textContent?.slice(0,80)})).catch(()=>null)}));throw e
 }finally{closed=true;await context.close();t.db.close()}
}
if(mode!=='preflight'){
 const {chromium}=await import(process.env.XILE_PLAYWRIGHT_MODULE);
 const browser=await chromium.launch({headless:true,executablePath:process.env.XILE_CHROMIUM});
 try{
  console.log('Chromium',browser.version());
  for(const args of (mode==='quick'?[[320,568,true]]:mode==='check'?[[390,844,false]]:[[320,568,true],[390,844,false],[1280,800,true]]))await run(browser,...args);
 }finally{await browser.close()}
}
