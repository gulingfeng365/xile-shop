// Original page without the optional driving bridge. Prove that an idle
// walking heartbeat cannot be used to leave a bay.
import assert from 'node:assert/strict';
import {origin} from '../development/society/world63-family-mobility-gateway-fixture.mjs';
import {familyVehiclePath} from '../development/society/world63-family-mobility-gateway.mjs';
import {withFamilyPage} from './world63-family-mobility-page-fixture.mjs';
await withFamilyPage(async ({login,open,check,page,visible,family,action,api,s,tag,sizes,posts,requests,missing,errors})=>{
 await login(0);await open();await check('自有 0 辆');
 await visible('本人驾驶资格已核验');await visible('剩余 1 天');await visible('暂无可用的车辆授权');
 assert.equal(await page.evaluate(()=>document.cookie),'');
 await action('车款').click();await check('银行贷款 600 元');
 const confirm=action('原地确认贷款购车');
 assert.ok(await confirm.isDisabled());
 await family.getByRole('checkbox').check();
 await confirm.click();await visible('结果待核对');
 assert.equal((await s.read()).loans,0);
 await s.atDealer();await confirm.click();await check('当前结清金额');
 const bought=await s.read();
 assert.ok(bought.car);assert.equal(bought.deposit,5000);
 await open();await visible('自有 1 辆');await visible('已核验停放 1 辆');
 await action('车款').click();await visible('当前结清金额');
 await family.getByRole('button',{name:/预还一期/}).click();await visible('已还 51 元');
 await s.license();await s.approve(await s.plan());
 await action('用车').click();await check('等候车主确认');
 await action('同意本次用车').click();await visible('已获一次用车授权');
 await login(1);await open();await visible('自有 1 辆');
 await visible('本次用车已获授权');
 await action('用车').click();await visible('已获一次用车授权');
 // This fixture deliberately drives the scene separately. Wait for a
 // genuine heartbeat boundary so the next idle walking update cannot
 // accidentally race the isolated doorway and seat records.
 const nextFoot=()=>page.waitForResponse(r=>r.url()===origin+api+'/presence'&&r.ok()&&
  r.request().method()==='POST'&&r.request().postDataJSON()?.vehicle===false);
 await nextFoot();
 await s.stand();await action('在车门提车').click();
 await visible('已核验车门');
 // An actual walking heartbeat after reservation must prevent departure.
 await nextFoot();
 const denied=page.waitForResponse(r=>r.url()===origin+familyVehiclePath+'/use'&&r.request().method()==='POST');
 await action('上车出发').click();
 assert.equal((await denied).status(),409);
 await visible('操作未确认');
 assert.equal((await s.view('/use',1)).phase,'reserved');
 assert.equal((await s.read()).car,bought.car);
 await nextFoot();
 await s.sit();await action('上车出发').click();await visible('行驶中');
 await open();await visible('自有 1 辆');await visible('已核验停放 0 辆');
 await action('用车').click();await check('行驶中');
 await page.context().clearCookies();
 await action('车籍').click();await visible('家庭车辆待核验');
 assert.equal(requests.at(-1)[1],401);
 const final=await s.read();
 assert.deepEqual([final.stock,final.loans,final.paid,final.payments,final.car],[1,1,51,1,bought.car]);
 assert.deepEqual(errors,[]);
 console.log(JSON.stringify({tag,sizes,authenticatedPage:true,oneOrder:true,paid:final.paid,
  footCannotDepart:true,sharedDeparture:true,reload:true,logout:true,posts,errors,missing}));
});
