import test from 'node:test';
import assert from 'node:assert/strict';
import {registry,districts,month} from '../fixtures/settlements.mjs';
import {verifyObservation,timeline,view} from '../src/observations.mjs';

const form=(records,{area='YD',cohort='activity',prior}={})=>{
  for(const r of records)verifyObservation(r,registry);
  return timeline(records,registry,area,cohort,prior);
};
test('weights, price/quantity separation and distinct samples at the national and city boundary',()=>{
  const events=[month(),month(1,{cohort:'registered'}),month(1,{cohort:'approved-model'}),month(2)];
  const first=form(events).rows[0];
  assert.equal(first.gdp,296*560000);
  assert.equal(first.jobSearchShare,4/64);
  assert.equal(first.payroll,296*300000);
  assert.equal(first.index,104);
  assert.equal(first.sales,296*15000);
  assert.equal(first.volumes[0].stock,2960);
  assert.equal(first.volumes[0].units,14800);
  assert.equal(first.firms,8*296);
  assert.equal(first.sample,false);
  assert.equal(form(events).rows[1].employmentChange,0);
  const cities=new Set([...registry.values()].map(v=>v[1]));
  let sum=0;
  for(const area of cities)sum+=timeline(events,registry,area,'activity').rows[0].gdp;
  assert.equal(sum,first.gdp);
  assert.equal(form(events,{cohort:'registered'}).rows[0].gdp,null);
  const estimate=form(events,{cohort:'approved-model'}).rows[0];
  assert.equal(estimate.kind,'estimate');assert.equal(estimate.gdp,null);
  assert.ok(!JSON.stringify(view(first)).includes(events[0].eventId));
  assert.throws(()=>form([month(),month()]));
  const bad=month();bad.payload.rows[0].district='YD';
  assert.throws(()=>form([bad]),/leaf/);
  bad.payload.rows[0].district=districts[1];
  assert.throws(()=>form([bad]),/duplicate/);
});
test('missing labour and inputs never turn sales into GDP; partial indexes carry coverage breaks',()=>{
  const a=month(1,{count:2}),b=month(2,{count:2});
  for(const r of a.payload.rows){
    r.labour.seekers=null;
    r.production.intermediate=null;
    r.goods.pop();
  }
  const [x,y]=form([a,b]).rows;
  assert.equal(x.index,110);assert.equal(x.weight,60);
  assert.equal(x.jobSearchShare,null);assert.equal(x.valueAdded,null);
  assert.equal(x.coverage.reported,2);assert.equal(x.gdp,null);
  assert.equal(y.gdp,null);assert.equal(y.indexChange,null);assert.equal(y.sampleBreak,true);
  b.payload.basis.lines[0].weight=null;
  assert.throws(()=>form([a,b]),/weight revision/);
  b.payload.basis.id='base-B';b.payload.basis.since='2026-02';
  const second=form([a,b]).rows[1];
  assert.equal(second.sample,true);
  assert.equal(second.weighting,'equal-sample');
  assert.equal(second.index,102.5);
  const noData=form([month(1,{count:0})]).rows[0];
  for(const key of ['sales','gdp','employmentChange','employed','jobSearchShare','index','firms'])
    assert.equal(noData[key],null);
});
test('paired migration, stock continuity and production place are enforced separately',()=>{
  const a=month(),b=month(2);
  a.payload.rows[0].population.departures=3;a.payload.rows[0].population.closing=97;
  assert.throws(()=>form([a]),/migration/);
  a.payload.rows[2].population.arrivals=3;a.payload.rows[2].population.closing=103;
  b.payload.rows[0].population.opening=b.payload.rows[0].population.closing=97;
  b.payload.rows[2].population.opening=b.payload.rows[2].population.closing=103;
  const totals=form([a,b]);
  assert.equal(totals.rows[1].residents,29600);
  assert.equal(totals.rows[0].gdp,totals.rows[1].gdp);
  b.payload.rows[0].goods[0].opening=b.payload.rows[0].goods[0].closing=12;
  assert.throws(()=>form([a,b]),/inventory discontinuity/);
});
test('late refunds reduce receipts once, never reprice a basket or rewrite production',()=>{
  const rows=[1,2,3].map(i=>month(i,{count:2}));
  const initial=form(rows);
  rows[1].payload.rows[0].goods[0].refunds=[{original:'2026-01',amount:2200}];
  rows[1].revision++;
  rows[1].payload.rows[1].labour.employed++;
  rows[1].payload.rows[1].labour.labourForce++;
  const corrected=form(rows,{prior:initial});
  assert.equal(corrected.recomputedFrom,'2026-02');
  assert.equal(corrected.rows[0],initial.rows[0]);
  assert.deepEqual(corrected.rows,form(rows).rows);
  const q=corrected.rows[1];
  assert.equal(q.netSales,27800);
  assert.equal(q.index,104);
  assert.equal(q.employmentChange,1);
  assert.equal(corrected.rows[2].employmentChange,-1);
  assert.equal(q.valueAdded,initial.rows[1].valueAdded);
  assert.equal(form(rows,{prior:corrected}).recomputedFrom,null);
  rows[2].payload.rows[0].goods[0].refunds=[{original:'2026-01',amount:3301}];
  assert.throws(()=>form(rows),/unfunded refund/);
  assert.throws(()=>form(rows.slice(1)),/unfunded refund/);
});
