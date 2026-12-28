import test from 'node:test';
import assert from 'node:assert/strict';
import {nationalAccounts,annualGap} from '../src/pl-national.mjs';
import {urls,cell} from '../fixtures/eurostat.mjs';
import {compare} from '../fixtures/pl-gap.mjs';
import reference from '../fixtures/poland-na.json' with {type:'json'};
import evidence from '../evidence/pl-gap.json' with {type:'json'};
import staged from '../evidence/earnings-staged.json' with {type:'json'};

test('independent Polish production, expenditure, employment and gross to net product tax totals agree',()=>{
  for(const [k,v] of Object.entries(urls)){
    assert.equal(reference.provenance[k].url,v);assert.match(reference.provenance[k].sha256,/^[0-9a-f]{64}$/);
  }
  assert.deepEqual(compare(),evidence);
  const r=evidence.observed[2025];
  assert.equal(r.gross-r.inputs,3450165000000);
  assert.equal(r.basic+r.productTaxes-r.productSubsidies,3915394000000);
  assert.equal(r.people,37367400);assert.equal(r.workers,17457100);
  assert.equal(Math.round(r.gdpPerPerson),104781);assert.equal(Math.round(r.basicPerJob),197637);
  assert.equal(r.rounding,2000);
  assert.equal(r.sectors.services.P1,4186042000000);
  for(const edit of [q=>q.D21++,q=>q.P6++,q=>q.P5G++,q=>q.rows.A.EMP_DC++,q=>q.rows.F.P2++,
    q=>q.rows.K.D1++,q=>q.rows.N.hours.EMP_DC+=5000,q=>delete q.rows['M']]){
    const broken=structuredClone(reference.years[2025]);edit(broken);
    assert.throws(()=>nationalAccounts(broken));
  }
});
test('JSON-stat lookup honors dimension order and source units, rejects flags, wrong country and missing years',()=>{
  const dims={time:['2024','2025'],geo:['PL'],unit:['THS_PER'],freq:['A'],na_item:['EMP_DC','POP_NC']};
  const d={class:'dataset',id:Object.keys(dims),size:Object.values(dims).map(a=>a.length),value:{1:1.2,3:123.4},
    dimension:Object.fromEntries(Object.entries(dims).map(([id,a])=>[id,
      {category:{index:Object.fromEntries(a.map((name,i)=>[name,i]))}}]))};
  const run=()=>cell(d,'THS_PER','2025','POP_NC');
  assert.equal(run(),123400);
  assert.throws(()=>cell(d,'THS_PER','2023','POP_NC'));
  assert.throws(()=>cell(d,'THS_PER','2025','EMP_DC'));
  d.status={3:'p'};assert.throws(run);
  delete d.status;d.dimension.geo.category.index={DE:0};assert.throws(run);
});
test('whole-year day weighted population and symmetric per-capita gap separate taxes from production',()=>{
  for(const year of evidence.estimates.staged){
    assert.ok(Math.abs(Object.values(year.components).reduce((a,b)=>a+b)-year.gap)<.000001);
    assert.ok(Math.abs(year.basicPerPerson-year.basicPerJob*year.workRatio)<.000001);
  }
  const first=evidence.estimates.staged[0],last=evidence.estimates.staged.at(-1);
  assert.equal(Math.round(first.people),24962012);assert.equal(Math.round(first.basicPerPerson),66225);
  assert.ok(first.components.employment>0&&last.components.employment<0);
  assert.ok(first.deflator>last.deflator&&first.constantPricePerPerson<last.constantPricePerPerson);
  const bad=structuredClone(staged.trials[0]);
  bad.months[1].period=bad.months[0].period;
  assert.throws(()=>annualGap(evidence.observed[2025],bad,25000000));
});
