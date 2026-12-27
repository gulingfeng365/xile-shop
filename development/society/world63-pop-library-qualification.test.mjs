import test from 'node:test';
import assert from 'node:assert/strict';
import {libraryQualified} from './world63-pop-library-qualification.mjs';
const adult={formal:false,synthetic:true,age:31,education:12,experience:3};
test('library qualification uses exact synthetic role attestations, teacher threshold and no real actors',()=>{
 assert.equal(libraryQualified({...adult,certificates:['pilot-teacher']},'teacher'),true);
 assert.equal(libraryQualified({...adult,certificates:['pilot-library-circulation']},'staff'),true);
 assert.equal(libraryQualified({...adult,certificates:[]},'teacher'),false);
 assert.equal(libraryQualified({...adult,certificates:['pilot-library-circulation']},'teacher'),false);
 assert.equal(libraryQualified({...adult,education:11,certificates:['pilot-teacher']},'teacher'),false);
 assert.equal(libraryQualified({...adult,experience:1,certificates:['pilot-teacher']},'teacher'),false);
 assert.equal(libraryQualified({...adult,age:21,certificates:['pilot-teacher']},'teacher'),false);
 assert.equal(libraryQualified({...adult,formal:true,certificates:['pilot-teacher']},'teacher'),false);
 assert.equal(libraryQualified({...adult,synthetic:false,certificates:['pilot-teacher']},'teacher'),false);
 assert.equal(libraryQualified({...adult,certificates:['pilot-teacher']},'staff'),false);
});
