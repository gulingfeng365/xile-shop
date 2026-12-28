import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {referencePay,referenceTable} from '../src/pl-household.mjs';
import {monthlySensitivity,table} from '../src/household-table.mjs';
import impact from '../evidence/impact.json' with {type:'json'};

test('Polish payroll example with a local standard contract and first-bracket PIT credit',()=>{
  for(const [gross,net] of [[480600,360585],[757476,549400]]){
    const result=referencePay(gross);
    assert.equal(result.net,net);
    assert.equal(net+result.health+result.pension+result.disability+result.sickness+result.tax,gross);
  }
  for(const n of [1500000,NaN,-10,500.5])assert.throws(()=>referencePay(n));
});
test('800+ sensitivity is per eligible child and never part of firm payroll or a benefit entitlement',()=>{
  const report=referenceTable(impact);
  for(const {households} of report.cities)for(const c of Object.values(households)){
    const a=c.variants[0],b=c.variants.at(-1);
    assert.equal(a.resources,c.net);
    assert.equal(b.remaining-a.remaining,c.children*80000);
    assert.equal(a.remaining,c.net-c.essentials);
  }
  const reference=report.cities.find(c=>c.name==='喜乐城').households.low;
  assert.deepEqual(reference.variants.map(q=>q.remaining),[-102756,-22756]);
  assert.equal(report.counts.low.above40PercentRent,26);
  assert.equal(impact.cities.find(c=>c.name==='喜乐城').burden.low.remaining,-78861);
});
test('37,800 examples are reproducible separately from in-model taxes and transfers',()=>{
  const data=name=>readFileSync(new URL('../evidence/'+name,import.meta.url));
  const samples=monthlySensitivity(data('households.csv.gz'));
  assert.equal(samples.low.short,48);assert.equal(samples.low.shortEvenWithBenefit,7);
  assert.equal(table(referenceTable(impact),samples)+'\n',data('pl-household.md').toString());
});
