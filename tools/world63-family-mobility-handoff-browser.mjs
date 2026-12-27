// Chromium with two independent httpOnly session contexts. Forward
// requests to the real, unmounted handlers using an in-memory database.
import {createRequire} from 'node:module';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {quoteCar} from '../site/city2d-fleet.js';
import {origin,endpoint} from '../development/society/world63-family-mobility-gateway-fixture.mjs';
import {handoffScene,useUrl} from '../development/society/world63-family-mobility-handoff-fixture.mjs';
const {chromium}=createRequire(import.meta.url)('playwright');
const a=await handoffScene(),{s}=a;
const browser=await chromium.launch({executablePath:process.argv[2]||'/usr/bin/chromium',headless:true});
try{
 const sizes=[[320,640],[640,320],[1280,820]],errors=[],replies=[];
 let lost=false,purchase=0,ownerPosts=0;
 const files=['panel','checkout-panel','gateway-client','driving-panel','handoff-client']
  .map(file=>'/world63-family-mobility-'+file+'.mjs');
 async function signed(i){
  const page=await browser.newPage({viewport:{width:320,height:640},hasTouch:true});
  const token=i?a.token:s.token;
  page.setDefaultTimeout(12000);
  page.on('pageerror',e=>errors.push(e.message));
  await page.context().addCookies([{url:origin+'/',name:'__Host-xile_session',value:token,secure:true,httpOnly:true,sameSite:'Strict'}]);
  await page.route('**/*',async route=>{
   const req=route.request(),path=new URL(req.url()).pathname;
   if(req.url()===useUrl||req.url()===endpoint){
    const checkout=req.url()===endpoint,post=req.method()==='POST',headers=await req.allHeaders();
    if(post){
     assert.equal(headers.origin,origin);assert.equal(headers.cookie,a.cookies[i]);
     assert.deepEqual(Object.keys(req.postDataJSON()),[checkout?'quoteRef':'actionRef']);
     if(checkout)purchase++;else if(!i)ownerPosts++;
    }
    const r=await (checkout?s.handle:a.handle)(new Request(req.url(),{
     method:req.method(),headers,body:req.postData()??undefined}),s.env);
    const raw=await r.text();
    replies.push(r.status);
    for(const key of [...s.ids,s.token,a.token,'local-resident','vehicleInstanceId','householdId','deposit','topologyHash'])
     assert.ok(!raw.includes(key));
    if(!i&&!checkout&&r.ok)assert.ok(!JSON.parse(raw).drive&&!JSON.parse(raw).walk);
    if(post&&!checkout&&r.ok&&!i&&!lost){
     lost=true;return route.abort('connectionreset');
    }
    return route.fulfill({status:r.status,headers:Object.fromEntries(r.headers),body:raw});
   }
   if(files.includes(path)){
    const dir=path.includes('driving-panel')&&process.env.FAMILY_DRIVE_ROOT?process.env.FAMILY_DRIVE_ROOT:'development/society';
    return route.fulfill({contentType:'text/javascript',body:readFileSync(dir+path)});
   }
   if(!['/','/use'].includes(path))return route.abort();
   return route.fulfill({contentType:'text/html',body:`<!doctype html><html lang=zh-CN>
    <meta charset=utf-8><meta name=viewport content="width=device-width"><main></main>
    <script type=module>
     import {mountFamilyVehicles} from '/world63-family-mobility-gateway-client.mjs';
     import {mountFamilyHandoff} from '/world63-family-mobility-handoff-client.mjs';
     import {renderFamilyDrive} from '/world63-family-mobility-driving-panel.mjs';
     const root=document.querySelector('main');
     if(location.pathname==='/')await mountFamilyVehicles(root);
     else window.client=await mountFamilyHandoff(root,{renderFamilyDrive,onRecovery:v=>window.recovered=v});
     window.ready=true;
    </script>`});
  });
  return page;
 }
 const owner=await signed(0),borrower=await signed(1);
 const ready=async page=>{
  await page.waitForFunction(()=>window.ready===true);
  assert.equal(await page.evaluate(()=>document.cookie),'');
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth&&
   [...document.querySelectorAll('button')].every(b=>b.getBoundingClientRect().height>=44)));
 };
 const visible=(p,text)=>p.getByText(text,{exact:false}).first().waitFor();
 const tap=(page,name)=>page.getByRole('button',{name,exact:true}).tap();
 const reload=async page=>{await page.reload();await ready(page)};
 const size=async (p,[width,height])=>{await p.setViewportSize({width,height});await reload(p)};
 await owner.goto(origin);await ready(owner);
 await s.atDealer();
 await tap(owner,'确认购车');await visible(owner,'自有 1 辆');
 const original=await a.remember();
 await owner.goto(origin+'/use');await ready(owner);
 await borrower.goto(origin+'/use');await ready(borrower);
 const {start,end,returnSamples,commuteSamples}=a.route;
 async function drive(path,from,destination,first){
  await visible(owner,'已选家庭成员乙');await visible(borrower,'等候授权');
  await tap(owner,'同意本次用车');
  await visible(owner,'撤回授权');
  await reload(borrower);await visible(borrower,'在车门提车');
  if(first){
   await tap(borrower,'在车门提车');await visible(borrower,'操作未确认');
   assert.equal((await a.title()).vehicleParking.status,'parked');
  }
  await a.standing();
  if(!first)assert.ok(await borrower.evaluate(()=>client.walk('hold')));
  await tap(borrower,'在车门提车');await visible(borrower,'上车出发');
  await a.position(from);await tap(borrower,'上车出发');
  await visible(borrower,'行驶中');await reload(owner);
  assert.equal(await owner.evaluate(()=>window.recovered.drive),null);
  for(const [i,pose] of path.entries()){
   if(i&&i%50===0)await a.tick();
   await a.position(pose);
   assert.ok(await borrower.evaluate(()=>client.afterPresence(false)),'sample '+i);
   if([2,36,88].includes(i)){
    await size(borrower,sizes[[2,36,88].indexOf(i)]);
    const data=await borrower.evaluate(()=>window.recovered.drive);
    assert.equal(data.sequence,i+1);
    assert.deepEqual([data.pose.x,data.pose.y],[pose.x,pose.y]);
    if(first&&i===36)assert.equal(await borrower.getByText('确认停放').count(),0);
   }
  }
  await a.position(destination,true);
  assert.ok(await borrower.evaluate(()=>client.afterPresence(true)));
  await tap(borrower,'确认停放');
  await borrower.waitForFunction(()=>window.recovered.walk?.atDoor);
  await reload(borrower);
  assert.ok(await borrower.evaluate(()=>window.recovered.walk.atDoor));
  const now=await a.title();
  assert.equal(now.vehicleInstanceId,original.vehicleInstanceId);
  assert.equal(now.plate,original.plate);
  assert.deepEqual(now.vehicleParking.pose,destination);
  assert.equal(now.vehicleParking.status,'parked');
  assert.equal(await a.title(a.driver),undefined);
 }
 await drive(returnSamples(),end,start,true);
 a.commute();
 await size(owner,sizes[1]);await size(borrower,sizes[0]);
 await drive(commuteSamples(),start,end,false);
 await borrower.context().clearCookies();await reload(borrower);
 await visible(borrower,'家庭用车待核验');
 assert.equal(replies.at(-1),401);
 assert.equal(purchase,1);assert.ok(lost);assert.equal(ownerPosts,2);
 assert.equal(s.count(),1);assert.equal(s.balance(),500000-quoteCar(1).total);assert.equal(s.balance(1),500000);
 assert.deepEqual(errors,[]);
 console.log(JSON.stringify({sizes,contexts:2,purchase,ownerPosts,lostGrantResponse:lost,
  savedSegments:[returnSamples().length,commuteSamples().length],sameVehicle:true,borrowerTitles:0,logout:401,errors}));
}finally{await browser.close();a.close()}
