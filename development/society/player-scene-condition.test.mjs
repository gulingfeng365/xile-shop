import test from 'node:test';
import assert from 'node:assert/strict';
import {sceneCondition} from './player-scene-condition.mjs';

test('ability belongs to the current character and time; stats remain read-only',()=>{
 const actor={cid:'life-2',generation:2,health:100};
 const swim={actorCid:'life-2',generation:2,trained:true,certifiedAt:50};
 assert.deepEqual(sceneCondition(actor,0),{health:{value:100,max:100},shield:null,swimTrained:false});
 assert.equal(sceneCondition({...actor,swimming:swim},30).swimTrained,false);
 assert.equal(sceneCondition({...actor,swimming:swim},50).swimTrained,true);
 assert.equal(sceneCondition({...actor,cid:'life-3',swimming:swim},50).swimTrained,false);
 assert.equal(sceneCondition({...actor,generation:3,swimming:swim},50).swimTrained,false);
 assert.deepEqual(actor,{cid:'life-2',generation:2,health:100});
});
