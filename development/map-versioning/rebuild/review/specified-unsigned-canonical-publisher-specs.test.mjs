import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {gunzipSync} from 'node:zlib';
import assert from 'node:assert/strict';
import test from 'node:test';
import {auditSpecifiedUnsignedCanonicalPublisherSpecs} from './specified-unsigned-canonical-publisher-specs.mjs';
const sourceRoot=process.env.XL_ORIGINAL_SOURCE_ROOT,unsignedRoot=process.env.XL_UNSIGNED_COMPACT_ROOT,builder=process.env.XL_CURRENT_BUILDER_SERVICES,native=process.env.XL_CURRENT_BUILDER_NATIVE_SERVICES,composition=process.env.XL_SCALE_COMPOSITION_RAW,base=process.env.XL_UNSIGNED_BASE_INVENTORY;
test('actual specified unsigned nationwide candidate canonical declarations and original expanded placement references',{skip:!(sourceRoot&&unsignedRoot&&builder&&native&&composition&&base)},async()=>{
 const data={sourceRoot,unsignedRoot,currentBuilderBytes:fs.readFileSync(builder),currentBuilderNativeBytes:fs.readFileSync(native),compositionRaw:fs.readFileSync(composition),baseInventoryRaw:fs.readFileSync(base)};
 const report=await auditSpecifiedUnsignedCanonicalPublisherSpecs(data),bytes=Buffer.from(JSON.stringify(report)),expected=gunzipSync(Buffer.from(fs.readFileSync(new URL('./evidence/specified-unsigned-canonical-publisher-specs-v1.json.gzip.b64',import.meta.url),'utf8'),'base64'));
 assert.deepEqual(bytes,expected);assert.equal(createHash('sha256').update(bytes).digest('hex'),'28bddff12e4e8d0b204a10c0f3e9f299110391761c8d45fa6ed29afbec2c486e');
 assert.equal(report.districts,296);assert.equal(report.uniqueDeclaredSpecs,687);assert.equal(report.lotReferences,4936772);assert.equal(report.expandedActualReferences,536);assert.equal(report.formalWriteAuthorized,false);assert.equal(report.mayActivate,false);
 await assert.rejects(auditSpecifiedUnsignedCanonicalPublisherSpecs({...data,compositionRaw:Buffer.concat([data.compositionRaw,Buffer.from(' ')])}));
 await assert.rejects(auditSpecifiedUnsignedCanonicalPublisherSpecs({...data,currentBuilderBytes:Buffer.concat([data.currentBuilderBytes,Buffer.from(' ')])}));
 await assert.rejects(auditSpecifiedUnsignedCanonicalPublisherSpecs({...data,unsignedRoot:'/tmp'}));
 await assert.rejects(auditSpecifiedUnsignedCanonicalPublisherSpecs({...data,baseInventoryRaw:Buffer.concat([data.baseInventoryRaw,Buffer.from(' ')])}));
});
