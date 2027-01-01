// Two isolated browser contexts, private server actions on native SQLite.
// No public endpoint or production alias. Street inputs are the surveyed
// fixture run through the same presence, motion and parking checks.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {sandbox} from '../development/society/preview.mjs';
import {drivingScene,commuteSamples,returnSamples,schoolStop,start,end} from '../development/society/world63-family-mobility-driving-fixture.mjs';
import {familyDriveCard,familyArrival,recordFamilyMotion,resumeFamilyDrive,familyDriveAuthority as auth} from '../development/society/world63-family-mobility-driving.mjs';
import {testMembers} from '../development/society/world63-family-mobility-fixture.mjs';
const {chromium}=createRequire(import.meta.url)('playwright');
const browser=await chromium.launch({executablePath:process.argv[2]||'/usr/bin/chromium',headless:true});
const env=sandbox(),db=env.XILE_DB,errors=[];
try{
 const scenario=await drivingScene(env);
 const {ids,vehicleId,frame,command,anchor,drive,step,resume,elapse,onFoot}=scenario;
 let back=false;
 const current=actor=>({...frame(1,actor),...(back?{grant:'second-trip'}:{})});
 const css='body{margin:12px;background:#fbfcfa}main{width:100%;margin:auto}';
 const html=`<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width">
 <title>家庭用车</title><style>${css}</style><main></main><script type="module">
 import {renderFamilyDrive} from '/drive.js';
 async function card(op){
  const r=await fetch('/card',op?{method:'POST',body:JSON.stringify({op})}:undefined);
  if(!r.ok)throw Error();
  return r.json();
 }
 renderFamilyDrive(document.querySelector('main'),await card(),card,{memberLabel:'家庭成员乙',expiryLabel:'一小时内有效'});
 </script></html>`;
 const projections=[];
 const open=async(actor,width,height)=>{
  const ctx=await browser.newContext({viewport:{width,height}});
  const page=await ctx.newPage();
  page.setDefaultTimeout(6500);
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*',async route=>{
   const request=route.request(),{pathname}=new URL(request.url());
   if(pathname==='/drive.js')return route.fulfill({contentType:'text/javascript',body:readFileSync(new URL('../development/society/world63-family-mobility-driving-panel.mjs',import.meta.url))});
   if(pathname==='/card'){
    if(request.method()==='POST'){
     const {op}=JSON.parse(request.postData());
     try{
      if(op==='turnBack'){
       const q=current(actor),last=await familyArrival(db,q,{op:'read'},auth);
       elapse(100);
       await familyArrival(db,current(actor),{op,expected:last.sequence},auth);
      }else{
       const selected=back?{grant:'second-trip',intent:schoolStop(frame())}:{};
       await command(op,1,undefined,env,{uid:ids[actor],...selected});
      }
     }
     catch(error){
      if(op!=='park')errors.push(error.message);
      return route.fulfill({status:409,json:{ok:false}});
     }
    }
    const summary=await familyDriveCard(db,current(actor),auth);
    projections.push(summary);
    return route.fulfill({json:summary});
   }
   return route.fulfill({contentType:'text/html',body:html});
  });
  await page.goto('https://isolated.invalid/');
  return page;
 };
 const click=(page,name)=>page.getByRole('button',{name}).click();
 const check=async(page,name)=>{
  await page.getByRole('heading',{name,exact:true}).waitFor();
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  assert.ok(await page.locator('button').evaluateAll(list=>list.every(b=>b.offsetHeight>=44)));
 };
 const owner=await open(0,640,320),borrower=await open(1,320,640);
 await check(owner,'等候车主确认');await check(borrower,'等候授权');
 await click(owner,'同意本次用车');await check(owner,'已获一次用车授权');
 await anchor(1);
 await borrower.reload();await check(borrower,'已获一次用车授权');
 await click(borrower,'在车门提车');await check(borrower,'已核验车门');
 await owner.reload();await check(owner,'已预留');
 await drive(start);
 await click(borrower,'上车出发');await check(borrower,'行驶中');
 await owner.reload();await check(owner,'行驶中');
 assert.equal(await owner.getByRole('button').count(),0);
 await click(borrower,'确认停放');
 await borrower.getByText('操作未确认',{exact:false}).waitFor();
 const path=commuteSamples();
 let refresh=false;
 for(const [i,pose] of path.entries()){
  await drive(pose);await step(i);
  if(i===12){
   const before=await resume();
   assert.deepEqual(before.pose,pose);
   await borrower.reload();await check(borrower,'行驶中');
   assert.deepEqual(await resume(),before);refresh=true;
  }
 }
 await drive(end,1,400);await step(path.length);
 await click(borrower,'确认停放');await check(borrower,'已停好');
 await owner.reload();await check(owner,'已停好');
 let walk=await familyArrival(db,frame(),{op:'read'},auth);
 for(let i=0;i<55&&!walk.atEntrance;i++){
  elapse(1000);
  walk=await familyArrival(db,frame(),{op:'advance',expected:walk.sequence},auth);
 }
 assert.ok(walk.atEntrance);
 await borrower.setViewportSize({width:1280,height:820});
 await borrower.reload();await check(borrower,'已到入口');
 const doorSteps=walk.sequence;
 await click(borrower,'步行返回下车处');await check(borrower,'步行返回');
 walk=await familyArrival(db,frame(),{op:'read'},auth);
 assert.ok(walk.returning);
 for(let i=0;i<55&&!walk.atDoor;i++){
  elapse(1000);
  walk=await familyArrival(db,frame(),{op:'advance',expected:walk.sequence},auth);
  if(i===6){
   await borrower.reload();await check(borrower,'步行返回');
   assert.deepEqual(await familyArrival(db,frame(),{op:'read'},auth),walk);
  }
 }
 assert.ok(walk.atDoor);
 await borrower.reload();await check(borrower,'已回到下车处');
 const returnSteps=walk.sequence-doorSteps-1;
 let reverseCount=0;
 if(process.env.FAMILY_MOBILITY_INTEGRATION==='1'){
  back=true;
  await owner.reload();await check(owner,'等候车主确认');
  await click(owner,'同意本次用车');await check(owner,'已获一次用车授权');
  await borrower.setViewportSize({width:320,height:640});
  await borrower.reload();await check(borrower,'已获一次用车授权');
  await onFoot(walk.position);
  await click(borrower,'在车门提车');await check(borrower,'已核验车门');
  await drive(end);
  await click(borrower,'上车出发');await check(borrower,'行驶中');
  assert.deepEqual((await resumeFamilyDrive(db,current(1),auth)).pose,end);
  const route=returnSamples();
  for(const [i,pose] of route.entries()){
   await drive(pose,1,200);
   await recordFamilyMotion(db,current(1),i,auth);
   if(i===35){
    await borrower.reload();await check(borrower,'行驶中');
    assert.equal((await resumeFamilyDrive(db,current(1),auth)).sequence,i+1);
   }
  }
  reverseCount=route.length;
  await drive(start,1,400);await recordFamilyMotion(db,current(1),reverseCount,auth);
  await click(borrower,'确认停放');
  await owner.reload();await check(owner,'已停好');
  await borrower.reload();
  await borrower.getByRole('heading',{name:/已停好|已回到下车处/}).waitFor();
 }
 const data=JSON.stringify(projections);
 for(const privateField of [...ids,vehicleId,...testMembers.map(m=>m.cid),'topologyHash','receiptId','position','pose','householdId'])
  assert.ok(!data.includes(privateField));
 assert.deepEqual(errors,[]);
 const title=JSON.parse(env.db.prepare("SELECT body FROM society_entities WHERE kind='people' AND entity_id=?").get(ids[0]).body).caravan;
 assert.equal(title.vehicleInstanceId,vehicleId);
 assert.ok(!JSON.stringify(title).includes(testMembers[1].cid));
 assert.deepEqual(title.vehicleParking.pose,back?start:end);
 assert.equal(env.db.prepare('SELECT count(*) n FROM world63_family_vehicle_live_v1').get().n,0);
 console.log(JSON.stringify({widths:[320,640,1280],sameTitle:true,refresh,driveSamples:path.length,
  doorSteps,returnSteps,reverseCount,returnedToBay:back,legacyTitleDriverIdentity:false,errors}));
}finally{env.db.close();await browser.close()}
