import test from 'node:test';
import assert from 'node:assert/strict';
import {createVisualLayerPackage,reviseDistrictVisualStyle,readDistrictVisualLayer} from './xl-map-02-f-visual-layer.mjs';
test('no guessed A pin, malformed or unverified visual request rejected',async()=>{
 assert.throws(()=>createVisualLayerPackage(),/A shadow pin required/);
 assert.throws(()=>reviseDistrictVisualStyle({}),/invalid visual layer package/);
 await assert.rejects(readDistrictVisualLayer({}),/invalid visual layer package/);
});
