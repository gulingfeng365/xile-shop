import fs from 'node:fs';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import test from 'node:test';
import {openActualV1ServiceCanonicalReview} from './actual-v1-service-canonical-publisher-review.mjs';
const sourceRoot=process.env.XL_ORIGINAL_SOURCE_ROOT,nativeDir=process.env.XL_ACTUAL_NATIVE_DIR,entry=process.env.XL_ACTUAL_ENTRY,builder=process.env.XL_CURRENT_BUILDER_SERVICES,native=process.env.XL_CURRENT_BUILDER_NATIVE_SERVICES;
test('actual original v1 service metrics and current original builder cache profiles per distinct spec',{skip:!(sourceRoot&&nativeDir&&entry&&builder&&native)},async()=>{
 const data={sourceRoot,nativeDir,actualEntry:fs.readFileSync(entry,'utf8'),currentBuilderBytes:fs.readFileSync(builder),currentBuilderNativeBytes:fs.readFileSync(native)};
 const r=await openActualV1ServiceCanonicalReview(data),actual=r.audit(),saved=JSON.parse(fs.readFileSync(new URL('./evidence/actual-v1-service-canonical-publisher-review-v1.json',import.meta.url),'utf8'));
 assert.deepEqual(actual,saved);assert.equal(actual.distinctServiceSpecs,244);assert.equal(actual.originalByteIdentical,244);assert.equal(actual.officialNativePatternFloorsMeasured,3489);assert.equal(actual.oldHeaderWrongAccepts,2196);assert.equal(actual.currentBuilderCacheAlreadyFixed,true);
 assert.equal(createHash('sha256').update(JSON.stringify(actual)).digest('hex'),'994cf5d33d826fb6d7f35aa281bf60aa9ac569d13b3ce3f170a61cf17e345831');
 await assert.rejects(openActualV1ServiceCanonicalReview({...data,currentBuilderBytes:Buffer.concat([data.currentBuilderBytes,Buffer.from(' ')])}));
 await assert.rejects(openActualV1ServiceCanonicalReview({...data,currentBuilderNativeBytes:Buffer.concat([data.currentBuilderNativeBytes,Buffer.from(' ')])}));
 await assert.rejects(openActualV1ServiceCanonicalReview({...data,actualEntry:data.actualEntry+' '}));
 assert.equal(actual.reconstructInOrdinaryMovement,false);assert.equal(actual.formalWriteAuthorized,false);assert.equal(actual.mayActivate,false);
});
