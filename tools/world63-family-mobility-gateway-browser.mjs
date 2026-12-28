// Isolated browser transport. Every API request goes through the same
// deployable session handler with Chromium headers and its httpOnly cookie.
import {createRequire} from 'node:module';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {quoteCar} from '../site/city2d-fleet.js';
import {origin,endpoint,gatewayScene} from '../development/society/world63-family-mobility-gateway-fixture.mjs';
const {chromium}=createRequire(import.meta.url)('playwright');
const s=await gatewayScene();
const browser=await chromium.launch({executablePath:process.argv[2]||'/usr/bin/chromium',headless:true});
try{
 const page=await browser.newPage({viewport:{width:320,height:640}});
 const errors=[],codes=[],tokens=[];
 let lost=false;
 page.setDefaultTimeout(10000);
 page.on('pageerror',e=>errors.push(e.message));
 const modules=['panel','checkout-panel','gateway-client'].map(n=>'/world63-family-mobility-'+n+'.mjs');
 await page.route('**/*',async route=>{
  const req=route.request(),path=new URL(req.url()).pathname;
  if(req.url()===endpoint){
   const post=req.method()==='POST';
   const headers=await req.allHeaders();
   if(post){
    assert.equal(headers.origin,origin);
    assert.equal(headers.cookie,s.cookie);
    const body=req.postDataJSON();
    assert.deepEqual(Object.keys(body),['quoteRef']);
    tokens.push(body.quoteRef);
   }
   const result=await s.handle(new Request(req.url(),{method:req.method(),headers,body:req.postData()??undefined}),s.env);
   const data=await result.text();
   codes.push(result.status);
   for(const secret of [s.uid,s.token,'local-resident','vehicleInstanceId','householdId','deposit','topologyHash'])
    assert.ok(!data.includes(secret));
   if(post&&result.ok&&!lost){lost=true;return route.abort('connectionreset')}
   return route.fulfill({status:result.status,headers:Object.fromEntries(result.headers),body:data});
  }
  if(modules.includes(path))return route.fulfill({contentType:'text/javascript',
   body:readFileSync('development/society'+path)});
  if(path!=='/')return route.abort();
  return route.fulfill({contentType:'text/html',body:`<!doctype html>
   <meta charset=utf-8><meta name=viewport content="width=device-width"><main></main>
   <script type=module>import {mountFamilyVehicles} from '/world63-family-mobility-gateway-client.mjs';
    await mountFamilyVehicles(document.querySelector('main'));
   </script>`});
 });
 const visible=label=>page.getByText(label,{exact:false}).waitFor();
 const buy=page.getByRole('button',{name:'确认购车'});
 await page.goto(origin);
 await visible('家庭车辆待核验');assert.deepEqual(codes,[401]);
 await page.context().addCookies([{url:origin+'/',name:'__Host-xile_session',value:s.token,secure:true,httpOnly:true,sameSite:'Strict'}]);
 await page.reload();await visible('预计每月用车');
 assert.equal(await page.evaluate(()=>document.cookie),'');
 assert.equal(await buy.count(),1);
 await buy.click();await visible('未能确认成交');
 assert.equal(codes.at(-1),409);assert.equal(s.balance(),500000);assert.equal(s.count(),0);
 await s.atDealer();
 await buy.click();await visible('未能确认成交');
 assert.ok(lost);assert.equal(s.count(),1);
 const original=s.title();
 await buy.click();await visible('自有 1 辆');
 assert.equal(new Set(tokens).size,1);assert.equal(tokens.length,3);
 assert.equal(s.count(),1);assert.equal(s.balance(),500000-quoteCar(1).total);
 const sizes=[[320,640],[640,320],[1280,820]];
 for(const [width,height] of sizes){
  await page.setViewportSize({width,height});await page.reload();
  await visible('已核验停放 1 辆');await visible('地图实车 待核验');
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  assert.equal(await buy.count(),0);assert.deepEqual(s.title(),original);
 }
 await page.context().clearCookies();
 await page.reload();await visible('家庭车辆待核验');
 assert.equal(codes.at(-1),401);assert.deepEqual(errors,[]);
 console.log(JSON.stringify({sizes,registry:s.registry,codes,attempts:tokens.length,debits:s.count(),
  freshFoot:true,sameTitle:true,loggedOut:true}));
}finally{await browser.close();s.close()}
