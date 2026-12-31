import {createRequire} from 'node:module';import assert from 'node:assert/strict';import {writeFileSync,readFileSync,mkdtempSync,rmSync} from 'node:fs';import {tmpdir} from 'node:os';import {join} from 'node:path';import {execFileSync} from 'node:child_process';import {createServer} from 'node:https';
import {fetchFormalHouseholdEconomy as fetcher,formalHouseholdPath as api} from '../world63-formal-household-economy.mjs';
import {fixture,city0,city1,catalog,seedApprovedFullScope} from './housing-supply-fixture.mjs';
const require=createRequire(import.meta.url),{chromium}=require('playwright'),f=fixture(),auth=req=>(req.headers.get('cookie')??'').split(';').map(x=>x.trim()).includes('__Host-housing_fixture=signed-fixture-token')?'self':null;
const full=process.env.HOUSING_FULL_FIXTURE==='1';if(full)seedApprovedFullScope(f);
const tmp=mkdtempSync(join(tmpdir(),'housing-route-fixture-'));execFileSync('openssl',['req','-x509','-newkey','rsa:2048','-keyout',join(tmp,'key.pem'),'-out',join(tmp,'cert.pem'),'-days','1','-nodes','-subj','/CN=127.0.0.1','-addext','subjectAltName=IP:127.0.0.1'],{stdio:'ignore'});
const hits=[],errors=[];let origin;const exactRoutes=new Set([api,api+'/page',api+'/panel.js']);
const server=createServer({key:readFileSync(join(tmp,'key.pem')),cert:readFileSync(join(tmp,'cert.pem'))},async(req,res)=>{
 try{
  // Faithfully model existing Cloudflare exact route matching: URL query
  // does not match this configured route, so the Worker is not called.
  const h={url:req.url,method:req.method,view:req.headers['x-xile-housing-view']??null,city:req.headers['x-xile-housing-city']??null,workerCalled:exactRoutes.has(req.url)};
  if(!h.workerCalled){h.status=404;hits.push(h);res.writeHead(404,{'Content-Type':'text/plain'});res.end('fixture exact route miss');return}
  const q=new Request(origin+req.url,{method:req.method,headers:req.headers});
  const r=await fetcher(q,f.env,auth),body=await r.text();h.status=r.status;hits.push(h);assert.ok(!body.includes('private-peer'));res.writeHead(r.status,Object.fromEntries(r.headers.entries()));res.end(body);
 }catch(e){errors.push(String(e));res.writeHead(500);res.end('fixture error')}
});
await new Promise((res,rej)=>{server.once('error',rej);server.listen(0,'127.0.0.1',res)});origin='https://127.0.0.1:'+server.address().port;
const before=f.changes(),browser=await chromium.launch({executablePath:process.env.CHROMIUM??'/tmp/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
const proof=[];
try{
 for(const [width,height] of [[1280,800],[390,844],[320,568]]){
  const start=hits.length,context=await browser.newContext({viewport:{width,height},ignoreHTTPSErrors:true});await context.addCookies([{name:'__Host-housing_fixture',value:'signed-fixture-token',url:origin+'/',secure:true,sameSite:'Lax'}]);
  const page=await context.newPage(),pageErrors=[];page.on('pageerror',e=>pageErrors.push(e.message));
  await page.goto(origin+api+'/page');const section=page.locator('#housing-supply');
  await section.getByRole('heading',{name:'住房供给 · 查城市'}).waitFor();await page.getByRole('heading',{name:'正式家庭经济 · 本人记录'}).waitFor();assert.ok((await page.locator('#household-economy').innerText()).includes('76 联邦币'));
  const select=section.getByRole('combobox',{name:'住房供给城市'});assert.equal(await select.locator('option').count(),64);
  await select.selectOption('0');await section.getByRole('heading',{name:city0.name+' · 正式住房供给'}).waitFor();assert.ok((await section.innerText()).includes('报价：27 套'));if(full){const text=await section.innerText();for(const marker of ['1,588,069','25,000,000','12,910,347','317,487'])assert.ok(text.includes(marker),marker)}
  await select.selectOption('1');await section.getByRole('heading',{name:city1.name+' · 正式住房供给'}).waitFor();assert.ok((await section.innerText()).includes('报价：0 套'));
  await select.selectOption('62');await section.getByRole('heading',{name:catalog.cities[62].name+' · 正式住房供给'}).waitFor();
  await section.getByRole('button',{name:'刷新住房供给'}).click();await section.getByRole('heading',{name:catalog.cities[62].name+' · 正式住房供给'}).waitFor();
  const actual=hits.slice(start),newCalls=actual.filter(h=>h.view==='supply-v1');
  assert.equal(newCalls.length,4);assert.deepEqual(newCalls.map(h=>h.city),['0','1','62','62']);assert.ok(newCalls.every(h=>h.url===api&&h.workerCalled&&h.status===200));
  assert.equal(actual.filter(h=>h.url===api&&h.view===null&&h.city===null&&h.status===200).length,1);
  const oldMiss=await page.evaluate(async p=>(await fetch(p,{credentials:'same-origin',headers:{'X-Xile-Map-Mode':'national-63'}})).status,api+'?view=housing-supply&city=0');assert.equal(oldMiss,404);
  const miss=hits.at(-1);assert.equal(miss.workerCalled,false);
  const bounds=await page.evaluate(()=>({view:innerWidth,body:document.documentElement.scrollWidth}));assert.ok(bounds.body<=bounds.view);assert.equal(pageErrors.length,0);assert.equal(errors.length,0);assert.equal(f.changes(),before);
  proof.push({width,height,newCityCalls:newCalls,legacyQueryExactRouteMiss:true,oldSelfStatus:200,actualHttpsNoInterception:true,horizontalOverflow:false,pageErrors});await context.close();
 }
 // Real request after fixture revocation must clear last city and show
 // sanitized HTTP status (never player details/body).
 const context=await browser.newContext({viewport:{width:390,height:844},ignoreHTTPSErrors:true});await context.addCookies([{name:'__Host-housing_fixture',value:'signed-fixture-token',url:origin+'/',secure:true,sameSite:'Lax'}]);
 const page=await context.newPage();await page.goto(origin+api+'/page');const s=page.locator('#housing-supply'),sel=s.getByRole('combobox',{name:'住房供给城市'});await sel.selectOption('0');await s.getByRole('heading',{name:city0.name+' · 正式住房供给'}).waitFor();
 await context.clearCookies();await sel.selectOption('1');await s.getByText('暂未核实正式住房记录（HTTP 404），请刷新重试。').waitFor();assert.equal(await s.getByRole('heading',{name:city0.name+' · 正式住房供给'}).count(),0);assert.equal(f.changes(),before);assert.equal(errors.length,0);await context.close();
 const result={browserVersion:browser.version(),transport:'real local loopback TLS HTTPS; no browser interception or network mocking; exact route ledger model',actualViewports:proof,fullScopeFixture:full,normalHeaderCalls:proof.reduce((n,p)=>n+p.newCityCalls.length,0),legacyQueryReproducedExactRouteMiss:3,oldSelfCallsVerified:3,sessionRevocationClearsCityAndShowsHTTP404:true,fixtureUnchanged:true,formalWrites:0,notOfficialWebsite:true};
 if(process.env.HOUSING_ROUTE_PROOF)writeFileSync(process.env.HOUSING_ROUTE_PROOF,JSON.stringify(result));console.log(JSON.stringify({browserVersion:result.browserVersion,viewports:proof.map(q=>[q.width,q.height]),normalHeaderCalls:result.normalHeaderCalls,legacyRouteMiss:3,oldSelfCalls:3,sessionRevocation:true,noInterception:true,formalWrites:0,notOfficialWebsite:true}));
}finally{await browser.close();await new Promise(r=>server.close(r));f.db.close();rmSync(tmp,{recursive:true,force:true})}
