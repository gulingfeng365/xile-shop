// Run locally with an installed Playwright Chromium; no production site or records are accessed.
// node --test tools/world63-g10-household-history-browser.test.mjs
import {test} from 'node:test';import assert from 'node:assert/strict';import {createServer} from 'node:http';
import {chromium} from 'playwright';
import {oldMount,nextMount,lifecycle} from './fixtures/g10-r783-household-history-reference.mjs';
const path='/api/world/world63/household-economy',cities=[{city:0,name:'甲城'},{city:1,name:'乙城'}];
const esc=s=>s.replaceAll('</script','<\\/script');
function html(mode,forced){
 const mount=mode==='old'?oldMount:nextMount;
 return '<!doctype html><meta charset=utf-8><title>synthetic household history</title><main id=mine></main><main id=housing></main><a id=away href="/away">leave fixture</a><script>'+esc(lifecycle+'\n'+mount+'\n'+
 `const cities=${JSON.stringify(cities)};
 const scope=createHouseholdPageLifecycle();
 const own=document.querySelector('#mine');
 scope.attach({clear:()=>{own.textContent='PAUSED'},read:()=>{own.textContent='FRESH SYNTHETIC ME'}});
 function renderHousingSupply(root,data){root.textContent='SYNTHETIC CITY '+data.city.city+' V '+data.version}
 mountHousingSupply(document.querySelector('#housing'),${JSON.stringify(path)},cities,scope);
 // Explicit forced late history test. Normal history case sets forced=false.
 const select=document.querySelector('select');
 select.addEventListener('change',()=>{if(select.value!=='')sessionStorage.setItem('syntheticLast',select.value)});
 if(${JSON.stringify(forced)})window.addEventListener('pageshow',()=>{const v=sessionStorage.getItem('syntheticLast');if(v!==null)select.value=v});
 `)+'</script>';
}
test('real Chromium history return resets untrusted city while safe explicit GET stays available',async()=>{
 const hits=[];let version=0;
 const server=createServer((req,res)=>{
  const u=new URL(req.url,'http://127.0.0.1');
  if(u.pathname==='/fixture'){res.setHeader('Content-Type','text/html; charset=utf-8');res.end(html(u.searchParams.get('mode'),u.searchParams.get('force')==='1'));return}
  if(u.pathname==='/away'){res.setHeader('Content-Type','text/html; charset=utf-8');res.end('<title>synthetic away</title><h1>away</h1>');return}
  if(u.pathname===path&&req.method==='GET'){const city=Number(req.headers['x-xile-housing-city']);hits.push({city,mode:req.headers['x-xile-map-mode'],view:req.headers['x-xile-housing-view']});res.setHeader('Content-Type','application/json');res.setHeader('Cache-Control','no-store');res.end(JSON.stringify({ok:true,formal:true,readOnly:true,city:cities[city],version:++version,permissions:{mutations:false,personDetails:false}}));return}
  res.statusCode=404;res.end();
 });await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
 let browser;
 try{
  browser=await chromium.launch({headless:true});
  for(const force of [false,true]){
   const ctx=await browser.newContext(),page=await ctx.newPage();
   await page.goto(origin+'/fixture?mode=next&force='+(force?'1':'0'));
   const city=page.getByLabel('住房供给城市'),refresh=page.getByRole('button',{name:'刷新住房供给'});
   await city.selectOption('0');await page.getByText(/SYNTHETIC CITY 0 V/).waitFor();
   assert.equal(await refresh.isEnabled(),true);const before=hits.length;
   await page.getByText('leave fixture').click();await page.getByRole('heading',{name:'away'}).waitFor();
   await page.goBack();await page.getByText('FRESH SYNTHETIC ME').waitFor();
   // If the browser restores form values after pageshow, wait for the app's own
   // guarded next-task cleanup rather than modifying any DOM or app state.
   await page.waitForFunction(()=>document.querySelector('select').value==='');
   assert.equal(await refresh.isDisabled(),true);assert.equal(await page.getByText(/SYNTHETIC CITY/).count(),0);assert.equal(hits.length,before,'no implicit city GET');
   await city.selectOption('1');await page.getByText(/SYNTHETIC CITY 1 V/).waitFor();assert.equal(hits.length,before+1);assert.deepEqual(hits.at(-1),{city:1,mode:'national-63',view:'supply-v1'});
   await ctx.close();
  }
 }finally{if(browser)await browser.close();await new Promise(r=>server.close(r))}
});
