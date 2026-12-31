import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {verifyNationalCurrentResidentialSearchSummary} from './xl-map-02-c-national-current-search.mjs';
test('public progress readback exact successive actual national windows; no private source geometry or old room keys',{skip:!process.env.XL_MAP_C_CURRENT_PROGRESS_FILES},()=>{
 const [a,b]=process.env.XL_MAP_C_CURRENT_PROGRESS_FILES.split(':').map(p=>JSON.parse(readFileSync(p)).summary);
 assert.ok(verifyNationalCurrentResidentialSearchSummary(a,a.summaryDigest));assert.ok(verifyNationalCurrentResidentialSearchSummary(b,b.summaryDigest));
 assert.deepEqual(a.pin,b.pin);assert.equal(a.districts.length,b.districts.length);
 for(let i=0;i<296;i++){
  const x=a.districts[i],y=b.districts[i];assert.equal(x.districtId,y.districtId);assert.equal(x.historyCandidateCount,y.historyCandidateCount);
  assert.ok(y.searched>=x.searched);assert.ok(y.searched-x.searched<=12);assert.deepEqual(y.districtReviewDigests.slice(0,x.districtReviewDigests.length),x.districtReviewDigests);
 }
 assert.equal(b.historicalCandidateCount,10549);assert.equal(b.searchedBuildingCount,a.searchedBuildingCount+756);assert.equal(b.boundedNoObserved,0);assert.equal(b.actualAvailable,null);
 assert.equal(verifyNationalCurrentResidentialSearchSummary({...b,actualAvailable:0},b.summaryDigest),false);
 assert.equal(verifyNationalCurrentResidentialSearchSummary(b,a.summaryDigest),false);
 const altered=structuredClone(b);altered.districts[0].searched++;assert.equal(verifyNationalCurrentResidentialSearchSummary(altered,b.summaryDigest),false);
 assert.ok(!JSON.stringify(b).includes('originalDoor')&&!JSON.stringify(b).includes('candidateComponents')&&!JSON.stringify(b).includes('road-'));
 if(process.env.XL_MAP_C_CURRENT_PUBLIC_PROGRESS_EXPORT)writeFileSync(process.env.XL_MAP_C_CURRENT_PUBLIC_PROGRESS_EXPORT,JSON.stringify(b,null,2));
 console.log({summaryDigest:b.summaryDigest,searched:b.searchedBuildingCount,remaining:b.remainingHistoricalCandidates,searchTotals:b.searchTotals});
});
