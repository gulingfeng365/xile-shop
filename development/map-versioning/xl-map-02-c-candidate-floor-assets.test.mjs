import test from 'node:test';
import assert from 'node:assert/strict';
import {createCandidateFloorAssetCache} from './xl-map-02-c-candidate-floor-assets.mjs';
const svg='<svg xmlns="http://www.w3.org/2000/svg"><rect width="10" height="10"/></svg>';
const key={scopeDigest:'isolated-scope-a',sourcePinDigest:'source-1',building:'road-1',floor:1};
test('same scope+pin+floor conditional asset omits bytes, another scope does not reuse it',async()=>{
 const cache=createCandidateFloorAssetCache({maxResident:2});let loads=0;
 const load=async()=>{loads++;return svg;};
 const first=await cache.read(key,load);assert.equal(first.svg,svg);assert.equal(first.notModified,false);
 const warm=await cache.read({...key,ifAssetDigest:first.assetDigest},load);assert.equal(warm.notModified,true);assert.equal(warm.svg,null);assert.equal(loads,1);
 assert.equal((await cache.read({...key,scopeDigest:'isolated-scope-b',ifAssetDigest:first.assetDigest},load)).svg,svg);assert.equal(loads,2);
 await cache.read({...key,floor:2},load);assert.equal(cache.metrics().residentFloorAssets,2);
 const changed=await cache.read({...key,sourcePinDigest:'source-2',ifAssetDigest:first.assetDigest},load);
 assert.equal(cache.metrics().misses,4);assert.equal(cache.metrics().residentFloorAssets,1);
 // A source or scope change never reuses a prior conditional receipt.
 assert.equal(changed.notModified,false);assert.equal(loads,4);
 assert.equal(await cache.read({...key,sourcePinDigest:'source-3'},async()=>'<svg onload="alert(1)"/>'),null);
});
test('coalesce exact private pending read; late old source SVG cannot reenter after new generation',async()=>{
 const cache=createCandidateFloorAssetCache({maxResident:2});
 let release,loads=0;
 const slow=()=>{loads++;return new Promise(r=>{release=r;});};
 const a=cache.read(key,slow),b=cache.read(key,slow);assert.equal(loads,1);
 const newer=await cache.read({...key,sourcePinDigest:'source-2'},async()=>svg);assert.ok(newer.svg);
 release(svg);
 assert.equal(await a,null);assert.equal(await b,null);assert.equal(cache.metrics().coalesced,1);assert.equal(cache.metrics().residentFloorAssets,1);
});
