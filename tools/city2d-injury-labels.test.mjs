import test from 'node:test';
import assert from 'node:assert/strict';
import {parseInjuryLabels} from '../site/city2d-injury-labels.js';
test('only translated, non-graphic body status labels are visible',()=>{
 const labels=parseInjuryLabels([
  {kind:'sprain',zone:'limbs',severity:'minor',stage:'recovering',raw:'私人元数据'},
  {kind:'fracture',zone:'limbs',severity:'severe',stage:'active',html:'unexpected'},
  {kind:'__proto__',zone:'limbs',severity:'minor',stage:'active'},
 ]);
 assert.deepEqual(labels,[{name:'四肢：扭伤',status:'轻伤 · 恢复中'},{name:'四肢：骨折',status:'重伤 · 尚未恢复'}]);
 assert.ok(!JSON.stringify(labels).includes('私人'));
 assert.ok(!JSON.stringify(labels).includes('unexpected'));
});
