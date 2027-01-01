// Chromium against one isolated authorized handler. No remote network.
import {createRequire} from 'node:module';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {loansFixture} from '../development/society/world63-family-mobility-loans-fixture.mjs';
import {quotePlayerSpace} from '../development/society/world63-family-mobility-parking-fixture.mjs';
import {origin} from '../development/society/world63-family-mobility-gateway-fixture.mjs';
import {familyFinancePath} from '../development/society/world63-family-mobility-loans.mjs';
const {chromium}=createRequire(import.meta.url)('playwright');
const s=await loansFixture({pending:false,extraReceipts:[{type:'test-reserve',amount:40}]});
assert.equal((await s.publish()).status,'recorded');
const browser=await chromium.launch({executablePath:process.argv[2]||'/usr/bin/chromium',headless:true});
try{
 const sizes=[[320,640],[640,320],[1280,820]];
 const page=await browser.newPage({viewport:{width:320,height:640}});
 const errors=[],posts=[],codes=[];
 let lost=false;
 page.setDefaultTimeout(12000);page.on('pageerror',e=>errors.push(e.message));
 const mod='/world63-family-mobility-loans-panel.mjs';
 await page.route('**/*',async route=>{
  const req=route.request();
  if(req.url()===origin+familyFinancePath){
   const post=req.method()==='POST',headers=await req.allHeaders();
   if(post){
    assert.equal(headers.origin,origin);assert.equal(headers.cookie,s.cookie);
    const input=req.postDataJSON();
    assert.deepEqual(Object.keys(input),['actionRef']);posts.push(input.actionRef);
   }
   const result=await s.handle(new Request(req.url(),{headers,method:req.method(),body:req.postData()??undefined}),s.env);
   codes.push(result.status);
   const body=await result.text();
   for(const secret of [s.uid,s.token,'vehicleInstanceId','deposit','wallet','approval','topologyHash','householdId',
      'test-invoice-A',s.proof.bayKey,'paid-permit','pose'])
    assert.ok(!body.includes(secret));
   if(post&&result.ok&&!lost){lost=true;return route.abort('connectionreset')}
   return route.fulfill({status:result.status,headers:Object.fromEntries(result.headers),body});
  }
  if(req.url()===origin+mod)return route.fulfill({contentType:'text/javascript',
   body:readFileSync(new URL('../development/society'+mod,import.meta.url))});
  if(req.url()!==origin+'/')return route.abort();
  return route.fulfill({contentType:'text/html',body:`<!doctype html>
   <meta charset=utf-8><meta name=viewport content="width=device-width"><main></main>
   <script type=module>import {mountFamilyFinance} from '${mod}';
    await mountFamilyFinance(document.querySelector('main'));</script>`});
 });
 const visible=text=>page.getByText(text,{exact:false}).first().waitFor();
 const action=name=>page.getByRole('button',{name});
 async function widths(label){
  for(const [width,height] of sizes){
   await page.setViewportSize({width,height});await page.reload();await visible(label);
   const summary=page.locator('summary');
   if(await summary.count()){
    assert.equal(await action('确定撤回').count(),0);
    await summary.click();await visible('撤回后需重新申请');
   }
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth&&
    Array.from(document.querySelectorAll('button,summary')).every(b=>b.offsetHeight>=44&&b.getBoundingClientRect().right<=innerWidth)));
   if(await summary.count())await summary.click();
  }
  await page.setViewportSize({width:320,height:640});
 }
 await page.goto(origin);await visible('车款待核验');assert.equal(codes.at(-1),401);
 await page.context().addCookies([{url:origin+'/',name:'__Host-xile_session',value:s.token,secure:true,httpOnly:true,sameSite:'Strict'}]);
 const untouched=await s.read();
 await widths('银行贷款 600 元');
 assert.equal(posts.length,0);
 await page.locator('summary').click();
 assert.ok(await action('原地确认贷款购车').isDisabled());
 await action('确定撤回').click();await visible('结果待核对');
 assert.ok(lost);
 await action('确定撤回').click();await visible('购车申请已撤回');
 assert.equal(posts.length,2);assert.equal(new Set(posts).size,1);
 await page.reload();await visible('暂无待确认车款');
 assert.deepEqual(await s.read(),untouched);
 assert.equal(s.db.prepare('SELECT count(*) n FROM world63_family_market_cancel_v1').get().n,1);
 assert.equal((await s.publish()).status,'replayed');
 await page.reload();await visible('暂无待确认车款');
 Object.assign(s.files.playerOrder,{approval:'second-decision',receipt:'second-decision'});
 assert.equal((await s.publish()).status,'recorded');
 lost=false;posts.length=0;
 await quotePlayerSpace(s);
 await widths('市政标线位 P-07');
 const before=await s.read(),fee=action('缴纳车位费 40 元');
 assert.ok(await fee.isDisabled());
 assert.equal(await action('原地确认贷款购车').count(),0);
 await page.getByRole('checkbox').check();await fee.click();await visible('结果待核对');
 assert.ok(lost);
 assert.deepEqual({...await s.read()},{...before,deposit:before.deposit-40});
 await fee.click();await visible('车位费已入账');
 assert.equal(posts.length,2);assert.equal(new Set(posts).size,1);
 assert.deepEqual({...await s.read()},{...before,deposit:before.deposit-40});
 assert.equal(await fee.count(),0);
 lost=false;posts.length=0;
 await widths('银行贷款 600 元');
 await visible('含利息 9 元');
 assert.equal(await page.evaluate(()=>document.cookie),'');
 const buy=action('原地确认贷款购车');
 assert.ok(await buy.isDisabled());
 await page.getByRole('checkbox').check();await buy.click();await visible('结果待核对');
 assert.equal(codes.at(-1),409);assert.equal((await s.read()).loans,0);
 await s.atDealer();
 await buy.click();await visible('结果待核对');
 const bought=await s.read();assert.ok(lost&&bought.car);assert.equal(bought.deposit,5000);
 await buy.click();await visible('当前结清金额');
 assert.equal(posts.length,3);assert.equal(new Set(posts).size,1);
 assert.deepEqual(await s.read(),bought);
 await widths('当前结清金额');
 await action('预还一期').click();await visible('已还 51 元');
 await page.reload();await visible('已还 51 元');
 s.db.prepare('UPDATE bank_loans SET start_at=? WHERE user_id=?')
  .run(new Date(Date.now()-15*86400000).toISOString(),s.uid);
 await page.reload();await visible('已到期 51 元');await action('补缴到期款').click();await visible('已还 102 元');
 await action('提前结清').click();await visible('贷款已结清');
 await page.reload();await visible('暂无待确认车款');
 const done=await s.read();
 assert.deepEqual([done.car,done.active,done.stock,done.loans,done.payments,done.wallet,done.deposit],
  [bought.car,0,1,1,3,0,5000-done.paid]);
 await page.context().clearCookies();await page.reload();await visible('车款待核验');
 assert.equal(codes.at(-1),401);assert.deepEqual(errors,[]);
 console.log(JSON.stringify({sizes,withdrawnOnce:true,oneParkingFee:true,oneLoan:true,oneSale:true,duplicateConfirmation:true,advance:true,overdue:true,
  paid:done.paid,sameTitle:true,originOnly:true,httpOnly:true,loggedOut:true}));
}finally{await browser.close();s.close()}
