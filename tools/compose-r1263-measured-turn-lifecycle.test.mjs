import assert from 'node:assert/strict';import fs from 'node:fs';import {spawnSync} from 'node:child_process';import {prepareR1263MeasuredTurnEntry} from './compose-r1263-measured-turn-lifecycle.mjs';
const entry=fs.readFileSync(process.argv[2],'utf8'),r=await prepareR1263MeasuredTurnEntry(entry);assert.equal(r.proof.candidate,'4db2a50bcd9673fbde32a62fda33e6ea58a4a076247c21506bfe8b1629ea8bf8');
for(const q of [...Object.values(r.leaves),r.entry]){const p=spawnSync(process.execPath,['--input-type=module','--check'],{input:q,encoding:'utf8'});assert.equal(p.status,0,p.stderr)}
await assert.rejects(()=>prepareR1263MeasuredTurnEntry(entry+' '),/exact R1263 actual entry/);console.log(JSON.stringify({...r.proof,syntax:3,tamperDenied:true}));
