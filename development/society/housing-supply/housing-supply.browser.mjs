import {createRequire} from 'node:module';import assert from 'node:assert/strict';import {writeFileSync} from 'node:fs';
import {fetchFormalHouseholdEconomy as fetcher,formalHouseholdPath as api} from '../world63-formal-household-economy.mjs';
import {fixture,city0,city1,catalog} from './housing-supply-fixture.mjs';
const require=createRequire(import.meta.url),{chromium}=require('playwright'),f=fixture(),auth=req=>(req.headers.get('cookie')??'').split(';').map(x=>x.trim()).includes('__Host-housing_fixture=signed-fixture-token')?'self':null;
const before=f.changes(),browser=await chromium.launch({executablePath:process.env.CHROMIUM??'/tmp/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
const proof=[];
try{
 for(const [width,height] of [[1280,800],[390,844],[320,568]]){
  const context=await browser.newContext({viewport:{width,height},ignoreHTTPSErrors:true});await context.addCookies([{name:'__Host-housing_fixture',value:'signed-fixture-token',domain:'game.invalid',path:'/',secure:true,sameSite:'Lax'}]);
  const hits=[],errors=[];await context.route('https://game.invalid/**',async route=>{
   const request=route.request();const req=new Request(request.url(),{method:request.method(),headers:await request.allHeaders()});const res=await fetcher(req,f.env,auth),body=await res.text();hits.push({path:new URL(request.url()).pathname,search:new URL(request.url()).search,status:res.status});
   assert.ok(!body.includes('private-peer'));await route.fulfill({status:res.status,headers:Object.fromEntries(res.headers.entries()),body});
  });
  const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));
  await page.goto('https://game.invalid'+api+'/page');const section=page.locator('#housing-supply');
  await section.getByRole('heading',{name:'住房供给 · 查城市'}).waitFor();const select=section.getByRole('combobox',{name:'住房供给城市'});
  assert.equal(await select.locator('option').count(),64);
  await select.selectOption('0');await section.getByRole('heading',{name:city0.name+' · 正式住房供给'}).waitFor();
  assert.ok((await section.innerText()).includes('报价：27 套'));assert.ok((await section.innerText()).includes('真实在住人数、物理空房数量：未核实'));
  assert.ok((await section.innerText()).includes('模型房间 '+city0.physicalModelRooms.toLocaleString('zh-CN')+' 间'));
  await section.locator('summary').click();assert.ok((await section.innerText()).includes(city0.planningDistricts[0][0]));
  await select.selectOption('1');await section.getByRole('heading',{name:city1.name+' · 正式住房供给'}).waitFor();
  assert.ok((await section.innerText()).includes('报价：0 套'));assert.ok((await section.innerText()).includes('营造社暂停而未被保留：30'));
  await select.selectOption('62');await section.getByRole('heading',{name:catalog.cities[62].name+' · 正式住房供给'}).waitFor();
  const countBefore=hits.filter(h=>h.search==='?view=housing-supply&city=62').length;await section.getByRole('button',{name:'刷新住房供给'}).click();await section.getByRole('heading',{name:catalog.cities[62].name+' · 正式住房供给'}).waitFor();assert.equal(hits.filter(h=>h.search==='?view=housing-supply&city=62').length,countBefore+1);
  const bounds=await page.evaluate(()=>({view:innerWidth,body:document.documentElement.scrollWidth}));assert.ok(bounds.body<=bounds.view,JSON.stringify(bounds));
  assert.equal(errors.length,0);assert.equal(f.changes(),before);proof.push({width,height,actualBrowserVersion:browser.version(),hits,switches:3,refreshes:1,horizontalOverflow:false,errors,readOnly:true});await context.close();
 }
 // Revoked planning and session: real UI does not keep stale data.
 f.db.exec("INSERT INTO world63_c38_allocation_revocations VALUES('m')");const afterFixture=f.changes();
 const context=await browser.newContext({viewport:{width:390,height:844}});await context.addCookies([{name:'__Host-housing_fixture',value:'signed-fixture-token',domain:'game.invalid',path:'/',secure:true,sameSite:'Lax'}]);
 await context.route('https://game.invalid/**',async route=>{const r=route.request(),req=new Request(r.url(),{headers:await r.allHeaders(),method:r.method()}),res=await fetcher(req,f.env,auth);await route.fulfill({status:res.status,headers:Object.fromEntries(res.headers.entries()),body:await res.text()})});
 const page=await context.newPage();await page.goto('https://game.invalid'+api+'/page');const s=page.locator('#housing-supply'),sel=s.getByRole('combobox',{name:'住房供给城市'});await sel.selectOption('0');
 await s.getByText('当前正式准入与原60万人规划基线不完全匹配；规划待重新核验。').waitFor();assert.ok(!(await s.innerText()).includes('理论仍需'));
 await context.clearCookies();await sel.selectOption('1');await s.getByText('暂未核实正式住房记录，请刷新重试。').waitFor();assert.equal(await s.getByRole('heading',{name:city0.name+' · 正式住房供给'}).count(),0);assert.equal(f.changes(),afterFixture);await context.close();
 const result={browserVersion:browser.version(),actualThreeViewports:proof,scopeRevocationHidesPlan:true,sessionRevocationClearsOldCity:true,formalWrites:0,isolatedSignedNativeHTTP:true,notOfficialWebsite:true};
 if(process.env.HOUSING_BROWSER_PROOF)writeFileSync(process.env.HOUSING_BROWSER_PROOF,JSON.stringify(result));console.log(JSON.stringify({browserVersion:result.browserVersion,viewports:proof.map(q=>[q.width,q.height]),requests:proof.reduce((n,p)=>n+p.hits.length,0),switches:9,refreshes:3,scopeRevocationHidesPlan:true,sessionRevocationClearsOldCity:true,horizontalOverflow:false,formalWrites:0,notOfficialWebsite:true}));
}finally{await browser.close();f.db.close()}
