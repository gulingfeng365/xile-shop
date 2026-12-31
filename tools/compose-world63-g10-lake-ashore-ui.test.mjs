import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {patchLakeAshoreMessage,reviewed} from './compose-world63-g10-lake-ashore-ui.mjs';
const sha=s=>createHash('sha256').update(s).digest('hex');
const candidate=readFileSync(new URL('../site/city2d-isolated-lake-ui.js',import.meta.url),'utf8');
const before="s.reason==='ashore'?'服务器确认已经返岸。':s.running?'服务器正在推进本次水域动作。':'等待你的步行、入水或救援指令。'",after="s.reason==='ashore'?(s.zone==='dry'&&s.running===false&&s.assisting===false?'服务器确认已经返岸。':'服务器尚未确认本次返岸完成；请重新核对当前位置与动作状态。'):s.running?'服务器正在推进本次水域动作。':'等待你的步行、入水或救援指令。'";
const prior=candidate.replace(after,()=>before);
test('reviewed source exact hash, single status anchor patch and inverse',()=>{
 assert.equal(sha(prior),reviewed.oldSource);assert.equal(sha(candidate),reviewed.newSource);
 assert.equal(patchLakeAshoreMessage(prior),candidate);
 assert.equal(candidate.replace(after,()=>before),prior);
});
test('source reapplication, changed anchor and duplicate anchors are rejected',()=>{
 for(const bad of [candidate,prior.replace(before,'changed'),prior+before])assert.throws(()=>patchLakeAshoreMessage(bad),/exact reviewed status anchor/);
});
