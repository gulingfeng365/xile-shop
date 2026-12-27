import test from 'node:test';import assert from 'node:assert/strict';import {setupSectorBrowser} from './world63-pop-service-browser-fixture.mjs';
test('three isolated Chromium sessions physically operate logistics: home→roster→two counters→four signed boxes, persistent isolated proceeds',async t=>{
 const {act,arrival,pg,ctx,db,formal,metres,br}=await setupSectorBrowser(t,'logistics');
 for(let i=0;i<3;i++){const v=await arrival(i,'开始通勤');assert.equal(v.scene.crossedDoors,2);assert.ok(v.scene.walkedMetres>20);metres.push(v.scene.walkedMetres);assert.ok((await act(i,'签到')).scene.confirmedOnDuty);}
 assert.equal(await pg[0].getByRole('button',{name:'前往工作柜台 · 收件柜台',exact:true}).count(),0);
 await arrival(0,'前往工作柜台 · 发货柜台');assert.equal((await act(0,'收货')).stage,'received');assert.equal((await act(0,'分拣')).stage,'sorted');
 await act(0,'交接',409);await arrival(1,'前往工作柜台 · 发货柜台');assert.equal((await act(0,'交接')).stage,'in-custody');
 await arrival(2,'前往工作柜台 · 收件柜台');await act(2,'签收',409);await arrival(1,'前往工作柜台 · 收件柜台');const v=await act(2,'签收');assert.equal(v.cargo.recipient,4);assert.equal(v.syntheticMoney.net,8);await act(2,'签收',409);
 await pg[2].reload();await pg[2].getByText(/进度：已签收/).waitFor();assert.ok((await pg[2].locator('pre').innerText()).includes('收入 12，成本 4'));assert.equal((await db.prepare('SELECT count(*) n FROM pop_logistics_stamp').first()).n,4);assert.equal((await formal.prepare('SELECT value FROM canary').first()).value,73);
 for(const c of ctx)await c.close();t.diagnostic(JSON.stringify({browser:br.version(),metres,receipts:4,boxes:4,syntheticRevenue:12,syntheticCost:4,official:false}));
});
