// Only the disposable initial saved view and matching formal walking
// anchor are seeded. No insertion of a seat, drive sample or parked pose.
import assert from 'node:assert/strict';
import {origin} from '../development/society/world63-family-mobility-gateway-fixture.mjs';
import {end} from '../development/society/world63-family-mobility-driving-fixture.mjs';
import {withFamilyPage} from './world63-family-mobility-page-fixture.mjs';

await withFamilyPage(async ({s,login,worker,api,open,panel,page,visible,family,action,check,sizes,posts,tag,missing,errors,debug})=>{
 async function place(i){
  const door=await login(i);
  const r=await worker.fetch(new Request(origin+api,{headers:{cookie:s.cookies[i],'X-Xile-Map-Mode':'national-63'}}),s.env);
  assert.equal(r.status,200);
  const {visualReturnScope:scope}=await r.json();
  assert.match(scope,/^[a-f0-9]{64}$/);
  const initial={version:2,mode:'national-63',scene:'street',x:Math.round(door.x),y:Math.round(door.y)};
  await page.addInitScript(({scope,initial})=>{
   const key='xile.world63.visual-return.v1:'+scope;
   if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify(initial));
  },{scope,initial});
  await s.atDealer(i);
 }
 await place(0);
 await open();
 await action('车款').click();await check('银行贷款 600 元');
 await visible('可先阅读条款');
 const consent=action('原地确认贷款购车');
 assert.ok(await consent.isDisabled());
 await family.getByRole('checkbox').check();
 await page.waitForTimeout(2100);
 await consent.click();await visible('当前结清金额');
 const bought=await s.read();
 assert.ok(bought.car);assert.equal(bought.loans,1);
 assert.deepEqual(posts,['/finance','/finance']);
 await s.license();await s.approve(await s.plan());
 await action('用车').click();await action('同意本次用车').click();await visible('已获一次用车授权');
 await place(1);
 const cabin=page.locator('canvas[data-family-drive="driving"][data-car="true"]');
 const close=async()=>{
  await page.keyboard.press('Escape');
  await page.locator('#society').waitFor({state:'hidden'});
 };
 const motion=()=>s.env.XILE_DB.prepare(`SELECT seq,json_extract(detail,'$.trip.motion.pose.x') x,
  json_extract(detail,'$.trip.motion.pose.y') y,vehicle_id id FROM world63_family_vehicle_live_v1 WHERE driver=?`)
  .bind(s.driver).first();
 await open();
 await action('用车').click();await check('已获一次用车授权');
 await visible('确认提车时将原地核对步行位置');
 await page.waitForTimeout(2100);
 await action('在车门提车').click();await visible('已核验车门');
 await action('上车出发').click();await visible('行驶中');
 await cabin.waitFor({state:'attached'});
 const anchored=await motion();
 assert.deepEqual([anchored.id,anchored.x,anchored.y],[bought.car,end.x,end.y]);
 await close();
 const drive=async (key,minimum=4)=>{
  await page.keyboard.down(key);
  await page.waitForFunction(minimum=>Number(document.querySelector('canvas[data-car=true]')?.dataset.speed)>=minimum,minimum);
  await page.keyboard.down('Space');
  await page.keyboard.up(key);
  await page.waitForFunction(()=>document.querySelector('canvas[data-car=true]')?.dataset.speed==='0');
  await page.keyboard.up('Space');
  const next=()=>page.waitForResponse(r=>r.url()===origin+api+'/presence'&&r.ok()&&
   r.request().method()==='POST'&&r.request().postDataJSON()?.vehicle===true);
  await next();await next();
 };
 await drive('s');
 const traveled=await motion();
 if(debug)console.log('motion',traveled.seq,traveled.x-end.x,traveled.y-end.y,await page.locator('canvas[data-car]').first().getAttribute('data-family-drive'));
 assert.equal(traveled.id,bought.car);
 assert.ok(traveled.seq>anchored.seq&&traveled.x<end.x&&Math.abs(traveled.y-end.y)<4);
 const first=page.waitForRequest(r=>r.url()===origin+api+'/presence'&&r.method()==='POST'&&r.postDataJSON()?.room==='street');
 await page.reload();
 await page.locator('#world63Loading').waitFor({state:'hidden'});
 await cabin.waitFor({state:'attached'});
 assert.equal((await first).postDataJSON().vehicle,true);
 await page.waitForTimeout(650);
 const restored=await motion();
 assert.ok(restored.seq>=traveled.seq);
 assert.deepEqual([restored.id,restored.x,restored.y],[traveled.id,traveled.x,traveled.y]);
 await panel();
 await action('用车').click();await check('行驶中');
 await action('确认停放').click();
 await family.getByText(/已回到下车处|已停好/).first().waitFor();
 await cabin.waitFor({state:'detached'});
 assert.ok(!await motion());
 const parked=await s.view('/use',1);
 assert.equal(parked.walk.atDoor,true);
 const exit=await s.env.XILE_DB.prepare(`SELECT vehicle_id id, json_extract(details,'$.distance') distance,
  json_extract(details,'$.arrived') arrived FROM world63_family_vehicle_ends_v1 WHERE driver=?`).bind(s.driver).first();
 assert.equal(exit.id,bought.car);
 assert.ok(exit.distance>0&&!exit.arrived);
 await open();
 await visible('自有 1 辆');await visible('已核验停放 1 辆');
 const after=await s.read();
 assert.deepEqual([after.stock,after.loans,after.payments,after.car],[1,1,0,bought.car]);
 assert.deepEqual(errors,[]);
 assert.deepEqual(missing.filter(([path])=>path.includes('/family-vehicles')),[]);
 console.log(JSON.stringify({tag,sizes,originalPresence:true,delayedPurchase:true,delayedPickup:true,realKeys:true,reload:true,oneTitle:true,
  reverse:end.x-traveled.x,parked:true,posts:posts.length,errors,missing}));
},{mapLink:true});
