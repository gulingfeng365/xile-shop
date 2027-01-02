import test from 'node:test';import assert from 'node:assert/strict';
import {buildFPlanningReviewPackage,projectFActivationReview} from './xl-map-02-f-planning-review.mjs';
test('read-only F review refuses absent or mismatched original A stage and incomplete district scope',()=>{
 assert.equal(projectFActivationReview(null,{}).reason,'no-exact-local-stage');
 assert.equal(projectFActivationReview(null,{stageReceipt:{},state:{aPin:{}}}).reason,'A-owner-handoff-unavailable');
 assert.equal(projectFActivationReview({schema:'bad'},{stageReceipt:{},state:{aPin:{}}}).reason,'A-original-handoff-package-unavailable');
 assert.throws(()=>buildFPlanningReviewPackage({state:{activationEligible:false,districts:[]},geometryRows:[]}),/six district/);
});
