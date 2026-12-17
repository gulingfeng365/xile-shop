import test from 'node:test';
import assert from 'node:assert/strict';
import {busSeatScope} from '../site/city2d-bus-continuation.js';
test('lost scope waits; signed same legacy scope resumes; another life or 401 never resumes',()=>{
 const owner='a'.repeat(64),other='b'.repeat(64);
 assert.equal(busSeatScope(owner,null),'pending');
 assert.equal(busSeatScope(owner,undefined),'pending');
 assert.equal(busSeatScope(owner,owner),'same');
 assert.equal(busSeatScope(owner,other),'changed');
 assert.equal(busSeatScope(owner,null,true),'changed');
 assert.equal(busSeatScope(null,null),'changed');
});
