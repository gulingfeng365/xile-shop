import test from 'node:test';
import assert from 'node:assert/strict';
import {withEngine,available} from '../src/engine.mjs';
import {controlSeries,denomination} from '../src/control.mjs';
import original from '../evidence/original.json' with {type:'json'};

test('denominations preserve the old negative margins, purchasing power and actual receipts', {skip:!available()},async()=>{
  await withEngine(ctx=>{
    const {rows}=controlSeries(ctx,'baseline',13);
    let sum=0n;
    for(const [i,[base,ten,hundred]] of rows.entries()){
      if(i<12){
        assert.equal(base.period,original.rows[i].periodKey);
        assert.equal(base.receipt,original.rows[i].receipt);
        assert.equal(base.exits,original.rows[i].newFailures);
        sum+=BigInt(base.nominal);
      }
      for(const scaled of [ten,hundred]){
        for(const key of ['nominal','real','cash','debt','equity','wage','basket','profit','sales','payroll','tax'])
          assert.equal(BigInt(scaled[key]),BigInt(base[key])*BigInt(scaled.factor));
        for(const key of ['employed','receipt','producerIndex','active','exits','districtsOperating'])
          assert.equal(scaled[key],base[key]);
        assert.ok(Math.abs(base.wageShare-scaled.wageShare)<1e-10);
        assert.equal(scaled.wageBaskets,base.wageBaskets);
      }
    }
    assert.equal(Number(sum)/1e6,Number(original.annualNominal.toFixed(6)));
    assert.ok(BigInt(rows[11][0].payroll)>0n);
    assert.equal(rows[11][0].employed,0);
    assert.equal(rows[12][0].districtsOperating,0);
    assert.equal(rows[12][0].wageShare,null);
    assert.equal(rows[12][0].producerIndex,null);
    assert.throws(()=>denomination(rows[0][1],10));
    assert.throws(()=>denomination({},1076));
  });
});
test('the historic demand experiment shares its first three original periods', {skip:!available()},async()=>{
  const trial=await withEngine(ctx=>controlSeries(ctx,'demand',4));
  for(const i of [0,1,2])assert.equal(trial.rows[i][0].receipt,original.rows[i].receipt);
  assert.equal(trial.demandTrace.length,1);
  const {period,requested,smoothed,previous}=trial.demandTrace[0];
  assert.equal(period,'2026-04');
  assert.ok(requested>0&&requested<previous);
  assert.ok(Math.abs(smoothed-(.55*requested+.45*previous))<.0001);
  // Demand is still well above the old output ceiling. The national
  // receipt alone does not expose the shock to unfilled orders.
  assert.equal(trial.rows[3][0].receipt,original.rows[3].receipt);
});
