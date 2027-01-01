import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
import {verifySevereCurrentClearContinuation} from './xl-map-02-c-severe-current-clear-screen.mjs';
const expectedC48Digest='6e78246d69389eb8d78d337bf68cdf6672d0dc1f7665508f2b2dbc590ae13066';
test('actual separate completed nationwide +4 then +8 current severe clear-reference checkpoint waves',{skip:!process.env.XL_MAP_C_SEVERE_CURRENT_PROGRESS_FILES},()=>{
 const [a,b,c]=process.env.XL_MAP_C_SEVERE_CURRENT_PROGRESS_FILES.split(':').map(p=>JSON.parse(readFileSync(p)));
 assert.ok(verifySevereCurrentClearContinuation(a,b,{previousDigest:a.summaryDigest,nextDigest:b.summaryDigest,expectedC48Digest,maxNewBuildingsPerDistrict:4}));
 assert.ok(verifySevereCurrentClearContinuation(b,c,{previousDigest:b.summaryDigest,nextDigest:c.summaryDigest,expectedC48Digest,maxNewBuildingsPerDistrict:8}));
 assert.equal(verifySevereCurrentClearContinuation(a,c,{previousDigest:a.summaryDigest,nextDigest:c.summaryDigest,expectedC48Digest,maxNewBuildingsPerDistrict:4}),false);
 assert.equal(verifySevereCurrentClearContinuation(b,c,{previousDigest:b.summaryDigest,nextDigest:c.summaryDigest,expectedC48Digest,maxNewBuildingsPerDistrict:4}),false);
 assert.equal(c.sourceBuildings,10452);assert.equal(c.sourceAlternatives,62692);assert.equal(c.reviewedSourceDistricts,63);assert.equal(c.actualAvailable,null);assert.equal(c.actualActivationCount,0);
 console.log({prior:a.summaryDigest,third:b.summaryDigest,fourth:c.summaryDigest,thirdNew:b.totals.reviewedBuildings-a.totals.reviewedBuildings,fourthNew:c.totals.reviewedBuildings-b.totals.reviewedBuildings,remainingBuildings:c.remainingBuildings,remainingAlternatives:c.remainingAlternatives});
});
