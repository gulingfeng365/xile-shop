import test from 'node:test';
import assert from 'node:assert/strict';
import {reviewRuralCrop} from './rural-field-review.mjs';
const context={eventId:'review-crop',clock:{worldMs:50000,rate:50,paused:false,revision:1}};
test('the actual district maize label and local rice classification stay distinct',()=>{
 const p=reviewRuralCrop('YD-XL-XLC/village/0004',context);
 assert.equal(p.ecology.crop,'玉米');
 assert.equal(p.review,'compare-local-crop-before-planning');
 const s=p.terrainSample;
 assert.equal(s.crop,'水田');
 assert.equal(s.soil,'冲积土');
 assert.equal(s.rowIndex,12586);
 assert.deepEqual(s.centerEastSouthKm,[338,354]);
 assert.equal(s.waterDistanceKm,4.72);
 assert.equal(s.scope,'candidate-cell-center-not-a-parcel');
 assert.equal(p.plantingWindow,null);
 assert.equal(p.expectedYield,null);
 assert.equal(p.operatingWeather,null);
 assert.equal(p.parcelSuitability,'unknown');
 assert.equal(p.productionApproved,false);
});
test('agreement remains candidate evidence and the shared clock is only read',()=>{
 const c={...context,clock:{...context.clock,paused:true,rate:0}};
 const p=reviewRuralCrop('YD-XL-XLC/village/0001',c);
 assert.equal(p.review,'district-and-sample-agree');
 assert.equal(p.terrainSample.crop,'玉米');
 assert.equal(p.eventId,c.eventId);
 assert.equal(p.worldMs,c.clock.worldMs);
 assert.deepEqual(reviewRuralCrop('YD-XL-XLC/village/0001',c),p);
 assert.throws(()=>reviewRuralCrop('YD-XL-XLC/village/0001'),/eventId/);
});
test('coastal missing sample and border crossed sample are never borrowed',()=>{
 for(const [id,reason] of [['YD-HT-01/village/0017','sample-missing'],['YD-XL-XLC/village/0008','sample-in-other-district']]){
  const p=reviewRuralCrop(id,context);
  assert.equal(p.review,reason);
  assert.equal(p.terrainSample,null);
  assert.equal(p.plantingWindow,null);
  assert.equal(p.expectedYield,null);
 }
 const absent=reviewRuralCrop('missing',context);
 assert.equal(absent.review,'no-resolved-district');
 assert.equal(absent.terrainSample,null);
});
