import test from 'node:test';import assert from 'node:assert/strict';
import {hydrateScenePaths,sourcePathDigest,scenePathReferences} from './xl-map-02-f-path-catalogue.mjs';
test('content-addressed path decoding fails on changed coordinates or point counts',()=>{
 // Synthetic transport protocol check only, not a substitute for map paths.
 const points=[[0,0],[1,2]],digest=sourcePathDigest(points),source={status:'original-static-pedestrian-sample',path:{pathDigest:digest,pointCount:2}};
 assert.deepEqual(scenePathReferences(source),[digest]);
 assert.throws(()=>hydrateScenePaths(source,{}),/missing\/corrupt/);
 assert.throws(()=>hydrateScenePaths(source,{[digest]:[[0,0],[1,3]]}),/missing\/corrupt/);
 assert.throws(()=>hydrateScenePaths({...source,path:{...source.path,pointCount:3}},{[digest]:points}),/missing\/corrupt/);
 assert.deepEqual(hydrateScenePaths(source,{[digest]:points}),{status:source.status,path:points});
});
