import test from 'node:test';
import assert from 'node:assert/strict';
import {buildOccupancyReview} from './xl-map-02-f-occupancy.mjs';
test('no A/B/boundary authority cannot be substituted with fake geometry eligibility',()=>{
 assert.throws(()=>buildOccupancyReview(),/explicit A\/B/);
});
