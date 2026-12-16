import test from 'node:test';
import assert from 'node:assert/strict';
import {lifeEmploymentSignal} from './employment-signal.mjs';
const args={periodKey:'2026-01',worldMs:100};
const source={schema:'xile-life-workforce-aggregate/1',version:1,sourceRevision:7,worldMs:80,periodKey:'2026-01',laborForce:100,employed:90,unemployment:10,payroll:1000,eventId:'not-public'};
const summary={schema:'xile-national-macro/1',worldRate:50,worldMs:90,periodKey:'2026-01',workforceSource:'life-observed',observedWorkforce:source};
test('only discloses the observed cohort band, never counts or payroll',()=>{
 assert.deepEqual(lifeEmploymentSignal(summary,args),{schema:'xile-freedom-employment-signal/1',periodKey:'2026-01',scope:'observed-life-cohort',status:'observed',jobSearchPressure:'10-to-under-20pct'});
});
test('preserves all four band edges',()=>{
 for(const [n,want] of [[0,'under-5pct'],[5,'5-to-under-10pct'],[10,'10-to-under-20pct'],[20,'20pct-or-more']])
  assert.equal(lifeEmploymentSignal({...summary,observedWorkforce:{...source,unemployment:n,employed:100-n}},args).jobSearchPressure,want);
});
test('unobserved, small, future and inconsistent inputs expose nothing',()=>{
 for(const input of [{...summary,workforceSource:'candidate-model'},
     {...summary,observedWorkforce:{...source,laborForce:49,employed:39}},
     {...summary,worldMs:101},{...summary,observedWorkforce:{...source,unemployment:11}}])
  assert.equal(lifeEmploymentSignal(input,args).jobSearchPressure,null);
 assert.throws(()=>lifeEmploymentSignal(summary,{...args,periodKey:'2026-00'}),TypeError);
});
