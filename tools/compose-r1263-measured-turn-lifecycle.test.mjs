import assert from 'node:assert/strict';import fs from 'node:fs';import {spawnSync} from 'node:child_process';import {prepareR1263MeasuredTurnEntry} from './compose-r1263-measured-turn-lifecycle.mjs';
const entry=fs.readFileSync(process.argv[2],'utf8'),r=await prepareR1263MeasuredTurnEntry(entry);assert.equal(r.proof.candidate,'a6a2db7c9da2ef6ea8b6a7d0cfa14d359d0a50a51eedcd488f46b6aa454856bd');
for(const q of [...Object.values(r.leaves),r.entry]){const p=spawnSync(process.execPath,['--input-type=module','--check'],{input:q,encoding:'utf8'});assert.equal(p.status,0,p.stderr)}
await assert.rejects(()=>prepareR1263MeasuredTurnEntry(entry+' '),/exact R1263 actual entry/);console.log(JSON.stringify({...r.proof,syntax:3,tamperDenied:true}));
