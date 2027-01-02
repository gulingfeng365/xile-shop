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
    const c=forecast(ctx,p,'staged',3);
    const x=a.months[0],y=b.months[0];
    const [m1,m2,m3]=c.months;
    assert.equal(m1.held,x.held);assert.equal(m1.transferred,x.transferred);
    assert.equal(m1.projects.previous,0);assert.equal(m1.projects.released,0);
    assert.equal(m2.projects.previous,m1.projects.carry);assert.ok(m2.projects.released>0);
    assert.equal(m2.paid,a.months[1].paid);assert.equal(m2.capital,a.months[1].capital);
    assert.ok(m3.capital>a.months[2].capital);
    assert.ok(x.held>0);assert.equal(y.held,0);
    for(const key of ['nominal','real','payroll','paid','income','closing','capital','profit'])assert.equal(x[key],y[key]);
    assert.equal(x.cash-y.cash,x.held);assert.equal(y.transferred-x.transferred,x.held);
    assert.equal(a.months[1].orders,b.months[1].orders);
    assert.ok(a.months[1].capital<b.months[1].capital);
  },adaptEngine);
});

function verifyForecast(q,policies){
  assert.equal(q.formal,false);assert.equal(q.unit,'cent-v2');assert.deepEqual(q.pin,pin);
  assert.equal(q.assumedShifts,44);
  assert.deepEqual(q.trials.map(t=>[t.policy,t.shock]),policies.flatMap(k=>[[k,'baseline'],[k,'distress']]));
  for(const {months,annual,recovered,shock,policy} of q.trials){
    const length=shock==='baseline'?120:24;
    assert.equal(months.length,length);assert.equal(annual.length,length/12);
    assert.deepEqual(recovered,[1,6,...annual.map((_,i)=>(i+1)*12)]);
    let active=1184;
    for(const [i,m] of months.entries()){
      assert.equal(m.period,(2026+Math.floor(i/12))+'-'+String(i%12+1).padStart(2,'0'));
      assert.match(m.cityDigest,/^[0-9a-f]{64}$/);
      if(i)assert.equal(m.opening,months[i-1].closing);
      assert.equal(m.opening+m.income,m.paid+m.closing);
      assert.equal(m.paid+m.unfilled,m.orders);
      assert.ok(m.orders<=m.opening&&m.unfilled>=0);
      assert.equal(m.active,active-=m.exits);
      assert.ok(m.transferred>=0&&m.held>=0&&m.income<=m.payroll);
      if(policy==='invest')assert.equal(m.held,0);
    }
    for(const [i,y] of annual.entries()){
      const rows=months.slice(12*i,12*(i+1)),last=rows.at(-1);
      assert.equal(y.year,String(2026+i));
      for(const k of ['nominal','real','payroll','profit','income','paid','capital','held','transferred','gap','exits'])
        assert.equal(y[k],sum(rows,r=>r[k]));
      for(const k of ['active','employed','closing'])assert.equal(y[k],last[k]);
      assert.equal(y.index,last.priceIndex);
    }
    if(shock==='distress')assert.ok(annual.at(-1).exits>0&&months.some(m=>m.preSalesWageGap>0));
  }
}
test('288 archived closes retain both the investment baseline and failed retention control',async()=>{
  const {default:q}=await import('../evidence/earnings.json',{with:{type:'json'}});
  verifyForecast(q,['retain','invest']);
  const [a,,b]=q.trials;
  assert.equal(a.months.find(r=>r.lossMaking).period,'2027-02');
  assert.equal(a.months.find(r=>r.exits).period,'2028-01');
  assert.equal(a.annual.at(-1).active,2);
  assert.equal(b.annual.at(-1).active,1184);
  assert.ok(a.annual.at(-1).real<a.annual[0].real/500);
  assert.ok(b.months.every(m=>!m.lossMaking&&!m.preSalesWageGap&&!m.gap));
  assert.ok(a.months.every(m=>!m.preSalesWageGap&&!m.gap));
});

test('staged capital checks every prior, cancelled and released plan including bankruptcies',async()=>{
  const {default:q}=await import('../evidence/earnings-staged.json',{with:{type:'json'}});
  verifyForecast(q,['staged']);
  for(const {months} of q.trials){
    for(const [i,row] of months.entries()){
      const p=row.projects;
      assert.equal(p.previous,i?months[i-1].projects.carry:0);
      assert.equal(p.previous+p.proposed,p.cancelled+p.carry+p.released);
      assert.equal(row.held,p.proposed-p.released);
      assert.ok(p.cancelled>=0&&p.released<=p.previous&&p.released<=p.proposed);
    }
  }
  assert.ok(q.trials[0].months.every(m=>m.active===1184&&!m.lossMaking&&!m.preSalesWageGap&&!m.gap));
  assert.equal(q.trials[1].months.at(-1).active,223);
});
