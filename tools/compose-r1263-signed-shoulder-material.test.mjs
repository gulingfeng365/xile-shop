import fs from 'node:fs';import assert from 'node:assert/strict';import {spawnSync} from 'node:child_process';import {stageR1263ShoulderEntry,expectedR1263Shoulder} from './compose-r1263-signed-shoulder-material.mjs';
const entry=fs.readFileSync(process.argv[2],'utf8'),r=await stageR1263ShoulderEntry(entry);assert.equal(r.evidence.candidateEntry,expectedR1263Shoulder.entry);assert.equal(r.evidence.allA8Preserved,true);
for(const s of [...Object.values(r.changed),r.entry]){const p=spawnSync(process.execPath,['--input-type=module','--check'],{input:s,encoding:'utf8'});assert.equal(p.status,0,p.stderr)}
await assert.rejects(()=>stageR1263ShoulderEntry(entry+' '),/exact live R1263 A entry/);console.log(JSON.stringify({...r.evidence,syntax:6,tamperDenied:true}));
