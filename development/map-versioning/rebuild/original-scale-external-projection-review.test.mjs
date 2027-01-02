import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
import path from 'node:path';
import {reviewExternalProjection,strictOverlapM2,proofPins} from './original-scale-external-projection-review.mjs';
test('strict area intersection, touch and malformed rectangles',()=>{
 assert.equal(strictOverlapM2([0,0,48,48],[48,12,24,24]),0);
 assert.equal(strictOverlapM2([0,0,48,48],[24,24,48,48]),1);
 assert.throws(()=>strictOverlapM2([0,0,48,0],[24,24,48,48]));
});
test('actual original source and exact external owner evidence (explicit input directory)',{skip:!process.env.XL_EXTERNAL_PROJECTION_INPUTS},async()=>{
 const root=process.env.XL_ORIGINAL_SOURCE_ROOT;assert.ok(root);
 const input=process.env.XL_EXTERNAL_PROJECTION_INPUTS;const raw=Object.fromEntries(Object.keys(proofPins).map(k=>[k,fs.readFileSync(path.join(input,k+'.json'))]));
 const actual=await reviewExternalProjection(root,raw);
 const expected=fs.readFileSync(new URL('./evidence/original-scale-external-projection-review-v1.json',import.meta.url),'utf8');
 assert.equal(JSON.stringify(actual),expected);
 assert.equal(actual.currentHits.length,0);assert.equal(actual.softHits.length,0);assert.equal(actual.mayActivate,false);
 await assert.rejects(reviewExternalProjection(root,{...raw,school1532:Buffer.concat([raw.school1532,Buffer.from(' ')])}),/size/);
 await assert.rejects(reviewExternalProjection(root,{...raw,extra:Buffer.from('x')}));
 await assert.rejects(reviewExternalProjection(path.dirname(root),raw));
});
