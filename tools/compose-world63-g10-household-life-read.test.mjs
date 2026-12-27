import test from 'node:test';import assert from 'node:assert/strict';import {createHash} from 'node:crypto';
import {composeHouseholdLifeReadGuard,restoreHouseholdLifeReadGuard,steps} from './compose-world63-g10-household-life-read.mjs';
const sha=s=>createHash('sha256').update(s).digest('hex');
const fixture=steps.map((p,i)=>'other blocks '+i+'\n'+p.before+'\n').join('')+'function mountHousingSupply(){return "unchanged-client"}';
test('four exact server-only anchors preserve unrelated client/source and reverse byte-for-byte',async()=>{
 const p=await composeHouseholdLifeReadGuard(fixture,sha(fixture));assert.equal(p.anchors,4);assert.equal(p.restoredExact,true);
 assert.ok(p.module.includes('function mountHousingSupply(){return "unchanged-client"}'));assert.equal(await restoreHouseholdLifeReadGuard(p.module,p.candidateSha,p.priorSha),fixture);
 const changedUi=fixture.replace('unchanged-client','other-approved-client');const q=await composeHouseholdLifeReadGuard(changedUi,sha(changedUi));
 assert.equal(q.module,p.module.replace('unchanged-client','other-approved-client'));assert.equal(await restoreHouseholdLifeReadGuard(q.module,q.candidateSha,q.priorSha),changedUi);
});
test('missing, duplicate, altered anchor and wrong digest fail closed',async()=>{
 for(const p of steps){for(const bad of [fixture.replace(p.before,'changed'),fixture+'\n'+p.before])await assert.rejects(composeHouseholdLifeReadGuard(bad,sha(bad)))}
 const q=await composeHouseholdLifeReadGuard(fixture,sha(fixture));await assert.rejects(restoreHouseholdLifeReadGuard(q.module+'\n',q.candidateSha,q.priorSha));await assert.rejects(composeHouseholdLifeReadGuard(fixture,'0'.repeat(64)));
});
