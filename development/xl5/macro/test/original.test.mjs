import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {available,withEngine} from '../src/engine.mjs';
import {diagnosis,reproduce} from '../src/original.mjs';

const history=JSON.parse(readFileSync(new URL('../evidence/original.json',import.meta.url)));
test('baseline detects structural loss at full utilisation, not only at low demand',()=>{
  const e={employees:100,productivity:1.1,price:1,capacity:110,wage:12,unitCost:.45};
  const p=diagnosis(e);
  assert.deepEqual(p,history.probe);
  assert.equal(p.viableBeforeOverhead,false);
  assert.equal(p.marginBeforeOverhead,-11.395);
  assert.equal(p.unitsForWages.toFixed(2),'21.82');
  assert.equal(diagnosis({...e,productivity:40}).viableBeforeOverhead,false);
  assert.equal(diagnosis({...e,productivity:40,capacity:4000}).viableBeforeOverhead,true);
});
test('missing production is traced to a prior exit, not treated as a zero observation',()=>{
  assert.equal(history.rows[0].nominalGdp.toFixed(2),'7133905.90');
  assert.equal(history.annualNominal.toFixed(2),'103986027.47');
  assert.equal(history.rows.at(-1).failed,1184);
  for(const [name,month] of [['银杏区',5],['鹭浦区',10],['日港区',10]]){
    const rows=history.trace.filter(d=>d.name===name);
    assert.equal(rows.length,12);
    const closing=rows[month-1];
    assert.ok(closing.reportedGdp>0&&!closing.payrollRow);
    assert.ok(closing.firms.every(f=>f.status==='bankrupt'&&f.equity<0&&f.lossMonths===month&&f.settled));
    assert.equal(rows[month].reportedGdp,null);
    assert.equal(rows[month].reason,'all-bankrupt-before-month');
    assert.ok(rows[month].firms.every(f=>!f.settled&&f.profit===null));
  }
});
test('actual #26 national monthly receipts survive June recovery and same-month retries',
  {skip:available()?false:'fetch #26 (team/macro-v1) to run integration'},async()=>{
    await withEngine(ctx=>assert.deepEqual(reproduce(ctx,6),history));
  });
