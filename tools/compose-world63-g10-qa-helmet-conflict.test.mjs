import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {composeQaHelmetConflictSource,restoreQaHelmetConflictSource} from './compose-world63-g10-qa-helmet-conflict.mjs';
const sha=s=>createHash('sha256').update(s).digest('hex');
// The two exact already integrated worker lines, taken from the old #1186
// source integration path, with inert surrounding markers. The actual active
// packed result is separately read-only pinned in the release handoff.
const source=`before
import {formalQaHelmetEntry,qaHelmetCommand,checkQaHelmetCommand,applyQaHelmetStage,validateQaHelmetResult} from './world63-qa-helmet-write-gate.mjs';
middle
if(/society_conflict|UNIQUE constraint/.test(e.message))continue;
after
`;
test('existing source composition adds only scoped last-attempt read and restores exact old worker',async()=>{
 const out=await composeQaHelmetConflictSource(source,sha(source));assert.equal(out.anchors,2);assert.equal(out.restoredExact,true);
 assert.match(out.worker,/if\(qaHelmetFence&&attempt===4\)throw new RuleError\(await describeQaHelmetCommitConflict\(db,qaHelmetFence\)\);/);
 assert.match(out.worker,/\n     continue;\n/);
 assert.equal(await restoreQaHelmetConflictSource(out.worker,out),source);
});
test('changed/ambiguous anchors or pinned source/candidate mismatch fail closed',async()=>{
 await assert.rejects(composeQaHelmetConflictSource(source,'0'.repeat(64)));
 for(const s of [source.replace('continue;','return;'),source+source])await assert.rejects(composeQaHelmetConflictSource(s,sha(s)));
 const out=await composeQaHelmetConflictSource(source,sha(source));
 await assert.rejects(restoreQaHelmetConflictSource(out.worker+'x',out));
});
