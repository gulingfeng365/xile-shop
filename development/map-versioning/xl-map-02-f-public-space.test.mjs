import test from 'node:test';import assert from 'node:assert/strict';
import {buildPublicSpaceReview,createPublicSpaceReader} from './xl-map-02-f-public-space.mjs';
test('no original A/B source owners cannot infer public nodes or register rights',()=>{
 assert.throws(()=>buildPublicSpaceReview(),/explicit A\/B/);
 assert.throws(()=>createPublicSpaceReader(),/scoped source read required/);
});
