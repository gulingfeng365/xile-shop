import {createRequire} from 'node:module';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {sandbox} from '../development/society/preview.mjs';
import {familyGarage,readFamily,travelOptions} from '../development/society/world63-family-mobility.mjs';
import {checkoutFixture,world} from '../development/society/world63-family-mobility-checkout-fixture.mjs';

const {chromium}=createRequire(import.meta.url)('playwright');
const browser=await chromium.launch({executablePath:process.argv[2]||'/usr/bin/chromium',headless:true});
const env=sandbox(),db=env.XILE_DB;
try{
 const {service,head,context,ids,change,title,balance,count}=await checkoutFixture(env);
 const q=async request=>context(0,request);
 const summary=async()=>{
  const family=await readFamily(db,head());
  const owner=family.members.find(m=>m.sourceKey===ids[0]);
  const bindings=title()?[{owner,kind:'private',caravan:title()}]:[];
  const {registered,parked,mapVehicles}=familyGarage(family,bindings,world);
  return {registered,rentals:0,parked,mapVehicles,modes:travelOptions(['walk','cycle','bus','taxi'],false)};
 };
 const page=await browser.newPage({viewport:{width:320,height:640}});
 const errors=[],attempts=[];
 page.setDefaultTimeout(5000);
 page.on('pageerror',e=>errors.push(e.message));
 let price,lost=false;
 const panels=['/world63-family-mobility-panel.mjs','/world63-family-mobility-checkout-panel.mjs'];
 await page.route('**/*',async route=>{
  const req=route.request(),path=new URL(req.url()).pathname;
  if(panels.includes(path))return route.fulfill({contentType:'text/javascript',
   body:readFileSync('development/society'+path)});
  if(path==='/summary'){
   const decision=await service.quote(db,await q());
   if(decision.quote)price=decision.quote.total;
   return route.fulfill({json:{summary:await summary(),decision}});
  }
  if(path==='/confirm'&&req.method()==='POST'){
   const payload=req.postDataJSON();
   assert.deepEqual(Object.keys(payload),['quoteRef']);
   attempts.push(payload.quoteRef);
   try{
    const receipt=await service.confirm(db,await q('purchase-'+payload.quoteRef),payload);
    if(!lost){
     assert.equal(receipt.replayed,false);
     lost=true;
     return route.abort('connectionreset');
    }
    assert.equal(receipt.replayed,true);
    return route.fulfill({json:await summary()});
   }catch(error){
    assert.match(error.message,/变化/);
    return route.fulfill({status:409,json:{error:'stale'}});
   }
  }
  if(path!=='/')return route.abort();
  return route.fulfill({contentType:'text/html',body:`<!doctype html><meta charset=utf-8>
   <meta name=viewport content="width=device-width, initial-scale=1"><main></main>
   <script type=module>import {renderFamilyCheckout} from '/world63-family-mobility-checkout-panel.mjs';
    const {summary,decision}=await (await fetch('/summary')).json();
    renderFamilyCheckout(document.querySelector('main'),summary,decision,async token=>{
     const result=await fetch('/confirm',{method:'POST',body:JSON.stringify(token),headers:{'Content-Type':'application/json'}});
     if(!result.ok)throw Error();
     return result.json();
    });
   </script>`});
 });
 const buy=page.getByRole('button',{name:'确认购车'});
 const layout=async()=>{
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  const pageText=await page.locator('main').innerText();
  assert.ok(!ids.some(id=>pageText.includes(id))&&!pageText.includes('local-resident-'));
  assert.match(pageText,/地图实车 待核验/);
 };
 change(r=>r.need.tripsCoveredByAlternatives=30);
 await page.goto('https://isolated.invalid/');
 await page.getByText('公共交通等现有方式',{exact:false}).waitFor();
 await layout();assert.equal(await buy.count(),0);
 change(()=>{});
 const sizes=[[320,640],[640,320],[1280,820]];
 for(const [width,height] of sizes){
  await page.setViewportSize({width,height});await page.reload();
  await page.getByText('预计每月用车',{exact:false}).waitFor();
  await layout();
  const rect=await buy.boundingBox();assert.ok(rect.height>=44&&rect.x>=0&&rect.x+rect.width<=width);
 }
 await page.setViewportSize({width:320,height:640});
 change(r=>r.budget.revision++);
 await buy.click();await page.getByText('未能确认成交',{exact:false}).waitFor();
 assert.equal(balance(),500000);assert.equal(count(),0);
 change(()=>{});
 await buy.click();await page.getByText('未能确认成交',{exact:false}).waitFor();
 assert.ok(lost);assert.equal(count(),1);assert.equal(balance(),500000-price);
 const original=title();
 await buy.click();
 await page.getByText('自有 1 辆',{exact:false}).waitFor();
 assert.deepEqual(attempts,[attempts[0],attempts[0],attempts[0]]);
 for(const [width,height] of sizes){
  await page.setViewportSize({width,height});await page.reload();
  await page.getByText('已核验停放 1 辆',{exact:false}).waitFor();
  await layout();
  assert.equal(await buy.count(),0);assert.deepEqual(title(),original);
 }
 assert.equal(balance(),500000-price);assert.equal(count(),1);
 assert.deepEqual(errors,[]);
 console.log(JSON.stringify({sizes,attempts:attempts.length,staleRejected:true,lost,charges:count(),
  sameTitle:true,parking:original.vehicleParking.kind,price}));
}finally{
 env.db.close();await browser.close();
}
