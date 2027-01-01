import test from 'node:test';
import assert from 'node:assert/strict';
import {generate,validate} from '../site/city2d-build-model.js';
import {fitDesign} from '../site/city2d-build-draft.js';
import {plotError} from '../site/city2d-build-plot-model.js';
import {emptySuite,suiteError} from '../site/city2d-build-suite.js';
import examples from '../design/building/evidence/supplement/examples.json' with {type:'json'};

test('isolated design samples load without transferring asset ids',()=>{
 const {home,shell,upper}=examples;
 assert.doesNotMatch(JSON.stringify(examples),/"(id|actor|balance|token|owner)":/);
 const plan=fitDesign(generate('home:1:101'),home);
 assert.equal(validate(plan),'');
 assert.equal(plan.items.length,8);
 assert.equal(plotError(shell),'');
 const furnished=fitDesign(emptySuite(shell,1),upper);
 assert.equal(suiteError(shell,1,furnished),'');
 assert.equal(furnished.items[0].kind,'plant');
 assert.equal(emptySuite(shell,0).items.length,0)
});
