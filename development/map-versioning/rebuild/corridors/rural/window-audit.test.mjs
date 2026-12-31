import test from 'node:test';
import assert from 'node:assert/strict';
import {motionBounds} from './window-build.mjs';
import {covered} from './window-audit.mjs';

test('independent proof splits long segments and catches an omitted turn or parked footprint',()=>{
  const path=[[0,0,0],[7500,20,-80],[17500,20,0],[40000,400,0]];
  const boxes=motionBounds(path,40000,6);
  assert.equal(covered(path,boxes,5),6);
  const missing=structuredClone(boxes);
  missing[3][2]-=5;
  assert.throws(()=>covered(path,missing,5),/moving footprint/);
  boxes[0][1]+=2;
  assert.throws(()=>covered(path,boxes,5),/berth/);
});
