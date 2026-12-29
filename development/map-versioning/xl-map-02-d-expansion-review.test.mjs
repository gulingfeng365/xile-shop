import test from 'node:test';
import assert from 'node:assert/strict';
import {expand} from '../../site/city2d-roam.js';
import {simulate,region} from '../../site/city2d-region.js';
import {readFileSync} from 'node:fs';
import {surveyNonresidential} from './xl-map-02-d-survey.mjs';
import {createExpansionReview} from './xl-map-02-d-expansion-review.mjs';
test('all district reviews preserve doors and inspect neighbouring original map lots without treating them as authorised land',()=>{
 const map=expand(region(simulate(0)),0,()=>{});
 const designRows=JSON.parse(readFileSync(new URL('../society/world63-pop-district-settlement-candidate.json',import.meta.url),'utf8'));
 const survey=surveyNonresidential(map,designRows),rows=createExpansionReview(map,survey);
 assert.equal(rows.length,296);assert.equal(new Set(rows.map(r=>r.cityId)).size,63);
 const all=rows.flatMap(r=>r.reviews);
 assert.equal(all.length,10418);assert.equal(new Set(all.map(r=>r.id)).size,10418);
 for(const r of all){
  assert.equal(r.constructionCandidate,null);assert.equal(r.actualOperatingCapacity,null);
  assert.ok(r.dependencyDistrictIds.includes(r.districtId));assert.ok(r.requiredAdditionalEnvelopeM2>0);
  assert.ok(r.originalDoorId===null||r.originalDoorId===r.id);
  assert.ok(r.nearbyUnbuilt.every(p=>!p.rightsVerified&&!p.constructionEligible&&p.id!==r.id));
 }
 assert.ok(rows.every(r=>r.constructionEligibleCount===0));
 console.log(JSON.stringify({districts:rows.length,reviewCount:all.length,crossDistrict:rows.reduce((n,r)=>n+r.crossDistrictReviewCount,0),nearbyUnbuiltShortfall:rows.reduce((n,r)=>n+r.nearbyUnbuiltShortfallCount,0)}));
});
