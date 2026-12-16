import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {auditBearingEvidence} from './bearing-evidence.mjs';
const original=JSON.parse(readFileSync(new URL('../../handoff/visual-evidence/VISUAL-01/R2/r2-results.json',import.meta.url)));
test('actual committed VISUAL sample matrix shows a tail regression, not a speed-up',()=>{
 const result=auditBearingEvidence(original);
 assert.equal(result.decision,'hold-regression');
 for(const {baseline,candidate,comparableWorkload} of Object.values(result.evidence)){
  assert(comparableWorkload);assert(candidate.meanP95Ms>baseline.meanP95Ms);
 }
});
test('fails closed on missing, duplicate, wrong bearing and page error evidence',()=>{
 for(const corrupt of [s=>s.pop(),s=>{s[1]={...s[0]}},s=>{s[0].drawYaw=99},s=>{s[0].pageErrors=['load failure']}]){
  const report=structuredClone(original);corrupt(report.samples);
  assert.equal(auditBearingEvidence(report).decision,'not-comparable');
 }
});
test('distinguishes less work from a valid unchanged timing control',()=>{
 const less=structuredClone(original);
 for(const s of less.samples) if(s.revision==='candidate')s.visible.people=0;
 assert.equal(auditBearingEvidence(less).decision,'incomparable-workload');
 const report=structuredClone(original),match=new Map();
 const key=s=>[s.device,s.round,s.bearing].join(':');
 for(const s of report.samples)if(s.revision==='baseline')match.set(key(s),s);
 report.samples=report.samples.map(s=>s.revision!=='candidate'?s:{...match.get(key(s)),revision:s.revision,commit:s.commit});
 assert.equal(auditBearingEvidence(report).decision,'no-observed-regression');
});
