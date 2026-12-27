// Run from the repository root. No preview service, real user, network or disk DB.
// CITY_NATIONAL=1 node tools/world63-linked-life-browser.qa.mjs /absolute/owner.mjs [screenshots]
import assert from 'node:assert/strict';
import {mkdirSync} from 'node:fs';
import {createRequire} from 'node:module';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {address,shiftMs} from '../site/city2d-jobs.js';
import {processWorld} from '../development/society/worker.mjs';
import {existingWorld63} from '../development/society/world63-boundary.mjs';
import {deskAnchor,deskInsert} from './world63-police-desk-exact-overlay.mjs';
import {fixture,financeCommand,origin,api} from '../development/society/world63-linked-fixture.mjs';

const {chromium}=createRequire(import.meta.url)('playwright');
const [, ,bundle,output]=process.argv;
if(!bundle||process.env.CITY_NATIONAL!=='1')throw Error('Provide a national owner Worker bundle and CITY_NATIONAL=1');
const {default:app}=await import(pathToFileURL(resolve(bundle)).href);
const prices='/world63-assets/city2d-area-prices.js',stats=api+'?feed=national-statistics';
const income='54673',start=10000;
if(output)mkdirSync(output,{recursive:true});

async function boundaries(t){
 const guest=path=>app.fetch(new Request(origin+path,{headers:{Accept:'text/html'}}),t.bindings);
 const login=await guest('/open-world');
 assert.equal(login.status,303);assert.equal(login.headers.get('location'),'/account#desk');
 assert.equal((await guest(stats)).status,401);
 for(const path of ['/world63-assets/city2d-urban-apartment-catalogue.js','/world63-assets/_labs/national-life']){
  assert.equal((await t.request(1,null,path)).status,404,path)
 }
 const asset=await t.request(1,null,'/world63-assets/city2d.js');
 assert.equal(asset.status,200);
 const code=await asset.text();
 assert.equal(code.split(deskInsert+deskAnchor).length,2,'the shipped police desk and standard third floor must coexist');
 const document=async index=>app.fetch(new Request(origin+stats,{headers:{
  Cookie:'__Host-xile_session='+t.users[index].token,Accept:'text/html'}}),t.bindings);
 for(const index of [1,0]){
  const page=await document(index);
  assert.equal(page.status,200);
  assert.match(page.headers.get('cache-control'),/no-store/);
  const html=await page.text();
  assert.match(html,/全国统计局/);assert.match(html,/href="\/open-world"/);
  assert.equal(html.includes('<button data-section="economy">'),index===0);
 }
 assert.equal((await t.request(1,null,stats+'&section=economy')).status,403);
 const command={request:crypto.randomUUID(),...financeCommand(await t.send(1),'save')};
 assert.equal((await t.request(0,command)).status,409,'reject a different player’s quote');
 delete t.bindings.WORLD63_LINKED_SIMULATION;
 assert.equal((await t.request(1,command)).status,409,'reject quote after closing linked simulation');
 const view=await t.send(1);
 for(const key of ['finance','career','labor','activities','linked'])assert.equal(view[key],undefined,key);
 console.log('PASS login, retired and lab assets, statistics document and access control, quote isolation and disabled write');
}

async function prepareSettlement(t){
 // Open each contract through the full service, then complete a real seven-day holding period.
 const first=await t.send(1);
 const saved=await t.send(1,financeCommand(first,'save',q=>q.price===100));
 await t.send(1,financeCommand(saved,'invest',q=>q.firm===6));
 t.clock.worldMs+=42*shiftMs;
 await processWorld({...t.bindings,[existingWorld63]:true},t.users[1].id,null,[0]);
 const purchase=financeCommand(await t.send(1),'consumer',q=>q.firm===6);
 await t.send(1,purchase);
 const newTerm=financeCommand(await t.send(2),'save');
 t.bindings.WORLD63_LINKED_SIMULATION='owner-approved-linked-settlement-v1';
 assert.equal((await t.request(2,{...newTerm,request:crypto.randomUUID()})).status,409);
 const view=await t.send(1);
 assert.equal(view.linked,undefined);
 const {offers}=view.linkedSettlement.finance;
 assert.deepEqual([...new Set(offers.map(q=>q.op))].sort(),['redeem','repay','withdraw']);
 assert.equal((await t.send(2)).linkedSettlement.finance,undefined)
}

async function run(browser,width,height,mode){
 const enabled=mode==='full',settlement=mode==='settlement';
 const extended=enabled&&width===1280;
 const t=await fixture({app,count:3,initial:start});
 const context=await browser.newContext({viewport:{width,height},locale:'zh-CN',serviceWorkers:'block'});
 const errors=[],requests=[],finance=[];
 let leaked=false,closed=false,switched=false;
 const deposit=(index=1)=>t.db.prepare('SELECT deposit FROM bank_accounts WHERE user_id=?').get(t.users[index].id).deposit;
 const login=index=>context.addCookies([{name:'__Host-xile_session',value:t.users[index].token,domain:new URL(origin).hostname,
    path:'/',secure:true,httpOnly:true,sameSite:'Strict'}]);
 try{
  if(mode==='off')await boundaries(t);
  assert.equal(deposit(),start);
  if(settlement)await prepareSettlement(t);
  if(extended){
   const founder=await t.send(0);
   await t.send(0,{type:'communityActivities',op:'found',scope:founder.linked.scope,city:0,kind:'culture'})
  }
  await login(1);
  await context.route('**/*',async route=>{
   const request=route.request(),url=new URL(request.url());
   if(url.origin!==origin){errors.push('unexpected external request');return route.abort()}
   const body=request.postData()??undefined;
   if(url.href.includes(income)||body?.includes(income))leaked=true;
   requests.push(url.pathname);
   try{
    const response=await app.fetch(new Request(url,{method:request.method(),headers:await request.allHeaders(),body}),t.bindings);
    const bytes=Buffer.from(await response.arrayBuffer());
    const stale=switched&&response.status===409&&url.pathname===api&&body&&JSON.parse(body).type==='finance';
    if(response.status>=400&&!stale)errors.push(url.pathname+' '+response.status);
    if(url.pathname===api&&body){
     const {type,op}=JSON.parse(body);
     if(type==='finance')finance.push([op,response.status]);
    }
    await route.fulfill({status:response.status,headers:Object.fromEntries(response.headers),body:bytes})
   }catch(e){if(!closed)errors.push(url.pathname+' '+e.name);await route.abort().catch(()=>{})}
  });
  const page=await context.newPage();
  page.setDefaultTimeout(16000);
  page.on('pageerror',e=>errors.push(e.name+': '+e.message.slice(0,150)));
  page.on('console',m=>{
   if(m.type()==='error'&&!(switched&&/Failed to load resource.*409/.test(m.text())))errors.push(m.text().slice(0,150))
  });
  const $=selector=>page.locator(selector),civic=$('#society'),section=civic.locator('section').first();
  const travel=$('#travel'),area=$('#localLivingCosts'),summary=area.locator('summary').first();
  const tab=name=>civic.locator('nav').first().getByRole('button',{name,exact:true});
  const visible=(locator,text)=>locator.filter({hasText:text}).waitFor({state:'visible'});
  const button=name=>section.getByRole('button',{name}).first();
  async function fits(locator){
   const bounds=await locator.evaluate(e=>({width:e.clientWidth,scroll:e.scrollWidth}));
   assert.ok(bounds.width>0&&bounds.scroll<=bounds.width+1,locator+' overflow '+JSON.stringify(bounds))
  }
  async function capture(locator,name){
   if(output&&(enabled||settlement))await locator.screenshot({path:resolve(output,name+'-'+width+'.png')})
  }
  async function back(dialog){
   await dialog.getByRole('button',{name:'关闭',exact:true}).first().click();
   await dialog.waitFor({state:'hidden'});
   assert.equal(await $('dialog[open]').count(),0);
   await $('#trip').waitFor({state:'visible'})
  }
  async function openCivic(){
   await $('#civic').click();await civic.waitFor({state:'visible'});
   await tab('我的').waitFor({state:'visible'});
   if(!enabled){
    for(const name of ['金融','成长','劳资','社群'])assert.equal(await tab(name).count(),0);
    return
   }
   await tab('金融').click();await visible(section,'家庭收支');
   await fits(civic);await fits(section)
  }
  async function industry(){
   const city=civic.getByRole('combobox',{name:'城市',exact:true});
   const pilots=[[3,11,8,7,3],[12,7,8,3,11],[15,8,7,3,11],[0,3,8,7,11]];
   for(const [id,...order] of extended?pilots:pilots.slice(-1)){
    if(await city.inputValue()!==String(id)){
     await city.selectOption(String(id));
     const name=await city.locator('option:checked').innerText();
     await visible(section,'家庭收支 · '+name)
    }
    await tab('全国').click();
    const directory=section.locator('[data-city-industry="'+id+'"]');
    await directory.locator('summary').click();
    await visible(directory,'产业与招聘');await fits(directory);
    const rows=directory.locator('[data-industry]');
    assert.deepEqual(await rows.evaluateAll(list=>list.map(r=>Number(r.dataset.industry))),order);
    const first=rows.first();
    if(id===0)await capture(civic,'industry');
    await first.getByRole('button',{name:/查看企业$/}).click();
    assert.equal(await tab('企业').getAttribute('aria-pressed'),'true');
    assert.equal(await section.locator('select').first().inputValue(),String(id*12+order[0]));
    if(id!==0){await tab('金融').click();continue}
    await tab('全国').click();
    if(!await directory.evaluate(d=>d.open))await directory.locator('summary').click();
    await first.getByRole('button',{name:/规划到/}).click();
    await visible(travel,'目的地：'+address(id,order[0]).name);
    await back(travel);await openCivic()
   }
   console.log('PASS',width,extended?'four city directories, sixteen employers':'local industry directory',
    '→ company → destination → map → finance')
  }
  async function transact(label,op,type='finance',status=200){
   const response=page.waitForResponse(r=>{
    if(new URL(r.url()).pathname!==api||r.request().method()!=='POST')return false;
    const cmd=r.request().postDataJSON();return cmd.type===type&&cmd.op===op
   });
   const [r]=await Promise.all([response,button(label).click()]);
   assert.equal(r.status(),status,op);return r.request().postDataJSON()
  }
  assert.equal((await page.goto(origin+'/open-world',{waitUntil:'domcontentloaded'})).status(),200);
  await $('#world63Loading').waitFor({state:'hidden'});
  assert.equal(await $('#trip').innerText(),'找地点');
  if(settlement){
   await $('#civic').click();await civic.waitFor({state:'visible'});
   await tab('金融').click();await visible(section,'已有合约结算');await fits(civic);await fits(section);
   for(const name of ['成长','劳资','社群'])assert.equal(await tab(name).count(),0);
   assert.equal(await button(/^(个人定期|分期购买|按揭购房|企业融资|投资 )/).count(),0);
   await capture(civic,'settlement');
   let balance=deposit();
   for(const [label,op] of [['支取本息','withdraw'],['结清','repay'],['结算','redeem']]){
    await button(new RegExp('^'+label+' ')).click();
    await visible(section,'核对交易');assert.equal(deposit(),balance);
    const sent=await transact(new RegExp('^确认'+label+' '),op);
    balance+=op==='repay'?-sent.price:sent.price;
    assert.equal(deposit(),balance);
   }
   await tab('金融').waitFor({state:'hidden'});
   assert.equal((await t.send(1)).linkedSettlement.finance,undefined);
   assert.deepEqual(finance,[['withdraw',200],['repay',200],['redeem',200]]);
   assert.deepEqual(errors,[]);
   console.log('PASS settlement only: no new contracts, withdrawal, repayment and redemption, then no finance tab');
   return
  }
  await openCivic();
  if(enabled){
   if(extended){
    const city=civic.getByRole('combobox',{name:'城市',exact:true});
    assert.equal(await city.locator('option').count(),63);
    await button(/^个人定期 100 元$/).click();await visible(section,'核对交易');
    for(const id of ['62','0']){
     await city.selectOption(id);
     const name=await city.locator('option:checked').innerText();
     await visible(section,'家庭收支 · '+name);
     await visible(section,name+'商业银行');
     assert.equal(await button(/^确认个人定期/).count(),0,'a quote must not follow the city selection');
    }
    console.log('PASS 63 cities, switch 0 → 62 → 0 and cancel the previous confirmation')
   }
   await industry();
   await capture(civic,'finance');
   await button(/^个人定期 100 元$/).click();
   await visible(section,'核对交易');
   assert.equal(deposit(),start);assert.deepEqual(finance,[]);
   await transact(/^确认个人定期 100 元$/,'save');await visible(section,'提前支取');
   assert.equal(deposit(),start-100);
  }
  if(!enabled){
   await tab('全国').click();
   await section.getByText('全职业与用工统计',{exact:true}).click();
   await section.getByText('全国人口与编号查询',{exact:true}).click();
   const bureau=section.getByRole('link',{name:/全国统计局/});
   await bureau.waitFor({state:'visible'});
   assert.equal(await bureau.getAttribute('href'),stats);
   assert.match(await bureau.getAttribute('rel'),/noopener/);
  }
  await back(civic);
  await $('#trip').click();await travel.waitFor({state:'visible'});
  assert.equal(requests.includes(prices),false,'prices are lazy');
  assert.equal(await $('[data-urban-apartment-read-only]').count(),0);
  const opened=performance.now();
  await summary.click();await visible($('#area-results'),'参考月租');
  await visible($('#area-offers'),'本市可见挂牌');
  const marketMs=Math.round(performance.now()-opened);
  assert.ok(requests.includes(prices));
  assert.match(await $('#area-offers').innerText(),/本市可见挂牌 30 套 · 7 天租金/);
  assert.match(await $('#area-offers').innerText(),/面包房营养餐/);
  const before=await $('#area-results').innerText();
  await $('#area-quality').selectOption('2');
  assert.notEqual(await $('#area-results').innerText(),before);
  await $('#area-people').selectOption('4');assert.equal(await $('#area-beds').inputValue(),'4');
  await $('#area-income').fill('0');await visible($('#area-balance'),'还差');
  await visible($('#area-week'),'仍可负担 0 套');
  await $('#area-income').fill(income);await visible($('#area-balance'),'可余');
  await visible($('#area-week'),'仍可负担 30 套');
  assert.doesNotMatch(await area.innerText(),/road-/);
  assert.equal(await page.evaluate(value=>[localStorage,sessionStorage].some(s=>JSON.stringify(s).includes(value)),income),false);
  await fits(travel);await fits(area);
  await $('#area-week').scrollIntoViewIfNeeded();await capture(travel,'budget');
  await back(travel);await $('#area-income').waitFor({state:'detached'});
  assert.equal(deposit(),enabled?start-100:start);
  await openCivic();
  if(enabled){
   await button(/^提前支取/).click();await transact(/^确认提前支取/,'withdraw');
   await visible(section,'个人定期 100 元');assert.equal(deposit(),start);
   for(const [name,text] of [['成长','职业进修'],['劳资','工会与集体合同'],['社群','发起本市共练']]){
    await tab(name).click();await visible(section,text);await fits(civic)
   }
  }
  await back(civic);
  await $('#trip').click();await summary.click();
  await $('#area-income').waitFor({state:'visible'});assert.equal(await $('#area-income').inputValue(),'');
  await visible($('#area-week'),'填写月收入');
  const hospital=area.locator('input[value="中心医院"]');
  const term=await hospital.getAttribute('title');assert.ok(term);
  await hospital.click();assert.equal(await $('#findMapDestination').inputValue(),term);
  assert.equal(await area.evaluate(e=>e.open),false);
  await back(travel);
  if(!enabled){
   // Same verified indoor return point as the police field harness, now on floor three.
   const snapshot=await t.send(1);
   await page.addInitScript(({scope,origin})=>{
    if(location.origin===origin)localStorage.setItem('xile.world63.visual-return.v1:'+scope,JSON.stringify({
     version:2,mode:'national-63',scene:'indoor',locationId:'district-0-1',floor:3,x:420,y:250,
     streetX:7894110,streetY:8350028,at:Date.now()
    }))
   },{scope:snapshot.visualReturnScope,origin});
   await page.reload({waitUntil:'domcontentloaded'});
   await $('#world63Loading').waitFor({state:'hidden'});
   await $('#game[data-location="district-0-1"][data-floor="3"]').waitFor({state:'visible'});
   for(const [label,name] of [['查询案件','案件'],['警局岗位与招聘','招聘']]){
    await $('#action').click();
    await $('#placeNote').getByRole('button',{name:label,exact:true}).click();
    await civic.waitFor({state:'visible'});
    assert.equal(await tab(name).getAttribute('aria-pressed'),'true');
    await back(civic)
   }
   console.log('PASS map statistics link, police third floor → cases and recruitment')
  }
  if(extended){
   await openCivic();await tab('社群').click();
   const view=await t.send(1),group=view.activities.groups.find(g=>g.kind==='culture');
   const missing={type:'communityActivities',op:'join',group:group.id,request:crypto.randomUUID()};
   assert.equal((await t.request(1,missing)).status,409);
   const joined=await transact(/^加入社团$/,'join','communityActivities');
   assert.ok(joined.scope===view.linked.scope&&joined.group===group.id);
   assert.ok((await t.send(1)).activities.groups.find(g=>g.id===group.id)?.member);
   await tab('金融').click();await button(/^个人定期 100 元$/).click();await visible(section,'核对交易');
   await login(2);switched=true;
   await transact(/^确认个人定期 100 元$/,'save','finance',409);
   await visible(section,'请重新确认当前角色');
   assert.equal(await button(/^确认个人定期/).count(),0);
   assert.equal(await section.locator('.creditSummary').count(),0);
   await button(/^重新读取$/).click();await visible(section,'家庭收支');
   assert.equal(await button(/^确认个人定期/).count(),0);
   assert.equal(deposit(1),start);assert.equal(deposit(2),start);
   console.log('PASS scoped membership, missing scope rejected and previous player’s pending deposit rejected')
  }
  assert.equal(leaked,false,'budget sent to server');
  assert.equal(requests.filter(p=>p===prices).length,1);
  assert.equal(requests.some(p=>/\/_?labs?|urban-apartment-catalogue/.test(p)),false);
  const expected=enabled?[['save',200],['withdraw',200]]:[];
  if(extended)expected.push(['save',409]);
  assert.deepEqual(finance,expected);
  assert.deepEqual(errors,[]);
  console.log('PASS',width,height,enabled?'finance → budget → withdrawal, career/labor/community → map search':'disabled finance, budget → map search', 'private income, zero unexpected errors, listings in',marketMs,'ms')
 }catch(e){
  console.error('Failed',width,height,enabled,{errors:errors.slice(0,4),finance});throw e
 }finally{closed=true;await context.close();t.db.close()}
}

const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_BIN||undefined});
try{
 await run(browser,1280,840,'full');
 await run(browser,320,760,'full');
 await run(browser,390,844,'off');
 await run(browser,360,740,'settlement')
}finally{await browser.close()}
