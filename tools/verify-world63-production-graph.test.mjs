import assert from 'node:assert/strict';
import test from 'node:test';
import {gzipSync} from 'node:zlib';
import {checkWorld63ProductionBuild,checkWorld63SourceClosure} from './verify-world63-production-graph.mjs';

test('standalone World63 build gate rejects test dependencies and QA navigation inside packed browser assets',()=>{
 const root='development/society/world63-owner-entry.mjs',router='development/society/world63-cutover-router.mjs',entry='.world63-cutover-entry.synthetic.mjs';
 const modules={[root]:'export const x=1;', [router]:'export const r=1;'};
 const meta={inputs:{[entry]:{imports:[{path:root},{path:router}]},[root]:{imports:[]},[router]:{imports:[]}},
  outputs:{'worker.mjs':{bytes:30,entryPoint:entry,inputs:{[entry]:{bytesInOutput:10},[root]:{bytesInOutput:10}}}}};
 const gzip=s=>gzipSync(s).toString('base64');
 const pack=page=>'const files = '+JSON.stringify({'/open-world.html':gzip(page)})+';\nexport default {};\n';
 assert.deepEqual(checkWorld63SourceClosure(modules),{sourceCount:2,containsQa:false});
 const clean=checkWorld63ProductionBuild({metafile:meta,generatedEntry:pack('<title>World</title>')});
 assert.equal(clean.packedAssetCount,1);
 const dirty=structuredClone(meta);
 dirty.inputs[root].imports.push({path:'development/society/../../tools/isolated-lineage-options.mjs'});
 assert.throws(()=>checkWorld63ProductionBuild({metafile:dirty,generatedEntry:pack('<title>World</title>')}),/QA\/test module/);
 assert.throws(()=>checkWorld63ProductionBuild({metafile:meta,generatedEntry:pack('<a href="/__lineage_qa/options">qa</a>')}),/QA route/);
 assert.throws(()=>checkWorld63ProductionBuild({metafile:meta,generatedEntry:'export default {}'}),/packed asset map/);
});
