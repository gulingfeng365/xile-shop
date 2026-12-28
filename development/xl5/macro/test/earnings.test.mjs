import assert from 'node:assert/strict';
import test from 'node:test';
import {available,withEngine,pin} from '../src/engine.mjs';
import {adaptEngine} from '../src/overlay.mjs';
import {businessFunding,initialize,prepareOrders,shocks} from '../src/orders.mjs';
import {calibration,sum} from '../src/calibration.mjs';
import {forecast,snapshot} from '../fixtures/earnings.mjs';

test('spending cap is set before pricing and settlement, held cash never funds a family order',
 {skip:available()?false:'requires #26'},async()=>{
  await withEngine(async ctx=>{
    const p=await calibration(ctx.source);
    const one=initialize(ctx.initial(),p),eco=one.economy;
    assert.throws(()=>prepareOrders(eco,shocks.baseline,0),/limit/);
    assert.throws(()=>businessFunding(eco,'other'),/policy/);
    businessFunding(eco,'retain');
    assert.throws(()=>businessFunding(eco,'invest'),/policy/);
    for(const bad of [1.5,-1,eco.xl5.balances[0]+1])assert.throws(()=>prepareOrders(eco,shocks.baseline,bad));
    const orders=prepareOrders(eco,shocks.baseline,0);
    assert.equal(orders.xl5HouseholdOrders,0);
    const {state}=ctx.api.advanceNationalState(one,ctx.clock(0),orders);
    const first=snapshot(one,state,p,ctx.api);
    assert.equal(first.paid,0);assert.equal(first.closing,first.income+first.opening);
    const a=forecast(ctx,p,'retain',3),b=forecast(ctx,p,'invest',3);
    const x=a.months[0],y=b.months[0];
    assert.ok(x.held>0);assert.equal(y.held,0);
    for(const key of ['nominal','real','payroll','paid','income','closing','capital','profit'])assert.equal(x[key],y[key]);
    assert.equal(x.cash-y.cash,x.held);assert.equal(y.transferred-x.transferred,x.held);
    assert.equal(a.months[1].orders,b.months[1].orders);
    assert.ok(a.months[1].capital<b.months[1].capital);
  },adaptEngine);
});
