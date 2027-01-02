import fs from 'node:fs';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import test from 'node:test';
import {openActualV1HousingHeaderReview} from './actual-v1-housing-header-review.mjs';
const sourceRoot=process.env.XL_ORIGINAL_SOURCE_ROOT,nativeDir=process.env.XL_ACTUAL_NATIVE_DIR,entry=process.env.XL_ACTUAL_ENTRY;
test('actual distinct v1 housing source geometry and immutable canonical header (publisher only)',{skip:!(sourceRoot&&nativeDir&&entry)},async()=>{
 const data={sourceRoot,nativeDir,actualEntry:fs.readFileSync(entry,'utf8')};
 const r=await openActualV1HousingHeaderReview(data),actual=r.audit(),expected=JSON.parse(fs.readFileSync(new URL('./evidence/actual-v1-housing-header-review-v1.json',import.meta.url),'utf8'));
 assert.deepEqual(actual,expected);assert.equal(actual.distinctHousingSpecs,432);assert.equal(actual.originalByteIdentical,432);assert.equal(actual.actualFloorReads,6025);assert.equal(actual.oldHeaderWrongAccepts,3888);
 assert.equal(createHash('sha256').update(JSON.stringify(actual)).digest('hex'),'6fbfd6cc4e8281c0bf93d97429a23528d11f17f42cc4ade2d6f632bd41b82756');
 await assert.rejects(openActualV1HousingHeaderReview({...data,actualEntry:data.actualEntry+' '}));
 await assert.rejects(openActualV1HousingHeaderReview({...data,sourceRoot:'/tmp'}));
 assert.equal(actual.reconstructInOrdinaryMovement,false);assert.equal(actual.formalWriteAuthorized,false);assert.equal(actual.mayActivate,false);
});
