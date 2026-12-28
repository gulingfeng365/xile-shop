import test from 'node:test';
import assert from 'node:assert/strict';
import reference from '../fixtures/poland-na.json' with {type:'json'};
import trial from '../evidence/industry-start.json' with {type:'json'};
import {available,withEngine} from '../src/engine.mjs';
import {adaptEngine} from '../src/overlay.mjs';
import {productionInputs,localTechnology} from '../src/pl-technology.mjs';
import {annualPlan,plannedSectors,industryView} from '../fixtures/industry.mjs';
import {calibration,sectorKeys,sum} from '../src/calibration.mjs';
import {forecast} from '../fixtures/earnings.mjs';

test('sector quantities use only hours, labour, output and inputs and never invert a GDP target',()=>{
  const rows=structuredClone(reference.years[2025].rows);
  delete rows.TOTAL;
  for(const q of Object.values(rows))for(const k of Object.keys(q))if(!['P1','P2','EMP_DC','hours'].includes(k))delete q[k];
  assert.deepEqual(productionInputs(rows),trial.inputs);
  const tariffs=[];
  for(const id of sectorKeys){
    const t=trial.inputs[id],v=localTechnology(t,10000,10000);
    assert.ok(v.material>0&&v.material<10000);
    assert.ok(v.productivity>0&&Math.abs(v.productivity*v.price/100-t.monthHours*t.grossRate)<2);
    if(t.hourUnit)assert.ok(localTechnology(t,15000,11000).productivity<=176);
    tariffs.push(v.price);
  }
  assert.equal(new Set(tariffs).size,4);
  rows.A.P2=rows.A.P1;assert.throws(()=>productionInputs(rows));
});
test('three months of actual funded output and input drain trace to the four original sectors',()=>{
  for(const r of trial.trial.months){
    assert.equal(r.active,1184);assert.equal(r.lossMaking+r.preSalesWageGap+r.gap,0);
    assert.equal(sum(r.sectors,s=>s.basic),r.nominal);
    assert.equal(sum(r.sectors,s=>s.real),r.real);assert.equal(sum(r.sectors,s=>s.wage),r.payroll);
    assert.equal(r.nominal,r.paid+r.public+r.capital+r.stockChange);
    for(const s of r.sectors){
      assert.equal(s.grossOutput-s.material,s.basic);
      assert.ok(s.output<=s.limit&&s.loss>=0&&s.closing>=0);
    }
  }
  assert.equal(trial.trial.months[0].employed,11791445);
  assert.ok(trial.trial.months[1].employed<trial.trial.months[0].employed);
});
test('opening payroll, jobs, prices paid by households and geography stay unchanged under the physical comparison',
 {skip:available()?false:'requires #26'},async()=>{
  await withEngine(async ctx=>{
    const {p}=await annualPlan(ctx.source),old=await calibration(ctx.source);
    assert.deepEqual(p.cities,old.cities);assert.deepEqual(p.districts,old.districts);
    assert.deepEqual(plannedSectors(p),trial.start);
    for(const [i,r] of p.rows.entries()){
      const x=old.rows[i];
      for(const k of ['id','workers','seats','salaries','fixed','debt'])assert.deepEqual(r[k],x[k]);
      assert.ok(Math.abs(r.input/r.price-r.material/10000)<.0003);
    }
    const real=forecast(ctx,p,'staged',3,'baseline',industryView);
    assert.deepEqual(real,trial.trial);
  },adaptEngine);
});
