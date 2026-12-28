import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {composeQaHelmetSource,restoreQaHelmetSource,workerSteps,ownerSteps} from './compose-world63-g10-qa-helmet-source.mjs';
const fixture=()=>[workerSteps.map((p,i)=>'before-'+i+'\n'+p.before+'\nafter-'+i).join('\n'),ownerSteps.map((p,i)=>'before-'+i+'\n'+p.before+'\nafter-'+i).join('\n')];
test('all old gate source anchors are unique, reverse restores exact inputs, unrelated blocks unchanged',()=>{
 const [w,o]=fixture(),r=composeQaHelmetSource(w,o);
 assert.equal(r.anchors,10);assert.equal(r.restoredExact,true);assert.deepEqual(restoreQaHelmetSource(r.worker,r.owner,r),{worker:w,owner:o});
 assert.equal(r.worker.includes('before-0'),true);assert.equal(r.owner.includes('after-2'),true);
 assert.throws(()=>composeQaHelmetSource(r.worker,r.owner));assert.throws(()=>restoreQaHelmetSource(r.worker+'\n',r.owner,r));
});
test('missing, duplicate or changed original anchors refuse the entire independent candidate',()=>{
 const [w,o]=fixture();
 for(const p of workerSteps){assert.throws(()=>composeQaHelmetSource(w.replace(p.before,'changed'),o));assert.throws(()=>composeQaHelmetSource(w+'\n'+p.before,o))}
 for(const p of ownerSteps){assert.throws(()=>composeQaHelmetSource(w,o.replace(p.before,'changed')));assert.throws(()=>composeQaHelmetSource(w,o+'\n'+p.before))}
});
