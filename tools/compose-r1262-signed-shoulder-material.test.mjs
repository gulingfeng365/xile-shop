// Pure source patch/readback; use exact current official module downloaded read-only.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {spawnSync} from 'node:child_process';
import {prepareR1262SignedShoulderMaterial} from './compose-r1262-signed-shoulder-material.mjs';
const entry=fs.readFileSync(process.argv[2],'utf8'),r=prepareR1262SignedShoulderMaterial(entry);
for(const q of [...Object.values(r.changed),r.entry]){const p=spawnSync(process.execPath,['--input-type=module','--check'],{input:q,encoding:'utf8'});assert.equal(p.status,0,p.stderr)}
assert.throws(()=>prepareR1262SignedShoulderMaterial(entry+' '),/exact actual R1262 current entry/);
const rgb=s=>s.match(/../g).map(x=>parseInt(x,16)),distance=(a,b)=>Math.hypot(...rgb(a).map((v,i)=>v-rgb(b)[i]));
assert.ok(distance('747f77','aaa28e')>60);
assert.ok(distance('747f77','78897e')<20);
assert.equal(r.evidence.candidate,'25ba9552ec804657bea6a89fd06ff096971124fc8cd9b9557f71f22905991f09');
console.log(JSON.stringify({...r.evidence,syntax:6,tamperDenied:true,oldShoulderRoadRgbDistance:distance('747f77','78897e'),newShoulderRoadRgbDistance:distance('747f77','aaa28e')}));
