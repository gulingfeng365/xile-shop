// Real Chromium with intercepted synthetic same-origin requests, no live
// site, account, wallet, server writes or production credentials.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {readFileSync} from 'node:fs';
const {chromium}=createRequire(import.meta.url)('playwright');
const origin='https://family-vehicle.invalid';
const endpoint=origin+'/api/world/world63/society/family-vehicles';
const names=['panel','checkout-panel','gateway-client'];
const paths=names.map(n=>'/world63-family-mobility-'+n+'.mjs');
const modules=Object.fromEntries(paths.map(p=>[p,readFileSync('development/society'+p,'utf8')]));
const quoteRef='a'.repeat(64);
const state=(count,quote=false)=>({summary:{registered:count,rentals:0,parked:count,mapVehicles:null,modes:['bus']},
 decision:quote?{type:'purchase-candidate',quote:{ref:quoteRef,name:'隔离测试车辆',total:100,monthlyCost:10}}:{type:'no-purchase'}});
const stable={ok:true};
const deferred=()=>{let release;const promise=new Promise(r=>release=r);return {promise,release}};
const browser=await chromium.launch({executablePath:process.argv[2]||'/usr/bin/chromium',headless:true});
try{
 const page=await browser.newPage({viewport:{width:320,height:640}});
 const errors=[],calls=[];
 let phase='initial';
 let postGate=deferred(),getGate=deferred(),postSeen=deferred(),getSeen=deferred();
 page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/*',async route=>{
  const req=route.request(),url=req.url(),path=new URL(url).pathname;
  if(url===endpoint){
   const method=req.method(),at=phase;
   calls.push({method,at,body:method==='POST'?req.postDataJSON():null});
   let data;
   if(method==='POST'){
    assert.deepEqual(req.postDataJSON(),{quoteRef});
    if(at==='old-post'){postSeen.release();await postGate.promise}
    data=stable;
   }else if(at==='old-get'){getSeen.release();await getGate.promise;data=state(77)}
   else if(at==='initial'||at==='normal-quote')data=state(0,true);
   else if(at==='normal-after')data=state(1);
   else data=state(3);
   return route.fulfill({json:data});
  }
  if(modules[path])return route.fulfill({contentType:'text/javascript',body:modules[path]});
  if(url!==origin+'/')return route.abort();
  return route.fulfill({contentType:'text/html',body:`<!doctype html><meta charset=utf-8>
   <main id="root"></main><script type=module>
   import * as family from '/world63-family-mobility-gateway-client.mjs';
   // Simulate an already-completed server request whose response arrives
   // despite transport abort. The application still must reject it.
   const nativeFetch=window.fetch.bind(window);
   window.signals=[];
   window.fetch=(url,{signal,...init})=>{window.signals.push(signal);return nativeFetch(url,init)};
   window.mount=()=>family.mountFamilyVehicles(document.querySelector('main'));
   window.unmount=()=>family.unmountFamilyVehicles(document.querySelector('main'));
   await window.mount();
   </script>`});
 });
 const visible=label=>page.getByText(label,{exact:false}).waitFor();
 const buy=page.getByRole('button',{name:'确认购车'});
 await page.goto(origin+'/');await visible('预计每月用车');
 // POST originally dispatched for the old view is deliberately delayed.
 phase='old-post';await buy.click();await postSeen.promise;
 // A role remount renders new session summary, without retrying prior POST.
 phase='new';await page.evaluate(()=>window.mount());await visible('自有 3 辆');
 postGate.release();
 await page.waitForTimeout(250);
 assert.equal(calls.filter(x=>x.at==='new'&&x.method==='GET').length,1,'obsolete POST must not trigger a GET in the new session');
 assert.equal(await buy.count(),0);
 assert.equal(await page.evaluate(()=>window.signals[0]?.aborted),true);
 // Delayed initial GET must not revive disposed UI, even if abort ignored.
 phase='old-get';await page.evaluate(()=>{void window.mount()});await getSeen.promise;
 await page.evaluate(()=>window.unmount());getGate.release();
 await page.waitForTimeout(250);
 assert.equal(await page.locator('main').textContent(),'');
 assert.equal(await page.evaluate(()=>window.signals.at(-1)?.aborted),true);
 // Same view successful quote still uses only the original opaque reference
 // and refreshes authoritative summary, exactly once.
 phase='normal-quote';await page.evaluate(()=>window.mount());await visible('预计每月用车');
 phase='normal-after';await buy.click();await visible('自有 1 辆');
 assert.equal(await buy.count(),0);
 assert.equal(calls.filter(x=>x.at==='normal-after'&&x.method==='POST').length,1);
 assert.equal(calls.filter(x=>x.at==='normal-after'&&x.method==='GET').length,1);
 assert.deepEqual(errors,[]);
 console.log(JSON.stringify({stalePostFollowupGet:0,obsoleteGetReopened:false,sameViewPosts:1,sameViewReads:1,aborted:true,pageErrors:0,production:false}));
}finally{await browser.close()}
