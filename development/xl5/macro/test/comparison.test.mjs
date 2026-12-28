import test from 'node:test';
import assert from 'node:assert/strict';
import {difference,candidate,legacy} from '../src/comparison.mjs';
import {csv} from '../src/report.mjs';
import {pin,seed} from '../src/engine.mjs';

const period=i=>2026+Math.floor(i/12)+'-'+String(i%12+1).padStart(2,'0');
function example(name,impact){
  const records=Array.from({length:12},(_,i)=>({
    period:period(i),nominal:20000000000001+impact,real:15000000000001+impact,people:25000000,
    payroll:12000000000000,sales:32100000000000,profit:100000000000,creditGap:0,inventory:250001,
    scenarioFlows:{taxes:1000000},cycle:{phase:'stable'},employed:11000000,active:1184,exits:0,
    consumption:10000000000000,priceCoverage:null
  }));
  return {meta:{series:name},records,industries:Array.from({length:48},()=>({observations:10,priceIndex:100}))};
}
test('full-year receipts and small counterfactual deltas are accurate at national scale',()=>{
  const base=candidate(example('joint-baseline',0)),other=candidate(example('joint-supply',-2));
  assert.equal(base.results[0].lastYear.nominal,'2400000000000.12');
  assert.equal(base.results[0].endTrade,100);
  assert.equal(base.results[0].endBasket,null);
  assert.deepEqual(difference(base,other).map(r=>r.nominal),Array(12).fill('-0.02'));
  assert.throws(()=>difference(base,candidate(example('physical-demand',-1))));
  const broken=example('joint-supply',1);
  broken.records[4].period='2027-01';
  assert.throws(()=>candidate(broken));
});
test('the old display series cannot relabel quantities or rescale one side of a balance',()=>{
  const control={pin,seed,schema:'xl5_macro_control_v1',scenario:'baseline',rows:
    Array.from({length:120},(_,i)=>[1,10,100].map(factor=>({
      period:period(i),factor,active:1184,exits:0,employed:1,receipt:'sample',
      ...Object.fromEntries(['nominal','real','tax','equity','debt','cash','profit','payroll','sales','wage','basket']
        .map(k=>[k,String(150000000000001n*BigInt(factor))]))
    })))};
  assert.equal(legacy(control)[2].results[2].cumulative.nominal,'1800000000000.012000');
  control.rows[2][2].cash='70';
  assert.throws(()=>legacy(control));
});
test('exports preserve missing data and reject active spreadsheet formulas',()=>{
  assert.equal(csv([{name:'a,b',rate:-.002},{name:'甲',rate:null}]),'name,rate\n"a,b",-0.002\n甲,\n');
  assert.throws(()=>csv([{name:'=1+1'}]));
});

test('both original trials report 120 months and the same exits across all denominations',async()=>{
  const {gunzipSync}=await import('node:zlib');
  const {readFileSync}=await import('node:fs');
  const trials=JSON.parse(gunzipSync(readFileSync(new URL('../evidence/control.json.gz',import.meta.url))));
  assert.deepEqual(trials.map(x=>x.scenario),['baseline','demand']);
  assert.equal(trials[1].demandTrace.length,5);
  for(const control of trials){
    const reports=legacy(control);
    for(const {results} of reports){
      assert.equal(results[0].exits,1184);
      assert.equal(results[0].cumulativeWageShare,reports[0].results[0].cumulativeWageShare);
      assert.equal(results[2].lastYearWageShare,null);
      assert.equal(results[2].endActive,0);
      assert.equal(results[2].lastYear.nominal,'0.000000');
    }
    assert.equal(reports[0].results[0].cumulative.nominal,'103986027.465244');
  }
});
