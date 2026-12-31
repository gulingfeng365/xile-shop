import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {priorGate,nextGate,steps,composeQaPoliceCaller5,restoreQaPoliceCaller5} from './compose-world63-g10-qa-police-caller5.mjs';
import {existingQaWiring} from './compose-world63-g10-police-scope-packed.mjs';
const hash=s=>createHash('sha256').update(s).digest('hex');
const fixture=['pre-existing formal gameplay and manufacturing bytes',priorGate,...existingQaWiring,'unrelated existing bytes'].join('\n');
test('exact prior gate and eight existing wiring anchors survive single module delta and inverse',()=>{
 const x=composeQaPoliceCaller5(fixture,hash(fixture));
 assert.equal(x.anchors,1);assert.equal(x.gateChanges,4);assert.equal(x.addedBindings,0);
 assert.equal(x.main,fixture.replace(priorGate,()=>nextGate));assert.equal(restoreQaPoliceCaller5(x.main,x.candidateSha,x.priorSha),fixture);
 assert.match(nextGate,/mode!==FLAG&&!caller5/);assert.match(nextGate,/caller5\?5\*60\*1000:MAX_WINDOW/);assert.match(nextGate,/caller5&&g\.officer!==null/);
 assert.doesNotThrow(()=>new Function('e0','p2','V0','hh',nextGate+'return __g10QaPolice1147'));
});
test('altered old full gate, missing existing wiring, wrong hash or already composed source rejects',()=>{
 assert.throws(()=>composeQaPoliceCaller5(fixture,'0'.repeat(64)),/SHA/);
 for(const s of [fixture.replace(steps[2].before,'unexpected'),fixture.replace(existingQaWiring[2],''),fixture+priorGate,fixture.replace(priorGate,nextGate)])assert.throws(()=>composeQaPoliceCaller5(s,hash(s)));
});
